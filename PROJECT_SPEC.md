# PROJECT_SPEC.md — TOTW (Turn of the World)

> **부제**: 세상의 한 주를 한 화면에 (`World events, week by week`)\
> **레포 / 패키지명**: `turn-of-the-world`\
> **목적**: 특정 연도에 종속되지 않고, 전 세계 주요 사건을 **12개월 / 1주(W01\~W53)** 단위로 사진과 함께 넘겨보는 **완전 논스크롤(`100dvh`) 인터랙티브 연대기 웹 앱**.

---

## 1. 브랜드 & 라우팅 규칙

| 항목 | 명세 |
| --- | --- |
| 데스크톱 헤더 | `[TOTW]` 모노그램 배지 + `Turn of the World` + 연도 선택기 (`2026 ▾`) |
| 모바일 헤더 / 파비콘 | `[TOTW]` 모노그램 + 연도 (`2026`) |
| 메타 타이틀 | `TOTW — Turn of the World \| Weekly World Chronicle` |
| URL 구조 | `/{year}/w{01..53}` (예: `/2026/w52`, `/2027/w01`). 정적 배포 환경에서는 해시/쿼리(`?y=2026&w=52`)로 대체 가능 |

> `TOTW`는 스포츠/게임 분야에서 *Team of the Week* 약자로 자주 쓰이므로, 데스크톱 헤더·OG 이미지·메타 설명에는 항상 `Turn of the World` 풀네임을 함께 표기한다.

---

## 2. 핵심 UX 원칙 (Zero Scroll / Fixed Viewport)

1. **페이지 스크롤 제로**: 어떤 뷰포트(모바일/태블릿/데스크톱)에서도 `html, body, #root`에 스크롤바가 생기면 안 된다.
2. **멀티 이슈 벤토 레이아웃**: 한 주에 여러 주요 사건(`issues[]`, 주당 2\~4건 권장)을 한 화면에 동시에 배치하고, 클릭으로 포커스 이슈를 교체한다.
3. **이중 축 탐색**: \*\*연도 → 12개월(계절/테마) → 주(W01\~W53)\*\*를 끊김 없이 넘나든다.
4. **미디어 우선**: 사진이 화면의 중심이며, 모든 사진은 캡션·촬영자/출처·라이선스·원문 링크를 함께 표시한다.

### 논스크롤 CSS 가드레일 (필수)

* 루트 잠금: `html, body, #root { height: 100dvh; width: 100vw; overflow: hidden; }`
* Header(`h-14`)와 Bottom Dock(`h-20`)에는 `shrink-0` 적용.
* Main Stage와 내부 좌/우 Flex·Grid 래퍼에는 반드시 `flex-1 min-h-0 overflow-hidden` 적용.
* 텍스트 클램프 강제: 헤드라인 `line-clamp-2`, 요약 `line-clamp-3`, 캡션 `truncate`.
* 이미지 비율 고정: 모든 `<img>`는 부모 컨테이너를 채우는 `w-full h-full object-cover` (고정 `px` 높이 금지).

---

## 3. 화면 레이아웃 구조

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ TopBar (h-14, shrink-0)                                                 │
│ [TOTW] Turn of the World  [2026 ▾]      [카테고리 필터] [자동재생] [그리드]│
├─────────────────────────────────────────────────────────────────────────┤
│ Main Stage (flex-1, min-h-0, overflow-hidden)                           │
│                                                                         │
│  ┌────────────────────────────────────┐ ┌────────────────────────────┐  │
│  │ Focus Issue Stage (lg:col-span-7)  │ │ Sub Issues (lg:col-span-5) │  │
│  │ - 풀블리드 대표 사진 (클릭 시 확대)  │ │ ┌────────────────────────┐ │  │
│  │ - 하단 그라데이션: 캡션·출처·라이선스│ │ │ 이슈 2 (썸네일+제목)   │ │  │
│  │ - 날짜·지역·카테고리 배지           │ │ ├────────────────────────┤ │  │
│  │ - 헤드라인 (line-clamp-2)          │ │ │ 이슈 3 (썸네일+제목)   │ │  │
│  │ - 2~3줄 요약 (line-clamp-3)        │ │ ├────────────────────────┤ │  │
│  │ - 원문 출처 링크 (sources[])        │ │ │ 이슈 4 (썸네일+제목)   │ │  │
│  └────────────────────────────────────┘ └────────────────────────────┘  │
│  * 서브 이슈 4개 초과 시 우측 패널 내부 페이지네이션 (< 1/2 >), 스크롤 금지 │
├─────────────────────────────────────────────────────────────────────────┤
│ TimelineDock (h-20, shrink-0)                                           │
│ [1월] [2월] [3월] ... [12월]                                            │
│ W01 ──────────●─────────────────────────────────────────────────── W53 │
│ (슬라이더 호버 시 해당 주차 날짜 + 대표 헤드라인 툴팁 프리뷰)              │
└─────────────────────────────────────────────────────────────────────────┘
```

### 모바일 (`< lg`) 대응

* 카드를 세로로 쌓지 않는다.
* 상단에 \*\*이슈 선택 탭 칩(`1` · `2` · `3` · `4`)\*\*을 두고, 현재 포커스된 1건의 사진(상단 약 52%) + 요약 카드(하단 약 48%)를 `100dvh` 안에 맞춘다.
* 좌우 스와이프는 **이전 주 ↔ 다음 주** 이동으로 동작한다.

---

## 4. 권장 기술 스택 & 디렉터리 구조

* **프레임워크**: Vite + React + TypeScript (다년도 정적 데이터 배포 최적화)
* **스타일링 / 애니메이션**: Tailwind CSS v4, Framer Motion (`AnimatePresence`, `layoutId`), Lucide React
* **이미지 최적화**: `sharp` (로컬 WebP 변환 + `blurDataUrl` 생성)
* **상태 관리**: Zustand 또는 React `useState` + URL 동기화

```text
turn-of-the-world/
├─ public/
│  └─ images/
│     └─ 2026/                    # w01-01.webp, w01-02.webp ... (연도별 분리)
├─ scripts/
│  ├─ generate-calendar.ts        # 연도별 52/53주(월~일) 날짜 범위 자동 생성
│  ├─ collect-events.ts           # Wikipedia Current events / Guardian API 수집 초안
│  ├─ collect-images.ts           # Wikimedia Commons(imageinfo) / NASA API 수집 초안
│  └─ optimize-images.ts          # sharp로 1600px WebP 리사이징 + LQIP 생성
├─ src/
│  ├─ data/
│  │  ├─ years.json               # 지원 연도 목록 ([2026] → 추후 2025, 2027 추가)
│  │  └─ 2026/
│  │     ├─ months.json           # 12개월 계절 테마·포인트 컬러·챕터명
│  │     └─ weeks.json            # 53주 멀티 이슈 데이터
│  ├─ types/
│  │  └─ chronicle.ts             # YearIndex, MonthMeta, WeekEntry, IssueItem
│  ├─ hooks/
│  │  ├─ useWeekNavigation.ts     # 휠·키보드·스와이프·자동재생 통합 훅
│  │  └─ useImagePreload.ts       # 현재 주차 기준 전후 2주 이미지 선로딩
│  ├─ components/
│  │  ├─ TopBar.tsx
│  │  ├─ FocusIssueStage.tsx      # 좌측 포커스 이슈 + 라이트박스 모달
│  │  ├─ SubIssuesGrid.tsx        # 우측 벤토 그리드 + 미니 페이지네이션
│  │  ├─ TimelineDock.tsx         # 하단 12개월 점프 + 53주 스크러버
│  │  └─ IndexOverlay.tsx         # 전체 주차 썸네일 그리드 오버레이 (단축키 G)
│  ├─ App.tsx
│  └─ main.tsx
├─ PROJECT_SPEC.md
└─ package.json
```

---

## 5. 데이터 스키마 (`src/types/chronicle.ts`)

```ts
export type CategoryId =
  | 'world'     // 국제·외교
  | 'tech'      // 과학·기술·AI
  | 'economy'   // 경제·시장
  | 'climate'   // 기후·재난
  | 'culture'   // 문화·엔터
  | 'sports';   // 스포츠

export interface SourceLink {
  publisher: string;   // 예: "Reuters", "AP", "BBC", "The Guardian"
  title: string;
  url: string;
}

export interface IssueImage {
  src: string;              // "/images/2026/w01-01.webp"
  blurDataUrl?: string;     // 전환 시 깜빡임 방지용 저해상도 데이터
  alt: string;
  caption: string;          // 사진 장면 1줄 설명
  credit: string;           // 촬영자 / 기관명
  license: string;          // 예: "CC BY-SA 4.0", "Public Domain"
  sourceUrl: string;        // 원본 파일 페이지 URL
}

export interface IssueItem {
  id: string;               // "2026-w01-01"
  priority: 'lead' | 'sub'; // 주차 진입 시 기본 포커스 여부
  category: CategoryId;
  region: string;           // 예: "Global", "East Asia", "Europe", "Americas"
  date: string;             // "2026-01-03"
  headline: string;         // 35자 내외 권장 (line-clamp-2)
  summary: string;          // 2~3문장 핵심 요약 (line-clamp-3)
  image?: IssueImage;       // 없으면 타이포 + 카테고리 그라데이션 폴백
  sources: SourceLink[];
}

export interface WeekEntry {
  week: number;             // 1 ~ 53
  code: string;             // "W01" ~ "W53"
  month: number;            // 1 ~ 12 (과반수 요일이 속한 대표 월)
  dateRange: string;        // "2026.01.01 – 01.04"
  weekTheme?: string;       // 그 주를 묶는 한 줄 키워드 (선택)
  issues: IssueItem[];      // 주당 1~5개 이슈
}

export interface MonthMeta {
  month: number;            // 1 ~ 12
  season: 'winter' | 'spring' | 'summer' | 'autumn';
  accentColor: string;      // HEX 포인트 컬러
  title: string;            // 예: "January"
  themeLine: string;        // 한 줄 요약
}
```

---

## 6. 인터랙션 & 단축키 명세

| 입력 | 동작 |
| --- | --- |
| 마우스 휠 / 트랙패드 스크롤 | 이전 주 ↔ 다음 주 이동 (`250ms` 디바운스 적용) |
| `←` / `→` | 이전 주 ↔ 다음 주 이동 (이동 시 해당 주의 `lead` 이슈 자동 포커스) |
| `↑` / `↓` | 이전 달 ↔ 다음 달의 첫 주차로 점프 |
| 숫자 키 `1` \~ `4` | 현재 주 내 해당 순서의 이슈로 포커스 즉시 전환 |
| `Space` | 자동 재생 시작 / 일시정지 (주차 자동 전환) |
| `G` | 전체 53주 인덱스 그리드 오버레이 토글 |
| `F` | 현재 포커스 사진 전체 화면 라이트박스 토글 |
| `Esc` | 열린 모달 / 오버레이 닫기 |

---

## 7. 데이터 & 사진 확보 전략 (저작권·안정성 우선)

프론트엔드에서 외부 뉴스 API를 직접 호출하지 않고, `scripts/`로 빌드 타임에 정적 JSON과 로컬 WebP를 생성한다.

### 정보(뉴스) 소스

* **Wikipedia `Portal:Current events`** (`January 2026` \~ `December 2026`): 날짜·분야별 세계 사건과 통신사 링크가 이미 구조화되어 있어 1차 후보 추출에 최적.
* **The Guardian Open Platform API**: 비상업적 개발자 키 무료(초당 1회 / 하루 500회). 기사 텍스트 검색 및 메타데이터 검증용으로 적합. (이미지는 Commercial 요금제 필요)
* **원문 연결 원칙**: 본문에는 2\~3문장 자체 요약만 두고, 상세 기사는 `sources[].url` 아웃링크로 연결한다.

### 사진 소스

* **Wikimedia Commons (`API:Imageinfo`)**: CC BY, CC BY-SA, CC0, Public Domain 등 자유 라이선스 자료만 수집. `-NC` / `-ND` 라이선스 및 핫링크 지양. API 응답의 저작자·라이선스·원본 URL을 `image.credit`, `image.license`, `image.sourceUrl`에 자동 저장.
* **NASA Image and Video Library API (`https://images-api.nasa.gov`)**: 우주·기후·지구관측 이슈용 퍼블릭 도메인 이미지 소스. (참고: 레거시 APOD/Earth/Mars Rover API 대신 신규 엔드포인트 및 `images-api.nasa.gov` 사용)
* **금지 사항**: 언론사 `og:image` 무단 스크래핑·재배포 금지. 라이선스가 불명확한 이슈는 `image`를 비우고 폴백 카드로 표시한다.

---

## 8. 구현 단계 & 코딩 에이전트 지시 프롬프트

### 구현 체크리스트

* **Phase 1 (기반)**: Vite + React + TS + Tailwind + Framer Motion 세팅, `src/types/chronicle.ts`, `scripts/generate-calendar.ts`로 `2026/weeks.json` 스켈레톤(53주) 생성.
* **Phase 2 (고정 화면 레이아웃)**: `TopBar`, `FocusIssueStage`, `SubIssuesGrid`, `TimelineDock` 구현 및 모든 뷰포트에서 스크롤바 `0px` 검증.
* **Phase 3 (인터랙션 & 성능)**: `useWeekNavigation`, `useImagePreload`, URL 동기화, `IndexOverlay`(G), 라이트박스(F), `prefers-reduced-motion` 대응.
* **Phase 4 (수집 스크립트 & 다년도)**: `years.json` 기반 연도 전환 UI, Wikimedia Commons / Wikipedia Current events 수집 스크립트 및 `sharp` WebP 최적화 파이프라인 추가.

### 코딩 에이전트 복붙용 시작 프롬프트

```text
루트의 PROJECT_SPEC.md를 읽고, 그 명세대로 "TOTW — Turn of the World" 웹 앱의 Phase 1~3을 구현해줘.

반드시 지켜야 할 핵심 제약:
1. 어떤 화면 크기에서도 페이지 스크롤이 생기면 안 됨 (html, body, #root 모두 h-dvh w-screen overflow-hidden, 내부 flex/grid 래퍼에 min-h-0 overflow-hidden).
2. 한 주(WeekEntry)는 여러 개의 이슈(issues: IssueItem[])를 가지며, 데스크톱에서는 좌측 7열 포커스 이슈 + 우측 5열 서브 이슈 벤토 그리드(클릭 시 포커스 스왑, 4개 초과 시 내부 페이지네이션)로 표시.
3. 연도를 고정하지 않는 구조(src/data/{year}/weeks.json, months.json, years.json)로 작성하고, scripts/generate-calendar.ts로 2026년 53주(W01~W53, 월~일) 날짜 범위를 정확히 계산해 생성.
4. 실제 2026년 뉴스나 사진 URL을 임의로 지어내지 말고, 검증 전 슬롯은 image 없는 폴백 카드(카테고리 그라데이션 + 타이포그래피)로 깔끔하게 표시.
5. 키보드(ArrowLeft/Right 주 이동, ArrowUp/Down 월 이동, 1~4 이슈 포커스, Space 자동 재생, G 전체 오버레이, F 사진 확대, Esc 닫기)와 마우스 휠(250ms 디바운스), 모바일 스와이프를 모두 구현.
6. 전후 2주 이미지를 미리 불러오는 useImagePreload 훅과 prefers-reduced-motion 처리를 포함.
```