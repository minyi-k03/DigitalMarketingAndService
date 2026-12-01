import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { loginErrorNotice } from '../api/login-error';
import { buildLoginRedirect } from '../api/login-redirect';
import { useMe } from '../api/me';
import { ErrorNotice } from '../ui/ErrorNotice';
import { Stub } from '../ui/Stub';
import ticket from '../ui/ticket.module.css';
import { useCatalogList, type CatalogItemPublicView } from './api';
import { filterCatalog, reconcileQuery, type CategoryFilter, type ServiceCategory } from './filter';
import { categoryLabel, retentionText } from './labels';
import { DifficultyBadge, Logo, won } from './parts';
import styles from './CatalogPage.module.css';

const CATEGORIES: ServiceCategory[] = [
  'BIGTECH',
  'AI',
  'DELIVERY',
  'OTT',
  'CLOUD',
  'LEARNING',
  'ETC',
];

function readCategory(value: string | null): CategoryFilter {
  return CATEGORIES.find((c) => c === value) ?? 'ALL';
}

export function CatalogPage() {
  const location = useLocation();
  const me = useMe();
  const catalog = useCatalogList();
  const [params, setParams] = useSearchParams();
  const category = readCategory(params.get('category'));
  // IME 입력 중 글자가 흔들리지 않도록 입력값은 따로 들고, 주소에는 뒤따라 반영한다.
  // 홈 링크·뒤로가기로 주소의 검색어가 달라지면 입력값도 따라간다
  const urlQuery = params.get('q') ?? '';
  const [query, setQuery] = useState(urlQuery);
  useEffect(() => {
    setQuery((current) => reconcileQuery(current, urlQuery));
  }, [urlQuery]);
  const loginError = me.data ? null : loginErrorNotice(location.search);

  const visible = useMemo(
    () => filterCatalog(catalog.data ?? [], { category, query }),
    [catalog.data, category, query],
  );

  function update(next: { category?: CategoryFilter; q?: string }) {
    const nextParams = new URLSearchParams(params);
    const nextCategory = next.category ?? category;
    const nextQuery = next.q ?? query;
    if (nextCategory === 'ALL') nextParams.delete('category');
    else nextParams.set('category', nextCategory);
    if (nextQuery.trim() === '') nextParams.delete('q');
    else nextParams.set('q', nextQuery);
    setParams(nextParams, { replace: true });
  }

  return (
    <div className={styles.page}>
      {me.data === null ? (
        // 로그아웃 상태의 소개 티켓. 노란 스텁이 로그인 버튼이다 (DESIGN-ticket §8)
        <section
          className={`${ticket.ticket} ${ticket.intro} ${ticket.hot}`}
          aria-label="구독컷 소개"
        >
          <div className={`${ticket.main} ${styles.introMain}`}>
            <h1 className={styles.introTitle}>무료체험, 결제되기 전에 끝내세요</h1>
            <p className={styles.introLead}>
              카드 연동 없이 안전하게 해지할 마지막 날을 알려드려요.
            </p>
          </div>
          <a
            className={`${ticket.stub} ${styles.introStub}`}
            href={buildLoginRedirect(undefined, location.pathname + location.search)}
            aria-label="카카오로 1초 만에 시작하기"
          >
            <span className={ticket.numeral}>
              1<small className={ticket.unit}>초</small>
            </span>
            <span className={styles.introCta}>카카오로 시작</span>
          </a>
        </section>
      ) : null}

      {loginError ? <ErrorNotice title={loginError.title} detail={loginError.detail} /> : null}
      {me.isError ? (
        <ErrorNotice
          title="계정 정보를 불러오지 못했어요"
          detail="네트워크 상태를 확인한 뒤 다시 시도해 주세요."
          onRetry={() => void me.refetch()}
        />
      ) : null}

      <div className={styles.filters}>
        {me.data !== null ? <h1 className={styles.heading}>무료체험 서비스</h1> : null}
        <div className={styles.search}>
          <label htmlFor="catalog-search" className={styles.visuallyHidden}>
            서비스 이름 검색
          </label>
          <svg
            className={styles.searchIcon}
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
            focusable="false"
          >
            <circle cx="9" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.6" />
            <path
              d="M13.2 13.2L16.5 16.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          <input
            id="catalog-search"
            className={styles.input}
            type="search"
            placeholder="서비스 이름 검색"
            autoComplete="off"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              update({ q: e.target.value });
            }}
          />
        </div>
        <CategoryTabs category={category} onChange={(c) => update({ category: c })} />
      </div>

      {catalog.isPending ? (
        <ul className={styles.grid} aria-label="불러오는 중" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className={styles.skeleton} />
          ))}
        </ul>
      ) : catalog.isError ? (
        <ErrorNotice
          title="목록을 불러오지 못했어요"
          detail="네트워크 상태를 확인한 뒤 다시 시도해 주세요."
          onRetry={() => void catalog.refetch()}
        />
      ) : visible.length === 0 ? (
        <p className={styles.empty}>
          {catalog.data.length === 0
            ? '아직 등록된 서비스가 없어요.'
            : '검색 결과가 없어요. 다른 이름이나 분야로 찾아보세요.'}
        </p>
      ) : (
        <>
          <p className={styles.count} aria-live="polite">
            서비스 {visible.length}개
          </p>
          <ul className={styles.grid}>
            {visible.map((item) => (
              <li key={item.id}>
                <CatalogCard item={item} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** `.tab`의 좌우 padding(px). CatalogPage.module.css와 같은 값이어야 한다 */
const TAB_PADDING = 4;

/** 분야 글자 탭. 선택한 탭 아래 밑줄이 미끄러져 옮겨 간다 (DESIGN-ticket §7·§9) */
function CategoryTabs({
  category,
  onChange,
}: {
  category: CategoryFilter;
  onChange: (c: CategoryFilter) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);

  useLayoutEffect(() => {
    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      const active = listRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
      // 탭 좌우 안쪽 여백(포커스 링 자리)을 빼서 밑줄을 글자 폭에 맞춘다
      if (active) {
        setIndicator({
          left: active.offsetLeft + TAB_PADDING,
          width: active.offsetWidth - TAB_PADDING * 2,
        });
      }
    };
    measure();
    // 글꼴이 늦게 도착하면 글자 폭이 바뀐다
    void document.fonts?.ready.then(measure);
    window.addEventListener('resize', measure);
    return () => {
      cancelled = true;
      window.removeEventListener('resize', measure);
    };
  }, [category]);

  return (
    <div ref={listRef} className={styles.tabs} role="group" aria-label="분야">
      {(['ALL', ...CATEGORIES] as CategoryFilter[]).map((c) => (
        <button
          key={c}
          type="button"
          className={styles.tab}
          aria-pressed={category === c}
          onClick={() => onChange(c)}
        >
          {c === 'ALL' ? '전체' : categoryLabel(c)}
        </button>
      ))}
      {indicator ? (
        <span
          className={styles.indicator}
          aria-hidden="true"
          style={{ width: indicator.width, transform: `translateX(${indicator.left}px)` }}
        />
      ) : null}
    </div>
  );
}

function CatalogCard({ item }: { item: CatalogItemPublicView }) {
  const stopped = item.publicationStatus === 'UNPUBLISHED';
  return (
    <Link
      to={`/catalog/${encodeURIComponent(item.id)}`}
      // 체험 기간 스텁은 노란색(사용자 결정 2026-12-01). 게시 중단 카드는 비운 채로 둔다
      className={`${ticket.ticket} ${ticket.card} ${ticket.lift} ${
        stopped ? ticket.stopped : ticket.hot
      }`}
    >
      <div className={`${ticket.main} ${styles.cardMain}`}>
        <div className={styles.cardHead}>
          <Logo item={item} muted={stopped} />
          <div className={styles.cardTitle}>
            <p className={styles.name}>{item.name}</p>
            <p className={styles.meta}>
              {categoryLabel(item.serviceCategory)}
              <b>월 {won(item.monthlyPrice)}</b>
            </p>
          </div>
        </div>
        {stopped ? (
          <p className={styles.note}>새로 추적할 수 없어요</p>
        ) : (
          <div className={styles.facts}>
            <DifficultyBadge level={item.darkPatternLevel} />
            <span className={styles.note}>{retentionText(item.accessRetentionPolicy).short}</span>
          </div>
        )}
      </div>
      {stopped ? (
        <Stub label="게시 중단" numeral={false} />
      ) : (
        <Stub label={String(item.defaultTrialDays)} unit="일" numeral caption="무료체험" />
      )}
    </Link>
  );
}
