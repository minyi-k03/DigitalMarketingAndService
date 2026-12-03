import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { todayKst } from '../../shared/kst-date';
import { categoryLabel } from '../catalog/labels';
import buttons from '../ui/buttons.module.css';
import sheetForm from '../ui/sheetForm.module.css';
import skeleton from '../ui/skeleton.module.css';
import styles from './admin.module.css';
import { useAdminItems, useChurnReport } from './api';
import {
  churnSearch,
  clickRateLabel,
  exitReasonRows,
  isReportableItem,
  kstClockLabel,
  metricRows,
  monthLabel,
  monthOptions,
  parseChurnSearch,
  type ChurnReport,
} from './churn';
import churn from './churn.module.css';
import { LoadErrorNotice } from './LoadErrorNotice';

/** 이탈 분석 리포트 (D-17, SPEC §12, S37). 집계값만 보여 주며 개인 식별 정보는 서버가 내려보내지 않는다 */
export function AdminChurnPage() {
  const { search } = useLocation();
  const navigate = useNavigate();
  const currentMonth = useMemo(() => todayKst({ now: () => new Date() }).slice(0, 7), []);
  const selection = parseChurnSearch(search, currentMonth);
  const items = useAdminItems();
  const report = useChurnReport(selection.catalogItemId, selection.month);

  const reportable = (items.data ?? []).filter((item) => isReportableItem(item.publicationStatus));
  const months = monthOptions(currentMonth);
  if (!months.includes(selection.month)) months.push(selection.month);

  const select = (next: Partial<typeof selection>) =>
    void navigate({ search: churnSearch({ ...selection, ...next }) }, { replace: true });

  return (
    <>
      <h2 className={styles.sectionTitle}>이탈 분석 리포트</h2>
      <p className={styles.lead}>
        서비스와 월을 고르면 그 달에 결제 예정일이 있던 체험의 해지 흐름을 보여 줘요. 사용자가
        투표하면 ‘다시 조회’에서 바로 반영돼요.
      </p>

      <div className={churn.controls}>
        <div className={sheetForm.field}>
          <label className={sheetForm.label} htmlFor="churn-item">
            서비스
          </label>
          <select
            id="churn-item"
            className={styles.select}
            value={selection.catalogItemId ?? ''}
            disabled={items.isPending || items.isError}
            onChange={(e) =>
              select({ catalogItemId: e.target.value === '' ? null : e.target.value })
            }
          >
            <option value="">
              {items.isPending ? '서비스 불러오는 중…' : '서비스를 골라 주세요'}
            </option>
            {reportable.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
                {item.kind === 'SPONSORED_TRIAL' ? ' (제휴 체험)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className={sheetForm.field}>
          <label className={sheetForm.label} htmlFor="churn-month">
            월
          </label>
          <select
            id="churn-month"
            className={styles.select}
            value={selection.month}
            onChange={(e) => select({ month: e.target.value })}
          >
            {months.map((month) => (
              <option key={month} value={month}>
                {monthLabel(month)}
              </option>
            ))}
          </select>
        </div>

        <div className={churn.refresh}>
          <button
            type="button"
            className={buttons.secondary}
            disabled={selection.catalogItemId === null || report.isFetching}
            onClick={() => void report.refetch()}
          >
            {report.isFetching ? '조회 중…' : '다시 조회'}
          </button>
          {report.data ? (
            <span className={churn.fetchedAt} aria-live="polite">
              마지막 조회 {kstClockLabel(report.dataUpdatedAt)}
            </span>
          ) : null}
        </div>
      </div>

      {items.isError ? (
        <LoadErrorNotice
          error={items.error}
          fallback={{
            title: '서비스 목록을 불러오지 못했어요',
            detail: '네트워크 상태를 확인한 뒤 다시 시도해 주세요.',
          }}
          onRetry={() => void items.refetch()}
        />
      ) : null}

      {selection.catalogItemId === null ? (
        <div className={styles.empty}>
          <p className={styles.sectionTitle}>서비스를 고르면 리포트가 보여요</p>
          <p className={styles.meta}>위에서 서비스와 월을 골라 주세요.</p>
        </div>
      ) : report.isPending ? (
        <div aria-busy="true" aria-label="불러오는 중">
          <div className={`${skeleton.block} ${styles.skeleton}`} />
        </div>
      ) : report.isError ? (
        <LoadErrorNotice
          error={report.error}
          fallback={{
            title: '리포트를 불러오지 못했어요',
            detail: '네트워크 상태를 확인한 뒤 다시 시도해 주세요.',
          }}
          onRetry={() => void report.refetch()}
        />
      ) : (
        <ReportBody report={report.data} />
      )}
    </>
  );
}

function ReportBody({ report }: { report: ChurnReport }) {
  const { metrics, featured } = report;

  return (
    <article className={churn.report} aria-label={`${report.itemName} 이탈 분석`}>
      <header className={churn.reportHead}>
        <h3 className={churn.reportTitle}>{report.itemName}</h3>
        <span className={churn.chip}>{categoryLabel(report.serviceCategory)}</span>
        <span className={styles.meta}>{monthLabel(report.month)}</span>
      </header>

      {metrics.total > 0 ? (
        <>
          <p className={styles.callout}>
            {monthLabel(report.month)}에 결제 예정일이 있는 체험 {metrics.total}건 기준이에요.
            등록을 취소한 기록은 빠져 있어요.
          </p>
          <MetricsSection report={report} />
          <ReasonsSection report={report} />
        </>
      ) : (
        <div className={styles.empty}>
          <p className={styles.sectionTitle}>이 달에는 기록이 없어요</p>
          <p className={styles.meta}>
            {monthLabel(report.month)}에 결제 예정일이 있는 체험이 없어요. 다른 달을 골라 보세요.
          </p>
        </div>
      )}

      <section className={churn.section} aria-labelledby="churn-featured">
        <h4 className={styles.sectionTitle} id="churn-featured">
          제휴 체험 노출·클릭
        </h4>
        <dl className={churn.stats}>
          <div className={churn.stat}>
            <dt>노출</dt>
            <dd>{featured.impressions}</dd>
          </div>
          <div className={churn.stat}>
            <dt>클릭</dt>
            <dd>{featured.clicks}</dd>
          </div>
          <div className={churn.stat}>
            <dt>클릭률</dt>
            <dd>{clickRateLabel(featured.impressions, featured.clicks)}</dd>
          </div>
        </dl>
        <p className={churn.sectionNote}>
          제휴 체험을 라운지·피처드 슬롯에서 보여 준 횟수예요. 노출은 같은 사용자·위치 기준 하루 1회로
          세고, 방어 대상 서비스는 집계하지 않아요.
        </p>
      </section>

      <p className={churn.footnote}>
        해지 시도율 등 비율은 위 체험 건수가 분모예요. 사유 비율은 이탈 투표에 응답한 건수가
        분모예요. 개인을 알아볼 수 있는 정보는 담기지 않고, 시연 단계라 최소 표본 기준은 적용하지
        않았어요.
      </p>
    </article>
  );
}

function MetricsSection({ report }: { report: ChurnReport }) {
  const { categoryAverage } = report;
  return (
    <section className={churn.section} aria-labelledby="churn-metrics">
      <h4 className={styles.sectionTitle} id="churn-metrics">
        해지·유지·결제
      </h4>
      <table className={churn.metrics}>
        <thead>
          <tr>
            <th scope="col">지표</th>
            <th scope="col" className={churn.num}>
              이 서비스
            </th>
            <th scope="col" className={churn.num}>
              분야 평균
            </th>
            <th scope="col" className={churn.num}>
              차이
            </th>
          </tr>
        </thead>
        <tbody>
          {metricRows(report).map((row) => (
            <tr key={row.key}>
              <td className={churn.rowLabel}>{row.label}</td>
              <td className={churn.num}>{row.own}</td>
              <td className={churn.num}>{row.average}</td>
              <td className={churn.num}>{row.delta}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={churn.sectionNote}>
        {categoryAverage
          ? `같은 분야의 다른 서비스 ${categoryAverage.itemCount}개(이 달 기록이 없는 서비스 포함)의 기록을 합친 값이에요. 서비스별 값은 보여 주지 않아요.`
          : '같은 분야의 다른 서비스에 이 달 기록이 없어 평균을 계산하지 못했어요.'}
      </p>
    </section>
  );
}

function ReasonsSection({ report }: { report: ChurnReport }) {
  const rows = exitReasonRows(report);
  const { responseCount } = report.metrics;
  return (
    <section className={churn.section} aria-labelledby="churn-reasons">
      <h4 className={styles.sectionTitle} id="churn-reasons">
        이탈 사유 분포
      </h4>
      <p className={churn.sectionNote}>
        {responseCount === 0
          ? '아직 이 달에 응답한 사용자가 없어요.'
          : `해지를 시작하며 남긴 응답 ${responseCount}건이에요.`}
      </p>
      <ul className={churn.reasons}>
        {rows.map((row) => (
          <li key={row.reason} className={churn.reason}>
            <div className={churn.reasonHead}>
              <span className={churn.reasonName}>{row.label}</span>
              <span className={churn.reasonValue}>
                {row.share} ({row.count}건)
              </span>
            </div>
            <div className={churn.barRow}>
              <div className={churn.track} aria-hidden="true">
                <div className={churn.fill} style={{ width: `${row.bar}%` }} />
              </div>
              <span className={churn.barLabel}>이 서비스</span>
            </div>
            {report.categoryAverage ? (
              <div className={churn.barRow}>
                <div className={churn.track} aria-hidden="true">
                  <div
                    className={`${churn.fill} ${churn.fillAverage}`}
                    style={{ width: `${row.averageBar}%` }}
                  />
                </div>
                <span className={churn.barLabel}>분야 평균 {row.averageShare}</span>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
