/**
 * 경량 클라이언트 관측성 헬퍼: 비차단 실패(프리페치 등)를 일관된 형식으로 기록하고
 * 일시적 네트워크 오류에 대해 제한적 재시도를 제공한다.
 */
export function reportClientError(scope: string, error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  console.warn(`[totw] ${scope}: ${message}`);
  return message;
}

export interface RetryOptions {
  /** 초기 실패 이후 추가 시도 횟수 (기본 1) */
  retries?: number;
  /** 재시도 전 대기 시간 (기본 1200ms) */
  delayMs?: number;
}

export async function retryAsync<T>(task: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const retries = options.retries ?? 1;
  const delayMs = options.delayMs ?? 1200;
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await task();
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise<void>((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }
  throw lastError;
}
