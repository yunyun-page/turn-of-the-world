# 02. Discovery & Selection — 유사 서비스·오픈소스 전수 발굴 및 벤치마킹 대상 선정

> Phase 1 결론(01-as-is-baseline.md §5)의 도메인 키워드 기반 발굴. 발굴 도구: GitHub API(api.github.com) 실측, 공식 사이트/문서 webfetch, Preceden 24종 비교 라운드업(2026-11-24 갱신) 등 1차 출처 직접 검증. 추측 없이 확인된 것만 기록, 미확인은 `미확인` 표기.

---

## 0. 발굴 기준 (Phase 1 도출 본질 문제)
- (A) 세계 사건 연대기/연도 회고 사진 에디토리얼 서비스
- (B) 타임라인 UI 서비스/라이브러리(일반)
- (C) 날짜순 연속 스트림 탐색 UX(풀스크린·논스크롤·키보드 중심)
- (D) 정적 JSON 청크+이미지 파이프라인 아키텍처(React SPA/Cloudflare Pages)
- (E) 실패·정체 사례(동일 접근 시도 후 정체/외면)

---

## 1. 카테고리별 발굴 후보 풀(Pool)

### 1-1 직접 경쟁 상용 서비스
| 후보 | 근거(1차 출처) | 도메인 부합 |
| --- | --- | --- |
| AP News Top 100 Photos 연도 회고 프로젝트(`apnews.com/projects/top-100-ap-photos-2026/`) | 직접 webfetch 확인: 1~100 번호 순차 갤러리+In Depth 테마 클러스터(랜드배틀/미니애폴리스/아이언워/기후/AI)+`Full photograph` 모달+CREDITS 바 | A(사진 에디토리얼 연도 회고) |
| Reuters Pictures 연도 회고(`reuters.com/pictures/year-in-pictures`, `one-defining-photo-every-week-2025-2025-11-25`) | 검색 스니펫: "One photo from every week of 2025… Looking back on the year that was with one photo from every week" / `2025 in Reuters Pictures: A Visual Chronicle of the Year's Most Memorable Moments`(2025-11-28, 사진 160만장·567명·150개국 수치 인용) | A+주차별 구조=TOTW W01~W53와 동형 |
| Tiki-Toki(`tiki-toki.com`) | 공식 사이트 webfetch: 3D timelines·이미지/비디오 임베드·공유·컬러/카테고리·임베드; 가격 Silver $25.00/mo(공식), Bronze 학생 $7.50/mo; Preceden 라운드업: free 1타임라인, 유료 $9.50/mo~ | B |
| ChronoFlo(`chronoflotimeline.com`) | Preceden 라운드업: free 1타임라인 50이벤트, Bronze $10/mo(5타임라인 500이벤트), Silver $29.50/mo(25타임라인 1000이벤트/타임라인); 2020 Alex Kearns(Tiki-Toki 창작자) 론칭 | B |
| Preceden(`preceden.com`) | 공식 라운드업 자체: free try, paid $10/mo billed annually; 이미지·기간·드래그앤드롭·PDF/PNG/PPT/CSV/Excel export | B |
| Sutori(`sutori.com`) | Gitnux 2026-12-20 갱신본 #3 Best value(종합 8.6/10, 전판 1→3위 하락, 공동자금 리뷰 공시): narrative timeline pages·event cards media/interactive checkpoints·zoomable axis·date-range filtering·CSV import·PNG/PDF/SVG export(03b §4) | B(교육 스토리텔링) |
| TimeToast(`timetoast.com`) | Preceden 라운드업: free unlimited public, paid $5.99/mo~; 2008 론칭 | B |
| Time.Graphics(`time.graphics`) | Preceden 라운드업: free public 18이벤트, premium $4.90/day~$97.90/yr; JSON/XML/Excel/docX/PNG export | B |
| Aeon Timeline(`aeontimeline.com`) | Preceden 라운드업: free 14일 트라이얼, one-time $64.99; 이미지 불가 | B(작가용) |
| History Timeline(`historytimeline.com`) | Preceden 라운드업: Free/$39yr/$74yr/$139 one-time; 이미지·기간 지원 | B(역사 전용) |
| Markwhen(`markwhen.com`) | Preceden 라운드업: text-to-timeline markdown-ish, free, 2021 Rob Koch(GitHub kochrt) | B(텍스트 기반) |
| Wikipedia Portal:Current events(`en.wikipedia.org/wiki/Portal:Current_events/January_2026`) | 직접 webfetch: 일자 헤딩+카테고리 섹션(Armed conflicts/Disasters/Politics/Health/International relations…)+출처 괄호 표기 아카이브 구조; TOTW의 원천 데이터 자체 | A(데이터 선점 서비스) |
| Timeline News: Story Arcs(Google Play `com.soumyazyx.timelinenews`) | Play 스토어 설명: "모든 기사가 하나의 이야기의 일부이며, 모든 이야기에는 흐름이 있다… 하나의 이야기를 순서대로 제공" | C(스토리 순서 흐름 뉴스) |
| Linetime(iOS timeline app) | Reddit r/history 스레드: "현대사의 사건을 날짜별, 연도별, 세기별로 훑어보고 자세히 살펴볼 수 있는 앱" | A/C |
| TIME Vault(`time.com/vault`) | awesome-timeline-explorers: 1923-present year-by-year browsing | A |
| British Pathé(`britishpathe.com`) | awesome 리스트: 85,000+ newsreels 1896–1976 decade-based browsing | A |
| Historypin / PastVu(`pastvu.com`) | awesome 리스트: date slider+Street View overlay / year slider crowdsourced photos 1820s-2000 | A(사진+시간 슬라이더) |

### 1-2 최상위 오픈소스 저장소(GitHub API 실측)
| 저장소 | stars | pushed_at | license | open_issues | 비고 |
| --- | --- | --- | --- | --- | --- |
| NUKnightLab/TimelineJS(v2) | 8,911 | 2022-05-11 | NOASSERTION(MPL-2.0 계열) | 195 | **archived=true**(2026-03-19 owner archived, issues/PR 비활성화 README 확인) |
| NUKnightLab/TimelineJS3 | 3,251 | 2026-12-16 | MPL-2.0 | 230 | active rebuild |
| visjs/vis-timeline | 2,594 | 2026-12-25 | Apache-2.0 OR MIT(README dual) | 316 | active |
| prabhuignoto/react-chrono | 4,200 | 2025-12-29 | MIT | 19 | React timeline cards |
| tanstack/virtual | 7,272 | 2026-12-23 | MIT | 72 | headless virtualizer |
| pmndrs/zustand | 59,167 | 2026-12-24 | MIT | 4 | state |
| vercel/swr | 32,500 | 2026-10-16 | MIT | 275 | data fetch cache |
| owid/owid-grapher | 1,585 | 2026-12-25 | NOASSERTION | 126 | data viz platform |
| plotly/plotly.js | 18,437 | 2026-12-23 | MIT | 792 | charting |
| kdhillon/openhistory | (미확인) | (미확인) | (미확인) | (미확인) | open-source historical atlas(awesome 리스트) |
| FayezBast/chronoatlas | 1 | (검색 노출) | null | - | interactive world-history atlas 3D globe scrub 12,000yr |
| garyo/deep-time-timeline | 9 | 2026-11-09 | BSD-3-Clause | - | world events log-scaled Deep Time |
| ranjithrajv/awesome-timeline-explorers | (미확인) | (미확인) | CC0 LICENSE(README 확인) | - | 큐레이션 리스트(발굴용) |

### 1-3 인접 도메인 베스트 프랙티스
| 후보 | 차용 포인트 |
| --- | --- |
| Histography(`histography.io`) | Wikipedia 이벤트 dot constellation 타임라인, 14 billion years, daily self-update spider(Adobe blog/Smashing interview 1차 확인), 15,000 events/2015 student project—정체 사례이기도 함 |
| Omniatlas(`omniatlas.com/about`) | step-by-step historical atlas, free+Patreon 지원(mapsofhistory 비교) |
| Chronas(`chronas.org`) | world history timeline political boundaries 50M+ data points |
| GeaCron / TimeMapper(OKFN) / OpenHistoricalMap | timeline+map 결합 레퍼런스 |
| Radiooooo(`radiooooo.com`) | timeline+worldmap 음악 탐색 UI(awesome 리스트) |
| StoryMapJS(Knight Lab) | map+timeline narrative OSS(서브에이전트 라이선스·갱신 조사중) |
| Smithsonian Learning Lab / Met Collection timeline | 기관 연대기 IA |
| Our World in Data grapher | 데이터 파이프라인·퍼블리싱(차용 후보 낮음) |

### 1-4 실패·정체 사례
| 사례 | 상태(1차 출처) | 실패 원인 |
| --- | --- | --- |
| Artifact(Instagram 공동창업자 뉴스앱) | 2024-01-12 종료 공지(TechCrunch 2024-01-18, Medium post-mortem, Failory 분석) | 시장 크기 부족 판단+기능 범람 집중력 희석+다운로드 급감(444,000 누적, 2023-10 월 신규 12,000); HN 실사용자: "infinite scroll of news… 2달 전 뉴스까지 보여주는 것 싫다", "streaks 실수", "AI가 block해도 카테고리 계속 노출" |
| NUKnightLab/TimelineJS v2 | archived 2026-03-19, last push 2022-05-11, issues disabled(README) | v3로 갈아타며 JSON 포맷 호환성 단절("should work with existing Google Spreadsheets, but not existing TimelineJS JSON files… no direct conversion tool") |
| ChronoZoom(Microsoft Research) | microsoft.com/research/project/chronozoom: "This project is retired and no longer supported" | retired; UC Berkeley+Moscow State+MSR 공동 2012→정체 |
| Google News Timeline(Google Labs) | 2009-04-20 론칭(news.googleblog.com), 2011-08 Google Labs shutdown 목록(searchengineland 2011-08-25), 2011-11 Timeline search option discontinued(seroundtable: searchers protests/petitions) | Labs 실험 종료, 사용자 부족 판단; 검색 타임라인 기능 중단 후 커뮤니티 반발 |
| Histography | 2015 student project FWA of the day; daily update 주장 vs 현재 도메인 Namecheap 등록 상태(webfetch 결과 live) | 단일 개발자 유지보수·2015년 이후 갱신 증거 없음(미확인 세부) |
| TimelineJS3 @5000 items | Knight Lab Zendesk 실사용자: "~5000 items… took about half a minute to initialise on MacBook Pro M2 Max and afterwards any interactions lagging for seconds… switched to visjs/vis-timeline" | 대량 이벤트 성능 한계=가상화 없음 |
| Google Sheets 의존 TimelineJS3 | Issue #667(2020-11-18) 전 타임라인 "Timeline configuration has no events" 대량 발생, Google Sheets 공유 설정 변경이 원인(Knight Lab 블로그 2016/2020), Issue #890(2025-03-10) 401 Unauthorized 재발 | 외부 SaaS(Sheets) 의존=플랫폼 정책 리스크 |

---

## 2. 선정(자동 결정 내역)

### 2-1 자동 결정 기준(Best Default)
1. **동일 문제 직접 해결 여부**(연도 회고 사진 에디토리얼/주차 연대기) 우선
2. GitHub 실측 유지보수 활성도: pushed_at 최근 12개월 이내+archived=false
3. 아키텍처 완성도·핵심 구현 패턴(TOTW 도입 가능성) 우선(별 수보다 설계 품질)
4. 라이선스 호환성(MIT/Apache/MPL-2.0 계열만; TOTW는 private repo+Pages 배포라 CC-BY-SA 데이터 출처 표기 체계와 충돌 없어야)
5. 실패 사례는 원인 추출용 4종 선정(동일 접근 시도 후 정체)

### 2-2 최종 선정 대상(11개)
**직접 경쟁(상용) 4**: AP Top 100 Photos 2026 / Reuters Year in Pictures(One photo every week) / Tiki-Toki / ChronoFlo(+Preceden·Sutori 보조)
**최상위 OSS 4**: NUKnightLab/TimelineJS3 / visjs/vis-timeline / prabhuignoto/react-chrono / tanstack/virtual(차용 라이브러리)
**인접 2**: Histography / StoryMapJS(+Omniatlas 보조)
**실패·정체 4**: Artifact / TimelineJS v2 archived / ChronoZoom retired / Google News Timeline Labs 종료

### 2-3 제외 사유(Exclusion)
- Aeon Timeline, Office Timeline, TrialLine, SmartDraw, iSpring, LucidChart, Creately, Venngage, Vizzlo, RFFlow, Edraw: 프로젝트 관리/법률/프레젠테이션 도메인으로 TOTW(연대기 탐색)와 문제 정의 상이+데스크톱/PPT 중심(Preceden 라운드업 기준). TOTW의 논스크롤 풀스크린 연속 탐색과 무관.
- TimeToast/Time.Graphics/TimePath/Markwhen/Teachnology: 교육용 단순 생성기, 이벤트 6~50건 상한·임베드 중심으로 대용량 연대기(208건+)·키보드 연속 탐색 벤치마킹 가치 낮음.
- HyperHistory Online(3000년 세계사 타임라인·지도 wikidocs 소개만 확인, 실측 불가): 미확인 다수로 제외.
- **HistropediaJS**: zoomable/filterable collection-grade engine으로 기술 완성도 높으나 라이선스가 **Non-Commercial(Licence Agreement 3.2 "shall not incorporate the Software into any other application for distribution")**로 공개 배포 서비스인 TOTW와 호환 불가 → 코드 차용 제외, 패턴만 보조 참고(03d §4).
- kdhillon/openhistory, FayezBast/chronoatlas, garyo/deep-time-timeline, Chronas, GeaCron: 스타/활성도 실측 저조(1~9 stars) 또는 대형 지도 중심으로 코어 연대기 스트림 UX 벤치마킹 가치 낮음. Omniatlas는 무료+Patreon 모델 참고용 보조 유지.
- owid/owid-grapher, plotly.js: 차트 시각화 플랫폼으로 TOTW 사진 에디토리얼+스트림 탐색과 도메인 상이(데이터 파이프라인만 참고).
- vercel/swr, pmndrs/zustand: TOTW는 빌드타임 정적 JSON+props drilling 구조라 도입 사유 없음(Phase 3에서 상태 관리 안티패턴 비교용 보조 참고).

---

## 3. 다음 Phase(03) 심층 해부 대상 매트릭스
선정 11개 대상×6대 축(기능/UX/아키텍처/성능/안정성·보안·운영/사용자 피드백)을 `03-deep-dive-analysis.md`(+대상별 하위 파일)로 분할 저장. 현재 프로젝트 파일 경로와 1:1 대조.
