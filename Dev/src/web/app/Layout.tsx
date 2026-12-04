import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { adminAccess } from '../admin/access';
import { apiFetch } from '../api/client';
import { buildLoginRedirect } from '../api/login-redirect';
import { ME_QUERY_KEY, useMe } from '../api/me';
import { BrandMark } from '../ui/BrandMark';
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
            {/* 카탈로그·라운지는 비로그인에도 열린 공개 화면이라 메뉴도 항상 보인다 */}
            <nav className={styles.navLinks} aria-label="주요 메뉴">
              <NavLink to="/" end className={styles.navLink}>
                무료체험
              </NavLink>
              <NavLink to="/lounge" className={styles.navLink}>
                제휴 체험
              </NavLink>
              <NavLink to="/student" className={styles.navLink}>
                대학생 혜택
              </NavLink>
              {me.data ? (
                <NavLink to="/trials" className={styles.navLink}>
                  내 체험
                </NavLink>
              ) : null}
              {me.data && adminAccess(me.data) === 'OK' ? (
                <NavLink to="/admin" className={styles.navLink}>
                  관리
                </NavLink>
              ) : null}
            </nav>
          </div>
          <div className={styles.actions}>
            {me.data ? (
              <>
                <span className={styles.nickname}>{me.data.nickname ?? '회원'}</span>
                <button
                  type="button"
                  className={styles.textButton}
                  disabled={logout.isPending}
                  onClick={() => logout.mutate()}
                >
                  로그아웃
                </button>
              </>
            ) : me.data === null ? (
              <a
                className={styles.textButton}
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
