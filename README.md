# TOTW — Turn of the World

Last updated: 2026-12-26

세상의 주요 사건을 **한 화면에 하나씩(풀스크린)** 넘겨보는 인터랙티브 연대기 웹 앱입니다. 주차나 고정 페이지 구분 없이 1월~12월 전체 사건을 날짜순 연속 흐름으로 탐색합니다.

- **운영 URL:** https://turn-of-the-world.pages.dev/
- **호스팅:** Cloudflare Pages (`.github/workflows/deploy.yml`)

## 주요 기능

- 날짜순 연속 스트림 탐색(←/→, 휠, ↑/↓ 월 이동)
- 전체 연대기 인덱스 오버레이(`G`)와 사진 라이트박스(`F`, 네이티브 `<dialog>`)
- 사용자 시작 업데이트 배너(강제 새로고침은 치명적 청크 실패 시만)
- WCAG 2.2 AA 대응(스킵 링크, 라이브 알리미, 단일 키 단축키 토글, 모달 포커스 트랩)

## 기술 스택

Vite 6, React 19, TypeScript, Tailwind CSS v4, Lucide React — 애니메이션은 CSS 전환 기반(framer-motion 미사용)

## 사전 준비 및 설치

- 런타임: Node 22 (`.github/workflows/*`의 `setup-node node-version: 22` 기준)
- 설치: `npm ci`
- 로컬 개발: `npm run dev`

## 명령어

| 명령어 | 설명 |
| :--- | :--- |
| `npm run dev` | 로컬 개발 서버 실행 |
| `npm test` | 타입체크 + 데이터 검증 + 단위 테스트 + 콜렉터 테스트 + 업데이트 라이프사이클 검증 |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run verify-data` | 정적 데이터/이미지 무결성 검증 |
| `npm run build` | 프로덕션 빌드 (타입체크 + `build:bundle`) |
| `npm run preview` | `dist/` 로컬 프리뷰 |
| `npm run sitemap` | `src/data/years.json` 기준 `public/sitemap.xml` 재생성 |
| `npm run calendar` | 연도별 ISO 주차 달력과 `src/data/{year}/weeks.json` 스켈레톤 생성(기존 채움 보존) |
| `npm run optimize-images` | `public/images/{year}/` 원본을 1280px WebP + 반응형 변형으로 변환/백필 |

## 프로젝트 구조 (2단계)

```
.github/workflows/   PR 빌드 / main push 배포 워크플로우
public/               정적 에셋, _headers, sitemap.xml, images/
scripts/              검증·수집·빌드 검증 CLI + 테스트
src/components/       UI 컴포넌트
src/hooks/            커스텀 훅
src/lib/              도메인 로직
src/data/             연도별 소스 데이터
src/types/            공유 타입
tests/                단위 테스트
```

## 키보드 단축키

| 키 | 동작 |
| :--- | :--- |
| `←` / `→` | 이전 사건 / 다음 사건 (월 경계 자동 연속 이동) |
| `↑` / `↓` | 이전 달 / 다음 달 첫 사건으로 이동 |
| `G` | 전체 연대기 인덱스 오버레이 토글 |
| `F` | 현재 사진 라이트박스 토글 (인덱스 오버레이 열림 시 차단) |
| `Esc` | 열린 오버레이 닫기 |

단일 키 단축키(`G`, `F`)는 상단 토글 버튼으로 끌 수 있으며, 브라우저/IME 조합 키는 단축키로 동작하지 않습니다.

## 배포 및 롤백 런북

- **자동 배포:** `main` 브랜치 push 시 `npm ci` → `npm test` → `npm run build:bundle` 통과 후 Cloudflare Pages(`turn-of-the-world`, branch `main`)에 배포됩니다. 배포 Secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.
- **PR 검증:** `.github/workflows/build.yml`이 `pull_request`(main)에서 `npm ci` → `npm test` → `npm run build:bundle`을 실행합니다.
- **정량 롤백 트리거:**
  - 핵심 경로(`/`, `/2026/11/01`)에서 `5xx` / `404` / SSL 오류 발생 시 즉시 롤백
  - 프론트엔드 런타임 크래시 또는 CSP 차단으로 이미지·스크립트 로딩 실패 시 즉시 롤백
- **즉시 롤백 절차:**
  1. Cloudflare Dashboard → **Workers & Pages** → **turn-of-the-world** → **Deployments** 이동
  2. 직전 정상 Production 배포의 `...` 메뉴 → **Rollback to this deployment** 실행
  3. `curl -sI https://turn-of-the-world.pages.dev/`로 `200 OK` 및 정상 응답 확인

## 데이터 및 사진 출처

- 사건 요약: Wikipedia `Portal:Current events` (CC BY-SA 4.0)
- 수집 기준: 개수 상한 없이 절대평가 영향력 점수(`impactScore >= --threshold`) 통과 사건 전부 채택
- 사진: Wikimedia Commons / NASA Image Library (각 카드에 저작자·라이선스·원본 URL 표기, `-NC`/`-ND` 제외)
