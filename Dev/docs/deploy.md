# deploy.md

구독컷 production 배포 절차서(T32). 환경은 `dev`(로컬)와 `production` 둘뿐이다(발표 전 staging 생략, `AGENTS.md` §6).
아래 **[승인]** 표시 단계는 실행 전에 사용자의 명시적 승인을 받는다. 승인은 단계마다 따로 받는다.

## 현재 production 구성(2026-12-04 기준)

| 항목 | 값 |
| :--- | :--- |
| Worker | `subcut` → `https://subcut.june18806.workers.dev` |
| D1 | `subcut-production` (`49fe3ab9-7cba-49b6-8746-e3878dd53388`), 마이그레이션 `0001_p0_init.sql` 적용 |
| Secrets | `KAKAO_CLIENT_ID`, `KAKAO_CLIENT_SECRET`, `SESSION_SIGNING_KEY`, `KAKAO_TOKEN_ENCRYPTION_KEY` (`src/worker/env.ts`의 필수 4개와 일치) |
| Cron | `*/10 * * * *`(알림 발송), `10 15 * * *`(`MISSED_BILLED` 배치) |
| 환경·알림 | `APP_ENV=production`, `NOTIFICATION_MODE=kakao_memo`, `APP_ORIGIN=https://subcut.june18806.workers.dev` |
| R2 | 없음(무료 플랜 조건으로 보류). 코드(T11)는 선택 바인딩 `BLOBS`를 참조하지만, 바인딩이 없으면 로고 업로드·`/logos/*` 조회만 503을 반환하고 나머지 기능은 영향이 없다(`src/worker/index.ts`). 쓰기로 하면 버킷 생성 후 `wrangler.jsonc`의 `env.production`에 `r2_buckets`(binding `BLOBS`)를 넣는다 |

## 배포 이력

| 날짜 | Version ID | 내용 |
| :--- | :--- | :--- |
| 2026-12-04 | `e8035de2-08a1-4c92-b0e0-f3eed54ba817` | Antigravity 전체 검증(`verification-before-completion`) 반영 재배포(커밋 `dafbf73`: 로그아웃 시 비공개 캐시 초기화·비공개 화면 이탈·실패 안내, `/me` 모바일 제목 크기, 로거 `session` 마스킹). 마이그레이션 추가 없음. 배포 전 production 번들(`index-DkJ4zfe8.js`)이 `9f47836` 로컬 빌드와 같아 `74fe34a`·`81fc801`·`2ebd316`·`9f47836`은 이미 올라가 있었으나 그 배포의 Version ID는 이 표에 기록되지 않았다(롤백 대상은 `npx wrangler versions list --env production`으로 확인). 배포 후 `/api/health`·`/`·`/api/catalog` 200, 번들 `index-sQYE-pTY.js`가 로컬 빌드와 일치 |
| 2026-12-04 | `f737891d-e14b-4008-a2f6-3789d8b9420b` | T11 로고 업로드 코드(`4512fc4`, `ec706d8`)·시드 12개 서비스 SVG 로고(`c2392da`)·T64 학생 혜택 탭(`3b22191`) 재배포. `openapi.yaml`과 `wrangler.jsonc`의 `run_worker_first`(`/logos/*`) 변경 포함, 마이그레이션 추가 없음. 직전 버전 `38b0c326-4cd4-4b96-9630-a25e5d621322`가 롤백 대상. 같은 날 원격 시드 623문장 실행(`logo_url IS NULL`인 행만 채움). 배포 후 `/service-logos/*.svg` 200과 `/api/catalog` 12개 항목의 `logoUrl` 확인. R2 버킷이 없어 로고 업로드는 503이 정상 |
| 2026-12-04 | `38b0c326-4cd4-4b96-9630-a25e5d621322` | Antigravity 교차 검증 반영 재배포(커밋 `9052d16`: 로고 모노그램, 비로그인 공개 메뉴, API 보안 헤더). 직전 버전 `f628fc2f-05d0-4551-887a-18af9f8f0937`이 롤백 대상. 배포 후 `/api/*` 응답 헤더와 번들 해시(`index-CJyBpnNs.js`) 확인 |
| 2026-12-04 | `f628fc2f-05d0-4551-887a-18af9f8f0937` | T32 최종 배포(커밋 `e218444`). 직전 버전 `c51456a5-7359-4798-92f7-5431b6532a72`(2026-11-20)이 롤백 대상. 같은 날 원격 시드 611문장 실행 |

- `wrangler deploy`의 설명 옵션은 `--message`이며 `-m`은 없다(`rollback`은 `-m` 가능). `-m`을 쓰면 도움말만 출력되고 배포되지 않는다.

## 1. 배포 전 점검(로컬, 승인 불필요)

1. `git status`로 미커밋 변경을 확인한다. 배포는 **작업 폴더의 현재 파일**을 올리므로 커밋되지 않은 변경도 포함된다.
2. `npm run verify`가 통과해야 한다(`lint` → `typecheck` → `test` → `build`). `build`는 `vite build`와 `wrangler deploy --dry-run --env production`을 포함하며 원격 변경은 없다.
3. `migrations/`에 production에 아직 적용하지 않은 새 파일이 있는지 본다(있으면 3단계가 필요하다).

## 2. 원격 상태 확인 — [승인] (원격 D1 읽기)

```
npx wrangler d1 migrations list DB --env production --remote
npx wrangler secret list --env production
```

- 마이그레이션 목록이 비어 있고(`No migrations to apply`) Secrets 4개가 보이면 정상이다. 값은 출력되지 않는다.

## 3. 마이그레이션 적용 — [승인] (새 마이그레이션이 있을 때만)

```
npx wrangler d1 migrations apply DB --env production --remote
```

- 스키마 변경은 `migrations/` 파일로만 한다. 적용 전에 파일 내용을 사용자에게 보여 준다.

## 4. 배포 — [승인]

배포 명령 직전에 `git status`를 다시 확인한다. 커밋되지 않은 변경이 있으면 **그 내용까지 올라가므로**, 올려도 되는지 사용자에게 한 번 더 확인한다.

```
npm run build:web
npx wrangler deploy --env production
```

- 배포 직후 `https://subcut.june18806.workers.dev/api/health`가 200인지, `/` 화면이 열리는지 확인한다.
- 배포 후 Cron 트리거 2개가 대시보드(Workers → subcut → Settings → Triggers)에 보이는지 확인한다.

## 5. 시연 데이터 — [승인] (원격 D1 쓰기)

```
npm run seed:demo -- --print      # 먼저 SQL만 출력해 내용을 검토한다
npm run seed:demo -- --remote     # production D1에 실행
```

- 들어가는 것(모두 ID가 `seed-`로 시작, 발표용이며 일반 공개 전 제거 — `progress.md` 12/3 결정). 아래 건수는 2026-12-04 로컬 임시 D1 실행 결과다.
  - 가상 파트너 3개(`seed-partner-*`), 시연 사용자 10명(`seed-user-*`, 카카오 ID `seed-demo-*`)
  - 카탈로그 12개(`seed-item-*`): 가상 `GUARDED_SERVICE` 8개와 가상 제휴 체험(`SponsoredTrial`) 4개
  - 리포트용 체험 기록 216건(`seed-trial-*`), 해지 사유 응답 136건, 알림 슬롯 38건, 노출·클릭 이벤트 196건(`seed-event-*`)
- 시드 INSERT는 `ON CONFLICT (키) DO NOTHING`이라 다시 실행해도 같은 키의 기존 행을 덮어쓰지 않는다(`scripts/seed/build-seed.ts`). 키가 다른 UNIQUE 제약(예: 운영자가 이미 쓴 `featured_order` 슬롯)이나 CHECK 위반은 건너뛰지 않고 오류로 중단한다.

## 5-1. 시연 데이터 제거 — [승인] (원격 D1 삭제, 일반 공개 전)

`seed-` 접두사 행만 지운다. 아래 SQL은 마이그레이션 `0001` 적용 상태의 임시 로컬 D1에서 시드 → 제거 → 재시드 → 재제거를 실행해, 시드 행이 모두 지워지고 `seed-`가 아닌 행(실사용자)이 남는 것을 확인했다(2026-12-04). 원격에서는 아직 실행하지 않았다.

먼저 읽기 전용으로 **시드가 아닌 행이 시드 항목을 참조하는지** 확인한다. 하나라도 0이 아니면 외래 키 때문에 삭제가 실패하므로 중단하고 사용자에게 보고한다.

```
npx wrangler d1 execute DB --env production --remote --command "SELECT (SELECT COUNT(*) FROM trial_records WHERE catalog_item_id LIKE 'seed-item-%' AND id NOT LIKE 'seed-trial-%') real_trials, (SELECT COUNT(*) FROM featured_events WHERE catalog_item_id LIKE 'seed-item-%' AND id NOT LIKE 'seed-event-%') real_events, (SELECT COUNT(*) FROM catalog_change_logs WHERE catalog_item_id LIKE 'seed-item-%') change_logs, (SELECT COUNT(*) FROM broken_link_reports WHERE catalog_item_id LIKE 'seed-item-%') reports"
```

- 사전 점검 SQL이 비시드 행을 감지하는 것과, 그 상태에서 아래 삭제가 외래 키 오류로 실패하고 **파일 전체가 롤백되어 시드 행이 하나도 지워지지 않는 것**도 같은 임시 로컬 D1에서 확인했다(원격 D1에서는 미확인).
- `change_logs`는 관리 콘솔에서 시드 항목을 수정·게시하면 생긴다(시드가 직접 만들지는 않는다). 0이 아니면 이력을 지울지 사용자가 정한다.
- 실행(순서 중요: 자식 → 부모). `trial_records`를 지우면 해당 해지 사유 응답·알림 슬롯은 `ON DELETE CASCADE`로 함께 지워진다.

```
DELETE FROM featured_events WHERE id LIKE 'seed-event-%';
DELETE FROM trial_records WHERE id LIKE 'seed-trial-%';
DELETE FROM catalog_items WHERE id LIKE 'seed-item-%';
DELETE FROM users WHERE id LIKE 'seed-user-%';
DELETE FROM partners WHERE id LIKE 'seed-partner-%';
```

- 위 5문장을 파일로 저장해 `npx wrangler d1 execute DB --env production --remote --file <파일>`로 실행한다. 정리용 npm 스크립트는 만들지 않았다(코드 변경이라 별도 승인 대상).
- 제거 뒤 `/api/catalog`가 비어 있는지, 실제 사용자 로그인이 정상인지 확인한다.

## 6. 관리자 승격 — [승인] (원격 D1 쓰기, 선택)

먼저 production 사이트에서 카카오 로그인을 한 번 한 뒤 실행한다.

```
npm run seed:admin -- <카카오 회원번호> --remote
```

## 7. Cloudflare Access(선택, 대시보드 작업)

- 가능하면 Zero Trust → Access → Applications에 `subcut.june18806.workers.dev/admin*`, `/api/admin*`를 Self-hosted 앱으로 추가하고 정책(본인 이메일 허용)을 둔다.
- 짧은 시간에 끝나지 않으면 생략한다. **서버의 `requireRole` 검사는 Access 사용 여부와 상관없이 항상 켜져 있다**(`AGENTS.md` §6).

## 8. 배포 후 확인(사용자 실행)

`docs/t33-manual-checklist.md`의 production 항목과 아래를 확인한다. 실제 카카오 메시지 발송은 사용자가 직접 한다.

- 카카오 로그인 → `/api/me` 응답, 로그아웃
- 카탈로그 목록에 시드 서비스 노출, 관리 콘솔(`/admin`) 진입(ADMIN 계정)
- 늦은 등록 체험으로 '나에게 보내기' 알림 수신과 링크 열림(`/trials/{id}`)

## 롤백

- 코드 — **[승인]**(원격 조회·변경 모두): `rollback`의 인자는 Deployment ID가 아니라 **Version ID**다(`wrangler rollback --help`). 이전 버전의 ID는 `npx wrangler versions list --env production`으로 찾고(`deployments list`는 배포 이력), 그 ID로 `npx wrangler rollback <version-id> --env production -m "<사유>"`를 실행한다. 롤백은 Worker 코드만 되돌리며 D1 데이터와 Secrets는 그대로다.
- D1 스키마: 마이그레이션은 되돌리지 않는다. 스키마를 바꾼 배포는 롤백 가능한 방식(추가만)으로 만든다.
- D1 데이터(잘못된 시드·삭제 등) — **[승인]**: `wrangler rollback`으로는 복구되지 않는다. D1 Time Travel로 특정 시각으로 되돌릴 수 있다(`npx wrangler d1 time-travel info subcut-production --env production`으로 가능한 시점을 확인하고 `… restore subcut-production --timestamp <시각>`). 복원은 그 시각 이후의 모든 변경(실사용자 가입·체험 기록 포함)을 되돌리는 파괴적 작업이므로 사용자 판단 없이 실행하지 않는다. `wrangler d1 time-travel restore --help`는 `--timestamp`가 "최근 30일 이내"의 시각을 받는다고 안내한다(요금제별 보존 기간 차이는 미확인).
- 비밀값 — **[승인]**: 노출이 의심되면 값을 새로 만들어 `npx wrangler secret put <이름> --env production`으로 교체한다. PowerShell 5.1에서 파이프하면 BOM이 붙으므로 `progress.md` "작업 방식 메모"의 방법을 따른다. 교체 후 값은 출력하지 않는다.

## 금지

- `wrangler delete`, D1 삭제, 원격 `DELETE`/`DROP`은 요청이 없으면 하지 않는다.
- staging 없이 production만 있으므로, 시험은 로컬(`npm run dev`)에서 먼저 끝낸다.
- 운영 비밀값·데이터를 개발 환경에 복사하지 않는다.
