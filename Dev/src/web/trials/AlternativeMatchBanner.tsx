import { useQueryClient } from '@tanstack/react-query';
import { CatalogCard } from '../catalog/CatalogCard';
import { useAlternativeMatch, useRecordFeaturedEvent } from '../lounge/api';
import buttons from '../ui/buttons.module.css';
import styles from './AlternativeMatchBanner.module.css';
import { dismissAlternativeMatch, shouldRequestAlternativeMatch } from './alternative-match';
import type { TrialRecordView } from './api';

/**
 * 해지 확정 직후 같은 분야의 제휴 체험을 한 번 소개하는 작은 배너 (SPEC §11, 스토리 33, T62).
 * 서버가 대상 여부·7일 1회를 판정하므로 후보가 없으면 아무것도 그리지 않는다. 카카오톡으로는 보내지 않는다.
 * 닫으면 결과 캐시를 비워 같은 화면으로 돌아와도 다시 보이지 않는다.
 */
export function AlternativeMatchBanner({ record }: { record: TrialRecordView }) {
  const queryClient = useQueryClient();
  const eligible = shouldRequestAlternativeMatch(record, new Date());
  const match = useAlternativeMatch(record.id, eligible);
  const { mutate } = useRecordFeaturedEvent();
  const item = match.data;

  if (!eligible || item === null || item === undefined) return null;

  return (
    <section className={styles.banner} aria-label="같은 분야의 제휴 체험 소개">
      <header className={styles.head}>
        <div>
          <h2 className={styles.title}>이런 체험은 어때요?</h2>
          <p className={styles.sub}>같은 분야의 제휴 체험이에요. 등록하면 똑같이 챙겨드려요.</p>
        </div>
        <button
          type="button"
          className={`${buttons.link} ${styles.close}`}
          onClick={() => dismissAlternativeMatch(queryClient, record.id)}
        >
          닫기
        </button>
      </header>
      <CatalogCard
        item={item}
        onOpen={() =>
          mutate({
            catalogItemId: item.id,
            placement: 'ALTERNATIVE_MATCH_BANNER',
            type: 'CLICK',
          })
        }
      />
    </section>
  );
}
