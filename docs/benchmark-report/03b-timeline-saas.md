# 03b. 타임라인 SaaS 심층 해부 (Tiki-Toki / ChronoFlo / Preceden / Sutori 보조)

> 1차 출처: Tiki-Toki 공식 사이트 직접 webfetch(2026-12-26, 가격 계층 전량), Preceden 공식 라운드업(2026-11-24 갱신). Sutori 세부는 서브에이전트 조사 결과 수신 후 보완 예정(미수신 시 미확인 유지).

---

## 1. Tiki-Toki(Webalon Ltd, ©2026) — 타임라인 SaaS 리더

### 1-1 기능 완성도(축1) — 공식 페이지 직접 검증
- **4종 뷰 타입**(공식: "no less than four view types (including the Category Band view)"): Category Band 뷰(카테고리 대역) 포함. 3D 뷰(공식: "only online timeline creator app that allows you to display timelines in three dimensions"; zoom in/out, panel size, direction in time 커스터마이징).
- **미디어**: text+images+videos+audio; YouTube/Vimeo MP4 통합("integration with YouTube and Vimeo for videos"); 이미지 갤러리 자동 변환("magically turning them into an interactive gallery").
- **인터랙션**: animate through timeline(자동 재생), click events for more info, zoom in/out(공식 카피).
- **편집 기능**: BC 지원, extensive date formatting, built-in search and filtering, drag and drop(Preceden), colour-code stories(categories), time periods split 각각 color+background image, group editing(협업), unique url 공유, embed(\*premium).
- **가격 계층(공식, USD)**:
  - Free: 1 timeline 제한, multiple views, youtube/vimeo embed, share, colour-code, background image 선택 — 무광고 아님(유료=No advertisements).
  - Teacher $150/yr: silver 1+ Bronze 50 pupil accounts, embed, group edit, no ads.
  - Bronze $9.50/mo(학생 $7.50/mo): up to 5 timelines, group edit, embed, **5,000 monthly embeddable views**, no ads.
  - Silver $25.00/mo: up to 25 timelines, **20,000/month embeddable views**, business/pro blogger.
  - 상업적 타임라인 대행 금지(accounts cannot be used commercially to create timelines for other companies; agency는 별도 문의).
- **라이선스/운영**: SaaS 전용(소스 공개 없음), Copyright Webalon Ltd 2026, Accessibility/Security 정책 페이지 존재.

### 1-2 TOTW 대조(축별)
- **축2 UX**: Tiki-Toki Category Band 뷰=카테고리 색상 대역을 시간축에 평행 배치 — TOTW 카테고리(chip)는 이슈 카드 내 배지뿐(`FocusIssueStage.tsx:167-175`)이고 시간축 카테고리 밴드 UI 없음 → Track B 차용 후보(월 스크러버에 카테고리 띠).
- **축2 IA**: Tiki-Toki time periods split(color+background per era) — TOTW months.json season/accentColor/month 테마와 동형(`src/data/{year}/months.json`), 단 period=월 고정.
- **축3 아키텍처**: SaaS 에디터+뷰어 분리(편집=웹 에디터, 열람=embed iframe) — TOTW는 에디터 없이 빌드타임 데이터 주입. 임베드 뷰어 쿼터(5,000/20,000 views)는 TOTW 무제한 정적 배포 대비 차별화 요소(가격 책정 벤치마크).
- **축4 성능**: embed iframe+CDN(미확인 세부).
- **축5 안정성**: premium=no ads; free=광고 노출(공식 "No advertisements" 유료 혜택 역추론) — TOTW 광고 없음 유지.
- **축6 피드백**: Preceden 인용 grangerts(alternativeto): "Can create gorgeous timelines with lots of media and different views." 부정 피드백 미확보(서브에이전트 보완 예정).

## 2. ChronoFlo(2020, Alex Kearns=Tiki-Toki 창작자)
- Preceden 라운드업 실측: free 1 timeline 50 events; Bronze $10/mo 5 timelines 500 events; Silver $29.50/mo 25 timelines 1,000 events/timeline. embed media images/videos. drag and drop **미지원**(라운드업). 리뷰 인용 Patrick Cauley(itbabble 2021-01-18): "You get a tremendous amount of customization. accent color, above/below the timeline, card style..."
- TOTW 대조: Tiki-Toki 분가 제품으로 카드 스타일·accent color 커스터마이징 노출 = TOTW의 월 accentColor(`months.json`) 정책과 동형(사용자 커스터마이징은 TOTW에 없음).

## 3. Preceden(2009, Matt Mazur)
- 공식: free to try, paid $10/mo billed annually; images on timeline OK; date ranges OK; drag and drop OK; export PDF/PNG/PPT/CSV/Excel. layers 기능(고객 인용: "features that I needed such as layers or templates").
- TOTW 대조: layers=같은 시간축 복수 행 시각화 — TOTW 단일 스트림에 레이어 개념 없음(Track C 후보).

## 4. Sutori — Gitnux 2026 실측(보완)
- Gitnux "Top 10 Best Visual Timeline Software of 2026"(2026-07-17 게시·2026-12-20 갱신, 직접 webfetch) #3 Best value, 종합 8.6/10(Features 8.6/Ease 8.6/Value 8.6). **주의: Gitnux는 "co-funded by several of the vendors assessed" 공시 페이지(commissioned research)** — 벤더 공동 자금 리뷰이므로 수치 인용 시 출처 한계 명시.
- 실측 기능: narrative timeline pages(이벤트 카드에 text/media/interactive checkpoints 내장, "Formative questions attached" 교육 시나리오); zoomable timeline axis+date-range filtering+layout controls; exports PNG/PDF/SVG; milestone CSV import/bootstrap; publishing-ready sharing permissions+content edits collaboration.
- Cons(인용): milestone dependency mapping/critical path limited; automation·API surface not high-throughput ingestion; multi-project aggregation·resource overlays not focus; RBAC·audit logging depth not enterprise-tailored.
- 순위 변동: Sutori 1→3위(-2), TimelineJS 5→10위(-5)(같은 페이지) — 타임라인 OSS 평가 하락 추이 1차.
- 가격: 미확인(공식 페이지 webfetch 무응답; Gitnux 미기재).
