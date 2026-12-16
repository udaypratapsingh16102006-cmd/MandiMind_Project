"use client";

import { useSyncExternalStore } from "react";

export type Language = "hi" | "en";

const LANG_STORAGE_KEY = "mandimind_language_v1";

let currentLanguageCache: Language | null = null;
const langListeners = new Set<() => void>();

export function getStoredLanguage(): Language {
  if (typeof window === "undefined") return "hi";
  if (currentLanguageCache) return currentLanguageCache;
  try {
    const raw = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (raw === "en" || raw === "hi") {
      currentLanguageCache = raw;
      return raw;
    }
  } catch {
    // Ignore storage read issues
  }
  currentLanguageCache = "hi";
  return "hi";
}

export function setStoredLanguage(lang: Language): void {
  currentLanguageCache = lang;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage write issues
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
    }
  }
  langListeners.forEach((listener) => listener());
}

function subscribeLanguage(listener: () => void): () => void {
  langListeners.add(listener);
  return () => {
    langListeners.delete(listener);
  };
}

function getLanguageSnapshot(): Language {
  return getStoredLanguage();
}

function getLanguageServerSnapshot(): Language {
  return "hi";
}

export function useLanguage(): {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  isHindi: boolean;
} {
  const lang = useSyncExternalStore(
    subscribeLanguage,
    getLanguageSnapshot,
    getLanguageServerSnapshot
  );

  return {
    lang,
    setLang: setStoredLanguage,
    toggleLang: () => setStoredLanguage(lang === "hi" ? "en" : "hi"),
    isHindi: lang === "hi",
  };
}

const CROP_LABELS_HI: Record<string, string> = {
  Potato: "आलू",
  Tomato: "टमाटर",
  Wheat: "गेहूँ",
  Onion: "प्याज़",
  Mustard: "सरसों",
  "Paddy(Basmati)": "धान (बासमती)",
  "Paddy(Common)": "धान (सामान्य)",
  "Green Chilli": "हरी मिर्च",
  Garlic: "लहसुन",
  Brinjal: "बैंगन",
  Cauliflower: "फूलगोभी",
  Carrot: "गाजर",
  Raddish: "मूली",
  "Ginger(Green)": "अदरक",
  Lemon: "नींबू",
  "Bottle gourd": "लौकी",
  Pumpkin: "कद्दू",
  "Bajra(Pearl Millet/Cumbu)": "बाजरा",
  "Sweet Potato": "शकरकंद",
  Guava: "अमरूद",
  "Gur(Jaggery)": "गुड़",
  Soyabean: "सोयाबीन",
};

const DISTRICT_LABELS_HI: Record<string, string> = {
  Agra: "आगरा",
  Aligarh: "अलीगढ़",
  Bulandshahar: "बुलंदशहर",
  Ghaziabad: "गाजियाबाद",
  Hathras: "हाथरस",
  Mathura: "मथुरा",
};

const VARIETY_LABELS_HI: Record<string, string> = {
  Any: "कोई भी किस्म",
  Other: "अन्य / सामान्य",
  Local: "देसी / लोकल",
  Desi: "देसी",
  Hybrid: "हाइब्रिड",
  Tomato: "टमाटर (सामान्य)",
};

export function formatCropName(crop: string, lang: Language): string {
  if (lang === "en") return crop;
  const hi = CROP_LABELS_HI[crop];
  return hi ? `${hi} (${crop})` : crop;
}

export function formatCropShort(crop: string, lang: Language): string {
  if (lang === "en") return crop;
  return CROP_LABELS_HI[crop] ?? crop;
}

export function formatDistrictName(district: string, lang: Language): string {
  if (lang === "en") return district;
  const hi = DISTRICT_LABELS_HI[district];
  return hi ? `${hi} (${district})` : district;
}

export function formatVarietyName(variety: string, lang: Language): string {
  if (lang === "en") return variety === "Any" ? "Any variety" : variety;
  return VARIETY_LABELS_HI[variety] ?? variety;
}

export function getCropIconEmoji(crop: string): string {
  switch (crop) {
    case "Potato":
      return "🥔";
    case "Tomato":
      return "🍅";
    case "Wheat":
      return "🌾";
    case "Onion":
      return "🧅";
    case "Green Chilli":
      return "🌶️";
    case "Garlic":
      return "🧄";
    case "Carrot":
      return "🥕";
    case "Lemon":
      return "🍋";
    case "Brinjal":
      return "🍆";
    default:
      return "🌱";
  }
}
