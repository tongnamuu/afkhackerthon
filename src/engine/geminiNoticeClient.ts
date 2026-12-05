import { formatSimpleDate, parseDateString } from './dateUtils';
import type {
  ParsedIncomeRow,
  ParsedNoticeHighlight,
  ParsedNoticeInfo,
  ParsedNoticeSchedule,
} from './noticeParser';
import type { PdfPageText } from './pdfExtractor';
import type { RegionType, SupplyType } from './types';

export interface GeminiEnhanceResult {
  parsed: ParsedNoticeInfo;
  aiEnhanced: boolean;
  model?: string;
}

const VALID_REGIONS: ReadonlySet<RegionType> = new Set([
  'metro',
  'non-metro',
  'shrinking',
]);
const VALID_SUPPLY_TYPES: ReadonlySet<SupplyType> = new Set([
  'private-general',
  'elderly-parent-special',
  'public-rental-national',
]);
const VALID_HIGHLIGHT_CATEGORIES: ReadonlySet<ParsedNoticeHighlight['category']> =
  new Set(['qualification', 'trap', 'schedule', 'asset']);

const CLIENT_TIMEOUT_MS = 22_000;
const MAX_CLIENT_TEXT_CHARS = 35_000;

function cleanString(value: unknown, minLen: number, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.replace(/\s+/g, ' ').trim();
  if (trimmed.length < minLen || trimmed.length > maxLen) return undefined;
  return trimmed;
}

function parseValidDate(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = value
    .trim()
    .replace(/[년월]/g, '-')
    .replace(/일/g, '')
    .replace(/\s+/g, '')
    .replace(/\.+$/, '');
  const parsed = parseDateString(normalized) ?? parseDateString(value.trim());
  return parsed ? formatSimpleDate(parsed) : undefined;
}

function parseValidNumber(
  value: unknown,
  min: number,
  max: number,
  integerOnly = false
): number | undefined {
  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number(value.replace(/,/g, '').trim())
        : NaN;
  if (!Number.isFinite(num) || num < min || num > max) return undefined;
  return integerOnly ? Math.round(num) : num;
}

function normalizeForDedup(text: string): string {
  return text.replace(/[\s·ㆍ.,:;()[\]-]+/g, '').toLowerCase();
}

function parseValidIncomeRows(value: unknown): ParsedIncomeRow[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const bySize = new Map<number, ParsedIncomeRow>();
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const householdSize = parseValidNumber(rec.householdSize, 1, 8, true);
    const limit70 = parseValidNumber(rec.limit70, 1_500_000, 15_000_000, true);
    if (!householdSize || !limit70 || bySize.has(householdSize)) continue;

    const limit80 = parseValidNumber(rec.limit80, 1_500_000, 18_000_000, true);
    const limit90 = parseValidNumber(rec.limit90, 1_500_000, 20_000_000, true);

    bySize.set(householdSize, {
      householdSize,
      limit70,
      ...(limit80 && limit80 > limit70 ? { limit80 } : {}),
      ...(limit90 && limit90 > limit70 ? { limit90 } : {}),
    });
  }
  if (bySize.size === 0) return undefined;
  return Array.from(bySize.values()).sort(
    (a, b) => a.householdSize - b.householdSize
  );
}

/**
 * 결정론적 파싱 결과(baseParsed)를 안전망으로 유지하면서,
 * 검증된 Gemini 추출 필드·일정·페이지 근거 하이라이트를 병합합니다.
 */
export function mergeGeminiIntoParsedNotice(
  baseParsed: ParsedNoticeInfo,
  geminiData: Record<string, unknown> | null | undefined
): ParsedNoticeInfo {
  if (!geminiData || typeof geminiData !== 'object') {
    return baseParsed;
  }

  const merged: ParsedNoticeInfo = {
    ...baseParsed,
    highlights: [...baseParsed.highlights],
    extractedNotes: [...baseParsed.extractedNotes],
    ...(baseParsed.schedule ? { schedule: { ...baseParsed.schedule } } : {}),
    ...(baseParsed.incomeLimits
      ? { incomeLimits: baseParsed.incomeLimits.map((row) => ({ ...row })) }
      : {}),
  };

  if (!merged.noticeTitle) {
    const title = cleanString(geminiData.noticeTitle, 2, 90);
    if (title) merged.noticeTitle = title;
  }

  if (!merged.complexName) {
    const complexName = cleanString(geminiData.complexName, 2, 60);
    if (complexName) merged.complexName = complexName;
  }

  if (!merged.housingManageNo) {
    const manageNoRaw = cleanString(geminiData.housingManageNo, 8, 20);
    if (manageNoRaw) {
      const m = /^(\d{4})\s*[-‐–]?\s*(\d{5,8})$/.exec(manageNoRaw);
      if (m) {
        merged.housingManageNo = `${m[1]}-${m[2]}`;
      }
    }
  }

  if (!merged.announcementDate) {
    const validDate = parseValidDate(geminiData.announcementDate);
    if (validDate) merged.announcementDate = validDate;
  }

  if (!merged.region && typeof geminiData.region === 'string') {
    const candidate = geminiData.region.trim() as RegionType;
    if (VALID_REGIONS.has(candidate)) {
      merged.region = candidate;
    }
  }

  if (!merged.supplyType && typeof geminiData.supplyType === 'string') {
    const candidate = geminiData.supplyType.trim() as SupplyType;
    if (VALID_SUPPLY_TYPES.has(candidate)) {
      merged.supplyType = candidate;
    }
  }

  if (merged.exclusiveAreaSqm === undefined) {
    const area = parseValidNumber(geminiData.exclusiveAreaSqm, 10, 250, false);
    if (area !== undefined) merged.exclusiveAreaSqm = area;
  }

  if (merged.totalAssetLimitManwon === undefined) {
    const asset = parseValidNumber(
      geminiData.totalAssetLimitManwon,
      10_000,
      100_000,
      true
    );
    if (asset !== undefined) merged.totalAssetLimitManwon = asset;
  }

  if (merged.carValueLimitManwon === undefined) {
    const car = parseValidNumber(
      geminiData.carValueLimitManwon,
      1_500,
      15_000,
      true
    );
    if (car !== undefined) merged.carValueLimitManwon = car;
  }

  if (!merged.incomeLimits || merged.incomeLimits.length === 0) {
    const incomeRows = parseValidIncomeRows(geminiData.incomeLimits);
    if (incomeRows) {
      merged.incomeLimits = incomeRows;
    }
  }

  if (geminiData.schedule && typeof geminiData.schedule === 'object') {
    const rawSchedule = geminiData.schedule as Record<string, unknown>;
    const nextSchedule: ParsedNoticeSchedule = { ...(merged.schedule ?? {}) };
    const keys: Array<keyof ParsedNoticeSchedule> = [
      'firstPriorityApply',
      'secondPriorityApply',
      'docTargetAnnounce',
      'winnerAnnounce',
    ];
    for (const key of keys) {
      if (!nextSchedule[key]) {
        const val = cleanString(rawSchedule[key], 4, 60);
        if (val) {
          nextSchedule[key] = val;
        }
      }
    }
    if (Object.keys(nextSchedule).length > 0) {
      merged.schedule = nextSchedule;
    }
  }

  if (Array.isArray(geminiData.highlights)) {
    const existingKeys = merged.highlights.map((h) => normalizeForDedup(h.text));
    const maxPage = merged.sourcePages ?? 500;
    let addedCount = 0;

    for (const rawItem of geminiData.highlights) {
      if (addedCount >= 5) break;
      if (!rawItem || typeof rawItem !== 'object') continue;
      const rec = rawItem as Record<string, unknown>;
      const category =
        typeof rec.category === 'string'
          ? (rec.category.trim() as ParsedNoticeHighlight['category'])
          : undefined;
      const text = cleanString(rec.text, 6, 160);
      if (!category || !VALID_HIGHLIGHT_CATEGORIES.has(category) || !text) {
        continue;
      }

      const norm = normalizeForDedup(text);
      const isDuplicate = existingKeys.some(
        (existing) =>
          existing === norm ||
          (existing.length >= 12 &&
            (existing.includes(norm.slice(0, 14)) ||
              norm.includes(existing.slice(0, 14))))
      );
      if (isDuplicate) continue;

      const page = parseValidNumber(rec.page, 1, maxPage, true);
      merged.highlights.push({
        ...(page !== undefined ? { page } : {}),
        category,
        text,
      });
      existingKeys.push(norm);
      addedCount += 1;
    }
  }

  return merged;
}

function buildCompactPagesPayload(
  pages: PdfPageText[] | undefined
): PdfPageText[] | undefined {
  if (!pages || pages.length === 0) return undefined;
  let total = 0;
  const compact: PdfPageText[] = [];
  for (const page of pages) {
    const trimmed = page.text.trim();
    if (!trimmed) continue;
    if (total + trimmed.length > MAX_CLIENT_TEXT_CHARS) {
      const remaining = MAX_CLIENT_TEXT_CHARS - total;
      if (remaining > 300) {
        compact.push({
          pageNumber: page.pageNumber,
          text: trimmed.slice(0, remaining),
        });
      }
      break;
    }
    compact.push({ pageNumber: page.pageNumber, text: trimmed });
    total += trimmed.length;
  }
  return compact.length > 0 ? compact : undefined;
}

/**
 * 선택형 서버 사이드 Gemini API(`/api/analyze-notice`)로 공고문 추출 결과를 보강합니다.
 * API 키가 비어 있거나 네트워크/응답 오류가 발생해도 절대 예외를 던지지 않고
 * 결정론적 파싱 결과(`baseParsed`)를 그대로 반환합니다.
 */
export async function enhanceNoticeWithGemini(
  text: string,
  pages: PdfPageText[] | undefined,
  baseParsed: ParsedNoticeInfo
): Promise<GeminiEnhanceResult> {
  const trimmed = text.trim();
  if (!trimmed || typeof fetch !== 'function') {
    return { parsed: baseParsed, aiEnhanced: false };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  try {
    const response = await fetch('/api/analyze-notice', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: trimmed.slice(0, MAX_CLIENT_TEXT_CHARS),
        pages: buildCompactPagesPayload(pages),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return { parsed: baseParsed, aiEnhanced: false };
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.toLowerCase().includes('application/json')) {
      return { parsed: baseParsed, aiEnhanced: false };
    }

    const payload = (await response.json()) as {
      aiEnhanced?: boolean;
      model?: string;
      data?: Record<string, unknown>;
    };

    if (
      payload?.aiEnhanced !== true ||
      !payload.data ||
      typeof payload.data !== 'object'
    ) {
      return { parsed: baseParsed, aiEnhanced: false };
    }

    const model =
      typeof payload.model === 'string' && payload.model.trim()
        ? payload.model.trim()
        : undefined;
    const merged = mergeGeminiIntoParsedNotice(baseParsed, payload.data);
    const note = model
      ? `Gemini AI(${model}) 공고문 보강 분석 적용`
      : 'Gemini AI 공고문 보강 분석 적용';
    if (!merged.extractedNotes.includes(note)) {
      merged.extractedNotes.push(note);
    }

    return {
      parsed: merged,
      aiEnhanced: true,
      ...(model ? { model } : {}),
    };
  } catch {
    return { parsed: baseParsed, aiEnhanced: false };
  } finally {
    clearTimeout(timeout);
  }
}
