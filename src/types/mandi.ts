export type CropType = string;

export type CropGrade = "Grade A" | "Grade B" | "Grade C";

export type CostInputMode = "per_quintal" | "total";

export type GradeAdjustmentRule = Record<CropGrade, number>;

export type DatasetId = "ncr" | "up" | "all_india";

export interface DatasetInfo {
  id: DatasetId;
  label: string;
  fileName: string;
  sourceLabel: string;
  snapshotDate: string;
  recordCount: number;
  isActive: boolean;
  disclaimer: string;
}

export interface MandiSampleRecord {
  id: string;
  mandiName: string;
  district: string;
  state: string;
  crop: CropType;
  variety: string;
  csvGrade: string;
  minPricePerQuintal: number;
  maxPricePerQuintal: number;
  modalPricePerQuintal: number;
  date: string;
  priceRecordValid: boolean;
  priceSource: "agmarknet_csv_snapshot" | "demo_sample";
  /** Optional explicit transport rate (INR/qtl); if absent, an estimated assumption is used. */
  transportCostPerQuintal?: number;
  /** Optional explicit handling rate (INR/qtl); if absent, an estimated assumption is used. */
  handlingCostPerQuintal?: number;
  marketType: string;
}

export interface FarmerInputs {
  crop: CropType;
  variety: string;
  quantityQuintals: number;
  district: string;
  grade: CropGrade;
  harvestDate: string;
  transportCost: number;
  transportCostMode: CostInputMode;
  loadingUnloadingCost: number;
  loadingUnloadingCostMode: CostInputMode;
  packagingCost: number;
  packagingCostMode: CostInputMode;
  otherCosts: number;
  otherCostsMode: CostInputMode;
  gradeAdjustmentPercents: GradeAdjustmentRule;
}

export type VarietyMatchStatus = "any" | "exact" | "different" | "unspecified";

export interface MandiComparisonResult {
  mandi: MandiSampleRecord;
  isLocalDistrictMatch: boolean;
  varietyMatchStatus: VarietyMatchStatus;
  modalPricePerQuintal: number;
  gradeAdjustmentPercent: number;
  expectedPricePerQuintal: number;
  expectedSaleValue: number;
  farmerTransportTotal: number;
  mandiTransportPerQuintal: number;
  mandiTransportTotal: number;
  transportCostTotal: number;
  farmerHandlingTotal: number;
  mandiHandlingPerQuintal: number;
  mandiHandlingTotal: number;
  handlingCostTotal: number;
  packagingCostTotal: number;
  otherCostsTotal: number;
  totalCosts: number;
  estimatedNetReturn: number;
  netReturnPerQuintal: number;
  costAssumptionLabel: string;
  rank: number;
  isRecommended: boolean;
  isHighestModalPrice: boolean;
  isOutdatedPrice: boolean;
  priceDateStatus: "current" | "outdated" | "missing";
  priceAgeDays: number | null;
  netReturnDeltaVsSecond: number;
  netReturnDeltaVsHighestModal: number;
}

export interface SkippedMandiRecord {
  mandiId: string;
  mandiName: string;
  reason: string;
}

export interface CompareMandisOptions {
  referenceDate?: string;
  maxPriceAgeDays?: number;
}

export interface ComparisonSummary {
  results: MandiComparisonResult[];
  recommended: MandiComparisonResult | null;
  highestModal: MandiComparisonResult | null;
  skippedMandis: SkippedMandiRecord[];
  warnings: string[];
  varietyNotice: string | null;
  unavailableReason: string | null;
  explanationPoints: string[];
  headlineInsight: string;
}

export type ValidationErrors = Partial<Record<keyof FarmerInputs | "gradeAdjustment", string>>;
