/**
 * [Phase 4] 뉴스 사건 수집 초안.
 *
 * 계획:
 * 1. Wikipedia `Portal:Current events` (예: "January 2026")에서 날짜·분야별
 *    사건과 통신사 링크를 추출해 1차 후보를 만든다.
 * 2. 필요 시 The Guardian Open Platform API로 기사 메타데이터를 검증한다
 *    (무료 키: GUARDIAN_API_KEY 환경변수, 이미지 재배포는 Commercial 요금제 필요).
 * 3. 결과는 사람이 검수한 뒤 `src/data/{year}/weeks.json`의 슬롯 이슈를 교체한다.
 *    본문 요약은 자체 작성 2~3문장으로 한정하고 원문은 sources[] 아웃링크로 연결한다.
 *
 * 아직 구현되지 않았다. 실행하면 계획만 출력한다.
 */
console.log('[collect-events] Phase 4 예정: Wikipedia Current events / Guardian API 수집');
console.log('자세한 전략은 PROJECT_SPEC.md 7절을 참고하세요.');
