# TOTW — Turn of the World

세상의 주요 사건을 **한 화면에 하나씩(풀스크린 `100dvh`)** 넘겨보는 인터랙티브 연대기 웹 앱입니다. 주차나 고정 페이지 구분 없이 1월~12월 전체 사건을 날짜순 연속 흐름으로 탐색합니다.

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
npm run calendar 2027    # 연도별 날짜 스켈레톤 생성
npm run optimize-images  # public/images 원본 이미지를 1280px WebP로 최적화
npx tsx scripts/collect-events.ts 2026 --threshold 55 --dry-run  # 절대평가 무제한 수집 미리보기
```

## 키보드 단축키

| 키 | 동작 |
| :--- | :--- |
| `←` / `→` / 마우스 휠 | 이전 사건 / 다음 사건 (월 경계 자동 연속 이동) |
| `↑` / `↓` | 이전 달 / 다음 달 첫 사건으로 이동 |
| `Space` | 자동 재생 시작 / 일시정지 |
| `G` | 전체 연대기 인덱스 오버레이 토글 |
| `F` | 현재 사진 라이트박스 토글 |
| `Esc` | 열린 오버레이 닫기 |

## 배포 및 롤백 런북

- **자동 배포:** `main` 브랜치 push 시 `npm test` → `npm run build` 통과 후 Cloudflare Pages(`turn-of-the-world`)에 배포됩니다.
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
