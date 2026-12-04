import { useLayoutEffect, useRef, useState } from 'react';
import { CATEGORIES, type CategoryFilter } from './filter';
import { categoryLabel } from './labels';
import styles from './CatalogPage.module.css';

/** `.tab`의 좌우 padding(px). CatalogPage.module.css의 `.tab`과 같은 값이어야 한다 */
const TAB_PADDING = 4;

/** 분야 글자 탭. 선택한 탭 아래 밑줄이 미끄러져 옮겨 간다 (DESIGN-ticket §7·§9) */
export function CategoryTabs({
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
