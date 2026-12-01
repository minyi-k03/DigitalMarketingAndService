import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { adminAccess } from '../admin/access';
import { apiFetch } from '../api/client';
import { buildLoginRedirect } from '../api/login-redirect';
import { ME_QUERY_KEY, useMe } from '../api/me';
import { BrandMark } from '../ui/BrandMark';
import buttons from '../ui/buttons.module.css';
import styles from './Layout.module.css';

export function Layout() {
  const location = useLocation();
  const queryClient = useQueryClient();
  const me = useMe();
  const logout = useMutation({
    mutationFn: () => apiFetch<void>('/auth/logout', { method: 'POST' }),
    onSuccess: () => queryClient.setQueryData(ME_QUERY_KEY, null),
  });

  return (
    <div className={styles.page}>
      <header className={styles.nav}>
        <div className={styles.navInner}>
          <div className={styles.navLeft}>
            <Link to="/" className={styles.wordmark} aria-label="구독컷 홈">
              <BrandMark />
              구독컷
            </Link>
            {me.data ? (
              <nav className={styles.navLinks} aria-label="주요 메뉴">
                <NavLink to="/trials" className={styles.navLink}>
                  내 체험
                </NavLink>
                {adminAccess(me.data) === 'OK' ? (
                  <NavLink to="/admin" className={styles.navLink}>
                    관리
                  </NavLink>
                ) : null}
              </nav>
            ) : null}
          </div>
          <div className={styles.actions}>
            {me.data ? (
              <>
                <span className={styles.userChip}>
                  <span className={styles.avatar} aria-hidden="true">
                    {(me.data.nickname ?? '회').charAt(0)}
                  </span>
                  <span className={styles.nickname}>{me.data.nickname ?? '회원'}</span>
                </span>
                <button
                  type="button"
                  className={buttons.utility}
                  disabled={logout.isPending}
                  onClick={() => logout.mutate()}
                >
                  로그아웃
                </button>
              </>
            ) : me.data === null ? (
              <a
                className={buttons.utility}
                href={buildLoginRedirect(undefined, location.pathname + location.search)}
              >
                로그인
              </a>
            ) : null}
          </div>
        </div>
      </header>

      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
