interface ChoiceOption<T extends string | number | boolean> {
  value: T;
  label: string;
  hint?: string;
}

interface ChoiceGroupProps<T extends string | number | boolean> {
  label: string;
  description?: string;
  value: T;
  options: ChoiceOption<T>[];
  onChange: (value: T) => void;
  columns?: 2 | 3 | 4;
}

export function ChoiceGroup<T extends string | number | boolean>({
  label,
  description,
  value,
  options,
  onChange,
  columns = 2,
}: ChoiceGroupProps<T>) {
  const gridClass =
    columns === 4
      ? 'grid-cols-2 sm:grid-cols-4'
      : columns === 3
        ? 'grid-cols-1 sm:grid-cols-3'
        : 'grid-cols-1 sm:grid-cols-2';

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold text-[#191F28]">{label}</legend>
      {description && <p className="text-xs leading-relaxed text-[#6B7684]">{description}</p>}
      <div className={`grid gap-2 ${gridClass}`}>
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={String(opt.value)}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.value)}
              className={`flex min-h-[44px] flex-col items-start justify-center rounded-xl border px-3.5 py-2.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B56E8] ${
                active
                  ? 'border-[#1B56E8] bg-[#EEF4FF] text-[#0F3CC9] ring-1 ring-[#1B56E8]'
                  : 'border-[#E5E8EB] bg-white text-[#333D4B] hover:border-[#B0B8C1] hover:bg-[#FAFBFD]'
              }`}
            >
              <span className="text-sm font-semibold leading-snug">{opt.label}</span>
              {opt.hint && (
                <span
                  className={`mt-0.5 text-[11px] leading-snug ${
                    active ? 'text-[#2C5CE6]' : 'text-[#6B7684]'
                  }`}
                >
                  {opt.hint}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
