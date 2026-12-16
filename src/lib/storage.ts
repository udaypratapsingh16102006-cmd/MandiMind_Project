import { DEFAULT_GRADE_ADJUSTMENT_PERCENTS } from "../data/mandiSampleData";
import type { FarmerInputs } from "../types/mandi";

const STORAGE_KEY = "mandimind_farmer_inputs_v2";

let storageVersion = 0;
const listeners = new Set<() => void>();

function notifyListeners() {
  storageVersion += 1;
  listeners.forEach((listener) => listener());
}

export function subscribeStorageVersion(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getStorageVersionSnapshot(): number {
  return storageVersion;
}

export function getStorageVersionServerSnapshot(): number {
  return -1;
}

export function getDefaultFarmerInputs(): FarmerInputs {
  return {
    crop: "Potato",
    variety: "Any",
    quantityQuintals: 50,
    district: "Agra",
    grade: "Grade A",
    harvestDate: "2026-12-20",
    transportCost: 20,
    transportCostMode: "per_quintal",
    loadingUnloadingCost: 15,
    loadingUnloadingCostMode: "per_quintal",
    packagingCost: 1200,
    packagingCostMode: "total",
    otherCosts: 500,
    otherCostsMode: "total",
    gradeAdjustmentPercents: { ...DEFAULT_GRADE_ADJUSTMENT_PERCENTS },
  };
}

export function loadSavedFarmerInputs(): FarmerInputs | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FarmerInputs>;
    const defaults = getDefaultFarmerInputs();
    return {
      ...defaults,
      ...parsed,
      variety: parsed.variety ?? defaults.variety,
      gradeAdjustmentPercents: {
        ...defaults.gradeAdjustmentPercents,
        ...(parsed.gradeAdjustmentPercents ?? {}),
      },
    };
  } catch {
    return null;
  }
}

export function saveFarmerInputs(inputs: FarmerInputs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(inputs));
  } catch {
    // Ignore storage quota or private mode failures gracefully
  }
  notifyListeners();
}

export function clearSavedFarmerInputs(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors gracefully
  }
  notifyListeners();
}
