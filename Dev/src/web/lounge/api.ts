import { useMutation, useQuery } from '@tanstack/react-query';
import { apiFetch } from '../api/client';
import type { CatalogItemPublicView } from '../catalog/api';
import type { FeaturedEventInput } from './featured-events';

async function fetchItems(path: string) {
  const body = await apiFetch<{ items: CatalogItemPublicView[] }>(path, {
    redirectOnUnauthorized: false,
  });
  return body.items;
}

/** 제휴 체험 라운지: 게시 중인 제휴 체험을 최근 게시 순으로 (공개 API) */
export function useLounge() {
  return useQuery({ queryKey: ['lounge'], queryFn: () => fetchItems('/api/lounge') });
}

/** 피처드 슬롯: 운영자가 지정한 순서, 최대 3개 (공개 API) */
export function useFeaturedSlots() {
  return useQuery({
    queryKey: ['featured-slots'],
    queryFn: () => fetchItems('/api/featured-slots'),
  });
}

/**
 * 노출·클릭 기록. 통계용이므로 실패해도 화면에는 알리지 않는다.
 * 세션이 없으면 401이 나지만 로그인 화면으로 보내지 않는다.
 */
export function useRecordFeaturedEvent() {
  return useMutation({
    mutationFn: (event: FeaturedEventInput) =>
      apiFetch<{ recorded: boolean }>('/api/featured-events', {
        method: 'POST',
        body: event,
        redirectOnUnauthorized: false,
      }),
  });
}
