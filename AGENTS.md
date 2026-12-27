# TOTW — Turn of the World 에이전트 지도

## 1. Project Overview
풀스크린 인터랙티브 연대기 웹 앱. 세상의 주요 사건을 한 화면에 하나씩 넘겨보며 1월~12월 전체 사건을 날짜순 연속 흐름으로 탐색한다.
핵심 스택: Vite 6 + React 19 + TypeScript + Tailwind CSS v4(via `@tailwindcss/vite`) + Lucide React. 애니메이션은 framer-motion 없이 CSS 전환/`<dialog>` 기반.
E2E: Playwright(`@playwright/test`, `e2e/`, `playwright.config.ts`).

## 2. Directory Map
- `.github/workflows/` — PR 빌드(`build.yml`: test + build + Playwright E2E), main push 배포(`deploy.yml`)
- `e2e/` — Playwright E2E 스펙(내비게이션, 오버레이/라이트박스, 카테고리 필터, 연도 인트로/빈 연도, 온보딩 투어)
- `public/` — 정적 에셋(`favicon.svg`, `og-image.png`, `robots.txt`, `sitemap.xml`, `_headers`, `images/`)
- `scripts/` — 데이터 검증/수집/빌드 검증 CLI + 테스트
- `scripts/lib/` — 검증 헬퍼 모듈 (`validation.ts`: ID/이미지/blurDataUrl/날짜 범위 검증)
- `src/components/` — UI 컴포넌트 (일부 `React.memo` 래핑)
- `src/hooks/` — 커스텀 훅 (`useChronicleData`, `useUrlSync`, `useShare`, `useAutoPlay`, `useWeekNavigation`, `useImagePreload`, `useAppUpdate`, `useStatusAnnouncement` 등)
- `src/lib/` — 도메인 로직 (연대기 스트림, 스트림 필터 뷰 매니페스트, 위치 파싱, 반응형 이미지, 폰트, 언어, i18n, 관측성)
- `src/lib/i18n/` — UI 문자열 로케일 JSON (`ko.json`, 키 그룹: app/nav/status/a11y/focus/index/intro/update/tour/error/category)
- `src/data/` — 연도별 소스 데이터 (`years.json`, `{year}/weeks.json`, `{year}/months.json`, `intros.ts`)
- `src/types/` — 공유 타입
- `tests/` — 단위 테스트 (`*.test.ts(x)`)
- `reports/` — 이전 에이전트 보고서 (읽기 참고용, 수정 금지)

## 3. Core Entry Points
- `index.html` — HTML 진입점
- `src/main.tsx` — React 루트 마운트, 프리마운트 데이터 부트스트랩
- `src/App.tsx` — 상태/라우팅/모달 통합 (데이터·URL·공유·자동재생은 훅으로 분리)
- `src/components/TopBar.tsx` — 연도/카테고리 선택, 연도 소개, 월 스트립, 스텝퍼, 스크러버(사건/주/월), 자동재생, 단축키 토글, 공유, 인덱스
- `src/components/YearIntro.tsx` — 연도 인트로 서사 + 월별 테마 클러스터 + 크레딧 모달
- `src/components/IndexOverlay.tsx` — 가상화 전체 인덱스(검색 + 카테고리 필터, `categoryFilter` 제어/비제어 지원)
- `vite.config.ts` — 빌드, 연도별 파생 JSON 에셋 생성, dev 미들웨어
- `package.json` — 스크립트/의존성 정의
- `scripts/verify-data.ts`, `scripts/collect-images.ts` 등 CLI 진입점
- `playwright.config.ts` — E2E 설정 (`npm run preview` 웹서버 자동 기동, 1440x900 chromium)

## 4. Commands (package.json 기준)
- 설치: `npm ci`
- 개발 서버: `npm run dev`
- 타입체크: `npm run typecheck` (`tsc --noEmit`, `src` + `scripts` + `tests` + `e2e` 포함)
- 데이터 검증: `npm run verify-data`
- 단위 테스트: `npm run test:unit`
- 콜렉터 테스트: `npm run test:collector` (벤치마크 제외), `npm run test:collector:bench` (실시간 벤치마크 단독)
- 업데이트 라이프사이클 검증: `npm run verify-update-lifecycle`
- 전체 테스트: `npm test` (= typecheck + verify-data + test:unit + test:collector + verify-update-lifecycle)
- E2E 테스트: `npm run test:e2e` (= `build:bundle` + `playwright test`; 최초 1회 `npx playwright install chromium` 필요, CI는 `build.yml`에서 브라우저 캐시 후 병렬 실행)
- 프로덕션 빌드: `npm run build` (= typecheck + `build:bundle`)
- 번들/빌드 검증 개별: `npm run verify-chunks`, `verify-bundle`, `verify-build`
- 프리뷰: `npm run preview`
- 유틸: `npm run sitemap`, `npm run calendar`, `npm run optimize-images`

## 5. Do Not Scan / Do Not Edit
- `node_modules/`, `.git/`, `dist/`, `build/`, `.next/`, `.astro/`, `target/`, `coverage/`
- `public/images/` (미디어/바이너리 대량)
- `.stitch/export/`, `.stitch/designs/`, `.stitch/fresh-source-*`, `.stitch/after-refactor-*` (gitignore 제외 생성물)
- `test-results/`, `playwright-report/`, `blob-report/` (Playwright 생성물, gitignore)
- `package-lock.json` (lockfile, 자동 갱신만)
- `.env`, `.env.*` (민감 파일, 절대 커밋 금지)
- `reports/` (이전 보고서, 수정 금지)
- `resources/` (디자인 원본/미디어 참고)

## 6. Key Conventions & Gotchas
- Node 22 + `cache: npm` (`.github/workflows/*` `setup-node` 확인), CI는 `npm ci` 후 `npm test`/`build:bundle`, PR 빌드는 이어서 Playwright E2E 실행
- CSP `script-src 'self'`(`public/_headers`) — 외부 스크립트 로드 금지; 폰트/CSS CDN만 예외
- `/index.html`는 `no-store`, `/version.json`는 `no-cache, must-revalidate`, `/assets/*` immutable
- 단일 키 단축키 `G`/`F` 토글 pref 키 `totw-pref:shortcuts-enabled`, 온보딩 투어 본 적 있음 `totw-pref:onboarding-seen` (localStorage, `totw:` prefix 외)
- 업데이트 배너는 사용자 시작(`applyUpdateNow`/`deferUpdate`), 강제 새로고침은 `vite:preloadError`만
- 라우트: `/{year}/{MM}/{NN}` canonical `https://turn-of-the-world.pages.dev{path}`, 카테고리 필터는 `?cat={category}`, 빈 연도는 `/{year}` (legacy `/{year}/w{NN}`, `?y=&w=` 호환 유지)
- 사이트맵(`npm run sitemap`): 루트 + 실제 사건의 canonical `/{year}/{MM}/{NN}` URL만 생성(레거시 `/wNN`·빈 연도 제외)
- 공유 URL(`useShare`)은 `buildRouteUrl`로 현재 `?cat=` 필터를 유지, canonical 링크(`useUrlSync`)에는 필터를 넣지 않음
- 카테고리 필터: 스트림·TopBar 스텝퍼/스크러버·IndexOverlay·URL이 동일한 필터 상태 공유. 필터 뷰는 `src/lib/streamFilter.ts`에서 압축 인덱스 공간으로 계산하고, 인덱스 매니페스트 로드/위치 보정이 끝난 뒤 URL을 한 번만 갱신
- 빈 연도(2027): `weeks.json` 슬롯만 존재 → `buildChronicleStream`이 `-slot-` id를 항상 제외 → `totalCount=0` → TopBar 유지 + `EmptyState` 표시, `sitemap`/빌드 인덱스에서 제외
- i18n: UI 문자열은 `t(key, params)`/`tList(key)`(`src/lib/i18n.ts`, `ko.json`) 사용, 하드코딩 한글 금지. `CATEGORY_META` 라벨도 `t('category.*')` 경유
- 기간 이벤트: `IssueItem.endDate?`(YYYY-MM-DD, `date` 이상, 최대 366일) — `verify-data`가 형식/순서/기간과 `issue.date` 연도 일치 검증
- 이미지 수집 시 `image.lang`은 `detectContentLang(caption + headline)`로 설정(`verify-data`가 BCP 47 + 한글 포함 여부 검증)
- 빌드 파생 JSON 청크: `chronicle-{year}-nav/index/m{MM}-{hash8}.json`; `verify-build` 예산(nav<3KB, month<40KB, cold<40KB, `-slot-` 누출 금지) 유지
- 배포 Secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` (GitHub Actions 전용)
- 테스트: `happy-dom` 의존(`verify-update-lifecycle`, 일부 단위 테스트) — 설치 `npm ci`로 포함. E2E는 첫 방문 투어를 피하려 `totw-pref:onboarding-seen`을 init script로 설정
- PR 병합 후 push 시 커밋 메시지 `Merge pull request #N from …` 형태로 GitHub 자동 close/merged 처리
