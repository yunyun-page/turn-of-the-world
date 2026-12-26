Last updated: 2026-12-26 | Base commit: e2b7320

# TOTW — Turn of the World 에이전트 지도

## 1. Project Overview
풀스크린 인터랙티브 연대기 웹 앱. 세상의 주요 사건을 한 화면에 하나씩 넘겨보며 1월~12월 전체 사건을 날짜순 연속 흐름으로 탐색한다.
핵심 스택: Vite 6 + React 19 + TypeScript + Tailwind CSS v4(via `@tailwindcss/vite`) + Lucide React. 애니메이션은 framer-motion 없이 CSS 전환/`<dialog>` 기반.

## 2. Directory Map
- `.github/workflows/` — PR 빌드(`build.yml`), main push 배포(`deploy.yml`)
- `public/` — 정적 에셋(`favicon.svg`, `og-image.png`, `robots.txt`, `sitemap.xml`, `_headers`, `images/`)
- `scripts/` — 데이터 검증/수집/빌드 검증 CLI + 테스트
- `scripts/lib/` — 검증 헬퍼 모듈
- `src/components/` — UI 컴포넌트 (일부 `React.memo` 래핑)
- `src/hooks/` — 커스텀 훅 (네비게이션, 이미지 프리로드, 업데이트 폴링, 접근성 알림 등)
- `src/lib/` — 도메인 로직 (연대기 스트림, 위치 파싱, 반응형 이미지, 폰트, 언어)
- `src/data/` — 연도별 소스 데이터 (`years.json`, `{year}/weeks.json`, `{year}/months.json`)
- `src/types/` — 공유 타입
- `tests/` — 단위 테스트
- `reports/` — 이전 에이전트 보고서 (읽기 참고용, 수정 금지)

## 3. Core Entry Points
- `index.html` — HTML 진입점
- `src/main.tsx` — React 루트 마운트, 프리마운트 데이터 부트스트랩
- `src/App.tsx` — 상태/라우팅/모달 통합
- `vite.config.ts` — 빌드, 연도별 파생 JSON 에셋 생성, dev 미들웨어
- `package.json` — 스크립트/의존성 정의
- `scripts/verify-data.ts`, `scripts/collect-images.ts` 등 CLI 진입점

## 4. Commands (package.json 기준)
- 설치: `npm ci`
- 개발 서버: `npm run dev`
- 타입체크: `npm run typecheck` (`tsc --noEmit`)
- 데이터 검증: `npm run verify-data`
- 단위 테스트: `npm run test:unit`
- 콜렉터 테스트: `npm run test:collector`
- 업데이트 라이프사이클 검증: `npm run verify-update-lifecycle`
- 전체 테스트: `npm test` (= typecheck + verify-data + test:unit + test:collector + verify-update-lifecycle)
- 프로덕션 빌드: `npm run build` (= typecheck + `build:bundle`)
- 번들/빌드 검증 개별: `npm run verify-chunks`, `verify-bundle`, `verify-build`
- 프리뷰: `npm run preview`
- 유틸: `npm run sitemap`, `npm run calendar`, `npm run optimize-images`

## 5. Do Not Scan / Do Not Edit
- `node_modules/`, `.git/`, `dist/`, `build/`, `.next/`, `.astro/`, `target/`, `coverage/`
- `public/images/` (미디어/바이너리 대량)
- `.stitch/export/`, `.stitch/designs/`, `.stitch/fresh-source-*`, `.stitch/after-refactor-*` (gitignore 제외 생성물)
- `package-lock.json` (lockfile, 자동 갱신만)
- `.env`, `.env.*` (민감 파일, 절대 커밋 금지)
- `reports/` (이전 보고서, 수정 금지)
- `resources/` (디자인 원본/미디어 참고)

## 6. Key Conventions & Gotchas
- Node 22 + `cache: npm` (`.github/workflows/*` `setup-node` 확인), CI는 `npm ci` 후 `npm test`/`build:bundle`
- CSP `script-src 'self'`(`public/_headers`) — 외부 스크립트 로드 금지; 폰트/CSS CDN만 예외
- `/index.html`는 `no-store`, `/version.json`는 `no-cache, must-revalidate`, `/assets/*` immutable
- 단일 키 단축키 `G`/`F` 토글 pref 키 `totw-pref:shortcuts-enabled` (localStorage, `totw:` prefix 외)
- 업데이트 배너는 사용자 시작(`applyUpdateNow`/`deferUpdate`), 강제 새로고침은 `vite:preloadError`만
- 라우트 `/{year}/{MM}/{NN}` canonical `https://turn-of-the-world.pages.dev{path}`
- 배포 Secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` (GitHub Actions 전용)
- 테스트: `happy-dom` 의존(`verify-update-lifecycle`) — 설치 `npm ci`로 포함
- PR 병합 후 push 시 커밋 메시지 `Merge pull request #N from …` 형태로 GitHub 자동 close/merged 처리
