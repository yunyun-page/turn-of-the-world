# 03c. 오픈소스 타임라인 라이브러리 심층 해부 (TimelineJS3 / vis-timeline / react-chrono / tanstack-virtual)

> 1차 출처: GitHub API 실측(2026-12-26)+각 저장소 README raw 직접 webfetch+Knight Lab Zendesk 공식 지원 스레드+GitHub Issues 검색 노출. 서브에이전트 보완 조사 결과 수신 시 추가 반영(미반영 항목=미확인).

---

## 1. NUKnightLab/TimelineJS3 — 스토리텔링 타임라인 OSS 리더

### 1-1 실측 현황
- stars 3,251 / pushed_at 2026-12-16 / license **MPL-2.0** / archived=false(GitHub API). Issues 페이지 스냅샷: Open 219 / Closed 521(GitHub Issues 목록 검색 노출); API open_issues 230=이슈+PR 합산(보정).
- v2 archived(03e §2)의 후속: "should work with existing Google Spreadsheets, but not existing TimelineJS JSON files" — JSON 포맷 단절 공식 확인(README).

### 1-2 아키텍처(축3) — README 직접
- **사용자 계층 3분할**: ① authoring tool(비개발자, Google Spreadsheet)→embed snippet; ② CMS 플러그인 WordPress(`knight-lab-timelinejs`)/MediaWiki(`Extension:Modern_Timeline`)/Drupal(`views-timelinejs`); ③ 개발자: npm `@knight-lab/timelinejs` ES6 import(Timeline class+CSS) 또는 iframe embed model.
- **데이터 모델**: JSON configuration file format(공식 docs 링크) + Google Sheets 2벡터(2020 API 변경 대응 blog knightlab.northwestern.edu/2020/09/16/timelinejs-update-2).
- **media types** 문서: 이미지/비디오/트위터 등 슬라이드 미디어 타입 체계.
- **API**: instantiate-in-page vs iframe embed; API.md "because TimelineJS's primary use case is the embedded iframe, some of these methods have not been thoroughly tested"(README 경고문 인용) — iframe 우선 설계의 테스트 사각 공식 인정.

### 1-3 성능(축4) — 실사용자 1차 증언(Knight Lab Zendesk `Maximum number of Events on a timeline?`)
- Kenneth Whitmore(2024-09-24): *"when there are a lot of events, getting to a specific event becomes burdensome with just scrolling and limited zoom capability"* / *"some photos I link to are not showing up, apparently due to Google Sites permissions"*.
- Daniel Demmel(2025-06-28): *"~5000 items (just basic text nodes as slides) took about half a minute to initialise on a Macbook Pro M2 Max and afterwards any interactions were lagging for seconds. So in other words, completely unusable... switched to visjs/vis-timeline which looks very basic, but can handle lots of timeline elements."* — **5000 items 임계 실측**.
- ai.mvfm.digital 운영자: *"more than 500 entries... zoom (for current events it is difficult to see each one individually in the bottom bar -- increasing the zoom levels led to performance issues). I have implemented some server-side filters"* — 줌 레벨 성능 문제+서버 필터 회피 사례.

### 1-4 안정성(축5) — 외부 SaaS 의존 리스크
- Issue #667(2020-11-18): 전 타임라인 "Timeline configuration has no events" 대량 발생; JoeGermuska: *"Some Google Sheets change has (once again, unfortunately) broken Timeline's ability to call for the configuration data"*; 해결=Sheets 공유 설정 "Anyone on the internet with this link can view"(Mednikov 댓글로 다수 구제).
- Issue #890(2025-03-10): 401 Unauthorized fetching sheets data 재발; Knight Lab 2020 blog: Changes to Google's APIs in 2020 led us to change how TimelineJS gets data... many thousands of timelines created the other way, we didn't change authoring instructions.
- WordPress 지원 스레드(7yr ago): "if you ever need support, phewf, go elsewhere. It's taken me nearly 48 hours to get answers..." — 지원 공백.
- Issues 목록(검색 노출): #908 "All but one example sites are gone"(2026-11-06), #904 tl-timenav transparent 요청(2025-12-30), #902 headline formatting disable(2025-11-17), #900 ES6+Symfony Asset-Mapper(2025-09-18), #898 로딩 불가(2025-08-25), #897 모바일 링크(2025-08-22), #896 TwitterEmbed 단일 요소 가정 버그(2025-06-11, JoeGermuska), #893 locale 파일 추가 요청(2025-04-16), #889 package.json main/exports 필드 누락(2025-03-05), #886 Firefox nav horizontal scroll 미지원(미확인 일자).

### 1-5 TOTW 1:1 대조
- TOTW는 Google Sheets 의존 없음(빌드타임 정적 JSON 자체 생성 `vite.config.ts:24-64`) → #667/#890 계열 플랫폼 정책 리스크 구조 부재(강점).
- TOTW totalCount=208건은 TimelineJS3 500 items "zoom 성능 이슈" 보고 영역에 근접 — IndexOverlay 208카드 전량 DOM+월 점프 smooth scroll(`IndexOverlay.tsx:158`)는 500 items급 부하 시 lag 가능성(미실측). Track C 가상화 근거.
- TimelineJS3 iframe embed 우선 설계는 테스트 사각(API.md 경고) — TOTW 단일 페이지 first-class DOM 대비 우위이나 embed 공유 기능 부재(Track B 공유/임베드).

## 2. visjs/vis-timeline — 대량 데이터 타임라인 코어

### 2-1 실측+README 직접
- stars 2,594 / pushed 2026-12-25 / license **Apache-2.0 OR MIT dual**(README: "You can choose between one of them") / open_issues 316 / archived=false.
- README 기능 전량: items single date or range(start/end); **freely move and zoom by dragging and scrolling**; items create/edit/delete; **time scale auto adjusted milliseconds to years**; DataSet two-way data-binding; 4 builds(standalone dependency-free bloat 주의 / peer(vis-data+moment locales 직접 로드) / esnext bundler용 / legacy deprecated).
- deps exclusion build flag `npm run build -- -e moment,hammerjs`; hammerjs=터치 제스처 의존 명시.
- Copyright Almende B.V. 2014-2017 + vis.js contributors 2017-2025.
- TiddlyWiki 포럼(2025-04-03) 실사용 비교: "The Knightlab Timeline is better at parsing different date-Types and has a far better visualization" vs vis.js "overlapping events" 플러그인 이슈 스레드 존재(talk.tiddlywiki.org/t/timeline-vis-js-kixam-emkay-plugin-overlapping-events/11947).

### 2-2 TOTW 대조
- Range items(시작~종료 이벤트) 지원 — TOTW IssueItem.date 단일 날짜+WeekEntry.dateRange 문자열만(`src/types/chronicle.ts`). 다일 연속 사건(전쟁·재난 기간) 표현 gap → Track B/C 데이터 모델 확장 벤치마크.
- zoom/pan millisecond~year scale auto — TOTW 스케일 고정(월/연도 점프). Track C 스크러버 확장 시 Range+scale auto 참고.
- DataSet two-way binding — TOTW props/state 수동; 대량 편집기 없다면 도입 불필요(도입 판단 근거).
- hammerjs 터치 의존=번들 +? TOTW 터치는 직접 TouchEvent 구현(`useWeekNavigation.ts:163-192`)으로 의존 없음(유지).

## 3. prabhuignoto/react-chrono v3 — React 타임라인 카드 컴포넌트

### 3-1 실측+README 직접(전량)
- stars 4,200 / pushed 2025-12-29 / **MIT** / open_issues 19 / last commit 2025-12-12 "Cleanup + Minor enhancements... PR #598"(검색 노출).
- **v3.0 grouped API** 전량: layout/interaction/content/display/media/animation/style/accessibility/i18n 그룹; mode horizontal/vertical/alternating/horizontal-all 4종; theme 36 properties; darkMode; i18n 60+ text elements(프랑스어 예시 navigation first/next/previous/search placeholder/noResults); nested timelines(children=<Chrono/>); custom components; fullscreen mode; sticky toolbar; **keyboardNavigation arrow keys+Home/End+Escape**; real-time search toolbar highlight; slideshow(duration/type fade, progress indicators); media IMAGE/VIDEO/YouTube auto-play when active; intersection-observer lazy images; zero-runtime CSS Vanilla Extract; Day.js; React 18.2+/19+; **v2→v3 full backward compatibility mapping table**(borderLessCards→display.borderless 등 9항).
- 배지: bundlephobia minzip, coveralls coverage, snyk vulnerabilities, Codacy grade, Azure build.

### 3-2 TOTW 1:1 대조(축2 결정적)
- **keyboardNavigation Home/End quick jumps** — TOTW 키보드는 ←/→/↑/↓/G/F/Esc뿐(Home/End=연대기 처음/끝 없음) → Track A 즉시 차용 후보(`useWeekNavigation.ts:81-109`).
- **real-time search toolbar** — TOTW 검색 없음 → Track B.
- **slideshow auto-play progress indicators** — TOTW Space 자동재생 미구현(01 §1.3-4) → react-chrono slideshow 구현(animation.slideshow.enabled/duration/type)이 레퍼런스.
- **i18n 60+ elements+fallbacks+interpolation type-safe** — TOTW 한국어 하드코딩 UI 문자열 전량(컴포넌트 카피) → Track C i18n 파일 분리 벤치마크(StoryMapJS xx.json 계열과 동일 방향).
- **v2→v3 backward compat** — TimelineJS v2→v3 JSON 단절(03e §2) 대비 대조적; TOTW 데이터 스키마 진화 시 compat 정책 근거.
- WCAG AA/mobile first 주장(README 카피) — TOTW WCAG 2.2 AA README:15 주장과 비교 대상.

### 3-4 TOTW 도입 판단
react-chrono는 4,200 stars+MIT+React19 호환이나 카드 타임라인(축 중앙) UI로 TOTW 풀스크린 사진 에디토리얼과 형태 상이 → 직접 도입보다 **패턴 차용**(keyboard Home/End, search toolbar, slideshow progress, i18n 구조) 권장(Phase 4 근거).

## 4. tanstack/virtual — 대량 리스트 가상화

### 4-1 실측+README 직접
- stars 7,272 / pushed 2026-12-23 / **MIT** / open_issues 72; semantic-release; Cloudflare partner(README Partners).
- README 전량: headless framework-agnostic; vertical/horizontal/grid 단일 hook/function; **10-15kb lightweight**; dynamic & measured sizing; 60FPS scrolling sticky items window-scrolling utilities; React/Vue/Svelte/Solid/Svelte(README API stars earlier).

### 4-2 TOTW 대조(축4)
- IndexOverlay 208카드 전량 DOM(`IndexOverlay.tsx:257-266` grid) → TanStack Virtual windowing 도입 시 208건 썸네일 DOM 80x64 고정 크기 가상화 가능(estimatedSize) — Track C 구체 구현안.
- 히어로 스트림 자체는 1화면 1이슈라 가상화 불필요(208 전량 preload radius2로 커버) — IndexOverlay/인덱스 그리드만 대상.

## 5. 교차 결론(축3·4·5)
- TimelineJS3: 외부 의존(Sheets) 리스크+5000 items 성능 한계 실측=차용 시 경계 사례.
- vis-timeline: 대량+Range+scale auto 최강 코어(dual license 호환).
- react-chrono v3: UX 패턴(키보드 Home/End, search, slideshow progress, i18n 60+, backward compat) 최강.
- tanstack/virtual: 10-15kb 가상화 인프라.
- TOTW 현재: Sheets 의존 없음(강점 유지), 208건 소량(가상화 미필요 현재), 키보드 Home/End·검색·슬라이드쇼·i18n 부재(격차).
