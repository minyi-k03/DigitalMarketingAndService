import { Link } from 'react-router';
import { Stub } from '../ui/Stub';
import ticket from '../ui/ticket.module.css';
import type { CatalogItemPublicView } from './api';
import { categoryLabel, retentionText } from './labels';
import { DifficultyBadge, Logo, won } from './parts';
import styles from './CatalogPage.module.css';

/**
 * 카탈로그·라운지·대학생 혜택이 함께 쓰는 서비스 카드. `onOpen`은 카드를 눌렀을 때(이동 직전) 호출한다.
 * `showEduBenefit`을 켜면(대학생 혜택 탭) 체험 정보 대신 학생 혜택 설명을 보여 준다.
 */
export function CatalogCard({
  item,
  onOpen,
  showEduBenefit = false,
}: {
  item: CatalogItemPublicView;
  onOpen?: () => void;
  showEduBenefit?: boolean;
}) {
  const stopped = item.publicationStatus === 'UNPUBLISHED';
  const benefit = showEduBenefit ? item.eduBenefit : undefined;
  return (
    <Link
      to={`/catalog/${encodeURIComponent(item.id)}`}
      onClick={onOpen}
      // 체험 기간 스텁은 노란색(사용자 결정 2026-12-01). 게시 중단 카드는 비운 채로 둔다
      className={`${ticket.ticket} ${ticket.card} ${ticket.lift} ${
        stopped ? ticket.stopped : ticket.hot
      }`}
    >
      <div className={`${ticket.main} ${styles.cardMain}`}>
        <div className={styles.cardHead}>
          <Logo item={item} muted={stopped} />
          <div className={styles.cardTitle}>
            <p className={styles.name}>
              {item.name}
              {item.kind === 'SPONSORED_TRIAL' ? (
                <span className={`${ticket.tag} ${styles.adTag}`}>광고</span>
              ) : null}
            </p>
            <p className={styles.meta}>
              {categoryLabel(item.serviceCategory)}
              <b>월 {won(item.monthlyPrice)}</b>
            </p>
          </div>
        </div>
        {stopped ? (
          <p className={styles.note}>새로 추적할 수 없어요</p>
        ) : benefit ? (
          <p className={styles.benefit}>{benefit.description}</p>
        ) : (
          <div className={styles.facts}>
            <DifficultyBadge level={item.darkPatternLevel} />
            <span className={styles.note}>{retentionText(item.accessRetentionPolicy).short}</span>
          </div>
        )}
      </div>
      {stopped ? (
        <Stub label="게시 중단" numeral={false} />
      ) : benefit ? (
        <Stub label="학생 혜택" numeral={false} />
      ) : (
        <Stub label={String(item.defaultTrialDays)} unit="일" numeral caption="무료체험" />
      )}
    </Link>
  );
}
