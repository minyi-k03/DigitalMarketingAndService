# N5 웹 검색 초안 (직접 확인 전, 기록표에 옮기지 않는다)

2026-11-12에 웹 검색으로 모은 **미확인 초안**이다. 출처 대부분이 블로그·비교 사이트이고 공식 페이지는 거의 확인하지 못했다.
`n5-cancel-path-verification.md`의 "직접 확인한 값만 적는다" 원칙에 따라, 이 파일의 값은 사용자가 해지 화면에서 맞는지 대조한 뒤에만 기록표로 옮긴다.
클릭 수·팝업 횟수(다크패턴 원점수)·해지 화면 주소(`escapeLink`)는 검색으로 얻을 수 없어 전부 비어 있다.

| # | 서비스 | 월 요금(초안) | 무료체험(초안) | 해지 위치(초안) | 해지 후 이용 | 대조할 점 |
| :-- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | YouTube Premium | 웹·Android 14,900원, iOS 19,500원 | 1개월(계정당 1회) | 구매 항목 및 멤버십 → 멤버십 관리 | 결제 기간 끝까지(`RETAIN_UNTIL_END`) | 결제 경로(웹·iOS·통신사)에 따라 해지 위치가 다름. 가격은 블로그 한 곳 |
| 2 | Microsoft 365 | Personal 125,000원/년, Family 155,000원/년 | 미확인 | Microsoft 계정 → 서비스 및 구독 → 관리 → 취소 또는 반복 청구 끄기 | 현재 청구 기간 끝까지 | 월 요금이 없고 연 요금뿐. 한국 무료체험이 지금도 있는지 |
| 3 | Google AI Plus(한국 학생 혜택) | 정상가 못 찾음(7,300원은 AI Pro 학생가라는 블로그 한 곳, 대상 아님) | 학생 12개월 무료(SheerID 학생 인증) | Google 계정 → 결제 및 구독 → Google One 구독 취소 | 혜택 기간 끝까지 | 사용자가 AI Pro → AI Plus 변경을 확인함(2026-11-12). 무료 기간이 끝나면 정상가가 자동 청구되므로 그 금액과 12개월이 맞는지 |
| 4 | 쿠팡 와우 | 7,890원(2026-06 이후 신규 요금은 출처 간 불일치) | 30일 | 마이쿠팡 → 와우 멤버십 → 해지하기 → 혜택 포기 안내 → 완료 | 결제 기간 끝까지(출처 불명확) | 해지 중간에 설득 화면이 몇 번 나오는지 |
| 5 | 배민클럽 | 못 찾음 | 계정당 1회 | 마이배민 → 배민클럽 → 하단 해지하기 → 사유 선택 → 해지 | 출처마다 다름(체험 중 해지 시 즉시 종료라는 글이 있음) | 요금, 체험 중 해지하면 즉시 끝나는지, 장기 상품 중도 해지 위약금 |
| 6 | 티빙 | 못 찾음 | 첫 달 무료(출처 약함) | MY → 이용권/캐시 내역 → 변경/해지 → 정기결제 해지 | 결제 기간 끝까지 | 앱스토어·Google Play 결제분은 티빙 안에서 해지 불가. 요금제별 요금 |
| 7 | Spotify | Duo 16,350원(판매 사이트), 개인 요금 못 찾음 | 못 찾음 | 계정 페이지 → 요금제 변경 → 프리미엄 취소 | 결제 기간 끝까지 | 무료체험이 있는지, 개인·학생 요금 |
| 8 | 네이버플러스 멤버십 | 못 찾음 | 못 찾음 | 네이버 앱 프로필 → MY 멤버십 → 설정 → 멤버십 관리 → 멤버십 해지하기 | 결제 기간 끝까지(즉시 종료 선택지도 있음) | 요금, 무료체험이 지금 있는지, 해지 시 적립금이 사라지는지 |
| 9 | Duolingo Super | 개인 1년 약 112,000원(월 환산 약 9,000원) | 약 14일 | 웹: 프로필 → 설정 → 구독 → 구독 취소 | 결제 기간 끝까지 | 앱스토어 결제는 스토어에서 해지. 한국 가격 |
| 10 | Adobe Creative Cloud | 첫 해 월 58,200원, 이후 78,100원(연 약정, 월 납부) | 체험 있음(사용자 확인 2026-11-12), 기간은 7일이라는 설명이 있으나 검색으로는 못 찾음 | Adobe 계정 → 플랜 관리 → 해지 | 확인 못 함 | 연 약정 중도 해지 수수료(이미 받은 할인액 + 연 약정액의 10%라는 설명). 무료체험이 없으면 대상에서 뺄지 |

## 이 초안으로 알게 된 것

- **해지 위치는 대부분 찾았다.** 사용자는 각 단계를 따라가며 클릭 수와 팝업만 세면 된다.
- **월 요금은 6개가 비어 있거나 불확실하다**(Microsoft 365, 배민클럽, 티빙, Spotify, 네이버플러스, Google AI Pro). 가입·결제 화면에서 보면 바로 확인된다.
- **무료체험 존재 여부를 검색으로 확인하지 못한 서비스**: Microsoft 365, 티빙(약함), Spotify, 네이버플러스, Adobe. 체험이 없으면 이 앱의 대상이 될 수 없으므로 먼저 확인한다.
- **Google AI Pro**는 학생 혜택이 AI Plus로 바뀌었을 가능성이 있다. 대상 이름을 먼저 확인한다.
- **Adobe**는 연 약정 중도 해지 수수료가 있어 시연 가치가 높다. 무료체험이 있는 것은 사용자가 확인했다(2026-11-12). 체험 기간(일)과 체험 후 어떤 요금제로 바뀌는지는 가입 화면에서 확인한다.

## 출처 (모두 2차 자료, 접속일 2026-11-12)

- YouTube Premium: [yellowit.co.kr](https://yellowit.co.kr/tag/%ec%9c%a0%ed%8a%9c%eb%b8%8c-%ed%94%84%eb%a6%ac%eb%af%b8%ec%97%84-%ea%b0%80%ea%b2%a9/), [braindetox.kr](https://braindetox.kr/posts/youtube_premium_setup_guide.html)
- Microsoft 365: [yellowit.co.kr](https://yellowit.co.kr/it-review/%EC%98%A4%ED%94%BC%EC%8A%A4365-%EC%9E%90%EB%8F%99%EA%B2%B0%EC%A0%9C-%EC%B7%A8%EC%86%8C-%EC%B2%B4%ED%97%98%ED%8C%90-%EA%B0%B1%EC%8B%A0%ED%95%B4%EC%A7%80/), [Microsoft 한국 OneDrive 요금제](https://microsoft.com/ko-kr/microsoft-365/onedrive/compare-onedrive-plans)
- Google AI Pro: [Google One 학생 혜택](https://one.google.com/offer/studentoffer8?hl=ko-KR), [yellowit.co.kr](https://yellowit.co.kr/it-review/%eb%8c%80%ed%95%99%ec%83%9d-%ec%a0%9c%eb%af%b8%eb%82%98%ec%9d%b4-%eb%ac%b4%eb%a3%8c-1%eb%85%84-%ec%8b%a0%ec%b2%ad%eb%b0%a9%eb%b2%95%ef%bd%9cgoogle-ai-plus-%ed%95%99%ec%83%9d-%ec%9a%94%ea%b8%88/)
- 쿠팡 와우: [funissu.com 해지 안내](https://funissu.com/coupang-rocket-wow-membership-cancel/), [funissu.com 가격·가입](https://funissu.com/coupang-rocket-wow-membership)
- 배민클럽: [foxcg.com](https://foxcg.com/baeminclub-cancellation/), [funissu.com](https://funissu.com/baemin-club-cancellation-refund/)
- 티빙: [brunch.co.kr](https://brunch.co.kr/@freeplanner/26), [LG U+ 제휴 안내](https://www.lguplus.com/pogg/product/유독-티빙-월정액-이용권)
- Spotify: [banksalad.com](https://www.banksalad.com/articles/%EC%8A%A4%ED%8F%AC%ED%8B%B0%ED%8C%8C%EC%9D%B4-%EA%B0%80%EA%B2%A9-%EC%9A%94%EA%B8%88%EC%A0%9C-%EB%AC%B4%EB%A3%8C-%ED%95%B4%EC%A7%80-%ED%99%98%EB%B6%88), [resubs.app](https://resubs.app/ko/resources/how-to-cancel-spotify)
- 네이버플러스: [daum 해지 안내](https://v.daum.net/v/tFVDGmWICA), [jab-guyver.co.kr](https://jab-guyver.co.kr/2237)
- Duolingo: [brunch.co.kr](https://brunch.co.kr/@funs/53), [resubs.app](https://resubs.app/ko/resources/how-to-cancel-duolingo)
- Adobe: [Adobe 한국 프로모션 약관](https://www.adobe.com/kr/offer-terms/cc-full-special-offer-intro.html), [Adobe 커뮤니티 FAQ](https://community.adobe.com/%EA%B3%B5%EC%A7%80%EC%82%AC%ED%95%AD-334/faq-adobe-%EA%B5%AC%EB%8F%85%EB%A3%8C%EC%99%80-%EA%B5%AC%EB%8F%85-%EC%B7%A8%EC%86%8C-%ED%99%98%EB%B6%88-%EA%B3%84%EC%A0%95-03-26update-1003460/index13.html)
