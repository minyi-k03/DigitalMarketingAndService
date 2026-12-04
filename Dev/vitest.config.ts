import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig(async () => {
  const migrations = await readD1Migrations('migrations');

  return {
    plugins: [
      cloudflareTest({
        wrangler: { configPath: './wrangler.jsonc' },
        // 로컬 R2 시뮬레이션(T11). production wrangler 설정에는 R2가 아직 없다
        miniflare: { bindings: { TEST_MIGRATIONS: migrations }, r2Buckets: ['BLOBS'] },
      }),
    ],
    test: {
      setupFiles: ['./tests/support/apply-migrations.ts'],
    },
  };
});
