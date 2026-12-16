import {
  CROP_GRADES,
  DATASET_METADATA,
  DEFAULT_GRADE_ADJUSTMENT_PERCENTS,
  ESTIMATED_LOGISTICS_ASSUMPTIONS,
} from "../data/mandiSampleData";
import type {
  CompareMandisOptions,
  ComparisonSummary,
  CostInputMode,
  CropGrade,
  FarmerInputs,
  GradeAdjustmentRule,
  MandiComparisonResult,
  MandiSampleRecord,
  SkippedMandiRecord,
  ValidationErrors,
  VarietyMatchStatus,
} from "../types/mandi";

const DEFAULT_MAX_PRICE_AGE_DAYS = 7;

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatINR(value: number, fractionDigits = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(safe);
}

/**
 * Converts a farmer-entered cost into a total trip cost in INR using quantity in quintals.
 * Ensures per-quintal inputs and total inputs are never mixed or double-counted.
 */
export function toTotalCost(
  amount: number,
  mode: CostInputMode,
  quantityQuintals: number
): number {
  const safeAmount = Number.isFinite(amount) && amount >= 0 ? amount : 0;
  const safeQty = Number.isFinite(quantityQuintals) && quantityQuintals > 0 ? quantityQuintals : 0;
  if (mode === "per_quintal") {
    return roundCurrency(safeAmount * safeQty);
  }
  return roundCurrency(safeAmount);
}

export function calculateExpectedPricePerQuintal(
  modalPricePerQuintal: number,
  grade: CropGrade,
  gradeRule: GradeAdjustmentRule
): { expectedPricePerQuintal: number; adjustmentPercent: number } {
  const safeModal =
    Number.isFinite(modalPricePerQuintal) && modalPricePerQuintal > 0 ? modalPricePerQuintal : 0;
  const rawPercent = gradeRule?.[grade];
  const adjustmentPercent = Number.isFinite(rawPercent) ? rawPercent : 0;
  const adjusted = safeModal * (1 + adjustmentPercent / 100);
  const expectedPricePerQuintal = roundCurrency(adjusted > 0 ? adjusted : 0);
  return { expectedPricePerQuintal, adjustmentPercent };
}

function evaluatePriceFreshness(
  priceDate: string | undefined,
  referenceDateStr: string,
  maxPriceAgeDays: number
): {
  isOutdatedPrice: boolean;
  priceDateStatus: "current" | "outdated" | "missing";
  priceAgeDays: number | null;
} {
  if (!priceDate || priceDate.trim() === "") {
    return { isOutdatedPrice: true, priceDateStatus: "missing", priceAgeDays: null };
  }

  const parsedPriceMs = Date.parse(priceDate);
  const parsedRefMs = Date.parse(referenceDateStr);
  if (Number.isNaN(parsedPriceMs) || Number.isNaN(parsedRefMs)) {
    return { isOutdatedPrice: true, priceDateStatus: "missing", priceAgeDays: null };
  }

  const diffDays = Math.floor((parsedRefMs - parsedPriceMs) / (1000 * 60 * 60 * 24));
  const isOutdatedPrice = diffDays > maxPriceAgeDays;
  return {
    isOutdatedPrice,
    priceDateStatus: isOutdatedPrice ? "outdated" : "current",
    priceAgeDays: diffDays,
  };
}

function resolveEstimatedMandiCharges(
  mandi: MandiSampleRecord,
  normalizedFarmerDistrict: string,
  inferredFarmerState: string | null
): {
  mandiTransportPerQuintal: number;
  mandiHandlingPerQuintal: number;
  costAssumptionLabel: string;
  hadMalformedCost: boolean;
} {
  const hasExplicitTransport = mandi.transportCostPerQuintal !== undefined;
  const hasExplicitHandling = mandi.handlingCostPerQuintal !== undefined;

  if (hasExplicitTransport && hasExplicitHandling) {
    const rawT = mandi.transportCostPerQuintal as number;
    const rawH = mandi.handlingCostPerQuintal as number;
    const safeT = Number.isFinite(rawT) && rawT >= 0 ? rawT : 0;
    const safeH = Number.isFinite(rawH) && rawH >= 0 ? rawH : 0;
    return {
      mandiTransportPerQuintal: safeT,
      mandiHandlingPerQuintal: safeH,
      costAssumptionLabel: "Explicit mandi cost rate",
      hadMalformedCost: safeT !== rawT || safeH !== rawH,
    };
  }

  const isSameDistrict =
    normalizedFarmerDistrict.length > 0 &&
    mandi.district.trim().toLowerCase() === normalizedFarmerDistrict;

  if (isSameDistrict) {
    return {
      mandiTransportPerQuintal: ESTIMATED_LOGISTICS_ASSUMPTIONS.sameDistrict.transportPerQuintal,
      mandiHandlingPerQuintal: ESTIMATED_LOGISTICS_ASSUMPTIONS.sameDistrict.handlingPerQuintal,
      costAssumptionLabel: ESTIMATED_LOGISTICS_ASSUMPTIONS.sameDistrict.label,
      hadMalformedCost: false,
    };
  }

  const isDifferentState =
    inferredFarmerState !== null &&
    mandi.state.trim().toLowerCase() !== inferredFarmerState.toLowerCase();

  if (isDifferentState) {
    return {
      mandiTransportPerQuintal: ESTIMATED_LOGISTICS_ASSUMPTIONS.differentState.transportPerQuintal,
      mandiHandlingPerQuintal: ESTIMATED_LOGISTICS_ASSUMPTIONS.differentState.handlingPerQuintal,
      costAssumptionLabel: ESTIMATED_LOGISTICS_ASSUMPTIONS.differentState.label,
      hadMalformedCost: false,
    };
  }

  return {
    mandiTransportPerQuintal: ESTIMATED_LOGISTICS_ASSUMPTIONS.differentDistrict.transportPerQuintal,
    mandiHandlingPerQuintal: ESTIMATED_LOGISTICS_ASSUMPTIONS.differentDistrict.handlingPerQuintal,
    costAssumptionLabel: ESTIMATED_LOGISTICS_ASSUMPTIONS.differentDistrict.label,
    hadMalformedCost: false,
  };
}

export function validateFarmerInputs(inputs: FarmerInputs): ValidationErrors {
  const errors: ValidationErrors = {};

  if (!inputs.crop || inputs.crop.trim().length < 2) {
    errors.crop = "Please select or enter a valid crop.";
  }

  if (!Number.isFinite(inputs.quantityQuintals) || inputs.quantityQuintals <= 0) {
    errors.quantityQuintals = "Enter a valid quantity greater than 0 quintals.";
  } else if (inputs.quantityQuintals > 10000) {
    errors.quantityQuintals = "Quantity cannot exceed 10,000 quintals for a single batch.";
  }

  if (!inputs.district || inputs.district.trim().length < 2) {
    errors.district = "Enter your district or location (at least 2 characters).";
  }

  if (!CROP_GRADES.includes(inputs.grade)) {
    errors.grade = "Select a valid crop grade.";
  }

  if (!inputs.harvestDate || Number.isNaN(Date.parse(inputs.harvestDate))) {
    errors.harvestDate = "Select a valid expected harvest date.";
  }

  const validateCostField = (
    val: number,
    field: keyof ValidationErrors,
    label: string
  ) => {
    if (!Number.isFinite(val) || val < 0) {
      errors[field] = `${label} must be 0 or greater.`;
    } else if (val > 5000000) {
      errors[field] = `${label} looks unusually high. Please check the amount.`;
    }
  };

  validateCostField(inputs.transportCost, "transportCost", "Transport cost");
  validateCostField(inputs.loadingUnloadingCost, "loadingUnloadingCost", "Loading/unloading cost");
  validateCostField(inputs.packagingCost, "packagingCost", "Packaging cost");
  validateCostField(inputs.otherCosts, "otherCosts", "Other costs");

  for (const grade of CROP_GRADES) {
    const pct = inputs.gradeAdjustmentPercents?.[grade];
    if (!Number.isFinite(pct) || pct < -50 || pct > 25) {
      errors.gradeAdjustment = "Grade adjustments must be between -50% and +25%.";
      break;
    }
  }

  return errors;
}

export function compareMandis(
  inputs: FarmerInputs,
  records: MandiSampleRecord[] = [],
  options: CompareMandisOptions = {}
): ComparisonSummary {
  const referenceDate = options.referenceDate ?? DATASET_METADATA.lastUpdated;
  const maxPriceAgeDays =
    Number.isFinite(options.maxPriceAgeDays) && (options.maxPriceAgeDays ?? 0) >= 0
      ? (options.maxPriceAgeDays as number)
      : DEFAULT_MAX_PRICE_AGE_DAYS;

  const requestedCrop = (inputs.crop ?? "").trim();
  const normalizedCrop = requestedCrop.toLowerCase();
  const requestedVariety = (inputs.variety ?? "").trim();
  const normalizedVariety = requestedVariety.toLowerCase();
  const isAnyVariety = normalizedVariety === "" || normalizedVariety === "any";

  const qty =
    Number.isFinite(inputs.quantityQuintals) && inputs.quantityQuintals > 0
      ? inputs.quantityQuintals
      : 0;
  const normalizedDistrict = (inputs.district ?? "").trim().toLowerCase();

  // Infer farmer state only if their district appears in the dataset
  const districtMatchedRecord =
    normalizedDistrict.length > 0
      ? records.find((r) => r.district.trim().toLowerCase() === normalizedDistrict)
      : undefined;
  const inferredFarmerState = districtMatchedRecord?.state ?? null;

  // Step 1: Match strictly on selected commodity (never show unrelated commodities)
  const cropRecords = records.filter(
    (item) => item.crop.trim().toLowerCase() === normalizedCrop
  );

  const skippedMandis: SkippedMandiRecord[] = [];
  const warnings: string[] = [];

  const validCropRecords: MandiSampleRecord[] = [];
  for (const record of cropRecords) {
    if (!record.priceRecordValid) {
      skippedMandis.push({
        mandiId: record.id,
        mandiName: record.mandiName || "Unknown Mandi",
        reason: "Price record flagged invalid in dataset",
      });
      warnings.push(
        `Excluded ${record.mandiName || "a mandi"} because price_record_valid is not True.`
      );
      continue;
    }

    if (
      !record.mandiName.trim() ||
      !record.district.trim() ||
      !Number.isFinite(record.modalPricePerQuintal) ||
      record.modalPricePerQuintal <= 0
    ) {
      skippedMandis.push({
        mandiId: record.id,
        mandiName: record.mandiName || "Unknown Mandi",
        reason: "Missing mandi metadata or non-positive modal price",
      });
      warnings.push(
        `Excluded ${record.mandiName || "an entry"} because its modal price or market info is missing/invalid.`
      );
      continue;
    }

    validCropRecords.push(record);
  }

  if (validCropRecords.length === 0) {
    const unavailableReason = `No valid mandi price records were found for "${requestedCrop || "this crop"}" in the active NCR dataset snapshot (${DATASET_METADATA.fileName}).`;
    warnings.push(unavailableReason);
    return {
      results: [],
      recommended: null,
      highestModal: null,
      skippedMandis,
      warnings,
      varietyNotice: null,
      unavailableReason,
      explanationPoints: [
        unavailableReason,
        "MandiMind does not invent market prices or substitute unrelated commodities when no dataset match exists.",
      ],
      headlineInsight: `No matching mandi records available for ${requestedCrop || "this crop"}.`,
    };
  }

  // Step 2: Variety matching (filter to exact variety when present; warn on fallback)
  let matchedRecords = validCropRecords;
  let varietyNotice: string | null = null;
  let exactVarietyMatched = false;

  if (!isAnyVariety) {
    const exactMatches = validCropRecords.filter(
      (r) => (r.variety || "Other").trim().toLowerCase() === normalizedVariety
    );

    if (exactMatches.length > 0) {
      matchedRecords = exactMatches;
      exactVarietyMatched = true;
    } else {
      matchedRecords = validCropRecords;
      varietyNotice = `Exact variety "${requestedVariety}" is unavailable for ${requestedCrop} in this snapshot. Showing prices for different or unspecified ("Other") varieties — verify variety before selling.`;
      warnings.push(varietyNotice);
    }
  } else {
    const distinctVarieties = new Set(
      validCropRecords.map((r) => (r.variety || "Other").trim())
    );
    if (distinctVarieties.size > 1 || distinctVarieties.has("Other")) {
      varietyNotice = `Comparing all available ${requestedCrop} listings (${Array.from(
        distinctVarieties
      ).join(", ")}). Each mandi row shows its reported CSV variety.`;
    }
  }

  // Shared farmer-entered baseline / applicable costs converted consistently to total INR
  const farmerTransportTotal = toTotalCost(inputs.transportCost, inputs.transportCostMode, qty);
  const farmerHandlingTotal = toTotalCost(
    inputs.loadingUnloadingCost,
    inputs.loadingUnloadingCostMode,
    qty
  );
  const packagingCostTotal = toTotalCost(inputs.packagingCost, inputs.packagingCostMode, qty);
  const otherCostsTotal = toTotalCost(inputs.otherCosts, inputs.otherCostsMode, qty);

  // Identify highest displayed modal price among matched mandis for this crop
  const maxModalPrice = Math.max(...matchedRecords.map((r) => r.modalPricePerQuintal));

  const unranked: MandiComparisonResult[] = matchedRecords.map((mandi) => {
    const { expectedPricePerQuintal, adjustmentPercent } = calculateExpectedPricePerQuintal(
      mandi.modalPricePerQuintal,
      inputs.grade,
      inputs.gradeAdjustmentPercents ?? DEFAULT_GRADE_ADJUSTMENT_PERCENTS
    );

    const expectedSaleValue = roundCurrency(expectedPricePerQuintal * qty);

    const charges = resolveEstimatedMandiCharges(
      mandi,
      normalizedDistrict,
      inferredFarmerState
    );
    if (charges.hadMalformedCost) {
      warnings.push(
        `${mandi.mandiName} had a missing or negative mandi cost rate; defaulted to ₹0/qtl.`
      );
    }

    const mandiTransportTotal = roundCurrency(charges.mandiTransportPerQuintal * qty);
    const transportCostTotal = roundCurrency(farmerTransportTotal + mandiTransportTotal);

    const mandiHandlingTotal = roundCurrency(charges.mandiHandlingPerQuintal * qty);
    const handlingCostTotal = roundCurrency(farmerHandlingTotal + mandiHandlingTotal);

    const totalCosts = roundCurrency(
      transportCostTotal + handlingCostTotal + packagingCostTotal + otherCostsTotal
    );

    const estimatedNetReturn = roundCurrency(expectedSaleValue - totalCosts);
    const netReturnPerQuintal = qty > 0 ? roundCurrency(estimatedNetReturn / qty) : 0;

    const isLocalDistrictMatch =
      normalizedDistrict.length > 0 &&
      mandi.district.trim().toLowerCase() === normalizedDistrict;

    const freshness = evaluatePriceFreshness(mandi.date, referenceDate, maxPriceAgeDays);
    if (freshness.priceDateStatus === "missing") {
      warnings.push(`${mandi.mandiName} is missing a valid arrival_date.`);
    } else if (freshness.priceDateStatus === "outdated") {
      warnings.push(
        `${mandi.mandiName} uses an outdated price dated ${mandi.date} (${freshness.priceAgeDays} days before ${referenceDate}).`
      );
    }

    const recordVarietyNorm = (mandi.variety || "Other").trim().toLowerCase();
    let varietyMatchStatus: VarietyMatchStatus = "any";
    if (!isAnyVariety) {
      if (exactVarietyMatched) {
        varietyMatchStatus = "exact";
      } else {
        varietyMatchStatus = recordVarietyNorm === "other" ? "unspecified" : "different";
      }
    } else if (recordVarietyNorm === "other") {
      varietyMatchStatus = "unspecified";
    }

    return {
      mandi,
      isLocalDistrictMatch,
      varietyMatchStatus,
      modalPricePerQuintal: mandi.modalPricePerQuintal,
      gradeAdjustmentPercent: adjustmentPercent,
      expectedPricePerQuintal,
      expectedSaleValue,
      farmerTransportTotal,
      mandiTransportPerQuintal: charges.mandiTransportPerQuintal,
      mandiTransportTotal,
      transportCostTotal,
      farmerHandlingTotal,
      mandiHandlingPerQuintal: charges.mandiHandlingPerQuintal,
      mandiHandlingTotal,
      handlingCostTotal,
      packagingCostTotal,
      otherCostsTotal,
      totalCosts,
      estimatedNetReturn,
      netReturnPerQuintal,
      costAssumptionLabel: charges.costAssumptionLabel,
      rank: 0,
      isRecommended: false,
      isHighestModalPrice: mandi.modalPricePerQuintal === maxModalPrice,
      isOutdatedPrice: freshness.isOutdatedPrice,
      priceDateStatus: freshness.priceDateStatus,
      priceAgeDays: freshness.priceAgeDays,
      netReturnDeltaVsSecond: 0,
      netReturnDeltaVsHighestModal: 0,
    };
  });

  // Sort by estimated net return highest first (tie-break: lower total cost, then name)
  const sorted = [...unranked].sort((a, b) => {
    if (b.estimatedNetReturn !== a.estimatedNetReturn) {
      return b.estimatedNetReturn - a.estimatedNetReturn;
    }
    if (a.totalCosts !== b.totalCosts) {
      return a.totalCosts - b.totalCosts;
    }
    return a.mandi.mandiName.localeCompare(b.mandi.mandiName);
  });

  const secondBest = sorted[1] ?? sorted[0];
  const unrankedHighestModal =
    sorted.find((r) => r.isHighestModalPrice) ??
    [...sorted].sort((a, b) => b.modalPricePerQuintal - a.modalPricePerQuintal)[0];

  const rankedResults: MandiComparisonResult[] = sorted.map((item, idx) => ({
    ...item,
    rank: idx + 1,
    isRecommended: idx === 0,
    netReturnDeltaVsSecond: roundCurrency(item.estimatedNetReturn - secondBest.estimatedNetReturn),
    netReturnDeltaVsHighestModal: roundCurrency(
      item.estimatedNetReturn - unrankedHighestModal.estimatedNetReturn
    ),
  }));

  const top = rankedResults[0];
  const second = rankedResults[1];
  const highestModal =
    rankedResults.find((r) => r.mandi.id === unrankedHighestModal.mandi.id) ?? rankedResults[0];
  const topVsHighestModalDiff = roundCurrency(
    top.estimatedNetReturn - highestModal.estimatedNetReturn
  );
  const topVsSecondDiff = second ? roundCurrency(top.estimatedNetReturn - second.estimatedNetReturn) : 0;

  const explanationPoints: string[] = [];
  let headlineInsight = "";

  if (rankedResults.length === 1) {
    headlineInsight = `Only 1 matching mandi (${top.mandi.mandiName}, ${top.mandi.district}) was found for ${requestedCrop} — estimated net return is ${formatINR(
      top.estimatedNetReturn
    )}.`;
    explanationPoints.push(
      `${top.mandi.mandiName} (${top.mandi.variety}, ${top.mandi.csvGrade}) lists a modal price of ${formatINR(
        top.modalPricePerQuintal
      )}/qtl as of ${top.mandi.date}, yielding ${formatINR(top.estimatedNetReturn)} net after ${formatINR(
        top.totalCosts
      )} in total costs.`
    );
  } else if (highestModal.mandi.id !== top.mandi.id) {
    const stickerGap = roundCurrency(
      highestModal.expectedSaleValue - top.expectedSaleValue
    );
    const costSavings = roundCurrency(highestModal.totalCosts - top.totalCosts);

    headlineInsight = `${top.mandi.mandiName} ranks #1 with ${formatINR(
      top.estimatedNetReturn
    )} net return — beating ${highestModal.mandi.mandiName} (highest displayed price) by ${formatINR(
      topVsHighestModalDiff
    )}.`;

    explanationPoints.push(
      `Even though ${highestModal.mandi.mandiName} lists a higher modal price (${formatINR(
        highestModal.modalPricePerQuintal
      )}/qtl vs ${formatINR(top.modalPricePerQuintal)}/qtl) and ${formatINR(
        stickerGap
      )} higher gross sale value, estimated transport and handling charges add ${formatINR(
        costSavings
      )} more in total costs.`
    );
  } else {
    headlineInsight = `${top.mandi.mandiName} ranks #1 with ${formatINR(
      top.estimatedNetReturn
    )} estimated net return across ${qty} quintals.`;

    explanationPoints.push(
      `${top.mandi.mandiName} leads both in modal price (${formatINR(
        top.modalPricePerQuintal
      )}/qtl) and net return (${formatINR(top.estimatedNetReturn)}) after all transport, handling, packaging, and other costs.`
    );
  }

  if (second && top.mandi.id !== second.mandi.id) {
    explanationPoints.push(
      `Compared to #2 (${second.mandi.mandiName}), ${top.mandi.mandiName} leaves you with ${formatINR(
        topVsSecondDiff
      )} higher estimated net profit (${formatINR(top.netReturnPerQuintal)}/qtl vs ${formatINR(
        second.netReturnPerQuintal
      )}/qtl net).`
    );
  }

  if (top.isLocalDistrictMatch) {
    explanationPoints.push(
      `This mandi matches your entered district (${top.mandi.district}), using the same-district estimated route assumption (${formatINR(
        top.mandiTransportPerQuintal
      )}/qtl transport, ${formatINR(top.mandiHandlingPerQuintal)}/qtl handling — not GPS distance).`
    );
  }

  if (top.gradeAdjustmentPercent !== 0) {
    explanationPoints.push(
      `Your ${inputs.grade} selection applies the illustrative ${
        top.gradeAdjustmentPercent > 0 ? "+" : ""
      }${top.gradeAdjustmentPercent}% grade rule, setting expected price at ${formatINR(
        top.expectedPricePerQuintal
      )}/qtl from the ${formatINR(top.modalPricePerQuintal)}/qtl CSV modal price.`
    );
  }

  if (top.isOutdatedPrice) {
    explanationPoints.push(
      top.priceDateStatus === "missing"
        ? `Note: ${top.mandi.mandiName} is missing an arrival_date in the dataset.`
        : `Note: ${top.mandi.mandiName} uses an older snapshot price dated ${top.mandi.date}.`
    );
  }

  return {
    results: rankedResults,
    recommended: top,
    highestModal,
    skippedMandis,
    warnings,
    varietyNotice,
    unavailableReason: null,
    explanationPoints,
    headlineInsight,
  };
}
