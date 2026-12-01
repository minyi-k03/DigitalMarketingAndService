import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ApiRequestError } from '../api/client';
import { trialStub } from '../trials/stub';
import buttons from '../ui/buttons.module.css';
import { shortDate } from '../ui/date-label';
import { ErrorNotice } from '../ui/ErrorNotice';
import { Stub } from '../ui/Stub';
import { ticketToneClass } from '../ui/ticket-tone';
import ticket from '../ui/ticket.module.css';
import { useCatalogItem, type CatalogItemPublicView, type TrialRecordView } from './api';
import { canStartTracking, categoryLabel, escapePatternText, retentionText } from './labels';
import { DifficultyBadge, Logo, won } from './parts';
import { TrackingPanel } from './TrackingPanel';
import styles from './CatalogDetail.module.css';

type Outcome =
  | { kind: 'registered'; record: TrialRecordView }
  | { kind: 'duplicate'; existingTrialRecordId: string | undefined }
  | null;

export function CatalogDetail() {
  const { catalogItemId = '' } = useParams();
  const query = useCatalogItem(catalogItemId);

  if (query.isPending) {
    return (
      <div className={styles.page}>
        <div className={styles.skeleton} aria-busy="true" aria-label="불러오는 중" />
      </div>
    );
  }
  if (query.isError) {
    const notFound =
      query.error instanceof ApiRequestError && query.error.problem.code === 'NOT_FOUND';
    return (
      <div className={styles.page}>
        <BackLink />
        {notFound ? (
          <ErrorNotice
            title="찾는 서비스가 없어요"
            detail="주소가 바뀌었거나 목록에서 빠진 서비스예요. 목록에서 다시 찾아보세요."
          />
        ) : (
          <ErrorNotice
            title="서비스 정보를 불러오지 못했어요"
            detail="네트워크 상태를 확인한 뒤 다시 시도해 주세요."
            onRetry={() => void query.refetch()}
          />
        )}
      </div>
    );
  }
  // 서비스가 바뀌면 이전 서비스의 등록 결과·시트 상태가 남지 않도록 새로 그린다
  return <DetailBody key={query.data.id} item={query.data} />;
}

function BackLink() {
  return (
    <Link to="/" className={styles.back}>
      ← 목록으로
    </Link>
  );
}

function DetailBody({ item }: { item: CatalogItemPublicView }) {
  const [outcome, setOutcome] = useState<Outcome>(null);
  const retention = retentionText(item.accessRetentionPolicy);
  const stopped = !canStartTracking(item);

  return (
    <div className={styles.page}>
      <BackLink />
      {stopped ? (
        <p className={styles.callout} role="status">
          게시가 중단된 서비스예요. 정보는 볼 수 있지만 새로 추적할 수 없어요.
        </p>
      ) : null}
      <OutcomeBanner outcome={outcome} />

      {/* 모바일에서는 이름 → 등록 패널 → 정보 순서로 읽힌다. PC에서는 등록 패널이 오른쪽에 붙는다 */}
      <div className={styles.layout}>
        <header className={styles.head}>
          <Logo item={item} size="lg" />
          <div className={styles.headText}>
            <h1 className={styles.title}>{item.name}</h1>
            <p className={styles.meta}>
              <span>{categoryLabel(item.serviceCategory)}</span>
              <b>월 {won(item.monthlyPrice)}</b>
              <span>기본 무료체험 {item.defaultTrialDays}일</span>
            </p>
          </div>
        </header>

        <aside className={styles.aside} aria-label="체험 추적">
          <TrackingPanel
            item={item}
            onRegistered={(record) => {
              setOutcome({ kind: 'registered', record });
              window.scrollTo({ top: 0 });
            }}
            onDuplicate={(existingTrialRecordId) => {
              setOutcome({ kind: 'duplicate', existingTrialRecordId });
              window.scrollTo({ top: 0 });
            }}
          />
        </aside>

        <div className={styles.sheet}>
          <section className={styles.section} aria-labelledby="sec-difficulty">
            <h2 id="sec-difficulty" className={styles.sectionTitle}>
              해지 난이도
            </h2>
            <DifficultyBadge level={item.darkPatternLevel} />
            <p>{escapePatternText(item)}</p>
          </section>

          <section className={styles.section} aria-labelledby="sec-retention">
            <h2 id="sec-retention" className={styles.sectionTitle}>
              해지하면 어떻게 되나요
            </h2>
            <p className={styles.strong}>{retention.headline}</p>
            <p className={styles.muted}>{retention.advice}</p>
          </section>

          <section className={styles.section} aria-labelledby="sec-guide">
            <div className={styles.sectionHead}>
              <h2 id="sec-guide" className={styles.sectionTitle}>
                해지 방법
              </h2>
              <span className={styles.verified}>{shortDate(item.lastVerifiedAt)} 확인</span>
            </div>
            <ol className={styles.steps}>
              {item.escapeGuideSteps.map((step, index) => (
                <li key={`${index}-${step}`}>
                  <span className={styles.stepNo} aria-hidden="true">
                    {index + 1}
                  </span>
                  <p>{step}</p>
                </li>
              ))}
            </ol>
            <p className={styles.muted}>해지 링크는 추적을 시작한 뒤 해지 화면에서 열려요.</p>
          </section>

          {item.backupChecklist && item.backupChecklist.length > 0 ? (
            <section className={styles.section} aria-labelledby="sec-backup">
              <h2 id="sec-backup" className={styles.sectionTitle}>
                해지 전에 백업하세요
              </h2>
              <ul className={styles.checks}>
                {item.backupChecklist.map((entry) => (
                  <li key={entry}>{entry}</li>
                ))}
              </ul>
            </section>
          ) : null}

          {item.eduBenefit ? (
            <section className={styles.section} aria-labelledby="sec-edu">
              <h2 id="sec-edu" className={styles.sectionTitle}>
                학생 혜택
              </h2>
              <p>{item.eduBenefit.description}</p>
              <a href={item.eduBenefit.url} target="_blank" rel="noopener noreferrer">
                혜택 자세히 보기
              </a>
            </section>
          ) : null}

          {item.isGlobalTimeZoneBufferRequired ? (
            <section className={styles.section}>
              <p className={styles.muted}>
                해외 결제 서비스라 결제 예정일보다 하루 일찍 알려드려요.
              </p>
            </section>
          ) : null}

          <section className={styles.section}>
            <p className={styles.muted}>
              고객센터 {item.supportContact.email ? <span>{item.supportContact.email}</span> : null}
              {item.supportContact.email && item.supportContact.url ? ', ' : null}
              {item.supportContact.url ? (
                <a href={item.supportContact.url} target="_blank" rel="noopener noreferrer">
                  고객센터 페이지
                </a>
              ) : null}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function OutcomeBanner({ outcome }: { outcome: Outcome }) {
  if (!outcome) return null;
  if (outcome.kind === 'duplicate') {
    return (
      <div className={styles.notice} role="status">
        <p className={styles.noticeTitle}>이미 추적 중인 서비스예요</p>
        <p className={styles.muted}>같은 서비스는 한 번만 추적할 수 있어요.</p>
        <div className={styles.noticeActions}>
          <Link to="/trials" className={buttons.secondary}>
            내 체험에서 보기
          </Link>
        </div>
      </div>
    );
  }
  // 추적을 시작하면 노란 티켓이 한 장 발권된다 (DESIGN-ticket §9).
  // 글로벌 항목의 마지막 하루처럼 결제가 걸린 날이면 마커 대신 경보로 표시한다 (§2)
  const { record } = outcome;
  const stub = trialStub(record);
  const tone = stub.tone === 'alarm' ? 'alarm' : 'hot';
  return (
    <div role="status">
      <div
        className={`${ticket.ticket} ${ticket.list} ${ticketToneClass(tone)} ${styles.issuedTicket}`}
      >
        <div className={ticket.main}>
          <p className={styles.noticeTitle}>추적을 시작했어요</p>
          <dl className={ticket.dates}>
            <div>
              <dt>시작</dt>
              <dd>{shortDate(record.startDate)}</dd>
            </div>
            <div className={ticket.safe}>
              <dt>안전 만료</dt>
              <dd>{shortDate(record.safeEndDate)}</dd>
            </div>
            <div className={ticket.bill}>
              <dt>결제 예정</dt>
              <dd>{shortDate(record.billingDate)}</dd>
            </div>
          </dl>
          <div className={styles.noticeActions}>
            <Link to="/trials" className={buttons.primary}>
              내 체험 보기
            </Link>
            <Link to="/" className={buttons.link}>
              계속 둘러보기
            </Link>
          </div>
        </div>
        <Stub label={stub.label} numeral={stub.numeral} caption={stub.caption} />
      </div>
    </div>
  );
}
