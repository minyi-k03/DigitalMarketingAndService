import { useState } from 'react';
import { Link } from 'react-router';
import { Badge, Logo } from '../catalog/parts';
import buttons from '../ui/buttons.module.css';
import { canEdit } from './actions';
import { TrialActions } from './TrialActions';
import type { TrialRecordView } from './api';
import { dDayUrgency } from './dday';
import { EditDatesSheet } from './EditDatesSheet';
import { statusBadge } from './labels';
import { summaryLine } from './summary';
import styles from './TrialCard.module.css';

export function TrialCard({ record }: { record: TrialRecordView }) {
  const [editing, setEditing] = useState(false);
  const badge = statusBadge(record.status);
  const urgency = dDayUrgency(record.dDayLabel);
  const logo = {
    name: record.catalogItemName,
    ...(record.catalogItemLogoUrl !== undefined && { logoUrl: record.catalogItemLogoUrl }),
  };

  return (
    <li className={styles.card}>
      <Link to={`/trials/${encodeURIComponent(record.id)}`} className={styles.head}>
        <Logo item={logo} size="lg" />
        <span className={styles.text}>
          <span className={styles.titleRow}>
            <span className={styles.name}>{record.catalogItemName}</span>
            {record.dDayLabel ? (
              <span className={`${styles.dday} ${styles[`dday_${urgency}`]}`}>
                {record.dDayLabel}
              </span>
            ) : null}
          </span>
          <span className={styles.metaRow}>
            <span className={styles.summary}>{summaryLine(record)}</span>
            <Badge tone={badge.tone}>{badge.text}</Badge>
          </span>
        </span>
      </Link>
      <div className={styles.actionsCol}>
        <TrialActions
          record={record}
          layout="card"
          trailing={
            canEdit(record.status) ? (
              <button type="button" className={buttons.utility} onClick={() => setEditing(true)}>
                날짜 수정
              </button>
            ) : null
          }
        />
      </div>
      {editing ? <EditDatesSheet record={record} onClose={() => setEditing(false)} /> : null}
    </li>
  );
}
