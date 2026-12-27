# PROJECT_SPEC.md — TOTW (Turn of the World)

> **부제**: 세상의 한 해를 한 화면씩 (`Turn of the World — interactive world chronicle`)\
> **레포 / 패키지명**: `turn-of-the-world`\
> **목적**: 특정 연도에 종속되지 않고, 전 세계 주요 사건을 **1월~12월 날짜순 단일 연속 스트림**으로 사진과 함께 한 화면에 하나씩 넘겨보는 인터랙티브 연대기 웹 앱.\
> **최종 갱신**: 2026-12-27 (구버전 주차/벤토/타임라인 독 설계는 현재 구현 기준으로 대체됨)

---

## 1. 브랜드 & 라우팅 규칙

| 항목 | 명세 |
| --- | --- |
| 데스크톱/모바일 헤더 | `favicon.svg` 로고 + `Turn of the World` + 연도 선택기 + 카테고리 필터 + 연도 소개 버튼 |
| 문서 타이틀 | `{month}월 · {YYYY.MM.DD} — TOTW \| Turn of the World` (빈 연도: `{year}년 연대기 준비 중 — TOTW \| Turn of the World`) |
| Canonical | `https://turn-of-the-world.pages.dev/{year}/{MM}/{NN}` (필터 쿼리는 canonical에 포함하지 않음) |
| 신규 라우트 | `/{year}/{MM}/{NN}` = 해당 월 `NN`번째 사건 (1-based). 카테고리 필터는 `?cat={category}` |
| 빈 연도 라우트 | `/{year}` (예: `/2027`) — 데이터가 없는 연도는 `EmptyState` 표시, 연도 선택기는 유지 |
| 레거시 호환 | `/{year}/w{NN}`, `?y={year}&w={NN}` → 첫 사건 기준 canonical 경로로 `replaceState` 치환 |

> `TOTW`는 *Team of the Week* 약자로도 쓰이므로 헤더·OG 이미지·메타 설명에 항상 `Turn of the World` 풀네임을 병기한다.

---

## 2. 핵심 UX 원칙

1. **한 화면에 한 사건(Focus Stage)**: 한 사건의 대표 사진·날짜·카테고리·지역·헤드라인·요약·출처·사진 라이선스를 한 화면에 배치한다. 서브 이슈 벤토 그리드·별도 타임라인 독·주차 고정 페이지는 사용하지 않는다.
2. **날짜순 연속 스트림**: 주차 경계 없이 연도 전체 사건이 날짜 오름차순(같은 날짜면 기간 이벤트 우선, 그다음 id) 단일 스트림으로 이어진다. 이동은 순환(wrap)한다.
3. **미디어 우선 + 출처 투명성**: 사진이 중심이며 캡션·촬영자/기관·라이선스·원본 링크를 함께 표시한다. 이미지가 없으면 카테고리 그라데이션 타이포 폴백을 사용한다.
4. **2차원 탐색**: ① 연도 → 월 → 사건 (TopBar 월 스트립·스크러버·방향키) ② 카테고리 필터(`?cat=`) ③ 전체 인덱스 검색·필터(`G`).
5. **에디토리얼 레이어**: 연도 인트로 서사, 월별 테마 클러스터(해당 월 첫 사건으로 점프), 데이터/사진/서체 크레딧을 연도 소개 모달에서 제공한다.
6. **접근성·복원력**: WCAG 2.2 AA(스킵 링크, 라이브 알리미, 단일 키 단축키 토글, 네이티브 `<dialog>` 포커스 트랩, `prefers-reduced-motion`), 에러 경계, 청크 실패 시 업데이트/새로고침 경로.

---

## 3. 화면 레이아웃 구조

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ TopBar (shrink-0, 반응형 1~2행)                                          │
│ 1행: [로고] Turn of the World  [연도 ▾] [카테고리 ▾] [연도 소개 ⓘ]        │
│ 2행: [1월][2월]…[12월]  [◀ 194/210 ▶] [스크러버 단위|range]              │
│      [자동재생] [단축키 G/F] [공유] [전체 인덱스]                         │
├─────────────────────────────────────────────────────────────────────────┤
│ Main Stage (flex-1, min-h-0)                                            │
│  FocusIssueStage (section aria-label="포커스 이슈")                      │
│  - 날짜 스탬프(기간 이벤트는 범위 라벨) + 월 테마                          │
│  - 대표 사진(모바일 16:10/최대 45dvh, 데스크톱 풀블리드 배경)              │
│    · 민감 사진은 경고 배너 + "사진 표시하기" 옵트인 블러                   │
│  - 카테고리·지역 배지 / 헤드라인(h1) / 요약                               │
│  - 출처 링크 칩 + 사진 캡션·저작자·라이선스·원본 링크                      │
│  - 라이트박스 모달(사진 클릭/F, Esc·백드롭 닫기)                          │
├─────────────────────────────────────────────────────────────────────────┤
│ 모달/오버레이 레이어 (네이티브 <dialog>, top layer)                       │
│  - IndexOverlay: 검색 + 카테고리 칩 + 월 스트립 + 가상화 카드 그리드       │
│  - YearIntro: 연도 서사 + 월별 테마 클러스터 + 크레딧                     │
│  - Lightbox: 원본 비율 사진 + 캡션·라이선스                               │
├─────────────────────────────────────────────────────────────────────────┤
│ 고정 레이어: UpdateBanner(사용자 시작), OnboardingTour(최초 1회)          │
└─────────────────────────────────────────────────────────────────────────┘
```

- 데스크톱(`lg+`)은 사진 풀블리드 위 하단 스크림 텍스트, 모바일(`<lg`)은 상단 미디어 + 하단 패널 구조다.
- 레이아웃은 `min-h-dvh` 플렉스 컬럼 기반이며 모달 내부만 자체 스크롤(`thin-scroll`)을 허용한다.

---

## 4. 기술 스택 & 디렉터리 구조

- **프레임워크**: Vite 6 + React 19 + TypeScript 5.8
- **스타일링**: Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React 아이콘
- **애니메이션**: CSS 전환/키프레임 + 네이티브 `<dialog>` (framer-motion 미사용)
- **가상화**: `@tanstack/react-virtual` (IndexOverlay 전용)
- **이미지 처리**: `sharp` (수집 스크립트에서 WebP 1280px + 240w/640w + blurDataUrl 생성)
- **상태 관리**: React `useState`/커스텀 훅 + URL 동기화 (외부 스토어 없음)
- **테스트**: Node 내장 test runner(`tsx --test`) + `happy-dom`, Playwright(`@playwright/test`)

```text
turn-of-the-world/
├─ .github/workflows/            # build.yml(PR: test+build+E2E), deploy.yml(main: test+build+배포)
├─ e2e/                          # Playwright 스펙 (navigation, overlays, category, intro-year, onboarding)
├─ playwright.config.ts          # E2E 설정 (preview 웹서버 자동 기동)
├─ public/
│  ├─ _headers, robots.txt, sitemap.xml, og-image.png, favicon.svg
│  └─ images/{year}/{id}.webp, {id}-240w.webp, {id}-640w.webp
├─ scripts/
│  ├─ verify-data.ts             # 데이터·이미지·자산 무결성 검증
│  ├─ verify-build.ts            # 파생 청크 예산/누출 검증
│  ├─ verify-chunks.ts, verify-bundle.ts
│  ├─ verify-update-lifecycle.tsx
│  ├─ collect-events.ts          # Wikipedia Current events → weeks.json 이슈 초안 (--weeks 지원)
│  ├─ collect-images.ts          # Wikimedia Commons / NASA → sharp WebP + 변형 + lang
│  ├─ generate-calendar.ts, generate-sitemap.ts, optimize-images.ts
│  └─ lib/validation.ts          # ID/경로/blurDataUrl/날짜 범위 검증 헬퍼
├─ src/
│  ├─ main.tsx                   # 루트 마운트 + 프리마운트 프리페치
│  ├─ App.tsx                    # 상태·라우팅·모달 통합 (훅 조합)
│  ├─ components/                # TopBar, FocusIssueStage, IndexOverlay, YearIntro, EmptyState, ErrorBoundary, UpdateBanner, OnboardingTour, LiveAnnouncer, ModalDialog, LocalizedText
│  ├─ hooks/                     # useChronicleData, useUrlSync, useShare, useAutoPlay, useWeekNavigation, useImagePreload, useAppUpdate, useStatusAnnouncement, useReducedMotion, usePresence
│  ├─ lib/                       # chronicleStream, streamFilter, location, responsiveImage, lang, category, i18n(+i18n/ko.json), observability, fonts
│  ├─ data/                      # years.json, {year}/weeks.json, {year}/months.json, intros.ts
│  └─ types/chronicle.ts
└─ tests/                        # 단위 테스트 (*.test.ts(x))
```

---

## 5. 데이터 스키마 (`src/types/chronicle.ts`)

```ts
export type CategoryId = 'world' | 'tech' | 'economy' | 'climate' | 'culture' | 'sports';

export interface SourceLink {
  publisher: string;
  title: string;
  url: string; // HTTPS 필수
}

export interface IssueImage {
  src: string;              // "/images/{year}/{id}.webp"
  blurDataUrl?: string;     // base64 JPEG data URI (≤4096자)
  lang?: string;            // BCP 47 (검증 필수, 예: "en", "ko")
  alt: string;
  caption: string;
  credit: string;
  license: string;          // NC/ND 금지
  sourceUrl: string;        // HTTPS 필수
}

export interface IssueItem {
  id: string;               // "{year}-w{NN}-{NN}" (슬롯은 "-slot-" 포함)
  priority: 'lead' | 'sub'; // 각 주차 issues에 lead 정확히 1개(또는 0개)
  category: CategoryId;
  lang?: string;            // BCP 47 (검증 필수)
  region: string;
  date: string;             // "YYYY-MM-DD" (해당 연도와 일치)
  endDate?: string;         // 기간 이벤트 종료일 "YYYY-MM-DD" (date 이상, 최대 366일)
  headline: string;
  summary: string;
  impactScore?: number;     // 0~100 절대평가 영향력 점수
  sensitive?: boolean;      // 민감·충격 사진 경고+옵트인 블러
  image?: IssueImage;
  sources: SourceLink[];
}

export interface WeekEntry {
  week: number;             // 1~53
  code: string;             // "W01"~"W53"
  month: number;            // 1~12
  dateRange: string;
  weekTheme?: string;
  issues: IssueItem[];
}

export interface MonthMeta {
  month: number;            // 1~12
  season: 'winter' | 'spring' | 'summer' | 'autumn';
  accentColor: string;      // HEX
  title: string;
  themeLine: string;        // 월별 테마 한 줄
}

export interface YearIndex { year: number; weeks: 52 | 53; } // years.json
```

빌드 시 파생되는 경량 매니페스트:

- `YearNavManifest`: `months`, `totalCount`, `monthStartIndices[12]`, `monthCounts[12]`, `weekToMonth`, `weekToIndex`
- `IndexManifestItem`: `index`, `id`, `month`, `date`, `endDate?`, `category`, `lang?`, `sensitive?`, `headline`, `image?{src,alt,lang?}`
- `StreamItem`: `{ issue, index, month, week, monthTheme? }` (월별 청크 항목)

**스트림 규칙** (`src/lib/chronicleStream.ts`)

- `-slot-` id를 포함한 플레이스홀더는 데이터 유무와 무관하게 항상 스트림·인덱스·사이트맵에서 제외한다.
- 정렬: `date` 오름차순 → 기간 이벤트(`eventSpanDays`) 내림차순 → `id` 오름차순.
- `formatDateRange(date, endDate)`는 같은 해면 `2026.03.01 – 03.14`, 다른 해면 양끝 연도 표기.
- `resolveInitialIndexFromNav`가 레거시 주차 → 월/순번 → 현재 월 첫 사건 순으로 초기 인덱스를 결정한다.

---

## 6. 인터랙션 & 단축키 명세

| 입력 | 동작 |
| --- | --- |
| 마우스 휠 / 트랙패드 | 이전 사건 ↔ 다음 사건 (180ms 디바운스, 문서 스크롤 여유가 있으면 네이티브 스크롤 우선, 경계 350ms 쿨다운) |
| 모바일 좌우 스와이프 | 이전 사건 ↔ 다음 사건 (수평 50px 이상) |
| `←` / `→` | 이전 사건 ↔ 다음 사건 (순환, 필터 적용 시 필터된 뷰 기준) |
| `↑` / `↓` | 이전 달 ↔ 다음 달의 첫 사건으로 점프 (비어 있는 월 건너뜀, 연도 순환) |
| `Home` / `End` | 연도 첫 사건 / 마지막 사건으로 점프 |
| `Space` | 자동 재생(4초 간격 슬라이드쇼) 시작 / 일시정지 (오버레이 열림 시 일시정지) |
| `G` | 전체 연대기 인덱스 오버레이 토글 (단축키 토글 시 비활성) |
| `F` | 사진 라이트박스 토글 (인덱스 오버레이 열림·이미지 없음·단축키 비활성 시 무시) |
| `Esc` | 열린 오버레이·모달·라이트박스 닫기 + 자동 재생 정지 |
| 연도 선택기 | 연도 전환 (필터는 유지, 해당 연도 데이터 없으면 빈 상태) |
| 카테고리 선택기 | 스트림 필터 적용/해제, `?cat=` 동기화, 가장 가까운 매치로 이동 |
| 연도 소개 버튼 | 연도 인트로·월별 테마·크레딧 모달, 테마 선택 시 해당 월 첫 사건으로 이동 |
| 인덱스 검색/카테고리 칩 | 실시간 검색(헤드라인·날짜·카테고리 라벨) + 카테고리 필터(스트림과 공유) |
| 스크러버 단위(사건/주/월) | range 입력으로 뷰 공간의 사건/주 첫 사건/월 첫 사건으로 점프 |

- 단일 키 단축키(`G`, `F`)는 `totw-pref:shortcuts-enabled`(localStorage)로 토글하며 기본값은 켜짐이다.
- 온보딩 투어는 최초 방문 시 3단계로 표시되고 `totw-pref:onboarding-seen`에 기억한다.
- 입력 요소(`input`/`select`/`textarea`/contentEditable)에 포커스가 있거나 `Ctrl`/`Meta`/`Alt`/IME 조합 중에는 전역 단축키가 동작하지 않는다.

---

## 7. URL & 상태 동기화

- **URL 동기화**(`useUrlSync`): 현재 사건의 `/{year}/{MM}/{NN}`과 `?cat=`을 `history.pushState`로 반영, 초기 진입/레거시/`popstate` 보정은 `replaceState`. canonical과 문서 타이틀도 갱신한다.
- **초기 로드**(`useChronicleData`): `loadYearNav` + 활성 월 청크를 원자적으로 로드. 월 청크는 온디맨드 로드하고 월 경계 4건 이내에서 인접 월을 백그라운드 프리페치(실패 시 1회 재시도 + `reportClientError` 로그). 로드된 월 청크는 활성 월 기준 순환거리 4개월 초과 시 LRU 해제(최대 9개 유지).
- **인덱스 매니페스트**: IndexOverlay 오픈 또는 카테고리 필터 활성 시에만 온디맨드 로드. 실패 시 필터를 해제하고 전체 스트림으로 폴백한다.
- **카테고리 필터 뷰**(`src/lib/streamFilter.ts`): 필터에 매칭되는 실제 스트림 인덱스 목록을 뷰 공간으로 압축하고, 뷰 기준 `monthStartIndices`/`monthCounts`/`weekStartIndices`를 계산한다. 네비게이션·TopBar·연도 인트로·인덱스 선택은 뷰 인덱스를 사용하고 실제 인덱스로 매핑한다. 필터 적용 직후 현재 사건이 필터 밖이면 가장 가까운 매치로 이동하며, 로딩/보정이 끝난 뒤 URL을 한 번만 갱신해 히스토리 중복을 막는다.
- **popstate**: 뒤로가기/앞으로가기 시 연도·월/순번·`?cat=`을 다시 파싱해 상태를 복원한다.
- **빈 연도**: `nav.totalCount === 0`이면 `/{year}`로 유지하고 TopBar(연도/카테고리/인트로) + `EmptyState`를 표시한다.
- **공유**(`useShare`): Web Share API → 클립보드 복사 → URL 표시 폴백, 2.5초 안내 메시지.
- **관측성**(`src/lib/observability.ts`): `reportClientError(scope, error)`는 `console.warn('[totw] scope: ...')`로 통일 로깅, `retryAsync`는 비차단 프리페치 재시도용.

---

## 8. 빌드 파이프라인 & 파생 에셋

- `vite.config.ts` 플러그인 `totw-chronicle-chunks`가 `src/data/years.json`의 각 연도에 대해 빌드 타임에 파생 JSON을 생성하고 `virtual:chronicle-assets`로 URL 맵을 노출한다.
  - `assets/chronicle-{year}-nav-{hash8}.json` (경량 네비게이션 매니페스트)
  - `assets/chronicle-{year}-index-{hash8}.json` (IndexOverlay/필터용 인덱스: `summary`/`sources`/`blurDataUrl` 미포함)
  - `assets/chronicle-{year}-m{MM}-{hash8}.json` (월별 사전 정렬 스트림 청크)
- **빌드 예산 검증**(`verify-build.ts`): nav < 3KB, 월 청크 < 40KB, 최대 콜드 로드(nav+최대 월) < 40KB, `-slot-` 문자열 누출 금지, 인덱스에 `summary`/`sources`/`blurDataUrl` 미포함.
- **번들 검증**: `verify-chunks.ts`(청크 크기/의존성), `verify-bundle.ts`(초기 청크에 framer-motion/vendor-motion 미포함).
- **정적 배포 설정**(`public/_headers`): CSP `script-src 'self'`(폰트/CSS CDN만 예외), `/index.html` `no-store`, `/version.json` `no-cache, must-revalidate`, `/assets/*` immutable.

---

## 9. i18n & 접근성

- **i18n** (`src/lib/i18n.ts`): `src/lib/i18n/ko.json` 단일 로케일 레지스트리(추가 시 `REGISTRY` 자동 등록 구조). `t(key, params)`는 중첩 키 조회 → `{param}` 보간 → 로케일/기본(ko) 폴백 → 키 문자열 폴백. `tList(key)`는 `tour.steps` 같은 배열 메시지용. `CATEGORY_META` 라벨, 타이틀, aria-label, 알림 문구까지 모든 UI 문자열이 이 경로를 사용한다.
- **언어 태그**: 콘텐츠가 한국어가 아닌 경우(`lang` BCP 47) `LocalizedText`가 해당 요소에 `lang` 속성을 부여한다. `detectContentLang`으로 스크립트 기반 추론도 지원한다.
- **접근성**: 스킵 링크(`#main-content`), 단일 `LiveAnnouncer`(polite, 상태 메시지 디바운스), 모달 `<dialog>.showModal()`의 inert/포커스 복원, 라이트박스/인덱스/인트로 `aria-label`, 민감 사진 경고·옵트인 표시, `prefers-reduced-motion` 시 전환 시간 단축.

---

## 10. 데이터 & 사진 확보 전략 (저작권·안정성 우선)

프론트엔드에서 외부 뉴스 API를 직접 호출하지 않고, `scripts/`로 빌드 타임에 정적 JSON과 로컬 WebP를 생성한다.

### 정보(뉴스) 소스

- **Wikipedia `Portal:Current events`**: `scripts/collect-events.ts`가 월별 위키텍스트를 파싱해 이슈 초안을 생성한다(`--weeks N` 또는 `--weeks N-M`으로 주차 범위 필터 가능, 수집 이슈에 `lang: 'en'` 부여). 날짜순 정렬·카테고리 분류 후 사람이 검수해 `weeks.json`에 반영한다.
- **원문 연결 원칙**: 본문에는 2~3문장 자체 요약만 두고 상세 기사는 `sources[].url`(HTTPS) 아웃링크로 연결한다.

### 사진 소스

- **Wikimedia Commons / NASA Image Library**: `scripts/collect-images.ts`가 자유 라이선스(CC BY, CC BY-SA, CC0, Public Domain)만 수집하고 `sharp`로 1280px WebP 본체 + 240w/640w 변형 + 24x24 JPEG `blurDataUrl`을 생성한다. `image.lang`은 `detectContentLang(caption + headline)`로 채운다.
- **금지 사항**: 언론사 `og:image` 무단 스크래핑·재배포, `-NC`/`-ND` 라이선스. 라이선스가 불명확한 이슈는 `image`를 비우고 폴백 카드로 표시한다.

### `verify-data.ts` 검증 항목

- 필수 정적 자산, `years.json`·연도별 `months.json`(12개)·`weeks.json`(주차 수 일치), 주차 코드 중복, 주차별 lead 정확히 1개(이슈가 있는 주), 이슈 id 형식/중복
- 카테고리 유효성, `issue.lang` BCP 47 필수 + `ko`일 때 한글 포함, 이미지 `lang` BCP 47 필수 + `ko`일 때 한글 포함
- `issue.date`/`endDate` 형식·실존 날짜·`endDate >= date`·최대 366일, `issue.date` 연도와 데이터 연도 일치
- 금지 내부 문구(`이슈 슬롯`, `Phase 4 수집 파이프라인`), 출처 URL HTTPS/유효성
- 이미지 경로 안전성(`/images/{year}/` 하위 canonical `.webp`), 본체 ≤300KB, 240w ≤40KB, 640w ≤200KB, 변형 파일 존재, `blurDataUrl` JPEG data URI, 라이선스 NC/ND 금지, 고아/중복(해시)/재사용 이미지 금지
- `index.html`/`dist/index.html` 외부 폰트 비동기 로드·`<noscript>` 폴백·cdn.jsdelivr.net SRI/CORS

---

## 11. 검증·테스트 전략

| 계층 | 명령어 | 내용 |
| --- | --- | --- |
| 타입 | `npm run typecheck` | `tsc --noEmit` |
| 데이터 | `npm run verify-data` | 위 §10 검증 (실데이터 + 테스트 픽스처) |
| 단위 | `npm run test:unit` | `scripts/verify-data.test.ts`(ID/경로/blur/날짜 범위/통합 픽스처/CLI 종료코드), `tests/weekNavigation.test.tsx`(키보드·휠·스와이프·오버레이 가드), `tests/lang.test.tsx`(BCP 47·`lang` 속성 SSR), `tests/heroPreload.test.ts`(프리로드 순서/동시성/캐시), `tests/streamFilter.test.ts`(필터 뷰 매니페스트), `tests/location.test.ts`(라우트/`?cat=`/레거시), `tests/i18n.test.ts` |
| 콜렉터 | `npm run test:collector` | 이미지 수집 병렬화/경로 안전성 (실시간 벤치마크는 `npm run test:collector:bench`로 분리) |
| 라이프사이클 | `npm run verify-update-lifecycle` | 업데이트 배너 상태 전이 (`happy-dom`) |
| 빌드 | `npm run build:bundle` | `vite build` + 청크/번들/빌드 예산 검증 |
| E2E | `npm run test:e2e` | Playwright: 딥링크·URL/타이틀/캐노니컬, ←/→/↑/↓/Home/End, Space 자동재생, 레거시 URL, 스크러버 단위, 라이트박스/인덱스 검색·이동, 단축키 토글, 카테고리 필터(`?cat=`·뒤로가기), 연도 인트로, 2027 빈 연도, 온보딩 투어 |

- `npm test` = typecheck + verify-data + test:unit + test:collector + verify-update-lifecycle.
- CI: `build.yml`(PR) = `npm ci` → `npm test` → `npm run build:bundle` → Playwright 브라우저 캐시 복원 → `npx playwright install --with-deps chromium`(캐시 미스 시) / `npx playwright install-deps chromium`(캐시 히트 시) → `npx playwright test`. `deploy.yml`(main push) = `npm ci` → `npm test` → `npm run build:bundle` → Cloudflare Pages 배포. 문서만 변경된 PR/push는 `paths-ignore`로 건너뜁니다.

---

## 12. 구현 현황 (2026-12-27 기준)

- **콘텐츠**: 2026년 실제 사건 210건(1~12월, W52 6건 백필 포함). 2026 W53은 Wikipedia Current events 원천 페이지가 아직 없어 `-slot-` 3건만 남아 있으며 스트림·사이트맵에서 제외된다. 2027년은 슬롯 156건만 존재해 `years.json`에 노출하되 `/{year}` 빈 상태로 안내하고 스트림·사이트맵에서는 제외한다. 무이미지 이슈 1건(2026-w52-06, 폴백 카드).
- **완료된 고도화**: Home/End·Space 자동재생·민감 경고·공유·온보딩 투어·IndexOverlay 가상화·에러 경계·i18n 분리·관측성/재시도·IndexOverlay 검색/카테고리 필터·스트림 카테고리 필터(`?cat=`)·연도 인트로/테마/크레딧·스크러버 단위(사건/주/월)·기간 이벤트(`endDate`) 모델+검증·상태 훅 분리(`useChronicleData`/`useUrlSync`/`useShare`/`useAutoPlay`)·Playwright E2E.
- **후속 후보**: W53 원천 데이터 확보 시 슬롯 교체, 2027 실제 사건 백필, 기간 이벤트 실데이터에 `endDate` 적용, 다국어 로케일(`en.json`) 추가 시 `REGISTRY` 확장.
