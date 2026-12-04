import { useLocation } from 'react-router';
import { buildLoginRedirect } from '../api/login-redirect';
import { useMe } from '../api/me';
import buttons from '../ui/buttons.module.css';
import { ErrorNotice } from '../ui/ErrorNotice';
import styles from './MePage.module.css';

/**
 * 개인정보: 로그인한 계정의 정보를 읽기만 하는 화면. 헤더 프로필 메뉴에서 들어온다.
 * 알림 설정 변경(T29)과 회원 탈퇴(T24)는 발표 범위 밖이라 아직 없다. 전화번호·카카오 ID 같은 식별 값은 보여 주지 않는다.
 */
export function MePage() {
  const me = useMe();
  const { pathname, search } = useLocation();

  if (me.isError) {
    return (
      <div className={styles.page}>
        <ErrorNotice
          title="내 정보를 불러오지 못했어요"
          detail="네트워크 상태를 확인한 뒤 다시 시도해 주세요."
          onRetry={() => void me.refetch()}
        />
      </div>
    );
  }
  if (me.data === undefined) return <div className={styles.page} aria-busy="true" />;

  if (me.data === null) {
    return (
      <div className={styles.page}>
        <h1 className={styles.heading}>개인정보</h1>
        <p className={styles.note}>로그인하면 내 정보를 볼 수 있어요.</p>
        <a className={buttons.primary} href={buildLoginRedirect(undefined, pathname + search)}>
          카카오로 로그인
        </a>
      </div>
    );
  }

  const { nickname, notificationEnabled, hasRecipient } = me.data;
  const rows: { label: string; value: string }[] = [
    { label: '이름', value: nickname?.trim() || '카카오 프로필에 이름이 없어요' },
    { label: '로그인', value: '카카오 계정' },
    { label: '알림', value: notificationEnabled ? '받는 중' : '꺼져 있어요' },
    { label: '알림 받을 곳', value: hasRecipient ? '연결됨' : '연결되지 않았어요' },
  ];

  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>개인정보</h1>
      <dl className={styles.list}>
        {rows.map((row) => (
          <div key={row.label} className={styles.row}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
      <p className={styles.note}>알림 설정 변경과 회원 탈퇴는 준비 중이에요.</p>
    </div>
  );
}
