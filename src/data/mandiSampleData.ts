import type { CropGrade, GradeAdjustmentRule } from "../types/mandi";

export const DATASET_METADATA = {
  sourceLabel: "AGMARKNET / Government Open Data snapshot (NCR Region)",
  fileName: "mandimind_ncr_region_leads.csv",
  lastUpdated: "2026-12-16",
  currency: "INR (₹)",
  unit: "Quintal (100 kg)",
  disclaimer:
    "Prices come from a dated AGMARKNET / Government Open Data snapshot (not live or real-time). Mandi transport and handling fees are estimated assumptions because route coordinates are unavailable in the CSV.",
} as const;

export const CORE_CROPS: string[] = ["Potato", "Tomato", "Wheat"];

export const CROP_GRADES: CropGrade[] = ["Grade A", "Grade B", "Grade C"];

export const DEFAULT_GRADE_ADJUSTMENT_PERCENTS: GradeAdjustmentRule = {
  "Grade A": 0,
  "Grade B": -5,
  "Grade C": -12,
};

export const GRADE_RULE_NOTE =
  "Optional illustrative quality adjustment applied on top of each mandi's CSV modal price (0% keeps exact CSV modal price).";

/**
 * Fallback district suggestions for core crops in the active NCR snapshot.
 */
export const DISTRICT_SUGGESTIONS: Record<string, string[]> = {
  Potato: ["Agra", "Bulandshahar", "Ghaziabad", "Mathura"],
  Tomato: ["Agra"],
  Wheat: ["Aligarh"],
};

/**
 * Illustrative estimated mandi route transport & handling assumptions (INR/qtl)
 * used when a CSV record does not include distance, GPS coordinates, or mandi hamali rates.
 */
export const ESTIMATED_LOGISTICS_ASSUMPTIONS = {
  sameDistrict: {
    transportPerQuintal: 55,
    handlingPerQuintal: 30,
    label: "Est. same-district transport & handling assumption (no GPS coordinates)",
  },
  differentDistrict: {
    transportPerQuintal: 140,
    handlingPerQuintal: 45,
    label: "Est. inter-district transport & handling assumption (no GPS coordinates)",
  },
  differentState: {
    transportPerQuintal: 220,
    handlingPerQuintal: 65,
    label: "Est. inter-state transport & handling assumption (no GPS coordinates)",
  },
} as const;
