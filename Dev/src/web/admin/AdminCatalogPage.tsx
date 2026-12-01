import { Link, useLocation } from 'react-router';
import { categoryLabel } from '../catalog/labels';
import { Logo, won } from '../catalog/parts';
import buttons from '../ui/buttons.module.css';
import skeleton from '../ui/skeleton.module.css';
import { useAdminItems, usePartners } from './api';
import styles from './admin.module.css';
import { LoadErrorNotice } from './LoadErrorNotice';
import {
  countAwaitingReview,
  filterByPublication,
  publicationLabel,
  type PublicationFilter,
  type PublicationStatus,
} from './publication';

const STATUS_CLASS: Record<PublicationStatus, string> = {
  PUBLISHED: styles.statusPublished!,
  SUBMITTED: styles.statusSubmitted!,
  UNPUBLISHED: styles.statusUnpublished!,
  REJECTED: '',
};

/** `?status=PUBLISHED|SUBMITTED|UNPUBLISHED`이면 해당 상태만, 그 밖에는 전체 */
function parseFilter(search: string): PublicationFilter {
  const status = new URLSearchParams(search).get('status');
  if (status === 'PUBLISHED' || status === 'SUBMITTED' || status === 'UNPUBLISHED') {
    return status;
  }
  return 'ALL';
}

const FILTERS: { filter: PublicationFilter; label: string; search: string }[] = [
  { filter: 'ALL', label: '전체', search: '' },
  { filter: 'PUBLISHED', label: '게시 중', search: '?status=PUBLISHED' },
  { filter: 'SUBMITTED', label: '검수 대기', search: '?status=SUBMITTED' },
  { filter: 'UNPUBLISHED', label: '게시 중단', search: '?status=UNPUBLISHED' },
];

/** 관리용 카탈로그 목록 (모든 게시 상태, S35·S38·S47). 와이어프레임 #6 데이터 테이블 레이아웃 */
export function AdminCatalogPage() {
  const { search } = useLocation();
  const filter = parseFilter(search);
  const query = useAdminItems();
  const partners = usePartners();

  const awaiting = query.data ? countAwaitingReview(query.data) : 0;
  const visible = query.data ? filterByPublication(query.data, filter) : [];
  const partnerName = (id: string | undefined) =>
    id === undefined ? undefined : partners.data?.find((p) => p.id === id)?.companyName;

  return (
    <>
      <nav className={styles.filters} aria-label="게시 상태">
        {FILTERS.map((entry) => (
          <Link
            key={entry.filter}
            replace
            to={{ search: entry.search }}
            className={styles.filter}
            aria-current={filter === entry.filter ? 'page' : undefined}
          >
            {entry.label}
            {entry.filter === 'SUBMITTED' && query.data ? (
              <span className={awaiting > 0 ? styles.countAlert : styles.count}>{awaiting}</span>
            ) : null}
          </Link>
        ))}
      </nav>

      {query.isPending ? (
        <div className={styles.list} aria-busy="true" aria-label="불러오는 중">
          <div className={`${skeleton.block} ${styles.skeleton}`} />
          <div className={`${skeleton.block} ${styles.skeleton}`} />
        </div>
      ) : query.isError ? (
        <LoadErrorNotice
          error={query.error}
          fallback={{
            title: '서비스 목록을 불러오지 못했어요',
            detail: '네트워크 상태를 확인한 뒤 다시 시도해 주세요.',
          }}
          onRetry={() => void query.refetch()}
        />
      ) : visible.length === 0 ? (
        <div className={styles.empty}>
          {filter === 'SUBMITTED' ? (
            <>
              <p className={styles.sectionTitle}>검수를 기다리는 제출이 없어요</p>
              <p className={styles.lead}>파트너 체험을 제출하면 여기에 나타나요.</p>
            </>
          ) : filter === 'ALL' ? (
            <>
              <p className={styles.sectionTitle}>아직 등록한 서비스가 없어요</p>
              <p className={styles.lead}>직접 해지 경로를 확인한 서비스부터 등록해 주세요.</p>
            </>
          ) : (
            <p className={styles.sectionTitle}>해당 상태의 서비스가 없어요</p>
          )}
        </div>
      ) : (
        <div className={styles.tableCard}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">서비스명</th>
                <th scope="col">유형</th>
                <th scope="col">상태</th>
                <th scope="col">검수일</th>
                <th scope="col">관리</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((item) => {
                const owner = partnerName(item.ownerPartnerId);
                const logo = {
                  name: item.name,
                  ...(item.logoUrl !== undefined && { logoUrl: item.logoUrl }),
                };
                const editTo = `/admin/catalog/${encodeURIComponent(item.id)}`;
                return (
                  <tr key={item.id}>
                    <td data-label="서비스명">
                      <Link to={editTo} className={styles.cellService}>
                        <Logo item={logo} />
                        <span className={styles.rowMain}>
                          <span className={styles.rowName}>{item.name}</span>
                          <span className={styles.meta}>
                            <span>월 {won(item.monthlyPrice)}</span>
                            <span>체험 {item.defaultTrialDays}일</span>
                            {owner ? <span>{owner}</span> : null}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td data-label="유형">
                      <span className={styles.kindChip}>
                        {item.kind === 'SPONSORED_TRIAL'
                          ? '파트너 체험'
                          : categoryLabel(item.serviceCategory)}
                      </span>
                    </td>
                    <td data-label="상태">
                      <span className={`${styles.status} ${STATUS_CLASS[item.publicationStatus]}`}>
                        {publicationLabel(item.publicationStatus)}
                      </span>
                    </td>
                    <td data-label="검수일" className={styles.dateCell}>
                      {item.lastVerifiedAt}
                    </td>
                    <td data-label="관리" className={styles.actionCell}>
                      <Link to={editTo} className={buttons.utility}>
                        수정
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
