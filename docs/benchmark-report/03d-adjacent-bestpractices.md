# 03d. 인접 도메인 베스트 프랙티스 심층 해부 (Histography / StoryMapJS / Omniatlas·PastVu·Radiooooo 보조)

> Phase 3 축2~4 차용 레퍼런스. 1차 출처: Adobe blog/Smashing Magazine 인터뷰(Histography), GitHub README 직접 webfetch(StoryMapJS), awesome-timeline-explorers README(CC0) 전량.

---

## 1. Histography(`histography.io`) — Wikipedia 이벤트 dot constellation

### 1-1 사실(1차)
- 2015 Matan Stauber(Bezalel 졸업 프로젝트) FWA of the Day 2015-10-20; 14B년 Big Bang→현재; Wikipedia 크롤링 스파이더+이벤트 색인+중요도 결정+Google 이미지/YouTube/Wikipedia 연결 시스템(Smashing 인터뷰 인용: "a system that scans Wikipedia, searching for historic events, indexing them, and trying to determine how important each one is. For every event the system then asks Google for an image, YouTube for a video, and Wikipedia for an article.").
- Adobe blog 인터뷰: "It was especially complex to show thousands of events at the same time without the system crashing or without it being very, very slow. That was one of the biggest technical challenges." — 대량 dot 동시 렌더링 성능이 최대 난제였다는 1차 증언.
- 15,000 events(Communication Arts); daily self-update 주장 vs 현재 갱신 증거 없음(03e §5).

### 1-2 TOTW 차용 포인트(축2/축4)
- **온보딩 투어**: webfetch 결과 "LOADING HISTORY... Got It" 3단계 투어(Got It×3: time range resize bar / left scroll events / feeling lucky eras) — TOTW는 투어 없음(단축키 sr-only 텍스트 `App.tsx:455-459`뿐). Track A/B 후보(최초 1회 투어 or 힌트).
- **"FEELING LUCKY" era 점프**(The Beginning/Earth Formation/…Information Age 13개 era) — TOTW 월 점프와 동형이나 era=사용자 큐레이션. TOTW monthThemeLine 이미 존재(`months.json themeLine`) → era 라벨로 재사용 가능.
- **스케일 전환**: bottom bar resize로 decades↔billions years 전환(Adobe 인터뷰) — TOTW의 월/연도 점프 UI 확장 레퍼런스.
- 성능: 15,000 dot canvas 없이 DOM으로 "crash 없이" 처리했다는 인터뷰(구현 상세 미확인) — TOTW IndexOverlay 208카드 전량 DOM 렌더와 비교.

## 2. StoryMapJS(Knight Lab) — map+timeline narrative OSS

### 2-1 사실(1차: GitHub repo 페이지+README+LICENSE 직접)
- stars 256/forks 59/open issues 108/PR 2(2026-12-26 실측). LICENSE=**MPL-2.0**(raw LICENSE 1행 확인) + 지도 타일 Stamen CC BY 3.0/OSM CC BY-SA 저작자 표기 고지(라이선스 파일 하단).
- README 기능(전량): GigaPixel image mode(`map_as_image` true=전체 이미지 표시, 포인트 mouseover에만 표시 "Looking at a painting is hard with a bunch of points on it"), cartography 모드 zoom=모든 마커 fit, 연결선 옵션(line_follows_path/line_color/line_color_inactive/line_join/line_weight/line_opacity/line_dash/show_lines/show_history_line), calculate_zoom 토글, custom markers(image/icon+use_custom_markers), locale 번역 xx.json ISO 639-1 파일 패턴(스페인어 예시 경로 `src/js/language/locale/es.json`), Troubleshooting userinfo endpoint `storymap.knightlab.com/userinfo/`.
- repo 구조(페이지 실측): src/, compiled/, website/less, robot_tests(E2E 로봇 테스트 디렉터리 존재), deploy/AWS_Hosting/GITHUB_HOSTING/nginx/zoomify 등 인프라 도구 전량.

### 2-2 TOTW 차용 포인트
- **축3 locale i18n 파일 패턴**: StoryMapJS는 `xx.json` ISO 639-1 키-문자열 분리 파일+커뮤니티 PR 번역 워크플로(README "Contributing language translations" 전량 인용). TOTW는 한국어 단일(`lang="ko"` root, `src/lib/lang.ts DOCUMENT_LANG='ko'`)이나 이슈 데이터에 lang 필드 혼재(`IssueItem.lang`?·`IndexManifestItem.lang`·`image.lang`) — 다국어 확장 시 StoryMapJS 패턴(키 파일 분리) 차용 가능.
- **축2 GigaPixel 사진 모드**: "포인트가 사진을 가리지 않게 mouseover에만 표시" 원칙 — TOTW 히어로 사진 위 배지/텍스트 오버레이 클러터 제어 벤치마크(`FocusIssueStage.tsx` 날짜 스탬프 pointer-events-none `:89` 이미 적용 계열).
- **축5 운영**: robot_tests+deploy 인프라 도구 전량 공개=운영 레퍼런스(TOTW `.github/workflows` 대조).
- E2E: StoryMapJS robot_tests 디렉터리 존재 vs TOTW E2E 없음(01 §4.5) — Track C 테스트 전략 벤치마크.

### 2-3 운영·보안 실측(commits 페이지 직접, 2026-12-26) — 축5 강력 벤치
- 최근 커밋 2026-09-13 `84483da Remove stale scheduled-maintenance banner`; 2026-09-03 PR #498 `fix-ajax-html-errors`(transient errors 시 AJAX가 HTML 반환하던 버그 수정, commit adf9f6a) — **에러 응답 Content-Type 정합성** 운영 레슨(TOTW fetchJson `res.json()` 실패 경로 `src/data/index.ts:21-27` 대조).
- **보안**: 2026-07-16 `c6f3d23 Fix stored XSS in iframe and blockquote media types`+2026-07-17 PR #501 `fix-embed-xss` 병합(27a294b) — 미디어 타입 iframe/blockquote 저장 XSS 실사례+수정. TOTW는 `sourceUrl` 아웃링크 target=_blank rel=noreferrer noopener(`FocusIssueStage.tsx:230-236,252-258`)로 XSS 경로 원천 차단(유지 근거).
- 에러 운영: storage error UI 개선+forced error env var dev(`31a56bd`), error logs timestamps(`9b99e5e`), support mailto link errors(`d197523`), robots.txt domain mismatch fix(`1797487`) — **에러 UI+mailto+로그 타임스탬프** TOTW 운영 gap(01 §3.3 에러 카드 reload 버튼만).
- 데이터 무결성: slug 길이 제한 s3 key length errors(`99e7dfd`) — 입력 검증 엣지.
- 버전 관리: 0.9.6(`b8aafa2`)+prep for version(`8906733`) — 릴리스 체계.
- 미디어 확장: audio/video media types 지원 추가 2025-11-05(`8986fa5`) — TOTW 이미지 전용 대비 확장 벤치(Track B 미디어).
- 저장소 race 조건: `005666b Fix orphaned storymap records from delete/save race conditions`(2026-07-27 PR #502) — 동시성 버그 실사례.
- 유지보수 배너: maintenance mode+editor maintenance banner(`5e797aa` 2026-08-27) — 운영 공지 패턴(TOTW UpdateBanner와 병행 가능).

## 3. 보조: PastVu / Radiooooo / Historypin(awesome 리스트 1차)
- PastVu: crowdsourced historical photos world map+year slider directional pins 1820s~2000(awesome 카피) — TOTW 이미지 연도 슬라이더 IA 참고.
- Radiooooo: country+decade 선택 음악 탐색(timeline+worldmap) — TOTW 연도×지역 2차원 필터 UI 레퍼런스(Track B 카테고리×지역 탐색).
- Historypin: date slider+Street View overlay(awesome 카피) — 사진+지도 오버레이.
- Omniatlas: free+Patreon(maps of history 비교: "Free; supported through Patreon") — TOTW 수익 모델(무료+Patreon/후원) 벤치마크 1종.

## 4. Histropedia(Histropedia Ltd, ©2026) — 보조 심층(직접 webfetch 2026-12-26)
- 상태: **활동 중**("© 2026 Histropedia Ltd"), Timeline of Everything **rebuilding ground-up "Coming Soon"**+교육 파일럿(무료 early access) 운영 — 정체가 아니라 재구축 중.
- **HistropediaJS** = "The JavaScript library behind every Histropedia timeline. Give it your dates and it draws them — zoomable, filterable and fast enough for a whole collection. It is the same engine museums, universities and libraries already run in public." 실사용: Museo del Prado 전체 소장품 bicentenary 타임라인, University of Edinburgh Vote100, National Library of Wales Dictionary of Welsh Biography 4,000+ lives **powered by Wikidata**.
- **라이선스(축5 결정적)**: js.histropedia.com/licence.html **Non-Commercial Licence Agreement** 전량 확인 — free non-commercial only(직·간접 revenue 없을 때), **"Not permitted to be incorporated into another application for distribution"**, 수정 시 Histropedia가 수정 재사용 가능, 상업 사용=별도 문의. TOTW(공개 배포 서비스) 차용 시 **라이선스 호환 불가/협상 필요** → 코드 차용 대상에서 제외, 패턴(zoomable/filterable timeline engine for collections)만 참고(02 §2-3 보조 유지 사유 보강).
- 교육 파일럿 구조: 무료+이메일 only+honest feedback+언제든 탈퇴 — TOTW 피드백 채널(C7) 벤치 1종.
