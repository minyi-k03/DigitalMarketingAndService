import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { useCatalogList } from '../catalog/api';
import { CatalogCard } from '../catalog/CatalogCard';
import catalogStyles from '../catalog/CatalogPage.module.css';
import { CategoryTabs } from '../catalog/CategoryTabs';
import { readCategory, type CategoryFilter } from '../catalog/filter';
import { useMe } from '../api/me';
import { studentPrompt } from '../lounge/greeting';
import { ErrorNotice } from '../ui/ErrorNotice';
import { studentBenefitItems } from './benefits';
import styles from './StudentPage.module.css';

/** 대학생 혜택: 학교 웹메일 등 재학생 인증으로 받을 수 있는 혜택이 등록된 서비스 모음 (SPEC 스토리 5, T64) */
export function StudentPage() {
  const me = useMe();
  const catalog = useCatalogList();
  const [params, setParams] = useSearchParams();
  const category = readCategory(params.get('category'));

  const visible = useMemo(
    () => studentBenefitItems(catalog.data ?? [], category),
    [catalog.data, category],
  );
  const hasAny = useMemo(
    () => studentBenefitItems(catalog.data ?? [], 'ALL').length > 0,
    [catalog.data],
  );

  function changeCategory(next: CategoryFilter) {
    const nextParams = new URLSearchParams(params);
    if (next === 'ALL') nextParams.delete('category');
    else nextParams.set('category', next);
    setParams(nextParams, { replace: true });
  }

  return (
    <div className={catalogStyles.page}>
      <h1 className={catalogStyles.heading}>대학생 혜택</h1>
      <p className={styles.greeting}>{studentPrompt(me.data?.nickname)}</p>
      <p className={styles.lead}>학생이시라면 재학생 인증을 통해 혜택을 받을 수 있어요!</p>

      <CategoryTabs category={category} onChange={changeCategory} />

      {catalog.isPending ? (
        <ul className={catalogStyles.grid} aria-label="불러오는 중" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className={catalogStyles.skeleton} />
          ))}
        </ul>
      ) : catalog.isError ? (
        <ErrorNotice
          title="학생 혜택을 불러오지 못했어요"
          detail="네트워크 상태를 확인한 뒤 다시 시도해 주세요."
          onRetry={() => void catalog.refetch()}
        />
      ) : (
        <>
          {/* 분야를 바꿔 결과가 0개가 되어도 안내가 사라지지 않게 live 영역은 항상 둔다 */}
          <p className={catalogStyles.count} aria-live="polite">
            학생 혜택 {visible.length}개
          </p>
          {visible.length === 0 ? (
            <p className={catalogStyles.empty}>
              {hasAny
                ? '이 분야에는 아직 학생 혜택이 없어요. 다른 분야를 골라 보세요.'
                : '아직 등록된 학생 혜택이 없어요. 무료체험 서비스를 먼저 둘러보세요.'}
            </p>
          ) : (
            <ul className={catalogStyles.grid}>
              {visible.map((item) => (
                <li key={item.id}>
                  <CatalogCard item={item} showEduBenefit />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
