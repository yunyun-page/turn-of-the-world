/**
 * [Phase 4] 이미지 수집 초안.
 *
 * 계획:
 * 1. Wikimedia Commons API:Imageinfo 로 자유 라이선스(CC BY, CC BY-SA, CC0,
 *    Public Domain) 이미지만 수집한다. -NC/-ND 라이선스와 핫링크는 제외한다.
 * 2. 우주·기후·지구관측 주제는 NASA Image and Video Library API
 *    (https://images-api.nasa.gov)를 사용한다.
 * 3. 응답의 저작자·라이선스·원본 URL을 IssueImage.credit/license/sourceUrl에
 *    그대로 저장하고, 원본은 `public/images/{year}/`에 내려받아
 *    optimize-images.ts로 WebP 변환한다.
 *
 * 아직 구현되지 않았다. 실행하면 계획만 출력한다.
 */
console.log('[collect-images] Phase 4 예정: Wikimedia Commons Imageinfo / NASA images-api.nasa.gov');
console.log('자세한 전략은 PROJECT_SPEC.md 7절을 참고하세요.');
