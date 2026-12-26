# 03. Deep-Dive Analysis — 현재 프로젝트 vs 외부 레퍼런스 6대 축 무제한 심층 해부(인덱스)

> 분량 분산 저장: 대상별 하위 파일 `03a-*.md`~`03e-*.md`(및 OSS 라이브러리 `03c-oss-libraries.md`). 본 파일은 전체 구조 인덱스+교차 비교 테이블(1:1 대조 요약)을 유지한다. 모든 비교는 현재 프로젝트 파일 경로를 명시.

---

## 0. 비교 대상 일람(선정 11종, 02 §2-2)
직접경쟁 4: AP Top100 2026(03a), Reuters Year in Pictures(03a), Tiki-Toki(03b), ChronoFlo(03b) [+Preceden/Sutori 보조 03b]
OSS 4: TimelineJS3(03c), vis-timeline(03c), react-chrono(03c), tanstack/virtual(03c)
인접 2: Histography(03d), StoryMapJS(03d) [+Omniatlas/PastVu/Radiooooo 보조 03d]
실패 4: Artifact(03e), TimelineJS v2(03e), ChronoZoom(03e), Google News Timeline(03e) [+Histography 정체 03e §5]

---

## 1. 축별 1:1 대조 요약 매트릭스(상세는 하위 파일)

| 축 | 현재 프로젝트(TOTW) | 외부 레퍼런스 최강 | 격차 |
| --- | --- | --- | --- |
| 1 기능·엣지 | 단일 스트림 208건·월 점프·인덱스 오버레이·라이트박스·URL/레거시 딥링크·업데이트 배너 | AP In Depth 클러스터·graphic 경고·CREDITS(03a §1.1); Tiki-Toki 4뷰·3D·group edit·search/filter(03b §1.1) | 테마 클러스터·카테고리 필터·검색·협업 부재 |
| 2 UX/IA | 1이슈/1화면 풀블리드+월 테마 스탬프+출처칩·키보드 전면 | Histography 온보딩 투어·FEELING LUCKY era(03d §1.2); StoryMapJS GigaPixel mouseover-only points(03d §2.2); Tiki-Toki Category Band(03b §1-2) | 투어·era 라벨·카테고리 시간축 띠 부재 |
| 3 아키텍처 | App.tsx 오케스트레이션+빌드타임 파생 에셋+프라미스 캐시 | TimelineJS3 embed/JSON data model(03c); vis DataSet 2-way binding(03c); StoryMapJS locale xx.json+robot_tests(03d §2.1) | 상태 모델 단일축·i18n 파일 패턴·E2E 없음 |
| 4 성능 | vendor-react 223KB·청크 월별 30~37KB·radius2 프리로드·IndexOverlay 전량 DOM | TimelineJS3 @5000 items 30초 init 실측 불만(03c 인용); vis-timeline 대량 처리 벤치(03c); tanstack/virtual overscan(03c) | IndexOverlay 208카드 가상화 부재·5000 items급 대응 불가 |
| 5 안정성·보안·운영 | CSP self·_headers immutable·롤백 런북·npm test 5종 | StoryMapJS robot_tests+deploy 공개(03d §2.1); vis dual license Apache/MIT(03c); TimelineJS v2 archived 라이선스 단절(03e §2) | E2E·관측성·포맷 단절 방지 정책 |
| 6 사용자 피드백 | (운영 피드백 채널 없음·미확보) | Artifact HN 불만 3종(03e §1.1); TimelineJS Zendesk 스케일 불만(03c 인용); Tiki-Toki alternativeto 칭찬(03b §1-6) | 피드백 루프 부재=이탈 트리거 미탐지 |

---

## 2. 하위 파일 맵
- `03a-editorial-yearreview.md` — AP/Reuters 사진 연대기(축1·2 중심)
- `03b-timeline-saas.md` — Tiki-Toki/ChronoFlo/Preceden/Sutori(축1·2·5 가격)
- `03c-oss-libraries.md` — TimelineJS3/vis-timeline/react-chrono/tanstack-virtual(축3·4·5 코드 레벨)
- `03d-adjacent-bestpractices.md` — Histography/StoryMapJS/보조(축2·3·5)
- `03e-failures-and-stagnation.md` — Artifact/TimelineJS v2/ChronoZoom/Google News Timeline(축6 안티패턴)
