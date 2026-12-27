/**
 * Shared path containment and metadata validation helpers for data integrity
 * and image collection scripts. Uses only Node.js built-in modules.
 */
import { existsSync, lstatSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';

/** Strict allowlist for issue IDs (safe lowercase slug, no '.', '/', or '\'). */
export const ISSUE_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_ISSUE_ID_LENGTH = 64;

/** Strict base64 JPEG data URI allowlist for 24x24 blurDataUrl placeholders. */
export const BLUR_DATA_URL_PATTERN = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
export const MAX_BLUR_DATA_URL_LENGTH = 4096;

/** 기간 이벤트(endDate)의 최대 허용 기간(일) */
export const MAX_EVENT_SPAN_DAYS = 366;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/**
 * 이슈 시작일(date)과 선택적 종료일(endDate)의 형식·순서·기간을 검증한다.
 * - date/endDate 모두 실제 존재하는 YYYY-MM-DD 날짜여야 한다.
 * - endDate가 있으면 date 이상이어야 하고 기간은 MAX_EVENT_SPAN_DAYS 이하여야 한다.
 */
export function validateIssueDateRange(date: unknown, endDate: unknown): ValidationResult {
  if (!isValidIsoDate(date)) {
    return { ok: false, reason: `date must be a valid YYYY-MM-DD date (got ${JSON.stringify(date)})` };
  }
  if (endDate === undefined) return { ok: true };
  if (!isValidIsoDate(endDate)) {
    return { ok: false, reason: `endDate must be a valid YYYY-MM-DD date (got ${JSON.stringify(endDate)})` };
  }
  if (endDate < date) {
    return { ok: false, reason: `endDate ${endDate} is earlier than date ${date}` };
  }
  const start = Date.parse(`${date}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  const spanDays = Math.round((end - start) / 86_400_000) + 1;
  if (spanDays > MAX_EVENT_SPAN_DAYS) {
    return { ok: false, reason: `event span ${spanDays} days exceeds ${MAX_EVENT_SPAN_DAYS} days` };
  }
  return { ok: true };
}

export function isValidIssueId(id: unknown): id is string {
  return (
    typeof id === 'string' &&
    id.length > 0 &&
    id.length <= MAX_ISSUE_ID_LENGTH &&
    ISSUE_ID_PATTERN.test(id)
  );
}

export type ValidationResult<T = object> =
  | ({ ok: true } & T)
  | { ok: false; reason: string };

export function validateBlurDataUrl(blurDataUrl: unknown): ValidationResult {
  if (typeof blurDataUrl !== 'string' || blurDataUrl.length === 0) {
    return { ok: false, reason: 'blurDataUrl must be a non-empty base64 JPEG data URI' };
  }
  if (blurDataUrl.length > MAX_BLUR_DATA_URL_LENGTH) {
    return {
      ok: false,
      reason: `blurDataUrl exceeds max length of ${MAX_BLUR_DATA_URL_LENGTH} characters (got ${blurDataUrl.length})`,
    };
  }
  if (!BLUR_DATA_URL_PATTERN.test(blurDataUrl)) {
    return {
      ok: false,
      reason: 'blurDataUrl must match /^data:image\\/jpeg;base64,[A-Za-z0-9+/=]+$/',
    };
  }
  return { ok: true };
}

function isContainedInDir(baseDir: string, targetPath: string): boolean {
  const rel = relative(baseDir, targetPath);
  if (!rel || rel === '.' || rel === '..' || rel.startsWith(`..${sep}`) || rel.startsWith('../') || isAbsolute(rel)) {
    return false;
  }
  return targetPath.startsWith(`${baseDir}${sep}`);
}

export function validateImageSrc(
  root: string,
  year: number,
  src: unknown,
): ValidationResult<{ diskPath: string; relPath: string }> {
  if (typeof src !== 'string' || src.length === 0) {
    return { ok: false, reason: 'image.src must be a non-empty string' };
  }
  if (src.includes('\0') || src.includes('\\') || src.includes(':')) {
    return { ok: false, reason: `disallowed characters in image.src: ${src}` };
  }
  const expectedPrefix = `/images/${year}/`;
  if (!src.startsWith(expectedPrefix)) {
    return { ok: false, reason: `image.src must start with ${expectedPrefix}: ${src}` };
  }
  if (!src.endsWith('.webp')) {
    return { ok: false, reason: `image.src must end with .webp: ${src}` };
  }

  const segments = src.slice(1).split('/');
  if (segments.some((seg) => seg === '' || seg === '.' || seg === '..')) {
    return { ok: false, reason: `path traversal or invalid segment in image.src: ${src}` };
  }

  const publicDir = resolve(root, 'public');
  const expectedDir = resolve(publicDir, 'images', String(year));
  const diskPath = resolve(publicDir, src.slice(1));

  if (!isContainedInDir(expectedDir, diskPath)) {
    return { ok: false, reason: `image.src escapes public/images/${year}/: ${src}` };
  }

  const relFromYearDir = relative(expectedDir, diskPath);
  const canonicalSrc = `/images/${year}/${relFromYearDir.split(sep).join('/')}`;
  if (canonicalSrc !== src) {
    return { ok: false, reason: `non-canonical image.src: ${src}` };
  }

  if (!existsSync(diskPath)) {
    return { ok: false, reason: `missing image file: ${src}` };
  }

  let stat;
  try {
    stat = statSync(diskPath);
  } catch {
    return { ok: false, reason: `unreadable image file: ${src}` };
  }
  if (!stat.isFile()) {
    return { ok: false, reason: `image.src is not a regular file: ${src}` };
  }

  const realExpectedDir = realpathSync(expectedDir);
  const realDiskPath = realpathSync(diskPath);
  if (!isContainedInDir(realExpectedDir, realDiskPath)) {
    return { ok: false, reason: `image.src symlink escapes public/images/${year}/: ${src}` };
  }

  return {
    ok: true,
    diskPath: realDiskPath,
    relPath: `images/${year}/${relFromYearDir.split(sep).join('/')}`,
  };
}

/**
 * Validates issueId and resolves a canonical output path strictly inside imagesDir.
 * Throws if issueId is invalid or if the resolved path escapes imagesDir.
 */
export function resolveSafeImageOutputPath(imagesDir: string, issueId: string): string {
  if (!isValidIssueId(issueId)) {
    throw new Error(`Invalid issue.id for image output: ${JSON.stringify(issueId)}`);
  }

  const resolvedDir = resolve(imagesDir);
  const fileName = `${issueId}.webp`;
  const outputPath = resolve(resolvedDir, fileName);

  if (!isContainedInDir(resolvedDir, outputPath) || relative(resolvedDir, outputPath) !== fileName) {
    throw new Error(`Resolved image output path escapes ${resolvedDir}: ${outputPath}`);
  }

  if (existsSync(resolvedDir)) {
    const realDir = realpathSync(resolvedDir);
    const realOutputCandidate = resolve(realDir, fileName);
    if (!isContainedInDir(realDir, realOutputCandidate)) {
      throw new Error(`Canonical image output path escapes ${realDir}: ${realOutputCandidate}`);
    }
    if (existsSync(outputPath)) {
      const lstat = lstatSync(outputPath);
      if (lstat.isSymbolicLink()) {
        const realTarget = realpathSync(outputPath);
        if (!isContainedInDir(realDir, realTarget)) {
          throw new Error(`Existing symlink target escapes ${realDir}: ${outputPath}`);
        }
      }
    }
  }

  return outputPath;
}
