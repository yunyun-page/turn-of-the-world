# TOTW — Turn of the World

Last updated: 2026-12-27

세상의 주요 사건을 **한 화면에 하나씩(풀스크린)** 넘겨보는 인터랙티브 연대기 웹 앱입니다. 주차나 고정 페이지 구분 없이 1월~12월 전체 사건을 날짜순 연속 흐름으로 탐색합니다.

- **운영 URL:** https://turn-of-the-world.pages.dev/
- **호스팅:** Cloudflare Pages (`.github/workflows/deploy.yml`)

## 주요 기능

- 날짜순 연속 스트림 탐색(←/→, 휠, ↑/↓ 월 이동, Home/End 처음·끝 점프, 모바일 스와이프)
- 전체 연대기 인덱스 오버레이(`G`, 검색·카테고리 필터, `@tanstack/react-virtual` 가상화)와 사진 라이트박스(`F`, 네이티브 `<dialog>`)
- 카테고리 필터(국제/과학·기술/경제/기후·재난/문화/스포츠) — 스트림·스텝퍼·스크러버·인덱스에 동시 적용, `?cat=` URL 동기화
- 슬라이드쇼 자동 재생(`Space`, 4초 간격)과 스크러버 단위 전환(사건/주/월)
- 연도 소개 모달(연도 서사 + 월별 테마 클러스터 + 데이터·사진·서체 크레딧)과 월 테마로 바로 이동
- 연도 선택기(2026 / 2027) — 데이터 준비 중인 연도는 빈 상태 안내
- 온보딩 3단계 투어(최초 방문 1회), 사용자 시작 업데이트 배너(강제 새로고침은 치명적 청크 실패 시만)
- WCAG 2.2 AA 대응(스킵 링크, 라이브 알리미, 단일 키 단축키 토글, 모달 포커스 트랩, 민감 사진 경고·옵트인 표시)
- 경량 i18n(`src/lib/i18n/ko.json`, `t()`/`tList()` 보간·폴백)

## 기술 스택

Vite 6, React 19, TypeScript, Tailwind CSS v4, Lucide React, `@tanstack/react-virtual` — 애니메이션은 CSS 전환 기반(framer-motion 미사용)

테스트: Node 내장 test runner(`tsx --test`) + `happy-dom` 단위 테스트, Playwright(`@playwright/test`) E2E

## 사전 준비 및 설치

- 런타임: Node 22 (`.github/workflows/*`의 `setup-node node-version: 22` 기준)
- 설치: `npm ci`
- 로컬 개발: `npm run dev`
- E2E 최초 1회: `npx playwright install chromium`

## 명령어

| 명령어 | 설명 |
| :--- | :--- |
| `npm run dev` | 로컬 개발 서버 실행 |
| `npm test` | 타입체크 + 데이터 검증 + 단위 테스트 + 콜렉터 테스트 + 업데이트 라이프사이클 검증 |
| `npm run test:unit` | 단위 테스트만 실행 (`scripts/verify-data.test.ts`, `tests/*.test.ts(x)`) |
| `npm run test:e2e` | 프로덕션 빌드 후 Playwright E2E 스모크/회귀 테스트 실행 |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run verify-data` | 정적 데이터/이미지 무결성 검증(날짜·endDate 범위, 이미지 변형, BCP 47 lang, 출처 HTTPS 등) |
| `npm run build` | 프로덕션 빌드 (타입체크 + `build:bundle`) |
| `npm run build:bundle` | Vite 빌드 + 청크/번들/빌드 예산 검증 |
| `npm run preview` | `dist/` 로컬 프리뷰 |
| `npm run sitemap` | 실제 사건이 있는 연도의 canonical `/{year}/{MM}/{NN}` URL 기준으로 `public/sitemap.xml` 재생성 |
| `npm run calendar` | 연도별 ISO 주차 달력과 `src/data/{year}/weeks.json` 스켈레톤 생성(기존 채움 보존) |
| `npm run optimize-images` | `public/images/{year}/` 원본을 1280px WebP + 반응형 변형으로 변환/백필 |

## 프로젝트 구조 (2단계)

```
.github/workflows/   PR 빌드(테스트+빌드+E2E) / main push 배포 워크플로우
e2e/                 Playwright E2E 스펙
public/              정적 에셋, _headers, sitemap.xml, images/
scripts/             검증·수집·빌드 검증 CLI + 테스트
src/components/      UI 컴포넌트
src/hooks/           커스텀 훅
src/lib/             도메인 로직 (i18n/ 포함)
src/data/            연도별 소스 데이터 + 연도 인트로 서사(intros.ts)
src/types/           공유 타입
tests/               단위 테스트
```

## 라우트

| 경로 | 설명 |
| :--- | :--- |
| `/{year}/{MM}/{NN}` | 해당 연도 `MM`월 `NN`번째 사건 (canonical) |
| `/{year}/{MM}/{NN}?cat={category}` | 카테고리 필터 적용 상태 유지 |
| `/{year}` | 데이터가 아직 없는 연도(예: `/2027`) 빈 상태 안내 |
| `/{year}/w{NN}`, `?y={year}&w={NN}` | 레거시 주차 딥링크 → canonical 경로로 자동 치환 |

## 키보드 단축키

| 키 | 동작 |
| :--- | :--- |
| `←` / `→` | 이전 사건 / 다음 사건 (월 경계 자동 연속 이동, 필터 적용 시 필터된 스트림 기준) |
| `↑` / `↓` | 이전 달 / 다음 달 첫 사건으로 이동 |
| `Home` / `End` | 연도 첫 사건 / 마지막 사건으로 이동 |
| `Space` | 자동 재생(슬라이드쇼) 시작 / 일시정지 |
| `G` | 전체 연대기 인덱스 오버레이 토글 |
| `F` | 현재 사진 라이트박스 토글 (인덱스 오버레이 열림 시 차단) |
| `Esc` | 열린 오버레이·모달 닫기 |

단일 키 단축키(`G`, `F`)는 상단 토글 버튼으로 끌 수 있으며, 브라우저/IME 조합 키와 입력 요소(`input`/`select`/`textarea`)에서는 단축키가 동작하지 않습니다.

## E2E 테스트

- 설정: `playwright.config.ts` — 1440x900 chromium, `fullyParallel` + CI 3 workers, `npm run preview` 웹서버 자동 기동(로컬은 기존 서버 재사용, CI는 새로 기동)
- 스펙: `e2e/navigation.spec.ts`(딥링크·URL 동기화·방향키/Home/End·월 점프·자동재생·레거시 URL·스크러버 단위), `e2e/overlays.spec.ts`(라이트박스·인덱스 검색/이동·단축키 토글), `e2e/category.spec.ts`(필터·`?cat=`·뒤로가기), `e2e/intro-year.spec.ts`(연도 소개·빈 연도 2027), `e2e/onboarding.spec.ts`(첫 방문 투어)
- PR 검증(`.github/workflows/build.yml`)은 `npm test` → `npm run build:bundle` → Playwright 브라우저 캐시 복원(없으면 `npx playwright install --with-deps chromium`, 있으면 `npx playwright install-deps chromium`) → `npx playwright test` 순으로 실행합니다. 문서만 바뀐 PR/push는 `paths-ignore`로 건너뜁니다.

## 데이터 및 사진 출처

- 사건 요약: Wikipedia `Portal:Current events` (CC BY-SA 4.0)
- 수집 기준: 개수 상한 없이 절대평가 영향력 점수(`impactScore >= --threshold`) 통과 사건 전부 채택
- 사진: Wikimedia Commons / NASA Image Library (각 카드에 저작자·라이선스·원본 URL 표기, `-NC`/`-ND` 제외)
- 2026년 데이터: 실제 사건 210건(1~12월). 2026 W53은 아직 원천 이벤트 페이지가 없어 `-slot-` 플레이스홀더만 남아 있으며 스트림·사이트맵에서 제외됩니다.
- 2027년 데이터: 슬롯 156건만 존재해 `/{year}` 빈 상태로 안내되며 스트림·사이트맵에서 제외됩니다.

## 배포 및 롤백 런북

- **자동 배포:** `main` 브랜치 push 시 `npm ci` → `npm test` → `npm run build:bundle` 통과 후 Cloudflare Pages(`turn-of-the-world`, branch `main`)에 배포됩니다. 배포 Secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.
- **PR 검증:** `.github/workflows/build.yml`이 `pull_request`(main)에서 `npm ci` → `npm test` → `npm run build:bundle` → Playwright E2E를 실행합니다.
- **정량 롤백 트리거:**
  - 핵심 경로(`/`, `/2026/11/01`)에서 `5xx` / `404` / SSL 오류 발생 시 즉시 롤백
  - 프론트엔드 런타임 크래시 또는 CSP 차단으로 이미지·스크립트 로딩 실패 시 즉시 롤백
- **즉시 롤백 절차:**
  1. Cloudflare Dashboard → **Workers & Pages** → **turn-of-the-world** → **Deployments** 이동
  2. 직전 정상 Production 배포의 `...` 메뉴 → **Rollback to this deployment** 실행
  3. `curl -sI https://turn-of-the-world.pages.dev/`로 `200 OK` 및 정상 응답 확인
