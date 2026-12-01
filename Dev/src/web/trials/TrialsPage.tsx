import { Link, useLocation } from 'react-router';
import { ErrorNotice } from '../ui/ErrorNotice';
import { RollNumber } from '../ui/RollNumber';
import skeleton from '../ui/skeleton.module.css';
import buttons from '../ui/buttons.module.css';
import { useTrials } from './api';
import { parseTab, tabSearch, type TrialsTab } from './tab';
import { TrialCard } from './TrialCard';
import styles from './TrialsPage.module.css';

const TABS: { tab: TrialsTab; label: string }[] = [
  { tab: 'ACTIVE', label: '진행 중' },
  { tab: 'PAST', label: '지난 체험' },
];

const amount = (n: number) => n.toLocaleString('ko-KR');

export function TrialsPage() {
  const { search } = useLocation();
  const tab = parseTab(search);
  const query = useTrials(tab);

  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>내 체험</h1>

      {query.data ? (
        <section className={styles.summary} aria-label="요약">
          <p>
            <b className={styles.figure}>
              <RollNumber value={query.data.savedAmountTotal} format={amount} />
            </b>
            <span className={styles.figureLabel}>원 지켰어요</span>
          </p>
          <p>
            <b className={styles.figure}>{query.data.activeCount}</b>
            <span className={styles.figureLabel}>건 진행 중</span>
          </p>
        </section>
      ) : null}

      <nav className={styles.tabs} aria-label="체험 구분">
        {TABS.map((item) => (
          <Link
            key={item.tab}
            replace
            to={{ search: tabSearch(item.tab) }}
            className={styles.tab}
            aria-current={item.tab === tab ? 'page' : undefined}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {query.isPending ? (
        <div className={styles.list} aria-busy="true" aria-label="불러오는 중">
          <div className={`${skeleton.block} ${styles.skeletonCard}`} />
          <div className={`${skeleton.block} ${styles.skeletonCard}`} />
        </div>
      ) : query.isError ? (
        <ErrorNotice
          title="내 체험을 불러오지 못했어요"
          detail="네트워크 상태를 확인한 뒤 다시 시도해 주세요."
          onRetry={() => void query.refetch()}
        />
      ) : query.data.items.length === 0 ? (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>
            {tab === 'ACTIVE' ? '추적 중인 체험이 없어요' : '아직 끝난 체험이 없어요'}
          </p>
          {tab === 'ACTIVE' ? (
            <>
              <p className={styles.emptyDetail}>
                무료체험을 시작했다면 서비스를 골라 추적을 시작해 보세요.
              </p>
              <Link to="/" className={buttons.primary}>
                서비스 둘러보기
              </Link>
            </>
          ) : null}
        </div>
      ) : (
        <ul className={styles.list}>
          {query.data.items.map((record, index) => (
            <TrialCard key={record.id} record={record} index={index} />
          ))}
        </ul>
      )}
    </div>
  );
}
