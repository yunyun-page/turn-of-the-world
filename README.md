# TOTW — Turn of the World

세상의 한 주를 한 화면에 (`World events, week by week`). 전 세계 주요 사건을 12개월·53주 단위로 사진과 함께 넘겨보는 완전 논스크롤(`100dvh`) 인터랙티브 연대기 웹 앱입니다.

- **운영 URL:** https://turn-of-the-world.pages.dev/
- **기술 스택:** Vite 6, React 19, TypeScript, Tailwind CSS v4, Framer Motion, Lucide React
- **호스팅:** Cloudflare Pages (`.github/workflows/deploy.yml`)

## 주요 스크립트

```bash
npm run dev              # 로컬 개발 서버 실행
npm test                 # 타입체크 + 정적 데이터·이미지·SEO 자산 무결성 검증
npm run build            # 프로덕션 빌드 (dist/)
npm run preview          # dist/ 로컬 프리뷰
npm run sitemap          # src/data/years.json 기준 public/sitemap.xml 재생성
npm run calendar 2027    # 연도별 ISO 주차 스켈레톤 생성
npm run optimize-images  # public/images 원본 이미지를 1280px WebP로 최적화
```

## 키보드 단축키

| 키 | 동작 |
| :--- | :--- |
| `←` / `→` | 이전 주 / 다음 주 이동 |
| `↑` / `↓` | 이전 달 / 다음 달 첫 주로 이동 |
| `1` ~ `4` | 현재 주차 내 해당 순서 이슈 포커스 |
| `Space` | 자동 재생 시작 / 일시정지 |
| `G` | 전체 주차 인덱스 오버레이 토글 |
| `F` | 포커스 사진 라이트박스 토글 |
| `Esc` | 열린 오버레이 닫기 |

## 배포 및 롤백 런북

- **자동 배포:** `main` 브랜치 push 시 `npm test` → `npm run build` 통과 후 Cloudflare Pages(`turn-of-the-world`)에 배포됩니다.
- **정량 롤백 트리거:**
  - 핵심 경로(`/`, `/2026/w01`, `/2026/w37`)에서 `5xx` / `404` / SSL 오류 발생 시 즉시 롤백
  - 프론트엔드 런타임 크래시 또는 CSP 차단으로 이미지·스크립트 로딩 실패 시 즉시 롤백
- **즉시 롤백 절차:**
  1. Cloudflare Dashboard → **Workers & Pages** → **turn-of-the-world** → **Deployments** 이동
  2. 직전 정상 Production 배포의 `...` 메뉴 → **Rollback to this deployment** 실행
  3. `curl -sI https://turn-of-the-world.pages.dev/`로 `200 OK` 및 정상 응답 확인

## 데이터 및 사진 출처

- 사건 요약: Wikipedia `Portal:Current events` (CC BY-SA 4.0)
- 사진: Wikimedia Commons / NASA Image Library (각 카드에 저작자·라이선스·원본 URL 표기, `-NC`/`-ND` 제외)
