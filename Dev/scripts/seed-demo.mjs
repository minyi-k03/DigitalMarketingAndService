// 시연 데이터 시드 (T35, implementation-plan §7.3).
// 가상 파트너·SponsoredTrial, 발표용 가상 GuardedService 8개(scripts/seed/demo-data.ts), 리포트용 체험 기록·ExitPoll 응답·
// FeaturedEvent를 넣고, N5에서 직접 확인한 GuardedService(scripts/seed/guarded-services.ts)가 있으면 함께 넣는다.
//
//   npm run seed:demo                 로컬 D1(기본). 먼저 `npx wrangler d1 migrations apply DB --local`로 스키마를 맞춘다
//   npm run seed:demo -- --print      SQL만 출력하고 DB에는 쓰지 않는다
//   npm run seed:demo -- --remote     production D1 (원격이므로 사용자 승인 후에만 실행)
//
// 고정 ID(`seed-…`)와 ON CONFLICT (키) DO NOTHING이라 여러 번 실행해도 같은 결과이며, 이미 있는 행은 바꾸지 않는다.
// 이미 들어간 값은 재시드해도 바뀌지 않는다(값 수정은 관리 콘솔로 한다). 시연 데이터가 아닌 행은 읽지도 바꾸지도 않는다. 시연 사용자(seed-user-NN)는 알림을 받지 않는다.
// 이 파일은 TypeScript 시드 모듈을 직접 import한다(Node의 type stripping, Node 22.18+/24).
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildDemoSeedSql } from './seed/build-seed.ts';
import { DEMO_GUARDED_SERVICES, DEMO_SPONSORED_TRIALS } from './seed/demo-data.ts';
import { GUARDED_SERVICES } from './seed/guarded-services.ts';

const args = process.argv.slice(2);
const remote = args.includes('--remote');
const printOnly = args.includes('--print');
const unknown = args.filter((arg) => !['--remote', '--print'].includes(arg));

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (unknown.length > 0) fail('사용법: npm run seed:demo -- [--print] [--remote]');
if (remote && printOnly) fail('--print와 --remote는 함께 쓸 수 없습니다.');

const statements = buildDemoSeedSql({
  now: new Date().toISOString(),
  guardedServices: GUARDED_SERVICES,
});

// wrangler d1 execute --file은 문장을 `;`로 구분한다(없으면 파일 전체가 한 문장이라 SQLITE_TOOBIG). 문장 하나는 한 줄이다
const sqlText = `${statements.map((sql) => `${sql};`).join('\n')}\n`;

if (printOnly) {
  console.log(sqlText);
  process.exit(0);
}

if (GUARDED_SERVICES.length === 0) {
  console.warn(
    'N5에서 직접 확인한 GuardedService가 0개입니다(scripts/seed/guarded-services.ts). ' +
      `발표용 가상 서비스 ${DEMO_GUARDED_SERVICES.length}개('[시연용]', 주소는 example.com)만 들어갑니다. ` +
      '실서비스 값은 직접 확인한 뒤에만 넣으세요.',
  );
}

const target = remote ? ['--env', 'production', '--remote'] : ['--local'];
const dir = mkdtempSync(join(tmpdir(), 'subcut-seed-'));
const file = join(dir, 'demo-seed.sql');
try {
  writeFileSync(file, sqlText, 'utf8');
  const result = spawnSync(
    process.execPath,
    [
      join('node_modules', 'wrangler', 'bin', 'wrangler.js'),
      'd1',
      'execute',
      'DB',
      ...target,
      '--file',
      file,
    ],
    { encoding: 'utf8' },
  );
  if (result.status !== 0) fail(`wrangler 실행 실패:\n${result.stderr || result.stdout}`);
  console.log(
    `${remote ? 'production' : '로컬'} D1: 시연 데이터 SQL ${statements.length}문장을 실행했습니다 ` +
      `(N5 확인 GuardedService ${GUARDED_SERVICES.length}개, 가상 GuardedService ${DEMO_GUARDED_SERVICES.length}개, ` +
      `가상 SponsoredTrial ${DEMO_SPONSORED_TRIALS.length}개).`,
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
