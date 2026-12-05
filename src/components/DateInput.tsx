import type { ChangeEvent, MouseEvent } from 'react';
import { AlertCircle, Calendar, CheckCircle2 } from 'lucide-react';
import { formatSimpleDate, parseDateString } from '../engine/dateUtils';

interface DateInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  placeholder: string;
  helperBadge?: string | null;
  helperBadgeTone?: 'blue' | 'amber';
  min?: string;
  max?: string;
}

const MIN_PICKER_YEAR = 1920;
const MAX_PICKER_YEAR = 2035;

/**
 * 숫자 8자리(예: 20110507), 점/슬래시(2011.05.07, 2011/05/07)를 YYYY-MM-DD로 자동 포맷하면서
 * Backspace 삭제 시 커서나 하이픈에 갇히지 않도록 처리합니다.
 */
function formatDateInputValue(raw: string, prevValue: string): string {
  const trimmed = raw.trim();

  // 1. 8자리 숫자 붙여넣기/채우기(fill)는 이전 길이와 무관하게 즉시 YYYY-MM-DD 변환
  if (/^\d{8}$/.test(trimmed)) {
    return `${trimmed.slice(0, 4)}-${trimmed.slice(4, 6)}-${trimmed.slice(6)}`;
  }

  // 2. 점(.) 또는 슬래시(/) 구분자가 포함된 입력/붙여넣기는 즉시 하이픈 정규화
  if (/[./]/.test(trimmed)) {
    const normalizedSep = trimmed
      .replace(/[./]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/[^0-9-]/g, '');
    const parsed = parseDateString(normalizedSep);
    if (parsed && /^\d{4}-\d{2}-\d{2}$/.test(normalizedSep)) {
      return formatSimpleDate(parsed);
    }
    return normalizedSep.slice(0, 10);
  }

  // 3. Backspace / 삭제 동작은 자연스럽게 허용 (자동 삽입된 끝 하이픈에 걸리지 않게 처리)
  if (raw.length < prevValue.length) {
    if (prevValue.startsWith(raw)) {
      if (raw.endsWith('-') && !prevValue.endsWith('-')) {
        return raw.slice(0, -1);
      }
      return raw;
    }
    if (raw.includes('-')) {
      return raw.replace(/[^0-9-]/g, '').slice(0, 10);
    }
  }

  // 4. 수동 하이픈 입력("2011-", "2011-5-", "2011-5-7", "2011-05-07")은 그대로 유지
  const cleaned = trimmed.replace(/-+/g, '-').replace(/[^0-9-]/g, '');
  if (
    /^\d{4}-$/.test(cleaned) ||
    /^\d{4}-\d{1,2}-$/.test(cleaned) ||
    /^\d{4}-\d{1,2}-\d{1,2}$/.test(cleaned)
  ) {
    return cleaned.slice(0, 10);
  }

  // 5. 연속 숫자 입력("20110507", "2011-0507") 자동 하이픈 포맷
  const digits = cleaned.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
}

export function DateInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  helperBadge,
  helperBadgeTone = 'blue',
  min = '1920-01-01',
  max = '2035-12-31',
}: DateInputProps) {
  const parsed = parseDateString(value);
  const pickerValue =
    parsed && parsed.year >= MIN_PICKER_YEAR && parsed.year <= MAX_PICKER_YEAR
      ? formatSimpleDate(parsed)
      : '';

  const isNonEmptyInvalid = value.trim().length > 0 && !parsed;

  const handleTextChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = formatDateInputValue(event.target.value, value);
    onChange(next);
  };

  const handleTextBlur = () => {
    const trimmed = value.trim();
    if (!trimmed) return;

    const directParsed = parseDateString(trimmed);
    if (directParsed) {
      const canonical = formatSimpleDate(directParsed);
      if (canonical !== value) {
        onChange(canonical);
      }
      return;
    }

    const digits = trimmed.replace(/\D/g, '');
    if (digits.length === 8) {
      const candidate = `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
      const parsedDigits = parseDateString(candidate);
      if (parsedDigits) {
        onChange(formatSimpleDate(parsedDigits));
      }
    }
  };

  const handlePickerChange = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.value;
    if (picked) {
      onChange(picked);
    }
  };

  const handlePickerClick = (event: MouseEvent<HTMLInputElement>) => {
    const el = event.currentTarget as HTMLInputElement & { showPicker?: () => void };
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker();
      } catch {
        // Ignore on browsers that open the picker natively or disallow programmatic showPicker
      }
    }
  };

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-[#191F28]">
        {label}
      </label>

      <div
        className={`flex items-center overflow-hidden rounded-xl border bg-white transition-colors focus-within:ring-2 ${
          isNonEmptyInvalid
            ? 'border-[#F59E0B] focus-within:border-[#D97706] focus-within:ring-[#FDE68A]/60'
            : 'border-[#D1D6DB] focus-within:border-[#1B56E8] focus-within:ring-[#1B56E8]/15'
        }`}
      >
        <input
          id={id}
          type="text"
          inputMode="numeric"
          maxLength={10}
          value={value}
          onChange={handleTextChange}
          onBlur={handleTextBlur}
          placeholder={placeholder}
          autoComplete="off"
          className="tabular-nums min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm text-[#191F28] placeholder:text-[#8B95A1] focus:outline-none"
        />

        <div className="relative flex w-10 shrink-0 self-stretch items-center justify-center border-l border-[#EEF1F5] bg-[#FAFBFD] text-[#4E5968] transition-colors hover:bg-[#EEF4FF] hover:text-[#1B56E8]">
          <Calendar className="pointer-events-none h-4 w-4" aria-hidden="true" />
          <input
            id={`${id}-picker`}
            type="date"
            min={min}
            max={max}
            value={pickerValue}
            onChange={handlePickerChange}
            onClick={handlePickerClick}
            placeholder="YYYY-MM-DD"
            aria-label={`${label} 달력 선택`}
            title={`${label} 달력에서 선택`}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0"
          />
        </div>
      </div>

      {parsed && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] leading-snug">
          <span className="tabular-nums inline-flex items-center gap-1 font-medium text-[#047857]">
            <CheckCircle2 className="h-3 w-3 shrink-0 text-[#059669]" aria-hidden="true" />
            {parsed.year}년 {parsed.month}월 {parsed.day}일
          </span>
          {helperBadge && (
            <span
              className={`tabular-nums rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                helperBadgeTone === 'amber'
                  ? 'bg-[#FEF3C7] text-[#B45309]'
                  : 'bg-[#EEF4FF] text-[#1B56E8]'
              }`}
            >
              {helperBadge}
            </span>
          )}
        </div>
      )}

      {isNonEmptyInvalid && (
        <p className="flex items-start gap-1 text-[11px] leading-snug text-[#B45309]">
          <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
          <span>
            YYYY-MM-DD 형식 또는 숫자 8자리(예: 20110507)로 입력하거나 달력 아이콘을 누르세요.
          </span>
        </p>
      )}
    </div>
  );
}
