import { createBrowserRouter } from 'react-router';
import { AdminCatalogPage } from '../admin/AdminCatalogPage';
import { AdminChurnPage } from '../admin/AdminChurnPage';
import { AdminItemCreatePage, AdminItemEditPage } from '../admin/AdminItemPage';
import { AdminLayout } from '../admin/AdminLayout';
import { AdminPartnersPage } from '../admin/AdminPartnersPage';
import { AdminReportsPage } from '../admin/AdminReportsPage';
import { BridgePage } from '../bridge/BridgePage';
import { CatalogDetail } from '../catalog/CatalogDetail';
import { CatalogPage } from '../catalog/CatalogPage';
import { LoungePage } from '../lounge/LoungePage';
import { StudentPage } from '../student/StudentPage';
import { RefundTemplatePage } from '../trials/RefundTemplatePage';
import { TrialDetail } from '../trials/TrialDetail';
import { MePage } from '../me/MePage';
import { TrialsPage } from '../trials/TrialsPage';
import { Layout } from './Layout';
import { NotFound } from './NotFound';
import { RouteError } from './RouteError';

// 화면 TASK(T28 이후)가 이 children에 경로를 추가한다
export const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <CatalogPage /> },
      { path: 'catalog/:catalogItemId', element: <CatalogDetail /> },
      // 발표용 B2B(D-17, T60): 제휴 체험 라운지와 피처드 슬롯
      { path: 'lounge', element: <LoungePage /> },
      // 헤더 프로필 메뉴의 '개인정보'(읽기 전용). 설정 변경·탈퇴는 T29·T24 보류
      { path: 'me', element: <MePage /> },
      // 학생 혜택(eduBenefit)이 있는 서비스 모음 (SPEC 스토리 5, T64)
      { path: 'student', element: <StudentPage /> },
      // `/trials/:id`는 BILLING_CHECK 알림의 도착지이기도 하다 (architecture §5.5)
      { path: 'trials', element: <TrialsPage /> },
      { path: 'trials/:trialRecordId', element: <TrialDetail /> },
      { path: 'trials/:trialRecordId/refund-template', element: <RefundTemplatePage /> },
      { path: 'bridge/:trialRecordId', element: <BridgePage /> },
      // 발표용 간소화(T30): 카탈로그 목록·등록·수정·게시 상태, 경로 오류 제보만 둔다
      {
        path: 'admin',
        element: <AdminLayout />,
        children: [
          { index: true, element: <AdminCatalogPage /> },
          { path: 'catalog/new', element: <AdminItemCreatePage kind="GUARDED_SERVICE" /> },
          {
            path: 'catalog/new-sponsored',
            element: <AdminItemCreatePage kind="SPONSORED_TRIAL" />,
          },
          { path: 'partners', element: <AdminPartnersPage /> },
          { path: 'catalog/:catalogItemId', element: <AdminItemEditPage /> },
          { path: 'reports', element: <AdminReportsPage /> },
          // 발표용 B2B(D-17, T63): 이탈 분석 리포트
          { path: 'churn', element: <AdminChurnPage /> },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
]);
