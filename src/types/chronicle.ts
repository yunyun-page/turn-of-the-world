export type CategoryId =
  | 'world' // 국제·외교
  | 'tech' // 과학·기술·AI
  | 'economy' // 경제·시장
  | 'climate' // 기후·재난
  | 'culture' // 문화·엔터
  | 'sports'; // 스포츠

export interface SourceLink {
  publisher: string; // 예: "Reuters", "AP", "BBC", "The Guardian"
  title: string;
  url: string;
}

export interface IssueImage {
  src: string; // "/images/2026/w01-01.webp"
  blurDataUrl?: string; // 전환 시 깜빡임 방지용 저해상도 데이터
  lang?: string; // BCP 47 언어 태그 (예: "en", "ko")
  alt: string;
  caption: string; // 사진 장면 1줄 설명
  credit: string; // 촬영자 / 기관명
  license: string; // 예: "CC BY-SA 4.0", "Public Domain"
  sourceUrl: string; // 원본 파일 페이지 URL
}

export interface IssueItem {
  id: string; // "2026-w01-01"
  priority: 'lead' | 'sub'; // 주차 진입 시 기본 포커스 여부
  category: CategoryId;
  lang?: string; // BCP 47 언어 태그 (예: "en", "ko")
  region: string; // 예: "Global", "East Asia", "Europe", "Americas"
  date: string; // "2026-01-03" (기간 이벤트면 시작일)
  /** 기간 이벤트(전쟁·재난·협상 등)의 종료일 "YYYY-MM-DD" (선택, date 이상) */
  endDate?: string;
  headline: string; // 35자 내외 권장 (line-clamp-2)
  summary: string; // 2~3문장 핵심 요약 (line-clamp-3)
  impactScore?: number; // 절대평가 세계 영향력 점수 (0~100)
  /** 민감·충격적 사진 포함 여부: true면 경고 배너+가림 해제(옵트인) UI 표시 */
  sensitive?: boolean;
  image?: IssueImage; // 없으면 타이포 + 카테고리 그라데이션 폴백
  sources: SourceLink[];
}

export interface WeekEntry {
  week: number; // 1 ~ 53
  code: string; // "W01" ~ "W53"
  month: number; // 1 ~ 12 (과반수 요일이 속한 대표 월)
  dateRange: string; // "2026.01.01 – 01.04"
  weekTheme?: string; // 그 주를 묶는 한 줄 키워드 (선택)
  issues: IssueItem[]; // 주당 1~5개 이슈
}

export interface MonthMeta {
  month: number; // 1 ~ 12
  season: 'winter' | 'spring' | 'summer' | 'autumn';
  accentColor: string; // HEX 포인트 컬러
  title: string; // 예: "January"
  themeLine: string; // 한 줄 요약
}

/** 지원 연도 인덱스 (`src/data/years.json` 한 항목) */
export interface YearIndex {
  year: number;
  /** 해당 연도의 ISO 주차 수 (52 또는 53) */
  weeks: number;
}

/** 빌드 시 생성되는 연도별 경량 네비게이션 매니페스트 */
export interface YearNavManifest {
  months: MonthMeta[];
  totalCount: number;
  /** monthStartIndices[m - 1] = m월 첫 사건의 전체 인덱스 (없으면 -1) */
  monthStartIndices: number[];
  /** monthCounts[m - 1] = m월 사건 수 */
  monthCounts: number[];
  /** 레거시 ISO 주차 -> 첫 사건이 속한 월(1..12) */
  weekToMonth: Record<string, number>;
  /** 레거시 ISO 주차 -> 첫 사건의 전체 인덱스 */
  weekToIndex: Record<string, number>;
}

/** IndexOverlay 전용 경량 인덱스 항목 */
export interface IndexManifestItem {
  index: number;
  id: string;
  month: number;
  date: string;
  endDate?: string;
  category: CategoryId;
  lang?: string;
  sensitive?: boolean;
  headline: string;
  image?: {
    src: string;
    alt: string;
    lang?: string;
  };
}
