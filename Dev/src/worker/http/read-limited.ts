/**
 * 요청 본문을 `maxBytes`까지만 읽는다. 넘으면 읽기를 멈추고 스트림을 닫은 뒤 `null`을 돌려준다.
 * `Content-Length`가 없거나 줄여 보내는 요청도 메모리에 `maxBytes + 한 덩어리`까지만 올린다.
 */
export async function readBodyUpTo(request: Request, maxBytes: number): Promise<Uint8Array | null> {
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}
