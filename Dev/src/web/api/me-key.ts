/** 로그인한 계정(`useMe`)의 캐시 키. 화면 밖 로직(로그아웃 정리)과 테스트도 쓰도록 `fetch`·`window`와 분리한다 */
export const ME_QUERY_KEY = ['me'] as const;
