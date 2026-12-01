import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Badge } from '../catalog/parts';
import buttons from '../ui/buttons.module.css';
import { shortDate } from '../ui/date-label';
import { Stub } from '../ui/Stub';
import { ticketToneClass } from '../ui/ticket-tone';
import ticket from '../ui/ticket.module.css';
import { canEdit } from './actions';
import { TrialActions } from './TrialActions';
import type { TrialRecordView } from './api';
import { EditDatesSheet } from './EditDatesSheet';
import { statusBadge } from './labels';
import { trialStub } from './stub';
import styles from './TrialCard.module.css';

/** 새 탭 열기·수정 키 없이 그냥 누른 클릭인가 */
function isPlainClick(e: MouseEvent<HTMLAnchorElement>): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

export function TrialCard({ record, index = 0 }: { record: TrialRecordView; index?: number }) {
  const [editing, setEditing] = useState(false);
  const [torn, setTorn] = useState(false);
  const navigate = useNavigate();
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const stub = trialStub(record);
  const badge = statusBadge(record.status);
  const ended = stub.tone === 'quiet';
  const detailPath = `/trials/${encodeURIComponent(record.id)}`;

  /** 해지하러 가기: 스텁이 찢겨 떨어진 뒤 해지 브릿지로 간다 (DESIGN-ticket §9) */
  function tearThenGo(e: MouseEvent<HTMLAnchorElement>, to: string) {
    // 찢는 중에 다시 누르면 이미 잡힌 이동만 기다린다. 두 번 이동하면 기록이 두 번 쌓인다
    if (timer.current !== undefined) {
      e.preventDefault();
      return;
    }
    if (!isPlainClick(e) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault();
    setTorn(true);
    timer.current = window.setTimeout(() => navigate(to), 380);
  }

  return (
    <li
      className={`${ticket.ticket} ${ticket.list} ${ticketToneClass(stub.tone)} ${
        torn ? ticket.torn : ''
      }`}
    >
      <div className={ticket.main}>
        <div className={styles.titleRow}>
          <Link to={detailPath} className={styles.name}>
            {record.catalogItemName}
          </Link>
          {record.status !== 'TRACKING' ? <Badge tone={badge.tone}>{badge.text}</Badge> : null}
        </div>
        <dl className={ticket.dates}>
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
        <TrialActions
          record={record}
          layout="card"
          emphasize={stub.tone === 'hot' || stub.tone === 'alarm'}
          onBridgeClick={tearThenGo}
          trailing={
            canEdit(record.status) ? (
              <button type="button" className={buttons.link} onClick={() => setEditing(true)}>
                날짜 수정
              </button>
            ) : null
          }
        />
      </div>
      <Stub
        label={stub.label}
        numeral={stub.numeral}
        caption={stub.caption}
        rollIn
        rollDelay={index * 90}
      />
      {editing ? <EditDatesSheet record={record} onClose={() => setEditing(false)} /> : null}
    </li>
  );
}
