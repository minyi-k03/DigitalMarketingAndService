/**
 * 파일(로고 등)을 저장하는 곳. 운영에서는 R2, 테스트에서는 메모리 구현으로 바꾼다 (SPEC §2 로고는 구독컷 저장소).
 */
export interface StoredBlob {
  body: ReadableStream | ArrayBuffer;
  contentType: string;
}

export interface BlobStore {
  put(key: string, bytes: ArrayBuffer, contentType: string): Promise<void>;
  /** 없으면 `null` */
  get(key: string): Promise<StoredBlob | null>;
  /** 없는 키를 지워도 오류가 아니다 */
  delete(key: string): Promise<void>;
}
