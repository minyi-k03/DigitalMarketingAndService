import type { BlobStore, StoredBlob } from '../../src/worker/ports/blob-store';

/** 메모리에 저장하는 BlobStore 테스트 더블. 저장된 키 목록을 `keys()`로 볼 수 있다 */
export class FakeBlobStore implements BlobStore {
  private readonly blobs = new Map<string, { bytes: ArrayBuffer; contentType: string }>();

  async put(key: string, bytes: ArrayBuffer, contentType: string): Promise<void> {
    this.blobs.set(key, { bytes, contentType });
  }

  async get(key: string): Promise<StoredBlob | null> {
    const blob = this.blobs.get(key);
    return blob ? { body: blob.bytes, contentType: blob.contentType } : null;
  }

  async delete(key: string): Promise<void> {
    this.blobs.delete(key);
  }

  keys(): string[] {
    return [...this.blobs.keys()];
  }
}
