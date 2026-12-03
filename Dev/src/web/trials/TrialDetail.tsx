import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { todayKst } from '../../shared/kst-date';
import { ApiRequestError } from '../api/client';
import { Badge, Logo } from '../catalog/parts';
import buttons from '../ui/buttons.module.css';
import { shortDate } from '../ui/date-label';
import { won } from '../ui/money';
import { ErrorNotice } from '../ui/ErrorNotice';
import skeleton from '../ui/skeleton.module.css';
import { Stub } from '../ui/Stub';
import { ticketToneClass } from '../ui/ticket-tone';
import ticket from '../ui/ticket.module.css';
import { canEdit } from './actions';
import { AlternativeMatchBanner } from './AlternativeMatchBanner';
import { useTrial, type TrialRecordView } from './api';
import { EditDatesSheet } from './EditDatesSheet';
import { statusBadge } from './labels';
import { railMarks } from './rail';
import { trialStub } from './stub';
import { TrialActions } from './TrialActions';
import styles from './TrialDetail.module.css';

function BackLink() {
  return (
    <Link to="/trials" className={styles.back}>
      ← 내 체험
    </Link>
  );
}

export function TrialDetail() {
  const { trialRecordId = '' } = useParams();
  const query = useTrial(trialRecordId);

  if (query.isPending) {
    return (
      <div className={styles.page}>
        <div
          className={`${skeleton.block} ${styles.skeleton}`}
          aria-busy="true"
          aria-label="불러오는 중"
        />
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
            title="체험을 찾을 수 없어요"
            detail="이미 삭제됐거나 주소가 바뀌었어요. 내 체험 목록에서 다시 확인해 주세요."
          />
        ) : (
          <ErrorNotice
            title="체험 정보를 불러오지 못했어요"
            detail="네트워크 상태를 확인한 뒤 다시 시도해 주세요."
            onRetry={() => void query.refetch()}
          />
        )}
      </div>
    );
  }
  // 다른 체험으로 바뀌면 이전 체험의 수정 시트 상태가 남지 않도록 새로 그린다
  return <DetailBody key={query.data.id} record={query.data} />;
}

function DetailBody({ record }: { record: TrialRecordView }) {
  const [editing, setEditing] = useState(false);
  const stub = trialStub(record);
  const badge = statusBadge(record.status);
  const ended = stub.tone === 'quiet';
  const logo = {
    name: record.catalogItemName,
    ...(record.catalogItemLogoUrl !== undefined && { logoUrl: record.catalogItemLogoUrl }),
  };

  return (
    <div className={styles.page}>
      <BackLink />

      {record.status === 'MISSED_BILLED' ? (
        <p className={styles.callout}>
          결제 예정일이 지났어요. 실제로 결제가 됐는지 알려 주면 그에 맞는 안내를 드려요.
        </p>
      ) : null}

      <section
        className={`${ticket.ticket} ${ticket.detail} ${ticketToneClass(stub.tone)}`}
        aria-label="체험 요약"
      >
        <div className={`${ticket.main} ${styles.main}`}>
          <header className={styles.head}>
            <Logo item={logo} size="lg" />
            <div className={styles.headText}>
              <h1 className={styles.name}>{record.catalogItemName}</h1>
              <Badge tone={badge.tone}>{badge.text}</Badge>
            </div>
          </header>
          {ended ? null : <Rail record={record} />}
          <dl className={`${ticket.dates} ${styles.dates}`}>
            <div>
              <dt>시작</dt>
              <dd>{shortDate(record.startDate)}</dd>
            </div>
            <div className={ended ? undefined : ticket.safe}>
              <dt>안전 만료</dt>
              <dd>{shortDate(record.safeEndDate)}</dd>
            </div>
            <div className={ended ? undefined : ticket.bill}>
              <dt>결제 예정</dt>
              <dd>{shortDate(record.billingDate)}</dd>
            </div>
          </dl>
        </div>
        <Stub label={stub.label} numeral={stub.numeral} caption={stub.caption} />
      </section>

      <TrialActions
        record={record}
        allowDirectCancel
        trailing={
          canEdit(record.status) ? (
            <button type="button" className={buttons.link} onClick={() => setEditing(true)}>
              날짜 수정
            </button>
          ) : null
        }
      />

      <AlternativeMatchBanner record={record} />

      <dl className={styles.facts}>
        <div>
          <dt>체험 일수</dt>
          <dd>{record.trialDays}일</dd>
        </div>
        <div>
          <dt>안전 만료일</dt>
          <dd>
            {record.safeEndDate}
            {record.bufferApplied ? (
              <span className={styles.hint}>해외 결제라 결제 예정일보다 하루 앞서요</span>
            ) : null}
          </dd>
        </div>
        <div>
          <dt>결제 예정일</dt>
          <dd>{record.billingDate}</dd>
        </div>
        {record.savedAmount !== null ? (
          <div>
            <dt>지킨 금액</dt>
            <dd>{won(record.savedAmount)}</dd>
          </div>
        ) : null}
      </dl>

      {editing ? <EditDatesSheet record={record} onClose={() => setEditing(false)} /> : null}
    </div>
  );
}

/** 시작일부터 결제 예정일까지, 오늘이 어디쯤인지. 화면에 들어올 때 한 번 채워진다 */
function Rail({ record }: { record: TrialRecordView }) {
  const today = todayKst({ now: () => new Date() });
  const { todayPct, safePct } = railMarks({ ...record, today });
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setFilled(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div className={`${styles.rail} ${filled ? styles.railOn : ''}`} aria-hidden="true">
      {/* 양 끝에서 글자가 레일 밖으로 나가지 않게 16px 안쪽으로 묶는다 */}
      <span
        className={styles.today}
        style={{ left: `clamp(16px, ${todayPct}%, calc(100% - 16px))` }}
      >
        오늘
      </span>
      <div className={styles.track}>
        <span className={styles.warn} style={{ left: `${safePct}%`, width: `${100 - safePct}%` }} />
        <span className={styles.fill} style={{ width: filled ? `${todayPct}%` : 0 }} />
      </div>
      <span className={styles.billMark} />
    </div>
  );
}
