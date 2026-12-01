import { useState, type MouseEvent, type ReactNode } from 'react';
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
  /** 카드(주 버튼 + 글자 링크 한 줄)와 상세(위아래로 쌓기)를 구분한다 */
  layout?: 'row' | 'card';
  /**
   * 주 행동을 먹색 버튼으로 강조할지. 목록에서는 급한 기록만 강조하고
   * 나머지는 테두리 버튼으로 둔다 (DESIGN-ticket §7: 먹색 버튼은 화면당 하나)
   */
  emphasize?: boolean;
  /** 해지 브릿지로 가는 링크를 눌렀을 때. 카드가 스텁 찢기 모션을 넣는다 */
  onBridgeClick?: (e: MouseEvent<HTMLAnchorElement>, to: string) => void;
  /** 함께 놓일 보조 버튼(예: 날짜 수정) */
  trailing?: ReactNode;
};

/** 서버가 정한 `actions`를 버튼으로 그리고, 명령 버튼은 확인 시트를 거쳐 실행한다 (SPEC §13) */
export function TrialActions({
  record,
  allowDirectCancel = false,
  layout = 'row',
  emphasize = true,
  onBridgeClick,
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
  const primaryItem = visible.find((item) => item.primary);
  const secondaryItems = visible.filter((item) => item !== primaryItem);

  function renderAction(item: ActionPresentation) {
    const className = item.primary
      ? emphasize
        ? buttons.primary
        : buttons.secondary
      : layout === 'card'
        ? buttons.link
        : buttons.secondary;
    if (item.kind === 'bridge' || item.kind === 'refund') {
      const to = item.kind === 'bridge' ? bridgePath : refundTemplatePath(record.id);
      return (
        <Link
          key={item.action}
          to={to}
          className={className}
          onClick={
            item.kind === 'bridge' && onBridgeClick ? (e) => onBridgeClick(e, to) : undefined
          }
        >
          {item.label}
        </Link>
      );
    }
    return (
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
      {primaryItem ? renderAction(primaryItem) : null}
      {layout === 'card' ? (
        <>
          {secondaryItems.map((item) => renderAction(item))}
          {trailing}
        </>
      ) : (
        <>
          {secondaryItems.length > 0 ? (
            <div className={styles.grid}>{secondaryItems.map((item) => renderAction(item))}</div>
          ) : null}
          {trailing || direct ? (
            <div className={styles.quietRow}>
              {trailing}
              {direct ? (
                <button type="button" className={buttons.link} onClick={() => setPending(direct)}>
                  이미 직접 해지했어요
                </button>
              ) : null}
            </div>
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
