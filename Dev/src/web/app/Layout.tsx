import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { adminAccess } from '../admin/access';
import { apiFetch } from '../api/client';
import { buildLoginRedirect } from '../api/login-redirect';
import { ME_QUERY_KEY, useMe } from '../api/me';
import { BrandMark } from '../ui/BrandMark';
import { pathAfterLogout } from './logout';
import { ProfileMenu } from './ProfileMenu';
import styles from './Layout.module.css';

export function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const me = useMe();
  const logout = useMutation({
    mutationFn: () => apiFetch<void>('/auth/logout', { method: 'POST' }),
    onSuccess: async () => {
      // 비공개 화면을 먼저 떠난 뒤 캐시를 비운다. 화면이 남아 다시 불러오면 401로 로그인 화면에 튕긴다
      const next = pathAfterLogout(location.pathname);
      if (next) await navigate(next, { replace: true, flushSync: true });
      // 내 체험·브릿지·관리·대안 추천(gcTime 무한) 캐시가 메모리에 남지 않게 모두 지운다 (SPEC §15)
      queryClient.clear();
      queryClient.setQueryData(ME_QUERY_KEY, null);
    },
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
              <ProfileMenu
                nickname={me.data.nickname}
                loggingOut={logout.isPending}
                logoutFailed={logout.isError}
                onLogout={() => logout.mutate()}
              />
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
