"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  Package,
  RotateCcw,
  SlidersHorizontal,
  Truck,
  Wheat,
} from "lucide-react";
import {
  CORE_CROPS,
  CROP_GRADES,
  DEFAULT_GRADE_ADJUSTMENT_PERCENTS,
  DISTRICT_SUGGESTIONS,
  GRADE_RULE_NOTE,
} from "@/data/mandiSampleData";
import { formatINR, toTotalCost, validateFarmerInputs } from "@/lib/calculator";
import {
  formatCropName,
  formatCropShort,
  formatDistrictName,
  formatVarietyName,
  getCropIconEmoji,
  type Language,
  useLanguage,
} from "@/lib/i18n";
import {
  clearSavedFarmerInputs,
  getDefaultFarmerInputs,
  getStorageVersionServerSnapshot,
  getStorageVersionSnapshot,
  loadSavedFarmerInputs,
  saveFarmerInputs,
  subscribeStorageVersion,
} from "@/lib/storage";
import {
  getSpeechRecognitionConstructor,
  parseVoiceInput,
  type SpeechRecognitionInstance,
  type VoiceParseResult,
} from "@/lib/voiceAssistant";
import type {
  CostInputMode,
  CropGrade,
  CropType,
  FarmerInputs,
  GradeAdjustmentRule,
  MandiSampleRecord,
  ValidationErrors,
} from "@/types/mandi";

interface FarmerInputFormProps {
  records: MandiSampleRecord[];
  commodities: string[];
  varietiesByCrop: Record<string, string[]>;
  snapshotDate: string;
}

interface FormStringState {
  crop: CropType;
  variety: string;
  quantityQuintals: string;
  district: string;
  grade: CropGrade;
  harvestDate: string;
  transportCost: string;
  transportCostMode: CostInputMode;
  loadingUnloadingCost: string;
  loadingUnloadingCostMode: CostInputMode;
  packagingCost: string;
  packagingCostMode: CostInputMode;
  otherCosts: string;
  otherCostsMode: CostInputMode;
  gradeAdjustmentPercents: {
    "Grade A": string;
    "Grade B": string;
    "Grade C": string;
  };
}

function toFormState(inputs: FarmerInputs): FormStringState {
  return {
    crop: inputs.crop,
    variety: inputs.variety || "Any",
    quantityQuintals: String(inputs.quantityQuintals),
    district: inputs.district,
    grade: inputs.grade,
    harvestDate: inputs.harvestDate,
    transportCost: String(inputs.transportCost),
    transportCostMode: inputs.transportCostMode,
    loadingUnloadingCost: String(inputs.loadingUnloadingCost),
    loadingUnloadingCostMode: inputs.loadingUnloadingCostMode,
    packagingCost: String(inputs.packagingCost),
    packagingCostMode: inputs.packagingCostMode,
    otherCosts: String(inputs.otherCosts),
    otherCostsMode: inputs.otherCostsMode,
    gradeAdjustmentPercents: {
      "Grade A": String(inputs.gradeAdjustmentPercents["Grade A"]),
      "Grade B": String(inputs.gradeAdjustmentPercents["Grade B"]),
      "Grade C": String(inputs.gradeAdjustmentPercents["Grade C"]),
    },
  };
}

function parseNumberOrNaN(raw: string): number {
  if (raw.trim() === "") return NaN;
  return Number(raw);
}

function toNumericInputs(form: FormStringState): FarmerInputs {
  return {
    crop: form.crop,
    variety: form.variety.trim() || "Any",
    quantityQuintals: parseNumberOrNaN(form.quantityQuintals),
    district: form.district,
    grade: form.grade,
    harvestDate: form.harvestDate,
    transportCost: parseNumberOrNaN(form.transportCost),
    transportCostMode: form.transportCostMode,
    loadingUnloadingCost: parseNumberOrNaN(form.loadingUnloadingCost),
    loadingUnloadingCostMode: form.loadingUnloadingCostMode,
    packagingCost: parseNumberOrNaN(form.packagingCost),
    packagingCostMode: form.packagingCostMode,
    otherCosts: parseNumberOrNaN(form.otherCosts),
    otherCostsMode: form.otherCostsMode,
    gradeAdjustmentPercents: {
      "Grade A": parseNumberOrNaN(form.gradeAdjustmentPercents["Grade A"]),
      "Grade B": parseNumberOrNaN(form.gradeAdjustmentPercents["Grade B"]),
      "Grade C": parseNumberOrNaN(form.gradeAdjustmentPercents["Grade C"]),
    } as GradeAdjustmentRule,
  };
}

function localizeError(key: string, fallback: string, lang: Language): string {
  if (lang === "en") return fallback;
  switch (key) {
    case "crop":
      return "कृपया कोई फसल चुनें।";
    case "quantityQuintals":
      return "कृपया 0 से ज़्यादा सही मात्रा (क्विंटल में) लिखें।";
    case "district":
      return "कृपया अपने गाँव, शहर या जिले का नाम लिखें।";
    case "grade":
      return "कृपया फसल की गुणवत्ता चुनें।";
    case "harvestDate":
      return "कृपया कटाई की सही तारीख चुनें।";
    case "transportCost":
      return "ढुलाई का खर्च 0 या उससे ज़्यादा होना चाहिए।";
    case "loadingUnloadingCost":
      return "लदाई-उतराई का खर्च 0 या उससे ज़्यादा होना चाहिए।";
    case "packagingCost":
      return "पैकिंग का खर्च 0 या उससे ज़्यादा होना चाहिए।";
    case "otherCosts":
      return "अन्य खर्च 0 या उससे ज़्यादा होना चाहिए।";
    case "gradeAdjustment":
      return "गुणवत्ता छूट -50% से +25% के बीच होनी चाहिए।";
    default:
      return fallback;
  }
}

interface CostFieldProps {
  id: string;
  label: string;
  helperText: string;
  value: string;
  mode: CostInputMode;
  quantity: number;
  error?: string;
  isHindi: boolean;
  onValueChange: (val: string) => void;
  onModeChange: (mode: CostInputMode) => void;
}

function CostInputField({
  id,
  label,
  helperText,
  value,
  mode,
  quantity,
  error,
  isHindi,
  onValueChange,
  onModeChange,
}: CostFieldProps) {
  const numVal = parseNumberOrNaN(value);
  const validPreview =
    Number.isFinite(numVal) && numVal >= 0 && Number.isFinite(quantity) && quantity > 0;
  const convertedTotal = validPreview ? toTotalCost(numVal, mode, quantity) : null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <label htmlFor={id} className="text-base font-bold text-slate-900">
          {label}
        </label>
        <div
          className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
          role="group"
          aria-label="Cost unit selector"
        >
          <button
            type="button"
            onClick={() => onModeChange("per_quintal")}
            className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
              mode === "per_quintal"
                ? "bg-emerald-900 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {isHindi ? "प्रति क्विंटल (₹/qtl)" : "Per Quintal (₹/qtl)"}
          </button>
          <button
            type="button"
            onClick={() => onModeChange("total")}
            className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
              mode === "total"
                ? "bg-emerald-900 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {isHindi ? "कुल खर्च (₹)" : "Total (₹)"}
          </button>
        </div>
      </div>

      <p className="mt-1.5 text-xs sm:text-sm text-slate-500">{helperText}</p>

      <div className="mt-2.5 relative">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-bold text-slate-500">
          ₹
        </span>
        <input
          id={id}
          type="number"
          min="0"
          step="any"
          inputMode="decimal"
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          aria-invalid={Boolean(error)}
          className={`w-full rounded-xl border py-3 pl-9 pr-28 text-base font-bold text-slate-900 tabular-nums outline-none transition-colors ${
            error
              ? "border-red-400 bg-red-50/40 focus:border-red-500 focus:ring-2 focus:ring-red-200"
              : "border-slate-300 bg-white focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
          }`}
          placeholder="0"
        />
        <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
          {mode === "per_quintal"
            ? isHindi
              ? "₹ / क्विंटल"
              : "₹ / quintal"
            : isHindi
            ? "₹ कुल"
            : "₹ total"}
        </span>
      </div>

      <div className="mt-2 flex items-center justify-between text-xs">
        {error ? (
          <span className="flex items-center gap-1 font-medium text-red-600">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {error}
          </span>
        ) : convertedTotal !== null ? (
          <span className="text-slate-600 tabular-nums">
            {isHindi ? "इस फसल का कुल खर्च:" : "Converted batch cost:"}{" "}
            <span className="font-bold text-emerald-900">{formatINR(convertedTotal)}</span>
            {mode === "per_quintal" ? ` (${quantity} × ${formatINR(numVal)})` : ""}
          </span>
        ) : (
          <span className="text-slate-400">
            {isHindi ? "0 या अधिक राशि लिखें" : "Enter a non-negative amount"}
          </span>
        )}
      </div>
    </div>
  );
}

const emptySubscribe = () => () => {};

export function FarmerInputForm(props: FarmerInputFormProps) {
  const storageVersion = useSyncExternalStore(
    subscribeStorageVersion,
    getStorageVersionSnapshot,
    getStorageVersionServerSnapshot
  );

  if (storageVersion === -1) {
    return (
      <div className="flex min-h-[380px] items-center justify-center rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center gap-2.5 text-sm font-medium text-emerald-900">
          <Loader2 className="h-5 w-5 animate-spin" />
          लोड हो रहा है... / Loading...
        </div>
      </div>
    );
  }

  return <FarmerInputFormClient key={storageVersion} {...props} />;
}

function FarmerInputFormClient({
  records,
  commodities,
  varietiesByCrop,
  snapshotDate,
}: FarmerInputFormProps) {
  const router = useRouter();
  const { lang, isHindi } = useLanguage();
  const speechRecognitionSupported = useSyncExternalStore(
    emptySubscribe,
    () => getSpeechRecognitionConstructor() !== null,
    () => false
  );

  const [form, setForm] = useState<FormStringState>(() =>
    toFormState(loadSavedFarmerInputs() ?? getDefaultFarmerInputs())
  );
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [isCalculating, setIsCalculating] = useState(false);
  const [showGradeConfig, setShowGradeConfig] = useState(false);
  const [showAdvancedCosts, setShowAdvancedCosts] = useState(false);

  // Voice input state
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceResult, setVoiceResult] = useState<VoiceParseResult | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const numericInputs = useMemo(() => toNumericInputs(form), [form]);

  const rawErrors: ValidationErrors = useMemo(
    () => (hasSubmitted ? validateFarmerInputs(numericInputs) : {}),
    [hasSubmitted, numericInputs]
  );

  const errors: ValidationErrors = useMemo(() => {
    const localized: ValidationErrors = {};
    for (const [key, msg] of Object.entries(rawErrors)) {
      if (msg) {
        localized[key as keyof ValidationErrors] = localizeError(key, msg, lang);
      }
    }
    return localized;
  }, [rawErrors, lang]);

  const safeQty =
    Number.isFinite(numericInputs.quantityQuintals) && numericInputs.quantityQuintals > 0
      ? numericInputs.quantityQuintals
      : 0;

  const farmerBaselineTotals = useMemo(() => {
    const transport = toTotalCost(
      numericInputs.transportCost,
      numericInputs.transportCostMode,
      safeQty
    );
    const loading = toTotalCost(
      numericInputs.loadingUnloadingCost,
      numericInputs.loadingUnloadingCostMode,
      safeQty
    );
    const packaging = toTotalCost(
      numericInputs.packagingCost,
      numericInputs.packagingCostMode,
      safeQty
    );
    const other = toTotalCost(numericInputs.otherCosts, numericInputs.otherCostsMode, safeQty);
    return {
      transport,
      loading,
      packaging,
      other,
      total: transport + loading + packaging + other,
    };
  }, [numericInputs, safeQty]);

  const cropMandiCount = useMemo(
    () =>
      records.filter((m) => m.crop.toLowerCase() === form.crop.trim().toLowerCase()).length,
    [records, form.crop]
  );

  const cropVarieties = useMemo(() => {
    const matchKey = Object.keys(varietiesByCrop).find(
      (k) => k.toLowerCase() === form.crop.trim().toLowerCase()
    );
    return matchKey ? varietiesByCrop[matchKey] : [];
  }, [varietiesByCrop, form.crop]);

  const suggestedDistricts = useMemo(() => {
    const fromCsv = Array.from(
      new Set(
        records
          .filter((r) => r.crop.toLowerCase() === form.crop.trim().toLowerCase())
          .map((r) => r.district)
      )
    );
    if (fromCsv.length > 0) return fromCsv;
    return DISTRICT_SUGGESTIONS[form.crop] ?? ["Agra", "Bulandshahar", "Ghaziabad", "Mathura"];
  }, [records, form.crop]);

  const extraCommodities = useMemo(
    () => commodities.filter((c) => !CORE_CROPS.includes(c)),
    [commodities]
  );

  const handleCropChange = (newCrop: CropType) => {
    setForm((prev) => ({
      ...prev,
      crop: newCrop,
      variety: "Any",
    }));
  };

  const handleStartVoice = () => {
    setVoiceError(null);
    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) {
      setVoiceError(
        isHindi
          ? "इस ब्राउज़र में बोलकर भरने की सुविधा उपलब्ध नहीं है। कृपया नीचे बटन से चुनें।"
          : "Voice recognition is not supported in this browser. Please use the buttons below."
      );
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = "hi-IN";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript ?? "";
        const parsed = parseVoiceInput(transcript, commodities);
        setVoiceResult(parsed);

        setForm((prev) => ({
          ...prev,
          crop: parsed.crop ?? prev.crop,
          variety: parsed.crop ? "Any" : prev.variety,
          quantityQuintals:
            parsed.quantityQuintals !== null ? String(parsed.quantityQuintals) : prev.quantityQuintals,
          district: parsed.district ?? prev.district,
        }));
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setVoiceError(
            isHindi
              ? "माइक्रोफ़ोन की अनुमति नहीं मिली। आप बिना माइक के भी नीचे से फसल और मात्रा चुन सकते हैं।"
              : "Microphone permission was denied. You can still fill all details manually below."
          );
        } else if (event.error === "no-speech") {
          setVoiceError(
            isHindi
              ? "आवाज़ सुनाई नहीं दी। कृपया फिर से बोलें या नीचे टाइप करें।"
              : "No speech was detected. Please try speaking again or enter manually."
          );
        } else {
          setVoiceError(
            isHindi
              ? "बोलकर लिखने में दिक्कत आई। कृपया नीचे से मैन्युअल चुनें।"
              : "Could not process voice input. Please enter your details manually below."
          );
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceError(
        isHindi
          ? "माइक्रोफ़ोन शुरू नहीं हो सका। कृपया नीचे से चुनें।"
          : "Could not start microphone. Please select your details manually below."
      );
    }
  };

  const handleReset = () => {
    clearSavedFarmerInputs();
    const defaults = getDefaultFarmerInputs();
    setForm(toFormState(defaults));
    setHasSubmitted(false);
    setVoiceResult(null);
    setVoiceError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setHasSubmitted(true);

    const validationErrors = validateFarmerInputs(numericInputs);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsCalculating(true);

    setTimeout(() => {
      saveFarmerInputs(numericInputs);
      router.push("/results");
    }, 350);
  };

  const errorCount = Object.keys(errors).length;

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div>
        <span className="inline-flex items-center rounded-full bg-emerald-50 px-3.5 py-1 text-xs sm:text-sm font-bold text-emerald-800 border border-emerald-200">
          {isHindi ? "आसान 4-कदम तरीका" : "Simple 4-Step Input"}
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
          {isHindi ? "अपनी फसल और खर्च की जानकारी भरें" : "Enter Your Harvest & Cost Details"}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-slate-600">
          {isHindi
            ? `बोलकर या बटन दबाकर अपनी फसल, मात्रा और शहर चुनें — ${snapshotDate} की मंडी भाव सूची से तुरंत कमाई देखें।`
            : `Provide your crop, quantity, and location to compare mandis from the ${snapshotDate} AGMARKNET snapshot.`}
        </p>
      </div>

      {/* Voice Input Assistant Card */}
      <div className="rounded-2xl border-2 border-emerald-800/20 bg-emerald-50/60 p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-900 text-white">
                <Mic className="h-4 w-4" />
              </span>
              <h2 className="text-base sm:text-lg font-bold text-emerald-950">
                {isHindi ? "बोलकर फसल की जानकारी भरें" : "Speak Your Crop & Quantity (Hindi/English)"}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-emerald-900/80">
              {isHindi
                ? 'माइक दबाकर बोलें, जैसे: "मुझे 50 क्विंटल आलू बेचना है" या "100 क्विंटल टमाटर आगरा"'
                : 'Tap the mic and say, e.g.: "मुझे 50 क्विंटल आलू बेचना है" (recognizes hi-IN).'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleStartVoice}
            disabled={!speechRecognitionSupported}
            className={`inline-flex shrink-0 items-center justify-center gap-2.5 rounded-2xl px-5 py-3.5 text-sm sm:text-base font-bold shadow-sm transition-all ${
              !speechRecognitionSupported
                ? "cursor-not-allowed border border-slate-300 bg-slate-100 text-slate-500"
                : isListening
                ? "animate-pulse bg-rose-600 text-white hover:bg-rose-700"
                : "bg-emerald-900 text-white hover:bg-emerald-800"
            }`}
          >
            {!speechRecognitionSupported ? (
              <>
                <MicOff className="h-5 w-5" />
                {isHindi ? "माइक उपलब्ध नहीं" : "Voice Not Supported"}
              </>
            ) : isListening ? (
              <>
                <Mic className="h-5 w-5" />
                {isHindi ? "सुन रहा है... (रोकें)" : "Listening... (Stop)"}
              </>
            ) : (
              <>
                <Mic className="h-5 w-5" />
                {isHindi ? "बोलकर लिखें (माइक)" : "Speak Details"}
              </>
            )}
          </button>
        </div>

        {!speechRecognitionSupported && (
          <p className="mt-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-600">
            {isHindi
              ? "इस ब्राउज़र में बोलकर लिखने की सुविधा उपलब्ध नहीं है। आप नीचे दिए गए बड़े बटन से आसानी से जानकारी चुन सकते हैं।"
              : "Web Speech Recognition is not supported in this browser. All fields below work smoothly without voice."}
          </p>
        )}

        {voiceError && (
          <div
            role="status"
            className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs sm:text-sm text-amber-950"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>{voiceError}</span>
          </div>
        )}

        {voiceResult && (
          <div className="mt-3 rounded-xl border border-emerald-300 bg-white p-3.5 text-xs sm:text-sm">
            <div className="flex items-start gap-2 text-emerald-950">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <div className="space-y-1">
                <p>
                  <span className="font-bold">
                    {isHindi ? "आपने बोला:" : "Recognized text:"}
                  </span>{" "}
                  “{voiceResult.transcript}”
                </p>
                <p className="text-slate-600">
                  {voiceResult.matchedFields.length > 0 ? (
                    <>
                      {isHindi
                        ? "नीचे फॉर्म में भरा गया — कृपया जाँच लें और ज़रूरत हो तो बदलें:"
                        : "Pre-filled below — please review and edit if needed before submitting:"}{" "}
                      <span className="font-semibold text-emerald-900">
                        {voiceResult.crop ? `${formatCropShort(voiceResult.crop, lang)} ` : ""}
                        {voiceResult.quantityQuintals !== null
                          ? `• ${voiceResult.quantityQuintals} ${isHindi ? "क्विंटल" : "qtl"} `
                          : ""}
                        {voiceResult.district ? `• ${formatDistrictName(voiceResult.district, lang)}` : ""}
                      </span>
                    </>
                  ) : (
                    <span>
                      {isHindi
                        ? "आवाज़ से फसल या मात्रा साफ़ समझ नहीं आई — कृपया नीचे से चुनें।"
                        : "Could not clearly detect crop or quantity — please pick manually below."}
                    </span>
                  )}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} noValidate className="grid gap-8 lg:grid-cols-12">
        {/* Left Main Form Column */}
        <div className="space-y-6 lg:col-span-8">
          {hasSubmitted && errorCount > 0 && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              <div>
                <p className="font-bold">
                  {isHindi
                    ? `कृपया आगे बढ़ने से पहले ${errorCount} जानकारी सही करें:`
                    : `Please fix ${errorCount} ${errorCount === 1 ? "issue" : "issues"} before comparing mandis:`}
                </p>
                <ul className="mt-1 list-disc pl-4 text-xs sm:text-sm text-red-800 space-y-0.5">
                  {Object.values(errors).map((msg, i) => (
                    <li key={i}>{msg}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* STEP 1: Select Crop */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-900 text-sm font-bold text-white">
                1
              </span>
              <div>
                <h2 className="text-lg font-bold text-slate-950">
                  {isHindi ? "STEP 1: फसल चुनें" : "STEP 1: Select Crop"}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500">
                  {isHindi
                    ? "जिस फसल को बेचना है उस पर टैप करें।"
                    : "Tap the crop you want to sell."}
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3">
              {CORE_CROPS.map((cropOption) => {
                const selected = form.crop === cropOption;
                const count = records.filter(
                  (m) => m.crop.toLowerCase() === cropOption.toLowerCase()
                ).length;
                return (
                  <button
                    key={cropOption}
                    type="button"
                    onClick={() => handleCropChange(cropOption)}
                    className={`flex flex-col items-start rounded-2xl border-2 p-4 text-left transition-all ${
                      selected
                        ? "border-emerald-800 bg-emerald-50 ring-2 ring-emerald-700/20"
                        : "border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50"
                    }`}
                  >
                    <span className="text-2xl" aria-hidden="true">
                      {getCropIconEmoji(cropOption)}
                    </span>
                    <span
                      className={`mt-1.5 text-base font-bold ${
                        selected ? "text-emerald-950" : "text-slate-900"
                      }`}
                    >
                      {formatCropShort(cropOption, lang)}
                    </span>
                    <span className="mt-0.5 text-xs font-medium text-slate-500">
                      {isHindi
                        ? `${count} मंडी भाव`
                        : `${count} ${count === 1 ? "NCR listing" : "NCR listings"}`}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4">
              <label
                htmlFor="otherCommodity"
                className="block text-xs sm:text-sm font-semibold text-slate-700"
              >
                {isHindi
                  ? "या अन्य फसल चुनें (सूची में उपलब्ध / अनुपलब्ध)"
                  : "Or choose another NCR commodity (or test unavailable crop)"}
              </label>
              <select
                id="otherCommodity"
                value={form.crop}
                onChange={(e) => handleCropChange(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm sm:text-base font-semibold text-slate-900 outline-none focus:border-emerald-700"
              >
                <optgroup label={isHindi ? "मुख्य फसलें" : "Primary Crops"}>
                  {CORE_CROPS.map((c) => (
                    <option key={c} value={c}>
                      {formatCropName(c, lang)}
                    </option>
                  ))}
                </optgroup>
                <optgroup label={isHindi ? "अन्य उपलब्ध फसलें" : "Other NCR Snapshot Commodities"}>
                  {extraCommodities.map((c) => (
                    <option key={c} value={c}>
                      {formatCropName(c, lang)}
                    </option>
                  ))}
                </optgroup>
                <optgroup
                  label={isHindi ? "सूची में नहीं (परीक्षण हेतु)" : "Not in NCR Snapshot (Empty Test)"}
                >
                  <option value="Paddy(Common)">
                    {isHindi
                      ? "धान सामान्य / Paddy(Common) — डेटा उपलब्ध नहीं"
                      : "Paddy(Common) — Unavailable in NCR"}
                  </option>
                  <option value="Soyabean">
                    {isHindi
                      ? "सोयाबीन / Soyabean — डेटा उपलब्ध नहीं"
                      : "Soyabean — Unavailable in NCR"}
                  </option>
                </optgroup>
              </select>
            </div>

            {/* Variety Selection */}
            <div className="mt-4 border-t border-slate-100 pt-4">
              <label htmlFor="variety" className="block text-sm font-bold text-slate-900">
                {isHindi ? "किस्म चुनें (वैकल्पिक)" : "Variety (Optional)"}{" "}
                <span className="text-xs font-normal text-slate-500">
                  {isHindi
                    ? "(उपलब्ध होने पर सही किस्म का भाव मिलेगा)"
                    : "(Matches exact CSV variety when available)"}
                </span>
              </label>
              <div className="mt-1.5">
                <input
                  id="variety"
                  type="text"
                  value={form.variety}
                  onChange={(e) => setForm((p) => ({ ...p, variety: e.target.value }))}
                  placeholder={isHindi ? "Any (या जैसे: Desi, Hybrid)" : "Any (e.g. Desi, Hybrid)"}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm sm:text-base font-medium text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-slate-500">
                  {isHindi ? "उपलब्ध किस्में:" : `${form.crop} varieties:`}
                </span>
                {["Any", ...cropVarieties].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, variety: v }))}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      form.variety.trim().toLowerCase() === v.toLowerCase()
                        ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300"
                    }`}
                  >
                    {formatVarietyName(v, lang)}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* STEP 2: Quantity */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-900 text-sm font-bold text-white">
                2
              </span>
              <div>
                <h2 className="text-lg font-bold text-slate-950">
                  {isHindi ? "STEP 2: कितनी फसल है? (क्विंटल)" : "STEP 2: Select Quantity (Quintals)"}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500">
                  {isHindi
                    ? "1 क्विंटल = 100 किलो। नीचे बटन दबाएँ या संख्या लिखें।"
                    : "1 quintal = 100 kg. Tap a preset or enter your batch quantity."}
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="quantityQuintals"
                  className="block text-sm font-bold text-slate-900"
                >
                  {isHindi ? "कितनी फसल बेचनी है?" : "Quantity (in Quintals)"}
                </label>
                <div className="mt-1.5 relative">
                  <input
                    id="quantityQuintals"
                    type="number"
                    min="0.1"
                    step="any"
                    inputMode="decimal"
                    value={form.quantityQuintals}
                    onChange={(e) => setForm((p) => ({ ...p, quantityQuintals: e.target.value }))}
                    aria-invalid={Boolean(errors.quantityQuintals)}
                    className={`w-full rounded-xl border py-3 pl-4 pr-24 text-lg font-bold text-slate-900 tabular-nums outline-none ${
                      errors.quantityQuintals
                        ? "border-red-400 bg-red-50/40 focus:border-red-500 focus:ring-2 focus:ring-red-200"
                        : "border-slate-300 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
                    }`}
                    placeholder="50"
                  />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                    {isHindi ? "क्विंटल" : "quintals"}
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {[20, 50, 100, 150].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, quantityQuintals: String(preset) }))}
                      className={`rounded-xl border px-3.5 py-2 text-sm font-bold transition-colors ${
                        Number(form.quantityQuintals) === preset
                          ? "border-emerald-800 bg-emerald-50 text-emerald-950"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300"
                      }`}
                    >
                      {preset} {isHindi ? "क्विंटल" : "qtl"}
                    </button>
                  ))}
                </div>
                {errors.quantityQuintals && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs sm:text-sm font-medium text-red-600">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {errors.quantityQuintals}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="harvestDate" className="block text-sm font-bold text-slate-900">
                  {isHindi ? "बेचने की संभावित तारीख" : "Expected Harvest Date"}
                </label>
                <div className="mt-1.5 relative">
                  <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="harvestDate"
                    type="date"
                    value={form.harvestDate}
                    onChange={(e) => setForm((p) => ({ ...p, harvestDate: e.target.value }))}
                    aria-invalid={Boolean(errors.harvestDate)}
                    className={`w-full rounded-xl border py-3 pl-10 pr-3.5 text-base font-medium text-slate-900 outline-none ${
                      errors.harvestDate
                        ? "border-red-400 bg-red-50/40 focus:border-red-500 focus:ring-2 focus:ring-red-200"
                        : "border-slate-300 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
                    }`}
                  />
                </div>
                <p className="mt-1.5 text-xs text-slate-500">
                  {isHindi
                    ? `मंडी भाव सूची तारीख: ${snapshotDate}`
                    : `AGMARKNET snapshot date: ${snapshotDate}`}
                </p>
                {errors.harvestDate && (
                  <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {errors.harvestDate}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* STEP 3: Location + Quality & Costs */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-900 text-sm font-bold text-white">
                3
              </span>
              <div>
                <h2 className="text-lg font-bold text-slate-950">
                  {isHindi ? "STEP 3: आपका गाँव या शहर" : "STEP 3: Your Village, City, or District"}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500">
                  {isHindi
                    ? "अपने पास के जिले का नाम चुनें ताकि ढुलाई खर्च का सही अनुमान लग सके।"
                    : "Choose your district so route transport assumptions are estimated transparently."}
                </p>
              </div>
            </div>

            <div className="mt-4">
              <label htmlFor="district" className="block text-sm font-bold text-slate-900">
                {isHindi ? "गाँव, शहर या जिला" : "District / Location"}
              </label>
              <div className="mt-1.5 relative">
                <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="district"
                  type="text"
                  value={form.district}
                  onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))}
                  aria-invalid={Boolean(errors.district)}
                  placeholder={isHindi ? "जैसे: आगरा, मथुरा, अलीगढ़" : "e.g. Agra, Mathura, Aligarh"}
                  className={`w-full rounded-xl border py-3 pl-10 pr-4 text-base font-semibold text-slate-900 outline-none ${
                    errors.district
                      ? "border-red-400 bg-red-50/40 focus:border-red-500 focus:ring-2 focus:ring-red-200"
                      : "border-slate-300 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
                  }`}
                />
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-500">
                  {isHindi ? "प्रमुख जिले:" : "Suggested districts:"}
                </span>
                {suggestedDistricts.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, district: d }))}
                    className={`rounded-xl border px-3 py-1.5 text-xs sm:text-sm font-semibold transition-colors ${
                      form.district.trim().toLowerCase() === d.toLowerCase()
                        ? "border-emerald-800 bg-emerald-50 text-emerald-950"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300"
                    }`}
                  >
                    {formatDistrictName(d, lang)}
                  </button>
                ))}
              </div>
              {errors.district && (
                <p className="mt-1.5 flex items-center gap-1 text-xs sm:text-sm font-medium text-red-600">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {errors.district}
                </p>
              )}
            </div>

            {/* Transport & Farm Costs + Quality Grade */}
            <div className="mt-6 border-t border-slate-100 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Truck className="h-5 w-5 text-emerald-800" />
                  <h3 className="text-base font-bold text-slate-950">
                    {isHindi
                      ? "ढुलाई और अन्य खर्च (गाड़ी भाड़ा, लदाई, पैकिंग)"
                      : "Transport & Handling Costs"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAdvancedCosts((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                >
                  {showAdvancedCosts
                    ? isHindi
                      ? "पैकिंग व अन्य खर्च छिपाएँ"
                      : "Hide extra fields"
                    : isHindi
                    ? "गुणवत्ता और सभी खर्च बदलें"
                    : "Edit grade & all cost fields"}
                  {showAdvancedCosts ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <CostInputField
                  id="transportCost"
                  label={isHindi ? "गाड़ी / ढुलाई का खर्च" : "Farm-Gate Transport Cost"}
                  helperText={
                    isHindi
                      ? "गाँव से ले जाने का आपका भाड़ा (मंडी मार्ग का अनुमान अलग से जुड़ता है)।"
                      : "Your local pickup cost (added to estimated mandi route freight)."
                  }
                  value={form.transportCost}
                  mode={form.transportCostMode}
                  quantity={safeQty}
                  error={errors.transportCost}
                  isHindi={isHindi}
                  onValueChange={(val) => setForm((p) => ({ ...p, transportCost: val }))}
                  onModeChange={(mode) => setForm((p) => ({ ...p, transportCostMode: mode }))}
                />

                <CostInputField
                  id="loadingUnloadingCost"
                  label={isHindi ? "लदाई / उतराई खर्च" : "Loading / Unloading Cost"}
                  helperText={
                    isHindi
                      ? "खेत में माल चढ़ाने का मज़दूरी खर्च।"
                      : "Farm loading labor (combined with estimated mandi handling)."
                  }
                  value={form.loadingUnloadingCost}
                  mode={form.loadingUnloadingCostMode}
                  quantity={safeQty}
                  error={errors.loadingUnloadingCost}
                  isHindi={isHindi}
                  onValueChange={(val) => setForm((p) => ({ ...p, loadingUnloadingCost: val }))}
                  onModeChange={(mode) =>
                    setForm((p) => ({ ...p, loadingUnloadingCostMode: mode }))
                  }
                />
              </div>

              {showAdvancedCosts && (
                <div className="mt-4 space-y-5 border-t border-slate-100 pt-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <CostInputField
                      id="packagingCost"
                      label={isHindi ? "बोरी / पैकिंग खर्च" : "Packaging Cost"}
                      helperText={
                        isHindi
                          ? "बोरी, क्रेट या सुतली का कुल या प्रति क्विंटल खर्च।"
                          : "Gunny bags, crates, or sacks applied equally across mandis."
                      }
                      value={form.packagingCost}
                      mode={form.packagingCostMode}
                      quantity={safeQty}
                      error={errors.packagingCost}
                      isHindi={isHindi}
                      onValueChange={(val) => setForm((p) => ({ ...p, packagingCost: val }))}
                      onModeChange={(mode) => setForm((p) => ({ ...p, packagingCostMode: mode }))}
                    />

                    <CostInputField
                      id="otherCosts"
                      label={isHindi ? "अन्य खर्च (तौल आदि)" : "Other Costs"}
                      helperText={
                        isHindi
                          ? "काँटा तौल, तिरपाल या रास्ते का अतिरिक्त खर्च।"
                          : "Weighbridge, tarpaulin, or miscellaneous trip expenses."
                      }
                      value={form.otherCosts}
                      mode={form.otherCostsMode}
                      quantity={safeQty}
                      error={errors.otherCosts}
                      isHindi={isHindi}
                      onValueChange={(val) => setForm((p) => ({ ...p, otherCosts: val }))}
                      onModeChange={(mode) => setForm((p) => ({ ...p, otherCostsMode: mode }))}
                    />
                  </div>

                  {/* Crop Quality Grade + Configurable Rule */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-sm font-bold text-slate-900">
                        {isHindi ? "फसल की गुणवत्ता (Grade)" : "Crop Quality Grade"}
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowGradeConfig((v) => !v)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:text-emerald-950"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        {isHindi ? "प्रतिशत नियम बदलें" : "Configure grade rule"}
                        {showGradeConfig ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>

                    <div className="mt-2 grid grid-cols-3 gap-3">
                      {CROP_GRADES.map((gradeOption) => {
                        const selected = form.grade === gradeOption;
                        const pct = parseNumberOrNaN(form.gradeAdjustmentPercents[gradeOption]);
                        const pctLabel = Number.isFinite(pct)
                          ? `${pct > 0 ? "+" : ""}${pct}%`
                          : "Invalid %";
                        return (
                          <button
                            key={gradeOption}
                            type="button"
                            onClick={() => setForm((p) => ({ ...p, grade: gradeOption }))}
                            className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all ${
                              selected
                                ? "border-emerald-800 bg-emerald-50/80 ring-2 ring-emerald-700/20"
                                : "border-slate-200 bg-white hover:border-emerald-300"
                            }`}
                          >
                            <span
                              className={`text-sm font-bold ${
                                selected ? "text-emerald-950" : "text-slate-900"
                              }`}
                            >
                              {gradeOption}
                            </span>
                            <span className="mt-0.5 text-[11px] font-medium text-slate-500 tabular-nums">
                              {pctLabel} ({isHindi ? "अनुमान" : "illustrative"})
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {showGradeConfig && (
                      <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs leading-relaxed text-emerald-950">
                            <span className="font-semibold">
                              {isHindi ? "अनुमानित गुणवत्ता नियम:" : "Illustrative Grade Rule:"}
                            </span>{" "}
                            {isHindi
                              ? "0% रखने पर मंडी सूची का ठीक वही भाव लागू होता है।"
                              : GRADE_RULE_NOTE}
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              setForm((p) => ({
                                ...p,
                                gradeAdjustmentPercents: {
                                  "Grade A": String(DEFAULT_GRADE_ADJUSTMENT_PERCENTS["Grade A"]),
                                  "Grade B": String(DEFAULT_GRADE_ADJUSTMENT_PERCENTS["Grade B"]),
                                  "Grade C": String(DEFAULT_GRADE_ADJUSTMENT_PERCENTS["Grade C"]),
                                },
                              }))
                            }
                            className="shrink-0 text-xs font-semibold text-emerald-800 underline hover:text-emerald-950"
                          >
                            {isHindi ? "सामान्य करें" : "Reset defaults"}
                          </button>
                        </div>

                        <div className="mt-3 grid grid-cols-3 gap-3">
                          {CROP_GRADES.map((g) => (
                            <div key={g}>
                              <label
                                htmlFor={`grade-pct-${g}`}
                                className="block text-xs font-semibold text-slate-700"
                              >
                                {g} (%)
                              </label>
                              <input
                                id={`grade-pct-${g}`}
                                type="number"
                                min="-50"
                                max="25"
                                step="1"
                                value={form.gradeAdjustmentPercents[g]}
                                onChange={(e) =>
                                  setForm((p) => ({
                                    ...p,
                                    gradeAdjustmentPercents: {
                                      ...p.gradeAdjustmentPercents,
                                      [g]: e.target.value,
                                    },
                                  }))
                                }
                                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-900 tabular-nums outline-none focus:border-emerald-700"
                              />
                            </div>
                          ))}
                        </div>
                        {errors.gradeAdjustment && (
                          <p className="mt-2 text-xs font-medium text-red-600">
                            {errors.gradeAdjustment}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* STEP 4: Submit / Compare Action Bar */}
          <div className="rounded-2xl border border-emerald-900/15 bg-emerald-50/40 p-4 sm:p-5">
            <div className="mb-3 flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-900 text-xs font-bold text-white">
                4
              </span>
              <span className="text-base font-bold text-slate-950">
                {isHindi ? "STEP 4: मंडियों की तुलना करें" : "STEP 4: Compare Mandis"}
              </span>
            </div>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={handleReset}
                disabled={isCalculating}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-sm sm:text-base font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
              >
                <RotateCcw className="h-4 w-4" />
                {isHindi ? "शुरू से भरें (Reset)" : "Reset to Defaults"}
              </button>

              <button
                type="submit"
                disabled={isCalculating}
                className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-emerald-900 px-8 py-4 text-base sm:text-lg font-bold text-white shadow-md transition-colors hover:bg-emerald-800 disabled:opacity-80"
              >
                {isCalculating ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    {isHindi ? "हिसाब लगाया जा रहा है..." : "Calculating Net Returns..."}
                  </>
                ) : (
                  <>
                    <Wheat className="h-5 w-5" />
                    {isHindi
                      ? `मंडियों की तुलना करें (${cropMandiCount})`
                      : `Compare ${cropMandiCount} ${cropMandiCount === 1 ? "Mandi" : "Mandis"}`}
                    <ArrowRight className="h-5 w-5" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right Summary Sidebar */}
        <aside className="lg:col-span-4">
          <div className="sticky top-24 space-y-4">
            <div className="rounded-2xl border border-emerald-900/15 bg-emerald-50/50 p-5 shadow-sm">
              <div className="flex items-center gap-2 text-emerald-950">
                <Package className="h-5 w-5 text-emerald-800" />
                <h3 className="text-base font-bold">
                  {isHindi ? "आपका कुल खर्च (अनुमानित)" : "Batch Cost Preview"}
                </h3>
              </div>

              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">{isHindi ? "फसल" : "Crop & Grade"}</dt>
                  <dd className="font-bold text-slate-900">
                    {formatCropShort(form.crop, lang)} • {form.grade}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">{isHindi ? "किस्म" : "Variety"}</dt>
                  <dd className="font-semibold text-slate-900">
                    {formatVarietyName(form.variety.trim() || "Any", lang)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">{isHindi ? "मात्रा" : "Batch Quantity"}</dt>
                  <dd className="font-bold text-slate-900 tabular-nums">
                    {safeQty} {isHindi ? "क्विंटल" : "quintals"}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">{isHindi ? "जिला / स्थान" : "District"}</dt>
                  <dd className="font-bold text-slate-900">
                    {form.district.trim()
                      ? formatDistrictName(form.district.trim(), lang)
                      : isHindi
                      ? "भरा नहीं"
                      : "Not set"}
                  </dd>
                </div>
                <div className="border-t border-emerald-200/70 pt-2.5 flex items-center justify-between">
                  <dt className="text-slate-600">{isHindi ? "गाड़ी भाड़ा" : "Farm-gate Transport"}</dt>
                  <dd className="font-semibold text-slate-900 tabular-nums">
                    {formatINR(farmerBaselineTotals.transport)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">{isHindi ? "लदाई / उतराई" : "Loading / Unloading"}</dt>
                  <dd className="font-semibold text-slate-900 tabular-nums">
                    {formatINR(farmerBaselineTotals.loading)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">{isHindi ? "पैकिंग" : "Packaging"}</dt>
                  <dd className="font-semibold text-slate-900 tabular-nums">
                    {formatINR(farmerBaselineTotals.packaging)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">{isHindi ? "अन्य खर्च" : "Other Costs"}</dt>
                  <dd className="font-semibold text-slate-900 tabular-nums">
                    {formatINR(farmerBaselineTotals.other)}
                  </dd>
                </div>
                <div className="border-t border-emerald-200 pt-2.5 flex items-center justify-between">
                  <dt className="font-bold text-emerald-950">
                    {isHindi ? "आपका कुल शुरुआती खर्च" : "Shared Farmer Costs"}
                  </dt>
                  <dd className="text-base font-bold text-emerald-950 tabular-nums">
                    {formatINR(farmerBaselineTotals.total)}
                  </dd>
                </div>
              </dl>

              <p className="mt-3 text-xs leading-relaxed text-emerald-900/80">
                {isHindi
                  ? `+ हर मंडी के लिए अनुमानित मार्ग ढुलाई व मंडी खर्च अलग से जोड़े जाएंगे (${cropMandiCount} मंडी)।`
                  : `+ Estimated mandi route transport & handling assumptions are added separately for each of the ${cropMandiCount} matching listings.`}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600">
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <div>
                  <p className="font-bold text-slate-800">
                    {isHindi
                      ? "AGMARKNET / सरकारी मंडी भाव सूची"
                      : "AGMARKNET / Government Open Data snapshot"}
                  </p>
                  <p className="mt-1 leading-relaxed">
                    {isHindi
                      ? `भाव की तारीख: ${snapshotDate} (लाइव भाव नहीं)। मंडी की दूरी और ढुलाई खर्च अनुमानित हैं।`
                      : `Snapshot date: ${snapshotDate} (not live). Mandi transport & handling fees are estimated assumptions.`}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
