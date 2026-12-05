import { useMemo, useState } from 'react';
import type { CheongyakInput } from './engine/types';
import type { ParsedNoticeInfo } from './engine/noticeParser';
import { DEFAULT_INPUT, PRESET_SCENARIOS } from './engine/presets';
import { evaluateCheongyak } from './engine/evaluator';
import { decodeFamilyShare, type FamilySharePayload } from './engine/shareCodec';
import { Header } from './components/Header';
import { Step1Input, type ParsedPdfMeta } from './components/Step1Input';
import { Step2TrapCheck } from './components/Step2TrapCheck';
import { Step3Result } from './components/Step3Result';
import { FamilyCheckView } from './components/FamilyCheckView';

function readInitialSharePayload(): FamilySharePayload | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const token = params.get('share');
  if (!token) return null;
  return decodeFamilyShare(token);
}

function buildInputPatchFromNotice(parsed: ParsedNoticeInfo): Partial<CheongyakInput> {
  const patch: Partial<CheongyakInput> = {};
  if (parsed.announcementDate) patch.announcementDate = parsed.announcementDate;
  if (parsed.region) patch.region = parsed.region;
  if (parsed.supplyType) patch.supplyType = parsed.supplyType;
  if (parsed.noticeTitle) patch.noticeTitle = parsed.noticeTitle;
  if (parsed.housingManageNo) patch.housingManageNo = parsed.housingManageNo;
  if (parsed.totalAssetLimitManwon) patch.customAssetLimitManwon = parsed.totalAssetLimitManwon;
  if (parsed.carValueLimitManwon) patch.customCarLimitManwon = parsed.carValueLimitManwon;
  if (parsed.incomeLimits && parsed.incomeLimits.length > 0) {
    const incomeMap: Record<number, number> = {};
    for (const row of parsed.incomeLimits) {
      incomeMap[row.householdSize] = row.limit70;
    }
    patch.customIncomeLimits70 = incomeMap;
  }
  return patch;
}

export function App() {
  const initialShared = useMemo(() => readInitialSharePayload(), []);

  const [step, setStep] = useState<1 | 2 | 3 | 'family'>(initialShared ? 'family' : 1);
  const [familyPayload, setFamilyPayload] = useState<FamilySharePayload | null>(initialShared);
  const [cameFromResult, setCameFromResult] = useState(false);

  const [baseInput, setBaseInput] = useState<CheongyakInput>(DEFAULT_INPUT);
  const [simPatch, setSimPatch] = useState<Partial<CheongyakInput> | null>(null);
  const [simulationLabel, setSimulationLabel] = useState<string | null>(null);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [parsedNotice, setParsedNotice] = useState<ParsedNoticeInfo | null>(null);
  const [parsedPdfMeta, setParsedPdfMeta] = useState<ParsedPdfMeta | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const effectiveInput: CheongyakInput = useMemo(
    () => (simPatch ? { ...baseInput, ...simPatch } : baseInput),
    [baseInput, simPatch]
  );

  const result = useMemo(() => evaluateCheongyak(effectiveInput), [effectiveInput]);

  const handlePatchInput = (patch: Partial<CheongyakInput>) => {
    setBaseInput((prev) => ({ ...prev, ...patch }));
    setSimPatch(null);
    setSimulationLabel(null);
    setValidationErrors([]);
  };

  const handleSelectPreset = (presetId: string) => {
    const found = PRESET_SCENARIOS.find((p) => p.id === presetId);
    if (!found) return;
    setBaseInput({ ...found.input });
    setSimPatch(null);
    setSimulationLabel(null);
    setActivePresetId(found.id);
    setParsedNotice(null);
    setParsedPdfMeta(null);
    setValidationErrors([]);
  };

  const handleApplyParsedNotice = (
    parsed: ParsedNoticeInfo,
    options?: { pdfMeta?: ParsedPdfMeta | null; basePresetId?: string }
  ) => {
    const noticePatch = buildInputPatchFromNotice(parsed);
    const preset = options?.basePresetId
      ? PRESET_SCENARIOS.find((p) => p.id === options.basePresetId)
      : null;

    if (preset) {
      setBaseInput({ ...preset.input, ...noticePatch });
      setActivePresetId(preset.id);
    } else {
      setBaseInput((prev) => ({ ...prev, ...noticePatch }));
      if (options?.pdfMeta) {
        setActivePresetId(null);
      }
    }

    setParsedNotice(parsed);
    if (options && 'pdfMeta' in options) {
      setParsedPdfMeta(options.pdfMeta ?? null);
    }
    setSimPatch(null);
    setSimulationLabel(null);
    setValidationErrors([]);
  };

  const handleStep1Next = () => {
    // 1단계 기본 날짜 유효성만 선검증 (2단계에서 채울 처분일·소형주택·국민임대 수치 등은 Step 2에서 검증)
    const probeInput: CheongyakInput = {
      ...baseInput,
      ownHousingHistory:
        baseInput.ownHousingHistory === 'disposed' ||
        baseInput.ownHousingHistory === 'small-low-price'
          ? 'never'
          : baseInput.ownHousingHistory,
      monthlyHouseholdIncomeManwon: '0',
      totalAssetsManwon: '0',
      carValueManwon: '0',
      recognizedPaymentCount: '0',
    };
    const check = evaluateCheongyak(probeInput);
    if (!check.valid) {
      setValidationErrors(check.validationErrors);
      return;
    }
    setValidationErrors([]);
    setStep(2);
    window.scrollTo(0, 0);
  };

  const handleStep2Submit = () => {
    const check = evaluateCheongyak(baseInput);
    if (!check.valid) {
      setValidationErrors(check.validationErrors);
      return;
    }
    setValidationErrors([]);
    setSimPatch(null);
    setSimulationLabel(null);
    setStep(3);
    window.scrollTo(0, 0);
  };

  const handleStartOver = () => {
    setBaseInput(DEFAULT_INPUT);
    setSimPatch(null);
    setSimulationLabel(null);
    setActivePresetId(null);
    setParsedNotice(null);
    setParsedPdfMeta(null);
    setValidationErrors([]);
    setFamilyPayload(null);
    setCameFromResult(false);
    setStep(1);
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    window.scrollTo(0, 0);
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#191F28]">
      <Header currentStep={step} onGoHome={handleStartOver} />

      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
        {step === 1 && (
          <Step1Input
            input={baseInput}
            activePresetId={activePresetId}
            parsedNotice={parsedNotice}
            parsedPdfMeta={parsedPdfMeta}
            validationErrors={validationErrors}
            onChange={handlePatchInput}
            onSelectPreset={handleSelectPreset}
            onApplyParsedNotice={handleApplyParsedNotice}
            onNext={handleStep1Next}
          />
        )}

        {step === 2 && (
          <Step2TrapCheck
            input={baseInput}
            validationErrors={validationErrors}
            onChange={handlePatchInput}
            onBack={() => {
              setValidationErrors([]);
              setStep(1);
              window.scrollTo(0, 0);
            }}
            onSubmit={handleStep2Submit}
          />
        )}

        {step === 3 && (
          <Step3Result
            input={effectiveInput}
            result={result}
            parsedNotice={parsedNotice}
            isSimulated={simPatch !== null}
            simulationLabel={simulationLabel}
            onSimulatePatch={(patch, label) => {
              setSimPatch((prev) => ({ ...(prev ?? {}), ...patch }));
              setSimulationLabel(label);
            }}
            onResetSimulation={() => {
              setSimPatch(null);
              setSimulationLabel(null);
            }}
            onEditInputs={() => {
              setSimPatch(null);
              setSimulationLabel(null);
              setStep(2);
              window.scrollTo(0, 0);
            }}
            onStartOver={handleStartOver}
            onPreviewFamilyView={(payload) => {
              setFamilyPayload(payload);
              setCameFromResult(true);
              setStep('family');
              window.scrollTo(0, 0);
            }}
          />
        )}

        {step === 'family' && familyPayload && (
          <FamilyCheckView
            payload={familyPayload}
            onBackToResult={
              cameFromResult
                ? () => {
                    setStep(3);
                    window.scrollTo(0, 0);
                  }
                : undefined
            }
            onStartOwnCheck={handleStartOver}
          />
        )}

        <footer className="mt-10 border-t border-[#E5E8EB] pt-5 text-xs leading-relaxed text-[#8B95A1]">
          <p>
            근거 법령: 「주택공급에 관한 규칙」(2026.11.24 시행) 제12조, 제53조(제1·2·6·9호),
            제55조, 제58조 제3항, [별표 1] 및 「공공주택 특별법 시행규칙」·LH 국민임대주택
            입주자모집공고 기준.
          </p>
          <p className="mt-1">
            본 도구는 신청 전 부적격 오류와 가점·소득·자산 판정 실수를 사전에 점검하기 위한
            100% 브라우저 내 실행 규칙 엔진이며, 최종 청약 접수와 서류 제출은 한국부동산원
            청약Home·LH청약플러스와 해당 입주자모집공고문을 기준으로 진행해야 합니다.
          </p>
        </footer>
      </main>
    </div>
  );
}

export default App;
