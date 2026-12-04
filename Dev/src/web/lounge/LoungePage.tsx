import { useEffect, useRef } from 'react';
import { useMe } from '../api/me';
import type { CatalogItemPublicView } from '../catalog/api';
import { CatalogCard } from '../catalog/CatalogCard';
import catalogStyles from '../catalog/CatalogPage.module.css';
import { ErrorNotice } from '../ui/ErrorNotice';
import { suggestionTitle, SPONSORED_NOTICE } from './greeting';
import { useFeaturedSlots, useLounge, useRecordFeaturedEvent } from './api';
import { impressionKey, pendingImpressions, type FeaturedPlacement } from './featured-events';
import styles from './LoungePage.module.css';

export function LoungePage() {
  const me = useMe();
  const lounge = useLounge();
  const slots = useFeaturedSlots();
  const { mutate } = useRecordFeaturedEvent();
  const sent = useRef(new Set<string>());
  const loggedIn = Boolean(me.data);

  // 화면에 나온 항목의 노출을 기록한다(로그인 상태만). 같은 화면에서는 (위치, 항목)마다 한 번만 보낸다
  const slotKey = slots.data?.map((item) => item.id).join(',') ?? '';
  const loungeKey = lounge.data?.map((item) => item.id).join(',') ?? '';
  useEffect(() => {
    if (!loggedIn) return;
    const split = (key: string) => (key === '' ? [] : key.split(','));
    const events = pendingImpressions(
      [
        { placement: 'FEATURED_SLOT', ids: split(slotKey) },
        { placement: 'LOUNGE', ids: split(loungeKey) },
      ],
      sent.current,
    );
    for (const event of events) {
      sent.current.add(impressionKey(event));
      mutate(event);
    }
  }, [loggedIn, slotKey, loungeKey, mutate]);

  const onOpen = (item: CatalogItemPublicView, placement: FeaturedPlacement) => () => {
    if (loggedIn) mutate({ catalogItemId: item.id, placement, type: 'CLICK' });
  };

  return (
    <div className={catalogStyles.page}>
      <h1 className={catalogStyles.heading}>제휴 체험 라운지</h1>
      <p className={styles.greeting}>{suggestionTitle(me.data?.nickname)}</p>
      <p className={styles.lead}>
        {SPONSORED_NOTICE} 등록하면 안전 만료일까지 챙겨드려요.
      </p>

      {lounge.isPending || slots.isPending ? (
        <ul className={catalogStyles.grid} aria-label="불러오는 중" aria-busy="true">
          {[0, 1].map((i) => (
            <li key={i} className={catalogStyles.skeleton} />
          ))}
        </ul>
      ) : lounge.isError || slots.isError ? (
        <ErrorNotice
          title="라운지를 불러오지 못했어요"
          detail="네트워크 상태를 확인한 뒤 다시 시도해 주세요."
          onRetry={() => {
            void lounge.refetch();
            void slots.refetch();
          }}
        />
      ) : (
        <>
          {slots.data.length > 0 ? (
            <section className={styles.section} aria-labelledby="featured-heading">
              <h2 id="featured-heading" className={styles.sectionTitle}>
                지금 소개하는 체험
              </h2>
              <ul className={catalogStyles.grid}>
                {slots.data.map((item) => (
                  <li key={item.id}>
                    <CatalogCard item={item} onOpen={onOpen(item, 'FEATURED_SLOT')} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className={styles.section} aria-labelledby="lounge-heading">
            <h2 id="lounge-heading" className={styles.sectionTitle}>
              전체 제휴 체험
            </h2>
            {lounge.data.length === 0 ? (
              <p className={catalogStyles.empty}>
                아직 소개 중인 제휴 체험이 없어요. 카탈로그에서 다른 서비스를 둘러보세요.
              </p>
            ) : (
              <ul className={catalogStyles.grid}>
                {lounge.data.map((item) => (
                  <li key={item.id}>
                    <CatalogCard item={item} onOpen={onOpen(item, 'LOUNGE')} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
