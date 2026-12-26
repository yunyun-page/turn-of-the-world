# 03a. 사진 에디토리얼 연도 회고 심층 해부 (AP Top 100 Photos 2026 / Reuters Year in Pictures)

> Phase 3 축1~6 대상: 직접 경쟁 상용 서비스 중 TOTW와 가장 동형인 "연도 회고 사진 에디토리얼". 1차 출처: AP 프로젝트 페이지 직접 webfetch(2026-12-26), Reuters 공식 페이지 스니펫+Preceden/awesome 리스트. Reuters 본문은 401로 직접 열람 실패→검색 스니펫+공식 목록으로 대체, 세부는 미확인 표기.

---

## 1. AP News — "The top 100 photos of 2026" 프로젝트(`apnews.com/projects/top-100-ap-photos-2026/`)

### 1-1 기능 완성도 및 엣지 케이스(축1)
- **구조**: 인트로 에디토리얼(연도 서사 6단락·사진 편집자 선정 근거) → 번호 순차 1~100 갤러리(번호+날짜+캡션+credit `(AP Photo/Name)` 4요소 고정) → 중간중간 **In Depth 테마 클러스터**(West Bank Land Battle 6컷+서사, Minneapolis Uprising, The AI Gamble 6컷, The Planet in Peril, The Iran War Fallout) → 마지막 `Full photograph ×` 모달 → CREDITS 바(Photography/Photo editors/Director of Photography/Text/Page design and development 명단).
- TOTW 대비: TOTW는 In Depth(테마 심층 클러스터) 없음 — 208건 전부 단일 이슈 카드 동등 계층. AP는 에디터 큐레이션 계층(인트로+In Depth+100선)으로 "읽을거리" 완성도 차별화.
- **경고 처리**: "This gallery contains some graphic images." 배너(webfetch 확인) — TOTW는 graphic content 경고 UI 없음(민감 사진 노출 시 gap).
- 크레딧/저자 표기 체계: AP는 최종 CREDITS 바+컷별 credit; TOTW는 카드별 credit/license/sourceUrl+IndexOverlay 하단 출처 바(`IndexOverlay.tsx:274-276`)로 유사.

### 1-2 UX/UI(축2)
- 순차 번호(1..100) = 탐색 인덱스+진행률 이중 기능; TOTW TopBar `activeIndex+1/totalCount` 카운터(`TopBar.tsx:91`) 동형.
- 이미지 lazy 구조: `YE_100_FINALseq_001.webp` 네이밍 순차 에셋; 모달 `Full photograph`로 원본 열람.
- In Depth 클러스터는 카드가 아닌 풀컬럼 서사+멀티컷 레이아웃으로 리듬 전환(webfetch DOM 순서 확인) — TOTW 단조로운 1이슈/1화면 반복의 대안 레퍼런스.
- 접근성: alt=캡션 그대로(중복 노출 구조) — TOTW는 alt+캡션 분리(`IssueImage.alt` vs `caption`)가 오히려 WCAG 우위(Phase 3 축2 비교).

### 1-3 아키텍처(축3) — 미확인(페이지 정적 HTML+webp 에셋 추정, 빌드 구조 미확인)
### 1-4 성능(축4) — 미확인(webp 순차 로딩 추정)
### 1-5 안정성/운영(축5)
- 신디케이션: AP photos 4 billion people daily claim(인트로 인용) — 라이선스·재배포 모델 TOTW 불가(CC BY-SA 4.0 Wikipedia 요약+Wikimedia Commons 사진만 사용, README:79-83).
### 1-6 사용자 피드백(축6) — 미확인(댓글 비공개)

## 2. Reuters — Year in Pictures / One photo from every week of 2025

### 2-1 사실(검색 1차 스니펫+공식 목록)
- `reuters.com/pictures/year-in-pictures` 허브: Pictures of the Day/Week/Month/Year in Pictures 4단계 캐스케이드(공식 목록 구조 확인).
- **"One photo from every week of 2025"**(2025-11-25): *"Looking back on the year that was with one photo from every week of 2025 so far."* — TOTW의 W01~W53 주차별 1대표사진 컨셉과 정확히 동형(2025-12-20 기준 업데이트).
- **"2025 in Reuters Pictures"**(2025-11-28): *"A Visual Chronicle of the Year's Most Memorable Moments"* — 수치: 1.6 million photos released in 2025, 567 photographers, 150 countries(공식 인용).
- 월별 구성(일본어판 2025-12-26 공식): 1월 LA 산불·트럼프 취임·가자 휴전…12월까지 월별 서사 — TOTW months.json 월 테마 구조와 동형.
### 2-2 TOTW 대조
- Reuters 주차별 "one defining photo"는 **사진 1장=한 주** 단위 편집 단위 — TOTW는 이슈 단위(주당 2~4건 권장 PROJECT_SPEC)라 밀도 상이. TOTW W53 슬롯3건 미완성=Reuters 주차별 커버리지 대비 gap(01-as-is §1.3-1).
- Reuters Pictures cascade(Day→Week→Month→Year)는 TOTW의 연도→월→사건 스트림과 축 대칭 구조 — Phase 4 Track B "시간 스케일 캐스케이드" 벤치마크 근거.

## 3. 종합 격차(Gap) 요약(TOTW 기준)
| 항목 | AP 100 | Reuters Week | TOTW 현재 |
| --- | --- | --- | --- |
| 에디터 서사 인트로 | 있음(6단락) | 있음(월별 서사) | 없음(단일 진입) |
| In Depth 테마 클러스터 | 있음(5개) | 있음(Behind the photos 등) | 없음 |
| graphic content 경고 | 있음 | 있음("※この特集には…不快に感じる可能性のある内容") | 없음(미확인) |
| 주차/순차 인덱스 | 1~100 번호 | week 1~52 | index+1/totalCount만 |
| 크레딧 체계 | 컷별+최종 CREDITS | 컷별 credit | 카드별 credit/license/sourceUrl |
| 원문 링크 | 기사 아웃링크 | (미확인) | sources[].url 칩 |
