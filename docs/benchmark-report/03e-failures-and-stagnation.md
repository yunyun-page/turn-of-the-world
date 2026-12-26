# 03e. 실패·정체 사례 심층 해부 (Phase 3 축6 보조)

> 선정 4종: Artifact(뉴스 스와이프 앱), NUKnightLab/TimelineJS v2(archived), ChronoZoom(retired), Google News Timeline(Labs 종료). 각 사례: 시도한 접근→정체/외면 원인→TOTW 적용 안티패턴.

---

## 1. Artifact — "TikTok for News"의 1년 만의 종료

### 1-1 사실 확인(1차 출처)
- Instagram 공동창업자 Kevin Systrom/Mike Krieger 2023-02 론칭, **2024-01-12 종료 공지**(TechCrunch 2024-01-18 기사 인용 Medium post-mortem `medium.com/artifact-news/shutting-down-artifact-1e70de46d419`).
- Systrom 종료 사유(인용): *"We have built something that a core group of users love, but we have concluded that the market opportunity isn't big enough to warrant continued investment in this way."*
- Failory 분석: 팀 8명 자금 자체조달; Appfigures 누적 다운로드 444,000(대부분 론칭 시점), 2023-10 월 신규 설치 12,000으로 급감; 기능 범람이 집중력 희석("ever-growing set of features... began to dilute its sharp focus" TechCrunch).
- HN 스레드(item?id=38975390) 실사용자 피드백(인용):
  - Alifatisk: *"I wish Artifact didn't have the infinite scroll of news. I would have preferred just seeing the latest news and then stop, not allow me to see news from 2 months ago."* / *"Adding streaks was a mistake... Artifact sometimes went against their purpose of the app."* / *"Some categories were lacking and consisted of mostly low-effort articles... the AI was still pushing them into my view."*
  - emilioGrimaldii: *"Artifact had potential, but it didn't quite meet my expectations due to an overload of random news articles."*

### 1-2 TOTW 대조
- TOTW는 무한 스크롤 대신 **한정된 연대기(208건, 1월~12월) + 날짜순 유한 스트림** — Artifact의 "2달 전 뉴스까지 보여주는 무한 피드" 불만을 구조적으로 회피하는 설계(현재 코드 `totalCount=208` wrap 순환).
- streaks/gamification 안티패턴: TOTW 현재 gamification 없음(유지 권장).
- AI 개인화 큐레이션 실패("block해도 같은 카테고리 계속") → TOTW는 에디터 큐레이션(weeks.json 수동 데이터) 모델이므로 동일 리스크 낮음. 단 Phase 4 Track B에서 AI 필터 도입 시 반드시 사용자 명시적 필터 상태 저장 필요.

---

## 2. NUKnightLab/TimelineJS v2 — archived(8,911 stars)의 교훈

### 2-1 사실 확인
- GitHub API 실측: stars 8,911, pushed_at **2022-05-11**, archived=true, open_issues 195; Releases 페이지 "repository was archived by the owner on Mar 19, 2026".
- v2 README(1차): *"This Version of Timeline is no longer under development Therefore, GitHub issues and pull requests have been disabled. Knight Lab has created a new version at TimelineJS3. The new library should work with existing Google Spreadsheets, but not existing TimelineJS JSON files. The new version requires a new JSON format, and there is no direct conversion tool..."*
- **JSON 포맷 단절=콘텐츠 자산 소실**: 수천 개 임베드 타임라인이 v3 마이그레이션 불가(매뉴얼/프로그램 변환 필요). 사용자 락인+자산 소실이 OSS 단절의 최대 피해 사례.
- 라이선스 MPL-2.0(TimelineJS LICENSE 파일: "This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0").

### 2-2 TOTW 대조·안티패턴
- TOTW 데이터 모델 `src/types/chronicle.ts` + `src/data/{year}/weeks.json` JSON 포맷은 레거시 `w{NN}` URL만 호환 유지(`src/lib/location.ts:30-42`) — v2→v3 같은 **포맷 단절 없이** 하위호환을 지켜야 함(Phase 4 Track C 원칙: URL 호환성+데이터 스키마 진화 시 변환기 제공).
- v2의 2022년 이후 dead + issues disabled = 유지보수 없는 OSS 차용 시 리스크(Phase 3 축5 라이선스/운영성).

---

## 3. ChronoZoom — Microsoft Research retired

### 3-1 사실 확인
- microsoft.com/research/project/chronozoom: *"This project is retired and no longer supported, but is still available for use."* Wikipedia: UC Berkeley+Moscow State+Microsoft Research 공동, Big Bang→현재 전체 역사 zoomable timeline. Preceden 라운드업: "launched 2015... cannot show images on the timeline"(이미지 미지원=사진 에디토리얼 불가).
- GitHub alterm4nn/ChronoZoom: ".NET Framework" 기반(웹 최신 스택 아님).

### 3-2 TOTW 대조
- "역사 전체 zoomable" 컨셉은 스케일 극단에서 정체: 단일 페이지 14B년 스케일 UI는 일반 사용자 이탈(실측 없음, 미확인) — TOTW는 연도 단위(2026/2027)로 스코프 축소해 유지.
- .NET Framework 데스크톱 종속=웹 배포 실패 요인. TOTW는 순수 정적 웹 유지.

---

## 4. Google News Timeline / Google Timeline Search — Labs 실험 종료와 커뮤니티 반발

### 4-1 사실 확인
- 2009-04-20 Google Labs 론칭(news.googleblog.com "Introducing Google News Timeline"): 일자별 컬럼·주/월/년/10년 그룹화·드래그 좌우·소스 필터(Wikipedia/Time 등 제외 가능).
- 2011-08 Google Labs shutdown 목록에 추가(searchengineland 2011-08-25 "Google Squared, News Timeline Get Added To Google's Chopping Block"; Google News Archive search page 제거와 동시).
- 2011-11 Timeline search option discontinued(seroundtable 14311): 사용자 반발·청원("Bring back Google Timeline — In valuable classroom tool"); Google 담당자 Kelly: *"the Timeline feature itself has been discontinued"* 대체제로 date refinement tools 안내.
- searchenginewatch 2011-11-11: "not enough Google users made use of it... Still, it was a great tool when you needed it."

### 4-2 TOTW 대조·안티패턴
- **탐색 UI를 검색 부가기능(Labs)으로 제공하면 본편 정책에 의해 소멸** — TOTW는 연대기 자체가 제품이므로 Labs 종속 리스크 없음.
- 사용자 반발에도 복원 안 됨 → "petition"으로 살아난 사례 없음; 커뮤니티 요구≠제품 생존 보장.
- 드래그 타임라인+시간 스케일 그룹화(day/week/month/year/decade)는 TOTW가 월/연도 점프로 부분 구현 중 — 스케일 전환 UI의 레퍼런스로만 참고.

---

## 5. Histography — 2015 원샷 학생 프로젝트의 정체(보조)

- Adobe blog(2015-12-03) 인터뷰: Wikipedia 크롤링 스파이더, 이벤트=dot, 14B년, daily self-update 주장, 15,000 events.
- Smashing Magazine(2016-09-23) 인터뷰: 시스템이 Wikipedia 스캔→이벤트 색인→중요도 결정→Google 이미지/YouTube/Wikipedia 연결.
- 현재: histography.io live(webfetch 2026-12-26 확인, "LOADING HISTORY..." 온보딩 투어 존재) but domain Namecheap 등록 상태·2015 이후 갱신 증거 없음(미확인). FWA of the Day 2015-10-20 이후 후속 버전 없음.
- 교훈: 단일 개발자 원샷 데모=유지보수 소멸. TOTW는 CI(`.github/workflows`)·데이터 검증 스크립트(`scripts/verify-data.ts`)로 지속 운영 체계 존재(차이점 강조).
