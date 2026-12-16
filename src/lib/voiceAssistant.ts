import { formatINR } from "./calculator";
import { formatCropShort, type Language } from "./i18n";
import type { ComparisonSummary, FarmerInputs } from "../types/mandi";

export interface VoiceParseResult {
  transcript: string;
  crop: string | null;
  quantityQuintals: number | null;
  district: string | null;
  matchedFields: string[];
  isCertain: boolean;
}

const DEVANAGARI_DIGITS: Record<string, string> = {
  "०": "0",
  "१": "1",
  "२": "2",
  "३": "3",
  "४": "4",
  "५": "5",
  "६": "6",
  "७": "7",
  "८": "8",
  "९": "9",
};

const HINDI_NUMBER_WORDS: Record<string, number> = {
  एक: 1,
  दो: 2,
  तीन: 3,
  चार: 4,
  पांच: 5,
  पाँच: 5,
  छह: 6,
  सात: 7,
  आठ: 8,
  नौ: 9,
  दस: 10,
  ग्यारह: 11,
  बारह: 12,
  पंद्रह: 15,
  बीस: 20,
  पच्चीस: 25,
  तीस: 30,
  पैंतीस: 35,
  चालीस: 40,
  पचास: 50,
  साठ: 60,
  सत्तर: 70,
  अस्सी: 80,
  नब्बे: 90,
  सौ: 100,
  डेढ़: 1.5,
  ढाई: 2.5,
};

const CROP_VOICE_SYNONYMS: Array<{ patterns: string[]; crop: string }> = [
  { patterns: ["आलू", "आलु", "aaloo", "aloo", "alu", "potato"], crop: "Potato" },
  { patterns: ["टमाटर", "tamatar", "tomato"], crop: "Tomato" },
  { patterns: ["गेहूँ", "गेहूं", "गेहु", "gehu", "gehun", "wheat"], crop: "Wheat" },
  { patterns: ["प्याज", "प्याज़", "कांदा", "pyaj", "pyaz", "onion"], crop: "Onion" },
  { patterns: ["सरसों", "सरसो", "sarson", "mustard"], crop: "Mustard" },
  { patterns: ["बासमती", "धान", "paddy", "basmati", "dhan"], crop: "Paddy(Basmati)" },
  { patterns: ["हरी मिर्च", "मिर्च", "मिर्ची", "mirch", "chilli"], crop: "Green Chilli" },
  { patterns: ["लहसुन", "लहसून", "lahsun", "garlic"], crop: "Garlic" },
  { patterns: ["बैंगन", "बैगन", "baingan", "brinjal"], crop: "Brinjal" },
  { patterns: ["फूलगोभी", "गोभी", "gobhi", "cauliflower"], crop: "Cauliflower" },
  { patterns: ["गाजर", "gajar", "carrot"], crop: "Carrot" },
  { patterns: ["मूली", "mooli", "radish", "raddish"], crop: "Raddish" },
  { patterns: ["अदरक", "adrak", "ginger"], crop: "Ginger(Green)" },
  { patterns: ["नींबू", "निम्बू", "nimbu", "lemon"], crop: "Lemon" },
  { patterns: ["लौकी", "घिया", "lauki", "bottle gourd"], crop: "Bottle gourd" },
  { patterns: ["कद्दू", "काशीफल", "kaddu", "pumpkin"], crop: "Pumpkin" },
  { patterns: ["बाजरा", "bajra"], crop: "Bajra(Pearl Millet/Cumbu)" },
  { patterns: ["शकरकंद", "shakarkand", "sweet potato"], crop: "Sweet Potato" },
  { patterns: ["अमरूद", "amrood", "guava"], crop: "Guava" },
  { patterns: ["गुड़", "गुड", "jaggery", "gur"], crop: "Gur(Jaggery)" },
];

const DISTRICT_VOICE_SYNONYMS: Array<{ patterns: string[]; district: string }> = [
  { patterns: ["आगरा", "agra"], district: "Agra" },
  { patterns: ["मथुरा", "mathura"], district: "Mathura" },
  { patterns: ["अलीगढ़", "अलीगढ", "aligarh"], district: "Aligarh" },
  { patterns: ["बुलंदशहर", "बुलन्दशहर", "bulandshahr", "bulandshahar"], district: "Bulandshahar" },
  { patterns: ["गाजियाबाद", "गाज़ियाबाद", "ghaziabad", "हापुड़", "hapur"], district: "Ghaziabad" },
  { patterns: ["हाथरस", "hathras"], district: "Hathras" },
];

function normalizeDigits(input: string): string {
  return input.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
}

/**
 * Parses a spoken Hindi or English farmer phrase (e.g. "मुझे 50 क्विंटल आलू बेचना है")
 * into optional crop, quantity (in quintals), and district without making silent assumptions.
 */
export function parseVoiceInput(
  rawTranscript: string,
  availableCommodities: string[] = []
): VoiceParseResult {
  const transcript = rawTranscript.trim();
  const normalized = normalizeDigits(transcript).toLowerCase();

  let detectedCrop: string | null = null;
  for (const entry of CROP_VOICE_SYNONYMS) {
    if (entry.patterns.some((p) => normalized.includes(p.toLowerCase()))) {
      detectedCrop = entry.crop;
      break;
    }
  }

  if (!detectedCrop && availableCommodities.length > 0) {
    const directMatch = availableCommodities.find((c) =>
      normalized.includes(c.toLowerCase())
    );
    if (directMatch) {
      detectedCrop = directMatch;
    }
  }

  let detectedQuantity: number | null = null;
  const numericMatch = normalized.match(/(\d+(?:\.\d+)?)/);
  if (numericMatch) {
    const parsedNum = Number(numericMatch[1]);
    if (Number.isFinite(parsedNum) && parsedNum > 0 && parsedNum <= 10000) {
      detectedQuantity = parsedNum;
    }
  } else {
    for (const [word, val] of Object.entries(HINDI_NUMBER_WORDS)) {
      if (normalized.includes(word)) {
        detectedQuantity = val;
        break;
      }
    }
  }

  let detectedDistrict: string | null = null;
  for (const entry of DISTRICT_VOICE_SYNONYMS) {
    if (entry.patterns.some((p) => normalized.includes(p.toLowerCase()))) {
      detectedDistrict = entry.district;
      break;
    }
  }

  const matchedFields: string[] = [];
  if (detectedCrop) matchedFields.push("crop");
  if (detectedQuantity !== null) matchedFields.push("quantityQuintals");
  if (detectedDistrict) matchedFields.push("district");

  return {
    transcript,
    crop: detectedCrop,
    quantityQuintals: detectedQuantity,
    district: detectedDistrict,
    matchedFields,
    isCertain: detectedCrop !== null && detectedQuantity !== null,
  };
}

/**
 * Generates spoken result text grounded strictly in currently displayed comparison results.
 * Never invents prices and explicitly states the snapshot date and non-live status.
 */
export function buildResultSpeechText(
  summary: ComparisonSummary,
  inputs: FarmerInputs,
  snapshotDate: string,
  lang: Language
): string {
  const cropDisplay = formatCropShort(inputs.crop, lang);

  if (!summary.recommended) {
    if (lang === "hi") {
      return `${cropDisplay} के लिए ${snapshotDate} की उपलब्ध सूची में कोई मंडी भाव नहीं मिला। कृपया दूसरी फसल चुनें।`;
    }
    return `No mandi price records were found for ${inputs.crop} in the ${snapshotDate} snapshot. Please choose another crop.`;
  }

  const top = summary.recommended;
  const count = summary.results.length;
  const netReturnText = formatINR(top.estimatedNetReturn);
  const modalPriceText = formatINR(top.modalPricePerQuintal);
  const transportText = formatINR(top.transportCostTotal);
  const dateText = top.mandi.date || snapshotDate;

  if (lang === "hi") {
    return [
      `आपकी फसल ${cropDisplay} के लिए ${count} ${count === 1 ? "मंडी मिली है" : "मंडियाँ मिली हैं"}।`,
      `${top.mandi.mandiName} में आपका खर्च काटकर अनुमानित कमाई सबसे अच्छी है।`,
      `आपकी अनुमानित कमाई ${netReturnText} है।`,
      `यहाँ मंडी भाव ${modalPriceText} प्रति क्विंटल और अनुमानित ढुलाई खर्च ${transportText} है।`,
      `यह जानकारी ${dateText} के उपलब्ध मंडी भाव और अनुमानित खर्च पर आधारित है, ये लाइव भाव नहीं हैं।`,
    ].join(" ");
  }

  return [
    `${count} ${count === 1 ? "mandi was" : "mandis were"} found for ${inputs.crop}.`,
    `${top.mandi.mandiName} offers the highest estimated net return at ${netReturnText}.`,
    `Modal price is ${modalPriceText} per quintal with estimated transport cost of ${transportText}.`,
    `These figures are based on the ${dateText} dated market snapshot and estimated cost assumptions, not live prices.`,
  ].join(" ");
}

export interface BrowserSpeechSupport {
  recognitionSupported: boolean;
  synthesisSupported: boolean;
}

export function getSpeechRecognitionConstructor():
  | (new () => SpeechRecognitionInstance)
  | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export interface SpeechRecognitionResultEventLike {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
    };
    length: number;
  };
}

export interface SpeechRecognitionErrorEventLike {
  error: string;
}

export interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
