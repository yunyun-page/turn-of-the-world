# 00. FINAL REVIEW — TOTW 벤치마킹 종합 검토물 및 고도화 청사진

> Phase 1~3 전량 통합(`01-as-is-baseline.md`, `02-discovery-and-selection.md`, `03-deep-dive-analysis.md`+`03a~03e`). 의사결정자 1차 검토용. 모든 [벤치마크 출처]는 03x 파일 내 1차 URL 인용; 현재 프로젝트 문제점은 실제 파일·모듈 경로 명시.

---

## 1. Executive Summary & 자동 결정 내역

### 1-1 현재 프로젝트 객관적 위치
TOTW는 "세계 사건 연대기 풀스크린 스트림"이라는 좁은 도메인에서 **AP/Reuters 연도 회고 에디토리얼(사진+서사)과 타임라인 SaaS(Tiki-Toki 계열) 사이의 미개척 지점**에 위치. 기술 기반(빌드타임 파생 정적 JSON 청크+CSP self+Cloudflare Pages+WCAG AA)은 OSS 레퍼런스 대비 외부 의존 리스크가 낮은 우위(TimelineJS3 Sheets 의존 리스크 03c §1-4 대조). 반면 콘텐츠 완성도(2026 W53 슬롯3·2027 미노출·무이미지3), 2차원 탐색(카테고리·검색·테마 클러스터), 키보드 Home/End·슬라이드쇼, i18n 파일 분리, IndexOverlay 가상화, E2E 부재가 결정적 격차.

### 1-2 가장 치명적인 격차 5가지
1. **연대기 완결성**: 2026 W53 슬롯 3건 placeholder(`2026-w53-slot-1/2/3`), 2027 데이터 156건 전부 슬롯+연도 선택기 미노출(`src/data/years.json` 단일연도) → "12월 넷째 주" 끝에서 연대기 단절(Reuters One photo every week 52주 커버리지 대비 03a §2-2).
2. **탐색 2차원 부재**: 카테고리 필터·검색·테마(In Depth) 클러스터 없음 — AP In Depth(03a §1-1), react-chrono search toolbar(03c §3-1), Tiki-Toki search/filter(03b §1-1) 대비 기능 완성도 격차.
3. **키보드·자동재생 UX 미완성**: PROJECT_SPEC 명세 Space 자동재생 미구현, Home/End 처음/끝 점프 없음(react-chrono keyboardNavigation 대비 03c §3-2), 숫자키 1~4 폐기 후 대체 없음.
4. **모바일 밀집 레이아웃**: `<lg`에서 media aspect 16/10 max-h-[45dvh] 쌓기 구조(`FocusIssueStage.tsx:106`) — 구버전 S2-01(667x375 잘림) 계열 재현 위험(01 §3.4).
5. **테스트·관측성 공백**: useWeekNavigation/URL sync/모달 E2E 없음(01 §4.5), 무음 실패 프리페치(`App.tsx:197-200` !isBlocking return), StoryMapJS robot_tests 대조(03d §2-1).

### 1-3 가장 강력한 벤치마크 톱3
1. **react-chrono v3**(MIT 4,200 stars): UX 패턴 전부재(keyboard Home/End+Escape, real-time search, slideshow progress+i18n 60+, v2→v3 backward compat) — Track A/B 차용 1순위(03c §3).
2. **AP Top 100 Photos 2026**: 에디터 서사+In Depth 클러스터+graphic 경고+CREDITS 체계 — 콘텐츠 완성도 차별화 벤치(03a §1).
3. **visjs/vis-timeline**(Apache/MIT dual, active): Range items+scale auto millisecond~year+DataSet — Track C 데이터 모델/스크러버 확장 벤치(03c §2).

### 1-4 자동 결정 내역(에이전트 추천 값으로 자율 결정)
| 결정 항목 | 선택(추천) | 근거 |
| --- | --- | --- |
| 벤치마킹 대상 11종 선정 | 02 §2-2 | GitHub 실측 활성도+도메인 동형성+라이선스 호환; 제외 사유 02 §2-3 |
| 비교 축 6개 순서 | 기능→UX→아키텍처→성능→안정성→피드백 | Phase 3 지시 순서 준수 |
| Track 분류 기준 | A 즉시/기존 구조 유지, B 차별화 기능, C 구조 리팩토링 | 임팩트 속도 vs breaking change 크기 |
| 라이선스 차용 판단 | MIT/Apache-2.0/MPL-2.0 계열만 코드 차용, SaaS 기능은 패턴만 | TOTW private repo+CC BY-SA 데이터 출처 체계 충돌 회피 |
| i18n 방향 | StoryMapJS xx.json+react-chrono grouped i18n 병행 | 03d §2-2/03c §3-2 |
| 가상화 도입 범위 | IndexOverlay만(히어로 스트림 제외) | 208건 그리드+고정 썸네일 크기 추정 가능 |
| 슬롯 placeholder 정책 | 사용자 노출 문구 즉시 교체(개발 용어 제거) | 01 §1.3-1/§1.3-10 S2-13 계열 |
| 피드백 채널 | GitHub Issues 공개 저장소 이관 시 Issue 템플릿+공지 배너 | 현재 채널 부재(축6 미탐지) |

---

## 2. 종합 비교 매트릭스(표)

| 비교 항목 | 현재 프로젝트(TOTW) | AP Top100 | Reuters Week | Tiki-Toki | ChronoFlo | TimelineJS3 | vis-timeline | react-chrono v3 | Histography | StoryMapJS |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 기능: 연대기 스트림 | 208건 날짜순 1화면1이슈 | 100선 순차 | 주차별 1사진 | 뷰어 임베드 | 뷰어 | 슬라이드 쇼 | 아이템 축 | 4 mode 카드 | dot constellation | 슬라이드+지도 |
| 기능: 카테고리 | 칩 배지만 | In Depth 클러스터 | (미확인) | Category Band+color-code | accent color 커스텀 | 없음(슬라이드) | groups | theme 36 | war/inventions slice | 없음 |
| 기능: 검색 | 없음 | (페이지) | (미확인) | built-in search/filter | (미확인) | 없음 | API | real-time search toolbar | 테마 slice | 없음 |
| 기능: 키보드 | ←/→/↑/↓ G F Esc | (미확인) | (미확인) | (미확인) | (미확인) | nav 화살표 | pan/zoom drag | arrow+Home/End+Esc | 마우스 중심 | 화살표 슬라이드 |
| 기능: 자동재생 | 미구현(Space 명세만) | (미확인) | (미확인) | animate through | (미확인) | 없음 | 없음 | slideshow duration/type/progress | 없음 | auto-advance?(미확인) |
| UX: 투어/온보딩 | sr-only 텍스트만 | 인트로 서사 | 월별 서사 | (미확인) | (미확인) | 없음 | 없음 | sticky toolbar | 3단계 Got It 투어+FEELING LUCKY | 없음 |
| UX: graphic 경고 | 없음 | 배너 있음 | 있음(일어판) | (미확인) | (미확인) | 없음 | 없음 | (미확인) | 없음 | 없음 |
| 아키텍처: 데이터 모델 | weeks.json→stream index | 정적 HTML | (미확인) | SaaS DB | SaaS DB | Sheets/JSON slides | DataSet 2-way | items[] cards | wiki crawl→dot | JSON slides+map |
| 아키텍처: embed/공유 | URL 딥링크만 | (페이지) | (미확인) | embed+view quota | embed | iframe embed+CMS 플러그인 | DOM API | npm 컴포넌트 | 사이트 자체 | iframe embed |
| 성능: 대량 처리 | 208건 전량 DOM(인덱스) | webp 순차(미확인) | (미확인) | (미확인) | (미확인) | 5000 items 30초 init lag 실측 | 대량 OK(실사용 전환 사례) | intersection observer lazy | 15,000 dot crash 방지 난제 증언 | (미확인) |
| 성능: 번들 | vendor-react 223KB+JS 51KB+CSS 44KB | (미확인) | (미확인) | (미확인) | (미확인) | iframe CDN | standalone bloat 주의 | bundlephobia badge | (미확인) | (미확인) |
| 라이선스/가격 | 오픈(private repo)/무료 | AP 저작권 | Reuters 유료 라이선스 | SaaS Free~$25/mo | $10~$29.50/mo | MPL-2.0 무료 | Apache-2.0 OR MIT | MIT | 무료(2015) | MPL-2.0 무료 |
| 핵심 강점 | CSP self·정적 청크·WCAG AA·포커스 트랩 native dialog | 에디터 큐레이션 계층 | 주차 커버리지 52 | 4뷰+3D+group edit | 커스터마이징 | 비개발자 authoring | Range+scale auto | UX 패턴 전부재 | 스케일 전환 | map+GigaPixel 사진 모드 |
| 핵심 약점 | 단일연도·슬롯·2차원 탐색 부재·E2E 없음 | 댓글 폐쇄(미확인) | 본문 401(미확인) | embed view quota·상업 금지 | drag 불가 | Sheets 의존·5000 lag·지원 공백 | overlapping events 불만 | 카드 UI 형태 상이 | 단일개발자 정체 | 256 stars 소규모 |

---

## 3. 차용할 베스트 프랙티스 vs 절대 피해야 할 안티패턴

### 3-1 차용(Borrow) — 영역별 핵심 설계 원칙
1. **키보드 Home/End+Escape 완성** (react-chrono interaction.keyboardNavigation, 03c §3-1) → `useWeekNavigation.ts:81-109` 확장.
2. **실시간 검색 도구 모음** (react-chrono display.toolbar.search highlight, 03c §3-1) → IndexOverlay 헤더 스트립 옆 검색.
3. **슬라이드쇼 progress indicators+duration/type fade** (react-chrono animation.slideshow, 03c §3-1) → Space 자동재생 구현 레퍼런스.
4. **i18n 60+ 요소+fallback+interpolation** (react-chrono i18n 프랑스어 예시, 03c §3-1) + **locale xx.json 키 파일 분리 커뮤니티 PR 워크플로** (StoryMapJS README, 03d §2-1) → UI 문자열 파일 분리.
5. **에디터 서사+In Depth 클러스터+CREDITS 바** (AP 03a §1-1) → 연도 인트로·테마 클러스터·최종 크레딧.
6. **graphic content 경고 배너** (AP/Reuters 03a §1-1/§2-1) → 민감 컨텐츠 정책 UI.
7. **Category Band 시간축 카테고리 띠** (Tiki-Toki 03b §1-1) → 월 스크러버/타임라인 보조 띠.
8. **Range items+scale auto ms~year** (vis-timeline 03c §2-1) → 기간 이벤트 데이터 모델+스케일 전환.
9. **GigaPixel 사진 모드 mouseover-only points** (StoryMapJS README 03d §2-1) → 사진 위 오버레이 클러터 최소화 원칙.
10. **온보딩 투어 3단계+FEELING LUCKY era** (Histography webfetch 03d §1-2) → 최초 진입 힌트.
11. **v2→v3 full backward compat mapping** (react-chrono migration table 03c §3-1) → 데이터 스키마/URL 진화 시 호환 정책(TimelineJS v2 단절 반면교사 03e §2).
12. **window-scrolling+sticky items 60FPS** (tanstack/virtual README 03c §4-1) → IndexOverlay windowing.

### 3-2 절대 피해야 할 안티패턴(Avoid)
1. **외부 SaaS 데이터 의존(Google Sheets)** — TimelineJS3 #667/#890 대량 장애+401 재발(03c §1-4): TOTW 유지=빌드타임 정적 JSON.
2. **무한 스크롤/무한 피드** — Artifact HN "2달 전 뉴스까지" 불만(03e §1-1): 유한 연대기 유지.
3. **gamification( streaks)** — Artifact "streaks was a mistake"(03e §1-1).
4. **AI 큐레이션 무시** — Artifact "block해도 같은 카테고리"(03e §1-1): 필터 상태 명시 저장.
5. **포맷 단절 마이그레이션** — TimelineJS v2→v3 JSON no conversion tool(03e §2-1): 변환기+호환 레이어.
6. **Labs 부가기능 소멸** — Google News Timeline Labs 종료(03e §4): 코어 제품화.
7. **단일 개발자 원샷 데모 정체** — Histography 2015 이후(03e §5): CI+데이터 검증 유지.
8. **데스크톱/.NET 종속** — ChronoZoom retired(03e §3): 순수 정적 웹.
9. **사진 위 포인트 항상 표시** — StoryMapJS "Looking at a painting is hard with a bunch of points"(03d §2-1).
10. **iframe embed 우선 테스트 사각** — TimelineJS3 API.md "not thoroughly tested"(03c §1-2): first-class DOM+테스트.
11. **무음 실패 프리페치** — TOTW 현재 `App.tsx:197-200` !isBlocking return(01 §3.3): 관측성 로그 필요.
12. **지원 채널 공백** — TimelineJS3 WordPress "48시간"(03c §1-4): 이슈 템플릿+응답 SLA.

---

## 4. 현재 코드베이스 적용 고도화 청사진 (To-Be Upgrade Plan)

### Track A — 즉시 투입·고임팩트(기존 구조 유지)
| # | 개선안 | [출처/문제/구현/효과/리스크] |
| --- | --- | --- |
| A1 | 슬롯·placeholder 카피 즉시 교체+W53 데이터 백필 | [react-chrono/AP graphic·개발용어 잔류 01 §1.3-1·src/data/2026/weeks.json w53-slot-* headline·사용자 문구 자연어화+수집 파이프라인 우선·신뢰도↑/영향 없음] |
| A2 | 키보드 Home/End 처음·끝 점프+Esc 일원화 | [react-chrono keyboardNavigation 03c §3-2·useWeekNavigation.ts:81-109 Home/End 없음·case 'Home'/'End' 추가 goToIndex(0)/last·탐색 속도↑/단축키 토글 pref 영향 없음] |
| A3 | 빈 상태·에러 통합 상태 UI(0건 연도·청크 404) | [01 §3.3 빈 상태 없음·App.tsx:493-511 로딩 무한 가능·totalCount===0 분기 emptyState 컴포넌트·체감 품질↑/Breaking 없음] |
| A4 | 모바일 `<lg` 극단 뷰포트 미디어 쿼리 분기(667x375) | [S2-01 계열 01 §3.4·FocusIssueStage.tsx:106 max-h-[45dvh]·short-height 시 보조텍스트 축소+스탬프 겹침 방지·렌더링 안정/기존 레이아웃 영향 일부] |
| A5 | 무음 실패 프리페치→console/관측 이벤트+재시도 | [01 §3.3·App.tsx:197-200·catch→onRetryPrefetch 상태+reportOnly·운영성↑/기능 영향 없음] |
| A6 | aria-busy 조건식 정정+Badge 데드코드 제거 | [01 §1.3-9/8·App.tsx:433 연산자 우선순위·src/components/Badge.tsx import 0·우선순위 괄호 명시화+미사용 파일 삭제(PR 리뷰)·a11y 정확성/삭제 Breaking 없음(import 확인 후)] |

### Track B — 핵심 기능·UX 고도화 및 차별화(경쟁작 약점 공략)
| # | 개선안 | [출처/문제/구현/효과/리스크] |
| --- | --- | --- |
| B1 | 실시간 검색 도구(인덱스 오버레이+스트림 필터) | [react-chrono search toolbar 03c §3-1·검색 부재 01 §1.4·IndexOverlay 헤더 search input highlight 매치·파워유저 유지/번들 +30KB 이내·Breaking: IndexOverlay props 추가(기존 렌더 영향 없음)] |
| B2 | Space 슬라이드쇼(progress+duration fade) | [react-chrono slideshow+PROJECT_SPEC:182 명세 미구현 01 §1.3-4·useWeekNavigation Space case+ProgressBar dock·명세 복원/단축키 토글 연동 필요] |
| B3 | 카테고리 시간축 띠+필터 칩(Tiki-Toki Category Band) | [03b §1-2·칩 배지만·nav.monthCounts 기반 띠 렌더+필터 state URL 동기화·경쟁 대비 탐색 우위/기존 월 점프 영향 없음] |
| B4 | 연도 인트로 서사+In Depth 테마 클러스터+CREDITS 바 | [AP 03a §1-1·인트로 없음·months.json themeLine 활용 연도 intro.json+클러스터 weeks.json weekTheme 필드 재사용·에디토리얼 완성도/데이터 스키마 확장(검증 스크립트 병행)·Breaking: intro.json 신규 에셋 추가 기존 무영향] |
| B5 | graphic content 경고+민감 필터 | [AP/Reuters 03a §1-1·없음·IssueItem.sensitive 플래그+배너+blur 옵트인·신뢰/이탈 방지/데이터 필드 추가] |
| B6 | 공유 버튼+클립보드+OG 동적(사건별) | [01 §1.4 공유 부재·정적 OG index.html:13-28·navigator.clipboard+share API+path 기반 OG override·바이럴/SSR 없는 SPA 한계 헤더 fallback] |
| B7 | 온보딩 투어 3단계+era 점프(FEELING LUCKY) | [Histography 03d §1-2·sr-only만·localStorage 1회 플래그+monthTheme era 뱃지·첫방문 이탈↓/투어 스킵 필요] |
| B8 | 2027 연도 노출+연도 캐스케이드(Year→Month→Week→Day) | [Reuters cascade 03a §2-2·years.json 단일연도 01 §1.3-3·years.json 2027 추가+슬롯 데이터 우선 백필·다년도 완성/2027 슬롯 노출 리스크=카피 정책 선행] |

### Track C — 구조적 리팩토링·성능 스케일링(장기)
| # | 개선안 | [출처/문제/구현/효과/리스크] |
| --- | --- | --- |
| C1 | IndexOverlay windowing(TanStack Virtual) | [03c §4-2·208카드 전량 DOM IndexOverlay.tsx:257-266·useVirtualizer estimateSize 112px overscan 4·500 items급 대응/라이브러리 의존 추가+접근성 유지] |
| C2 | 상태 모델 2차원화(월×카테고리 뷰) → zustand/store 분리 검토 | [01 §2.5-1 단일 activeIndex·App.tsx 546라인·filterIndex view state+store slice·확장성/기존 props drilling 영향(Breaking: 컴포넌트 props 시그니처) |
| C3 | i18n UI 문자열 파일 분리(xx.json+grouped) | [StoryMapJS 03d §2-1+react-chrono 03c §3-1·한국어 하드코딩·src/lib/lang.ts 확장 locale/*.json+fallback·다국어/저작권 표기 정책/전수 교체 Breaking] |
| C4 | 데이터 모델 기간 이벤트(Range)+스케일 전환 스크러버 | [vis-timeline 03c §2·IssueItem.date 단일+WeekEntry.dateRange 문자열·start/end 필드+vis Range 패턴 차용/다년도 스케일 UI/스키마 Breaking+verify-data 병행] |
| C5 | E2E robot_tests 도입+useWeekNavigation 단위 테스트 | [StoryMapJS robot_tests 03d §2-1·01 §4.5 공백·Playwright smoke core paths·회귀 방지/CI 시간↑] |
| C6 | 연도간 청크 메모리 관리(LRU)+preload radius 네트워크 적응 고도화 | [01 §2.5-3 누적·App.tsx monthsState·unload previous year chunks+saveData 2g 이미 radius0 유지·모바일 데이터/기존 prefetch 영향 없음] |
| C7 | 관측성(에러 경계+사용자 피드백 채널 GitHub Issues 템플릿) | [03c §1-4 지원 공백·채널 부재·ErrorBoundary+이슈 링크 배너·운영성/저장소 정책] |

---

## 5. 검증된 1차 출처 목록
- AP Top 100 Photos 2026 프로젝트 직접 열람: https://apnews.com/projects/top-100-ap-photos-2026/ (2026-12-26)
- Reuters pictures 허브+원포토에브리위크 검색 노출: https://www.reuters.com/pictures/year-in-pictures , https://reuters.com/pictures/one-defining-photo-every-week-2025-2025-11-25/ (본문 401→미확인 부분 표기)
- Tiki-Toki 공식: https://www.tiki-toki.com/ (가격 계층 전량, ©2026 Webalon Ltd)
- Preceden 24종 비교(2026-11-24): https://www.preceden.com/timeline-makers
- TimelineJS3 README/LICENSE: https://github.com/NUKnightLab/TimelineJS3 , raw LICENSE MPL-2.0; v2 archived README: https://github.com/NUKnightLab/TimelineJS
- Knight Lab Zendesk 스케일 스레드: https://knightlab.zendesk.com/hc/en-us/articles/211630486-Maximum-number-of-Events-on-a-timeline
- TimelineJS3 Issues #667/#890: https://github.com/NUKnightLab/TimelineJS3/issues/667 , /issues/890 ; Issues 목록 /issues
- Knight Lab Sheets 변경 공지: https://knightlab.northwestern.edu/2016/11/21/a-google-spreadsheets-change-affecting-timelinejs-users , https://knightlab.northwestern.edu/2020/09/16/timelinejs-update-2/index.html
- vis-timeline README/LICENSE: https://github.com/visjs/vis-timeline (Apache-2.0 OR MIT dual)
- react-chrono README v3: https://github.com/prabhuignoto/react-chrono (MIT, grouped API 전량)
- TanStack Virtual README: https://github.com/TanStack/virtual (MIT)
- StoryMapJS repo/LICENSE/README: https://github.com/NUKnightLab/StoryMapJS (MPL-2.0, Stamen CC BY 3.0/OSM CC BY-SA 고지)
- Histography: https://histography.io/ 직접+Adobe blog https://blog.adobe.com/en/publish/2015/12/03/data-meets-design + Smashing https://www.smashingmagazine.com/2016/09/interview-with-matan-stauber + FWA https://thefwa.com/cases/histography
- Artifact: TechCrunch https://techcrunch.com/2024/01/18/why-artifact-from-instagrams-founders-failed-shut-down/ , post-mortem medium.com/artifact-news/shutting-down-artifact-1e70de46d419, HN https://news.ycombinator.com/item?id=38975390 , Failory https://newsletter.failory.com/p/why-artifact-failed
- ChronoZoom retired: https://www.microsoft.com/en-us/research/project/chronozoom/
- Google News Timeline: https://news.googleblog.com/2009/04/introducing-google-news-timeline.html , https://searchengineland.com/google-squared-news-timeline-get-added-to-googles-chopping-block-90549 , https://www.seroundtable.com/google-timeline-search-14311.html
- Wikipedia Current events Jan 2026 직접: https://en.wikipedia.org/wiki/Portal:Current_events/January_2026
- awesome-timeline-explorers README(CC0): https://github.com/ranjithrajv/awesome-timeline-explorers
- GitHub API 실측 stars/pushed/license(2026-12-26): api.github.com/repos/{repo} 14종(02 §1-2)
