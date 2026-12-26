# 01. AS-IS Baseline — TOTW(Turn of the World) 현재 코드베이스 정밀 진단

> 작성: 벤치마킹 조사 Phase 1 (현재 프로젝트 기준점 확정)
> 대상 커밋: `e56a0fa` (docs: AGENTS.md 및 README.md 최신 코드 기준 갱신) / 작업 트리 clean, `reports/` untracked
> 모든 파일 경로는 프로젝트 루트(`C:\Users\qqeew\Projects\turn-of-the-world`) 기준. 인용한 라인 번호는 파일의 실제 라인.

---

## 1. 제품 정의 및 실제 기능 인벤토리

### 1.1 제품 정의 (README.md:1-8, PROJECT_SPEC.md:1-6)
풀스크린 인터랙티브 연대기 웹 앱. "세상의 주요 사건을 한 화면에 하나씩(풀스크린) 넘겨보는" 앱. 주차/고정 페이지 구분 없이 1월~12월 전체 사건을 **날짜순 연속 스트림**으로 탐색. 운영 URL `https://turn-of-the-world.pages.dev/`, 호스팅 Cloudflare Pages.

### 1.2 실제 구현된 기능 인벤토리 (동작 기준)
| 기능 | 구현 위치 | 상태 |
| --- | --- | --- |
| 날짜순 연속 스트림 탐색(←/→, 휠) | `src/hooks/useWeekNavigation.ts:81-89,116-161` | 동작 |
| 월 이동(↑/↓ 첫 사건 점프) | `useWeekNavigation.ts:55-65` (monthStartIndices 기반 순환) | 동작 |
| 전체 연대기 인덱스 오버레이(G) | `src/components/IndexOverlay.tsx` + `src/App.tsx:233-255,364-405` | 동작(온디맨드 매니페스트) |
| 사진 라이트박스(F, 네이티브 `<dialog>`) | `src/components/FocusIssueStage.tsx:283-346` + `src/components/ModalDialog.tsx` | 동작 |
| Esc 오버레이 닫기 | `useWeekNavigation.ts:71-74` | 동작 |
| 단일 키 단축키(G,F) 토글 pref | `src/App.tsx:26,34-40,377-387` localStorage `totw-pref:shortcuts-enabled` | 동작 |
| 모바일 좌우 스와이프 이전/다음 사건 | `useWeekNavigation.ts:163-192` (SWIPE_THRESHOLD=50px, 수직 우선) | 동작 |
| 연도 선택기 | `src/components/TopBar.tsx:53-74` (`years.json` 연동) | 동작(2026 단일) |
| 월 버튼 네비게이션 | `TopBar.tsx:130-172` (월 첫 사건 인덱스 점프) | 동작 |
| URL 동기화 `/{year}/{MM}/{NN}` | `src/App.tsx:324-354` (replaceState 초기 1회→pushState, popstate 핸들러 `App.tsx:297-322`) | 동작 |
| 레거시 딥링크 `/{year}/w{NN}`, `?y=&w=` | `src/lib/location.ts:15-42,63-79` | 동작(호환 유지) |
| 사용자 시작 업데이트 배너 | `src/hooks/useAppUpdate.ts` + `src/components/UpdateBanner.tsx` | 동작(폴링 60s, 탭 가시 시만) |
| 스킵 링크/라이브 알리미/모달 포커스 | `src/App.tsx:435-444`, `LiveAnnouncer.tsx`, `ModalDialog.tsx:17` (브라우저 top-layer inert) | 동작 |
| 이미지 프리로드(전후 radius 2, 동시 2) | `src/hooks/useImagePreload.ts` | 동작 |
| 연도별 월 청크 온디맨드 로드+경계 프리페치 | `src/App.tsx:175-230` (EDGE_PREFETCH_RADIUS=4, `App.tsx:26`) | 동작 |
| 인덱스 오버레이 월 섹션 점프(스무스 스크롤+scrollend 보정) | `IndexOverlay.tsx:133-159` | 동작 |

### 1.3 미완성·임시 처리 영역 (Gap 후보)
1. **2026 W53 슬롯 3건**: `src/data/2026/weeks.json` 내 `2026-w53-slot-1/2/3` — 헤드라인 `12월 넷째 주 · 문화/스포츠/국제 주요 소식 준비 중`(검증 직접 확인). 스트림에서 `hasReal`이 true면 슬롯 제외(`src/lib/chronicleStream.ts:36-40`)하나 W53 슬롯은 실제 이슈와 섞여 `2026-w53-slot-*` id로 잔류(2026년 53주차 데이터 누락).
2. **이미지 없는 이슈 3건**(2026): 폴백 그라데이션 카드 + 사용자 노출 문구 `해당 이슈의 공식 자유 라이선스 사진을 준비 중입니다.` (`FocusIssueStage.tsx:151-153`) — 내부 진행 문구가 그대로 노출.
3. **2027 스켈레톤 데이터 미노출**: `src/data/2027/weeks.json`(52주·156건, 전부 `*-slot-*` placeholder, 헤드라인 `1월 첫 주 · 국제 주요 소식 준비 중`)과 `months.json`(12개월)은 존재하나 `src/data/years.json`이 `[{year:2026,weeks:53}]`만 노출 → 연도 선택기(`TopBar.tsx:64-68`, `src/data/index.ts:11`)에 2027 노출 불가. 다년도 확장 반쪽.
4. **자동 재생(Space) 미구현**: PROJECT_SPEC.md:182(`Space` 자동재생) 명세 존재하나 `useWeekNavigation.ts:81-109` switch에 `Space` 케이스 없음(README 단축키표에도 없음). TopBar에 자동재생 버튼 없음.
5. **카테고리 필터 미구현**: PROJECT_SPEC.md:44 TopBar 명세(카테고리 필터)와 구버전 리포트 S2-07(필터 0건 빈 상태)은 현재 코드에 필터 자체가 없음(`src/components/TopBar.tsx` 검증). `CATEGORY_META`는 배지용만 사용(`src/lib/category.ts`).
6. **주차 벤토(멀티 이슈) 레이아웃 폐기**: PROJECT_SPEC.md:25-27/48-57의 Focus+SubIssues 벤토·TimelineDock(12개월+W01~W53 슬라이더·툴팁) 컴포넌트는 현재 트리에 존재하지 않음(구버전 리포트가 인용한 `TimelineDock.tsx`, `SubIssuesGrid.tsx`는 삭제됨). 스트림 단일 이슈 UI로 대체(README:5).
7. **숫자키 1~4 이슈 포커스 미구현**: PROJECT_SPEC.md:182 명세. 현재 단일 이슈 체계라 키 매핑 없음.
8. **사용 안 하는 컴포넌트**: `src/components/Badge.tsx`(`CategoryBadge`,`MetaBadge`) export만 있고 import 0건(ripgrep 검증) → 데드 코드.
9. **`aria-busy` 조건식 버그 후보**: `src/App.tsx:433` `aria-busy={!isReady && !loadError || undefined}` — 연산자 우선순위상 `(!isReady && !loadError) || undefined`로 동작하나 로드에러+미준비 상태에서 `true` 유지 의도와 불일치 가능성(미확인 런타임).
10. **슬롯 카피 개발 용어**: `src/data/2027/weeks.json` 요약 `...해당 주차의 주요 사건과 출처를 정리 중입니다. 검증된 기사 및 자유 라이선스 사진이 준비되면 업데이트됩니다.` — 내부 수집 파이프라인 용어 잔류(구버전 S2-13 동일 계열).

### 1.4 빠져 있는 핵심 사용자 흐름
- **공유/소셜**: OG 태그는 정적(`index.html:13-28`)이고 사건별 공유 URL은 `/{year}/{MM}/{NN}` 형태로 동작하나 공유 버튼·클립보드 복사 UI 없음.
- **검색**: 전체 208건 인덱스 오버레이 내 검색 필터 없음(월 섹션 스크롤 탐색만).
- **카테고리 탐색**: 월·연도 축만 존재. 카테고리(chip)로 필터링하는 뷰 없음.
- **오프라인/PWA**: 서비스워커 없음(`useAppUpdate.ts:23-30`는 업데이트 적용 시 SW **해제** 로직). 오프라인 캐싱은 브라우저 HTTP 캐시+`public/_headers`에만 의존.
- **심화 읽기**: 이슈 본문 없음(2~3문장 요약+sources 아웃링크만). 원문 기사 본문 표시 뷰어 없음.
- **연도간 이동**: 연도 선택기로 `/2026`→다른 연도 가능하나 2027 데이터 미노출로 실질 단일연도.

---

## 2. 아키텍처 및 기술 스택

### 2.1 스택
Vite 6(`vite ^6.3.0`) + React 19(`react ^19.1.0`) + TypeScript 5.8 + Tailwind CSS v4(`@tailwindcss/vite ^4.1.0`) + Lucide React(`^0.525.0`). 상태 관리 라이브러리 없음(React useState/useReducer 없음—순수 `useState`+props; `zustand` 미사용). 애니메이션 framer-motion 없이 CSS 전환/`<dialog>`(AGENTS.md:7, README:19). 의존성 전체: `package.json:24-40` (런타임 의존 lucide-react/react/react-dom 3개뿐).

### 2.2 데이터 모델
- 원천: `src/data/{year}/weeks.json`(WeekEntry[], 주차 멀티 이슈) + `months.json`(MonthMeta[] 12) + `src/data/years.json`(연도 목록).
- 타입: `src/types/chronicle.ts`(PROJECT_SPEC.md:118-170 스키마와 동일 계열: CategoryId world/tech/economy/climate/culture/sports, SourceLink, IssueImage{src,blurDataUrl,alt,caption,credit,license,sourceUrl}, IssueItem{id,priority,region,date,headline,summary,image,sources}, WeekEntry, MonthMeta).
- **런타임 파생 모델**: `src/lib/chronicleStream.ts:33-58 buildChronicleStream` 주차→이슈 평탄화+날짜순 정렬+전역 `index` 부여(슬롯 제외 조건부). `buildYearChronicleAssets`(106-174) nav{months,totalCount,monthStartIndices,monthCounts,weekToMonth,weekToIndex}+monthlyChunks[1..12]+indexItems(경량 필드만) 생성.
- **빌드 타임 에셋**: `vite.config.ts:24-64` — 연도별 `assets/chronicle-{year}-nav-{hash8}.json`, `chronicle-{year}-index-{hash}.json`, `chronicle-{year}-m{01..12}-{hash}.json` sha256(8) 해시 네이밍, 빌드 시 emitFile; dev는 무해시+미들웨어 no-store 서빙(`vite.config.ts:113-129`).
- **볼륨(2026)**: 53주/208이슈/슬롯3/무이미지3; 카테고리 world 53, climate 51, economy 50, tech 38, culture 10, sports 6(node 스캔 결과). 2027: 52주/156 슬롯이슈(전부 placeholder).
- **URL 모델**: 신규 `/{year}/{MM}/{NN}`(월 내 seq), 레거시 `/w{NN}`/`?y=&w=`(ISO 주차→`weekToIndex` 첫 사건). 월 경계 연속 이동은 월 시작 인덱스 배열로 해결(`chronicleStream.ts:176-201 findMonthForIndex/findAdjacentMonth`).

### 2.3 API/통신 계층
런타임 외부 API 없음. 같은 출처 정적 JSON fetch 3종(nav/월청크/index) + `/version.json`(빌드ID 폴링). `src/data/index.ts:13-15` 프라미스 인플라이트 캐시(NAV/MONTH/INDEX Map)로 중복 fetch 방지, 실패 시 Map delete 후 재시도 허용. `prefetchInitialChronicle`(100-118) 마운트 전 선제 시작. CSP `connect-src 'self'`(`public/_headers:7`)로 외부 API 차단 구조.

### 2.4 모듈 결합도 및 구조적 한계
- **App.tsx 단일 거대 컴포넌트**(546라인): 데이터 로딩·URL·모달·단축키·프리로드 오케스트레이션 전부 `App.tsx` 1개 useEffect×5 + 콜백 밀집. 상태 `activeIndex` 정수 1개로 전역 스트림 위치 표현(월/주차/seq 모두 파생).
- **props drilling**: TopBar에 `monthStartIndices/activeIndex/totalCount/onStep...` 13개 props(`TopBar.tsx:5-21`). IndexOverlay props 12개(`IndexOverlay.tsx:84-97`).
- **훅 내 optsRef 패턴**: `useWeekNavigation.ts:41-42` optsRef.current 갱신+클로저 최신화로 이벤트 리스너 재등록 회피 — 의존성 배열 빈 `[]`(`:114,161,192`)로 리스너 1회 등록.
- **전역 모듈 상태**: `useImagePreload.ts:70-71` defaultPreloadCache/defaultInFlight 모듈 싱글톤(컴포넌트 언마운트 후 캐시 잔존=재방문 시 네트워크 절약 의도, 최대 250 FIFO evict).
- **레이어 분리**: lib(도메인)/hooks(UI 로직)/components(프레젠테이션) 분리는 되어 있으나 `chronicleStream.ts`가 빌드 파이프(`vite.config.ts:8`)와 런타임(App) 양쪽에서 import됨(dual-use). 데이터 무결성 검증 `scripts/verify-data.ts` 별도.

### 2.5 구조적 한계 요약
1. 단일 `activeIndex` int 상태가 월/주/seq 전부 암묵 파생 → "특정 날짜 범위 뷰"나 "주차 그리드" 같은 2차원 탐색으로 확장 시 상태 모델 재작성 필요.
2. 월 청크 로드가 `useEffect` 의존성 `loadedMonths` 객체 참조로 재트리거 관리(`App.tsx:230`) — 청크 12개 전부 메모리 보유 시 수백 KB JSON 상주(208건 이슈 전체 indexItems 74KB+월청크 합계 약 380KB).
3. 연도 전환 시 `monthsState.year!==year` 초기화 분기(`App.tsx:111-120,186-188`)로 이전 연도 청크 메모리 해제 안 됨(prev.year 체크로 덮어쓰기만). 연도 반복 이동 시 누적 증가(미확인 메모리 프로파일).

---

## 3. UX/UI 현황

### 3.1 정보 구조(IA)
- 뎁스1: 전체 스트림(208건 날짜순) + 보조 축(연도/월). 내비게이션 3계층: TopBar(연도·월·이전/다음), 키보드/휠/스와이프(사건 단위), IndexOverlay(G) 전체 지도.
- 화면당 1 이슈 = 포커스 이슈(사진 풀블리드+헤드라인+요약+출처칩)+날짜 스탬프. 정보 밀도 낮음(의도적 몰입형).
- 월 테마(`months.json themeLine`)는 날짜 스탬프 옆 보조 표시(`FocusIssueStage.tsx:98-102`, md 이상만)와 IndexOverlay 섹션 헤더.

### 3.2 주요 플로우
진입(`/` 또는 딥링크) → nav manifest+초기 월 청크 로드(스피너 `App.tsx:505-511`, announce 로딩) → 히어로 이미지 로드 → ready 후 프리로드 시작 → ←/→/휠 연속 탐색. 모바일: 스와이프. 오버레이 G/F/Esc. 연도 변경 시 모달 전부 닫고 재부팅 플로우(`App.tsx:287-295`).

### 3.3 상태 피드백
| 상태 | 구현 | 위치 |
| --- | --- | --- |
| 로딩 | 원형 스피너+`{year}년 연대기 불러오는 중…` | `App.tsx:505-511`, IndexOverlay `:222-228` |
| 에러(전역) | 전체화면 에러 카드+새로고침 버튼, announce | `App.tsx:493-504` |
| 에러(인덱스 오버레이 내) | 오버레이 내 에러 텍스트 | `IndexOverlay.tsx:218-221` |
| 에러(월 청크 비차단 프리페치) | **무음 실패**(`!isBlocking return`) | `App.tsx:197-200` |
| 빈 상태 | 없음(208건 전체 노출; 0건 시나리오 없음—연도 비어 있으면 스피너 무한 가능성) | `App.tsx:505` 분기만 |
| 낙관적 업데이트 | 없음(로컬 전환 즉시, 이미지 로드 전 blurDataUrl 유지) | `FocusIssueStage.tsx:109-117` |
| 스켈레톤 | blurDataUrl 저해상도+blur-xl scale-110 프리로드 레이어 | `FocusIssueStage.tsx:109-117` |
| 이미지 onError | imgError 상태→폴백 그라데이션 카드 전환(히어로 ready notify) | `FocusIssueStage.tsx:131-137` |
| 업데이트 배너 | 사용자 시작 배너(적용/미루기/닫기), 'updating' announce | `UpdateBanner.tsx`, `App.tsx:78-84` |
| 단축키 상태 | 토글 버튼 aria-pressed+시각적 slash | `TopBar.tsx:179-203` |

### 3.4 디자인 일관성 및 마찰 지점
- 디자인 토큰: `src/index.css:7-25` @theme(ink #0a0a0b, panel #141416, paper #e8e3d8, paper-dim #a8a29e, outline #85858f, radius-card 16px, ease-out cubic-bezier(.23,1,.32,1)). 월별 accentColor는 months.json HEX 그대로 `style=` 주입(일관성은 데이터 의존).
- 활성 월 표시 빨강 dot 하드코딩 `bg-[#ee5a36]` 2곳(`TopBar.tsx:164`, `IndexOverlay.tsx:34`) — 토큰화 안 됨, 월 accentColor와 무관한 고정색.
- 폰트: Pretendard Variable(jsdelivr SRI)+Noto Serif KR(Google Fonts) 비동기 활성화(`index.html:33-46`, `src/lib/loadFonts.ts:6-33`) CSP `script-src 'self'` 준수(inline onload 금지 대응). noscript 폴백 링크(`index.html:47-58`).
- 마찰: 모바일(<lg)에서 데스크톱 풀블리드 구조를 그대로 쌓는 구조(media aspect 16/10 max-h 45dvh + 하단 카드) — 구버전 리포트 S2-01(667x375 극심한 잘림) 재현 가능성 있음(현재 코드 `FocusIssueStage.tsx:106` max-h-[45dvh] 확인).
- 터치 타겟: 출처 칩 min-h-7(`FocusIssueStage.tsx:254`), 버튼 min-h-7~8 대부분 44px 미만(구버전 S2-05 계열 일부 해소됐으나 `원본` 링크 px-1.5 py-1 text-xs `:233`는 min-h-7 없음).

---

## 4. 성능·안정성 병목 후보

### 4.1 번들 실측(dist/ 산출, 2026-12-26 로컬 빌드 잔재)
| 에셋 | 크기(bytes) | 비고 |
| --- | --- | --- |
| `dist/assets/vendor-react-CI6SGl1L.js` | 223,078 | react+react-dom+scheduler manualChunks(`vite.config.ts:176-183`) |
| `dist/assets/index-BNDIj8jv.js` | 51,320 | 앱 코드 |
| `dist/assets/index-CiK63K4A.css` | 44,288 | Tailwind v4 단일 CSS |
| `dist/assets/vendor-icons-DUjtbeYf.js` | 5,045 | lucide |
| `dist/assets/chronicle-2026-index-*.json` | 74,349 | 오버레이 전량 |
| 월 청크 12종 | 22,330~37,670 | 합계 약 380KB |
| `chronicle-2026-nav-*.json` | 2,411 | |

JS+CSS 합계 약 **323.7KB**(vendor-react 223KB 지배) + 첫 월 청크 ~30-37KB. 첫 페인트 전 최소 체감: index.js(51KB)+CSS(44KB)+vendor-react(223KB) 직렬-ish(모듈 preload 없음 확인 필요).

### 4.2 렌더링
- 이슈 전환 시 `FocusIssueStage` 전체 리렌더+memo 래핑(`FocusIssueStage.tsx:23`, `TopBar.tsx:23`, `IndexOverlay.tsx:281` custom areEqual)으로 props 변동 최소화. 그러나 App 상태 `monthsState` 객체 리터럴 매 effect마다 신규 참조(`App.tsx:188-195`) → 하위 memo 컴포넌트 불필요 리렌더 후보(useMemo itemsByIndex `:157-166` 방어).
- IndexOverlay 208건 카드 전부 DOM(가상화 없음) — `grid-cols-1..4` 4단 그리드 전체 렌더. 썸네일 208개 loading="lazy"(`IndexOverlay.tsx:45`)로 지연.
- 히어로 이미지 전환 애니메이션 `totw-fade-in 140ms`+key={issue.id} 재마운트(`FocusIssueStage.tsx:84-86`).

### 4.3 쿼리/네트워크
- 첫 로드: nav(2.4KB)+해당 월 청크 병렬, 이후 월 경계 4건 이내 인접 월 프리페치(비차단). IndexOverlay 열 때 index 74KB 추가.
- `/version.json` 60s 폴링(탭 가시 시) + focus 이벤트 재확인 최소간격 15s(`useAppUpdate.ts:8-9,150-153`).
- 이미지: 히어로 1280px WebP srcSet 640w/1280w sizes 100vw fetchPriority=high; 프리로드 radius2 동시2 idle 스케줄, 연결 saveData/2g 비활성 3g 축소1(`useImagePreload.ts:79-95`).

### 4.4 메모리/동시성
- 월 청크 12개 전부 로드 시 JSON 상주(합계 약380KB 파싱 후 객체) + 이미지 브라우저 캐시. MAX_PRELOADED=250 FIFO 캐시(`useImagePreload.ts:51-68`).
- wheel debounce 180ms+경계 cooldown 350ms 이중 잠금(`useWeekNavigation.ts:22-25,133-152`) — 연속 휠 빠른 이동 시 씹힘 가능(의도된 debounce).
- StrictMode 2회 마운트(`src/main.tsx:14`) — effect 클린업 검증됨(active flag)이나 `prefetchInitialChronicle` 마운트 전 실행이라 중복 fetch 없음(프라미스 캐시).

### 4.5 에러 복구 및 테스트 공백
- 청크 로드 실패 → `vite:preloadError` 전역 수신 시 즉시 강제 새로고침(`useAppUpdate.ts:201-207`) — CSP 차단 시 롤백 트리거(README:73).
- 테스트 현황: `tests/heroPreload.test.ts`(7개, 프리로드 스케줄러 중심), `tests/lang.test.tsx`(10개, lang/a11y 렌더), `scripts/verify-data.test.ts`, `scripts/collect-images.test.ts`, `scripts/verify-update-lifecycle.tsx`(happy-dom). **미테스트**: `useWeekNavigation`(키/휠/스와이프 디바운스·경계), App popstate/URL pushState 동기화, IndexOverlay 월 점프, ModalDialog 포커스 복귀, UpdateBanner 상태기계. E2E 없음(playwright/cypress devDeps 없음, package.json:29-39).
- 배포 롤백 런북 존재(README:71-77) 정량 트리거 5xx/404/SSL/크래시/CSP 차단.

---

## 5. Phase 2 발굴 기준 (이 파일의 결론)

본 프로젝트의 본질적 문제·도메인·아키텍처 키워드:
- **도메인**: (a) 세계 사건 연대기/연도 회고 사진 에디토리얼, (b) 타임라인 UI 서비스/라이브러리, (c) 날짜순 스트림 탐색 UX(풀스크린 논스크롤), (d) 정적 JSON 청크 아키텍처·이미지 파이프라인.
- **아키텍처**: React SPA + 빌드타임 파생 에셋 + 온디맨드 청크 + CSP self + Cloudflare Pages 정적 배포.
- **약점 축**: 단일연도 데이터·슬롯 placeholder·2차원 탐색 부재·모바일 밀집 레이아웃·테스트 공백·무음 실패 프리페치.
- **벤치마킹 우선순위**: 동일 문제 해결 상용(연도 회고 사진 에디토리얼 AP/Reuters, 타임라인 SaaS Tiki-Toki/Sutori/Preceden) / OSS 타임라인 코어(TimelineJS3, vis-timeline, react-chrono) / 인접(가상화 TanStack Virtual, 지도+타임라인 StoryMapJS, 연대기 탐색기 Histography/Omniatlas) / 실패 사례(Artifact, TimelineJS v2 archived, ChronoZoom retired, Google News Timeline Labs 종료).
