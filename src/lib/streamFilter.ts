import type { CategoryId, IndexManifestItem, YearNavManifest } from '../types/chronicle';

/** 카테고리 필터 적용 시 스트림 뷰가 사용하는 매니페스트(뷰 위치 기준) */
export interface StreamViewManifest {
  totalCount: number;
  monthStartIndices: number[];
  monthCounts: number[];
  weekStartIndices: number[];
}

/**
 * 카테고리 필터에 해당하는 실제 스트림 인덱스 목록을 오름차순으로 반환한다.
 * 필터가 없으면 null(전체 스트림 뷰).
 */
export function filterIndicesByCategory(
  items: IndexManifestItem[],
  category: CategoryId | null,
): number[] | null {
  if (!category) return null;
  return items.filter((item) => item.category === category).map((item) => item.index);
}

/**
 * 뷰 공간(필터 적용 시 압축된 위치) 기준 월별·주별 시작 인덱스를 계산한다.
 * 필터가 없으면 원본 nav 매니페스트를 그대로 사용한다.
 */
export function buildViewManifest(
  nav: YearNavManifest,
  items: IndexManifestItem[],
  filteredIndices: number[] | null,
  totalWeeks: number,
): StreamViewManifest {
  const weekStartIndices = new Array<number>(totalWeeks).fill(-1);

  if (!filteredIndices) {
    for (let w = 1; w <= totalWeeks; w += 1) {
      const idx = nav.weekToIndex[String(w)];
      if (idx !== undefined) weekStartIndices[w - 1] = idx;
    }
    return {
      totalCount: nav.totalCount,
      monthStartIndices: nav.monthStartIndices.slice(),
      monthCounts: nav.monthCounts.slice(),
      weekStartIndices,
    };
  }

  const monthStartIndices = new Array<number>(12).fill(-1);
  const monthCounts = new Array<number>(12).fill(0);
  const itemByIndex = new Map<number, IndexManifestItem>();
  for (const item of items) itemByIndex.set(item.index, item);

  for (let pos = 0; pos < filteredIndices.length; pos += 1) {
    const item = itemByIndex.get(filteredIndices[pos]);
    const month = item?.month;
    if (!month || month < 1 || month > 12) continue;
    if (monthStartIndices[month - 1] === -1) monthStartIndices[month - 1] = pos;
    monthCounts[month - 1] += 1;
  }

  // 각 주차의 실제 시작 인덱스 범위 [startActual, nextStartActual) 안에서 첫 필터 매치 위치를 찾는다.
  for (let w = 1; w <= totalWeeks; w += 1) {
    const startActual = nav.weekToIndex[String(w)];
    if (startActual === undefined) continue;
    let nextStartActual = nav.totalCount;
    for (let w2 = w + 1; w2 <= totalWeeks; w2 += 1) {
      const next = nav.weekToIndex[String(w2)];
      if (next !== undefined) {
        nextStartActual = next;
        break;
      }
    }
    let lo = 0;
    let hi = filteredIndices.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (filteredIndices[mid] < startActual) lo = mid + 1;
      else hi = mid;
    }
    if (lo < filteredIndices.length && filteredIndices[lo] < nextStartActual) {
      weekStartIndices[w - 1] = lo;
    }
  }

  return {
    totalCount: filteredIndices.length,
    monthStartIndices,
    monthCounts,
    weekStartIndices,
  };
}

/**
 * 필터 적용 시 현재 실제 인덱스에서 가장 가까운(같거나 다음, 없으면 첫) 필터 매치 인덱스를 찾는다.
 * 매치가 없으면 -1.
 */
export function findNearestFilteredIndex(filteredIndices: number[], currentActual: number): number {
  if (filteredIndices.length === 0) return -1;
  let lo = 0;
  let hi = filteredIndices.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (filteredIndices[mid] < currentActual) lo = mid + 1;
    else hi = mid;
  }
  return filteredIndices[lo] ?? filteredIndices[0];
}
