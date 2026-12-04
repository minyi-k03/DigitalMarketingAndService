import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { profileGreeting, profileInitial } from './profile';
import styles from './ProfileMenu.module.css';

type ProfileMenuProps = {
  nickname: string | undefined;
  loggingOut: boolean;
  /** 로그아웃 요청이 실패했다(네트워크 끊김 등). 메뉴 안에 다시 시도 안내를 띄운다 */
  logoutFailed: boolean;
  onLogout: () => void;
};

/**
 * 헤더 오른쪽의 동그란 프로필. 누르면 이름·개인정보·로그아웃이 펼쳐진다.
 * 열린 채로 화면이 바뀌면 닫히도록 '어느 경로에서 열었는지'를 저장한다(효과로 상태를 되돌리지 않기 위해).
 * 바깥을 누르거나 Esc를 누르면 닫히고, Esc는 포커스를 프로필 버튼으로 돌려 준다.
 */
export function ProfileMenu({ nickname, loggingOut, logoutFailed, onLogout }: ProfileMenuProps) {
  const { pathname } = useLocation();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpenPath(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpenPath(null);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={styles.root}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.trigger}
        aria-label="내 프로필"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpenPath(open ? null : pathname)}
      >
        <span className={styles.disc} aria-hidden="true">
          {profileInitial(nickname)}
        </span>
      </button>
      {open ? (
        <div id={panelId} className={styles.panel}>
          <p className={styles.name}>{profileGreeting(nickname)}</p>
          <Link to="/me" className={styles.item} onClick={() => setOpenPath(null)}>
            개인정보
            <span className={styles.chevron} aria-hidden="true">
              ›
            </span>
          </Link>
          <button type="button" className={styles.item} disabled={loggingOut} onClick={onLogout}>
            로그아웃
          </button>
          {logoutFailed ? (
            <p className={styles.error} role="alert">
              로그아웃하지 못했어요. 잠시 후 다시 눌러 주세요.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
