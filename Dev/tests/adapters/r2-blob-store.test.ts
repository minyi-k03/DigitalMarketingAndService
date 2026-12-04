import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { R2BlobStore } from '../../src/worker/adapters/r2-blob-store';

const BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);

describe('R2 BlobStore 어댑터 [T11]', () => {
  it('저장한 파일을 같은 내용과 Content-Type으로 돌려준다', async () => {
    const store = new R2BlobStore(env.BLOBS);
    const key = `logos/item-1/${crypto.randomUUID()}.png`;

    await store.put(key, BYTES.buffer.slice(0), 'image/png');
    const blob = await store.get(key);

    expect(blob?.contentType).toBe('image/png');
    const body = blob!.body;
    const read =
      body instanceof ArrayBuffer ? body : await new Response(body as ReadableStream).arrayBuffer();
    expect(new Uint8Array(read)).toEqual(BYTES);
  });

  it('없는 키는 null이고, 지운 파일은 더 이상 읽히지 않으며 없는 키를 지워도 오류가 아니다', async () => {
    const store = new R2BlobStore(env.BLOBS);
    const key = `logos/item-1/${crypto.randomUUID()}.png`;

    expect(await store.get(key)).toBeNull();
    await store.put(key, BYTES.buffer.slice(0), 'image/png');
    await store.delete(key);

    expect(await store.get(key)).toBeNull();
    await expect(store.delete(key)).resolves.toBeUndefined();
  });
});
