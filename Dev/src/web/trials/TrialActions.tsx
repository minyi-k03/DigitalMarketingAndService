import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import buttons from '../ui/buttons.module.css';
import { canDirectCancel, presentActions, type ActionPresentation } from './actions';
import type { TrialRecordView } from './api';
import { ActionSheet } from './ActionSheet';
import { refundTemplatePath } from './refund-template';
import styles from './TrialActions.module.css';

type TrialActionsProps = {
  record: TrialRecordView;
  /** 상세 화면에서만: 해지 브릿지를 거치지 않고 직접 해지한 경우의 확정 진입점 (스토리 28) */
  allowDirectCancel?: boolean;
  /** 카드 레이아웃(주요 버튼 위·보조 버튼 아래 2열)과 상세 가로 나열을 구분한다 */
  layout?: 'row' | 'card';
  /** 카드 우측 보조 줄에 함께 놓일 버튼(예: 날짜 수정) */
  trailing?: ReactNode;
};

/** 서버가 정한 `actions`를 버튼으로 그리고, 명령 버튼은 확인 시트를 거쳐 실행한다 (SPEC §13) */
export function TrialActions({
  record,
  allowDirectCancel = false,
  layout = 'row',
  trailing,
}: TrialActionsProps) {
  const [pending, setPending] = useState<ActionPresentation | null>(null);

  const visible = presentActions(record.status, record.actions);
  const direct =
    allowDirectCancel && canDirectCancel(record.status)
      ? presentActions(record.status, ['CONFIRM_CANCEL'])[0]
      : undefined;
  if (visible.length === 0 && !direct && !trailing) return null;

  const bridgePath = `/bridge/${encodeURIComponent(record.id)}`;
  const primaryItem = layout === 'card' ? visible.find((item) => item.primary) : undefined;
  const secondaryItems =
    layout === 'card' ? visible.filter((item) => item !== primaryItem) : visible;

  function renderAction(item: ActionPresentation, compact: boolean) {
    const className = item.primary
      ? buttons.primary
      : compact
        ? buttons.utility
        : buttons.secondary;
    return item.kind === 'bridge' || item.kind === 'refund' ? (
      <Link
        key={item.action}
        to={item.kind === 'bridge' ? bridgePath : refundTemplatePath(record.id)}
        className={className}
      >
        {item.label}
      </Link>
    ) : (
      <button
        key={item.action}
        type="button"
        className={className}
        onClick={() => setPending(item)}
      >
        {item.label}
      </button>
    );
  }

  return (
    <div className={layout === 'card' ? styles.cardActions : styles.actions}>
      {primaryItem ? renderAction(primaryItem, false) : null}
      {layout === 'card' ? (
        secondaryItems.length > 0 || trailing ? (
          <div className={styles.secondaryRow}>
            {secondaryItems.map((item) => renderAction(item, true))}
            {trailing}
          </div>
        ) : null
      ) : (
        <>
          {secondaryItems.map((item) => renderAction(item, false))}
          {trailing}
          {direct ? (
            <button type="button" className={styles.quiet} onClick={() => setPending(direct)}>
              이미 직접 해지했어요
            </button>
          ) : null}
        </>
      )}

      {pending?.confirm ? (
        <ActionSheet
          record={record}
          action={pending.action}
          confirm={pending.confirm}
          onClose={() => setPending(null)}
        />
      ) : null}
    </div>
  );
}
