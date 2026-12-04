import { MutationObserver, QueryClient, QueryObserver, onlineManager } from '@tanstack/react-query';
import { afterEach, describe, expect, it } from 'vitest';
import { ME_QUERY_KEY } from '../../src/web/api/me-key';
import {
  logoutMutationOptions,
  pathAfterLogout,
  resetQueriesAfterLogout,
} from '../../src/web/app/logout';

describe('로그아웃 후 이동할 화면 [T25][SPEC §15]', () => {
  it('본인 기록을 보여 주는 화면에서는 카탈로그 홈으로 옮긴다', () => {
    expect(pathAfterLogout('/me')).toBe('/');
    expect(pathAfterLogout('/trials')).toBe('/');
    expect(pathAfterLogout('/trials/tr_1')).toBe('/');
    expect(pathAfterLogout('/trials/tr_1/refund-template')).toBe('/');
    expect(pathAfterLogout('/bridge/tr_1')).toBe('/');
    expect(pathAfterLogout('/admin')).toBe('/');
    expect(pathAfterLogout('/admin/churn')).toBe('/');
  });

  it('비로그인에도 열린 공개 화면에서는 그대로 둔다', () => {
    expect(pathAfterLogout('/')).toBeNull();
    expect(pathAfterLogout('/catalog/ci_1')).toBeNull();
    expect(pathAfterLogout('/lounge')).toBeNull();
    expect(pathAfterLogout('/student')).toBeNull();
  });

  it('이름만 비슷한 경로는 비공개 화면으로 보지 않는다', () => {
    expect(pathAfterLogout('/trialsx')).toBeNull();
    expect(pathAfterLogout('/media')).toBeNull();
  });
});

describe('로그아웃 후 캐시 정리 [T25][SPEC §15]', () => {
  const me = { id: 'u_1', nickname: '용민' };

  function seededClient() {
    const client = new QueryClient();
    client.setQueryData(ME_QUERY_KEY, me);
    client.setQueryData(['trials', 'list', 'ACTIVE'], [{ id: 'tr_1' }]);
    client.setQueryData(['trials', 'bridge', 'tr_1'], { mode: 'POLL' });
    client.setQueryData(['admin', 'items'], [{ id: 'ci_1' }]);
    client.setQueryData(['alternative-match', 'tr_1'], { id: 'ci_2' });
    client.setQueryData(['catalog'], [{ id: 'ci_1' }]);
    client.setQueryData(['lounge'], [{ id: 'ci_3' }]);
    client.setQueryData(['featured-slots'], [{ id: 'ci_3' }]);
    return client;
  }

  it('이미 화면에 떠 있는 로그인 정보도 바로 비로그인(null)으로 바뀐다 (/lounge 인사 문구)', () => {
    const client = seededClient();
    const observer = new QueryObserver(client, { queryKey: ME_QUERY_KEY, staleTime: Infinity });
    const seen: unknown[] = [];
    const unsubscribe = observer.subscribe((result) => seen.push(result.data));

    resetQueriesAfterLogout(client);

    expect(observer.getCurrentResult().data).toBeNull();
    expect(seen.at(-1)).toBeNull();
    unsubscribe();
  });

  it('내 체험·브릿지·관리·대안 추천 캐시는 지운다', () => {
    const client = seededClient();

    resetQueriesAfterLogout(client);

    expect(client.getQueryData(['trials', 'list', 'ACTIVE'])).toBeUndefined();
    expect(client.getQueryData(['trials', 'bridge', 'tr_1'])).toBeUndefined();
    expect(client.getQueryData(['admin', 'items'])).toBeUndefined();
    expect(client.getQueryData(['alternative-match', 'tr_1'])).toBeUndefined();
  });

  it('누구에게나 같은 공개 카탈로그·라운지 데이터는 남겨 화면이 다시 로딩되지 않게 한다', () => {
    const client = seededClient();

    resetQueriesAfterLogout(client);

    expect(client.getQueryData(['catalog'])).toEqual([{ id: 'ci_1' }]);
    expect(client.getQueryData(['lounge'])).toEqual([{ id: 'ci_3' }]);
    expect(client.getQueryData(['featured-slots'])).toEqual([{ id: 'ci_3' }]);
  });
});

describe('오프라인 로그아웃 [T25]', () => {
  afterEach(() => {
    onlineManager.setOnline(true);
  });

  it('네트워크가 끊겨 있으면 기다리지 않고 바로 실패로 끝나 안내를 띄울 수 있다', async () => {
    onlineManager.setOnline(false);
    const client = new QueryClient();
    const observer = new MutationObserver(
      client,
      logoutMutationOptions({
        request: () => Promise.reject(new TypeError('Failed to fetch')),
        onLoggedOut: () => undefined,
      }),
    );

    await expect(observer.mutate()).rejects.toThrow('Failed to fetch');
    expect(observer.getCurrentResult().isError).toBe(true);
    expect(observer.getCurrentResult().isPaused).toBe(false);
  });
});
