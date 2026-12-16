import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { DEFAULT_GRADE_ADJUSTMENT_PERCENTS } from "../data/mandiSampleData";
import type { FarmerInputs, MandiSampleRecord } from "../types/mandi";
import { compareMandis, validateFarmerInputs } from "./calculator";
import { parseMandiCsv } from "./csvParser";

const DATASETS_DIR = path.join(process.cwd(), "src", "data", "datasets");
const ncrCsvText = fs.readFileSync(
  path.join(DATASETS_DIR, "mandimind_ncr_region_leads.csv"),
  "utf-8"
);
const ncrDataset = parseMandiCsv(ncrCsvText);

function makeInputs(overrides: Partial<FarmerInputs> = {}): FarmerInputs {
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
    ...overrides,
  };
}

test("CSV Loader: Parses NCR (38), UP (308), and All-India (17,779) CSV snapshots cleanly", () => {
  assert.equal(ncrDataset.validRecords.length, 38);
  assert.equal(ncrDataset.skippedRowsCount, 0);
  assert.equal(ncrDataset.snapshotDate, "2026-12-16");

  const upCsvText = fs.readFileSync(
    path.join(DATASETS_DIR, "mandimind_uttar_pradesh_prices.csv"),
    "utf-8"
  );
  const upDataset = parseMandiCsv(upCsvText);
  assert.equal(upDataset.validRecords.length, 308);
  // Quoted commodity with commas ("Sesamum(Sesame,Gingelly,Til)") parses intact
  assert.ok(upDataset.commodities.includes("Sesamum(Sesame,Gingelly,Til)"));

  const allIndiaText = fs.readFileSync(
    path.join(DATASETS_DIR, "mandimind_mandi_prices_cleaned_all_india.csv"),
    "utf-8"
  );
  const allIndiaDataset = parseMandiCsv(allIndiaText);
  assert.equal(allIndiaDataset.validRecords.length, 17779);
});

test("Scenario 1 & 7: Crop with multiple matching mandis (Potato) where higher modal price yields lower net return", () => {
  const inputs = makeInputs({ crop: "Potato", quantityQuintals: 50, district: "Agra" });
  const summary = compareMandis(inputs, ncrDataset.validRecords, {
    referenceDate: ncrDataset.snapshotDate,
  });

  assert.equal(summary.results.length, 9);
  assert.equal(summary.unavailableReason, null);

  // Khairagarh APMC (Agra, ₹650/qtl) beats Mathura APMC (Mathura, ₹700/qtl highest modal price)
  assert.equal(summary.recommended?.mandi.mandiName, "Khairagarh APMC");
  assert.equal(summary.highestModal?.mandi.mandiName, "Mathura APMC");

  const khairagarh = summary.results[0];
  // Gross: 650 * 50 = 32,500; Transport: (20+55)*50 = 3,750; Handling: (15+30)*50 = 2,250; Pkg+Other: 1,700 -> Net: 24,800
  assert.equal(khairagarh.expectedSaleValue, 32500);
  assert.equal(khairagarh.transportCostTotal, 3750);
  assert.equal(khairagarh.handlingCostTotal, 2250);
  assert.equal(khairagarh.estimatedNetReturn, 24800);

  const mathura = summary.results.find((r) => r.mandi.mandiName === "Mathura APMC")!;
  // Gross: 700 * 50 = 35,000; Transport: (20+140)*50 = 8,000; Handling: (15+45)*50 = 3,000; Pkg+Other: 1,700 -> Net: 22,300
  assert.equal(mathura.expectedSaleValue, 35000);
  assert.equal(mathura.transportCostTotal, 8000);
  assert.equal(mathura.handlingCostTotal, 3000);
  assert.equal(mathura.estimatedNetReturn, 22300);
  assert.ok(khairagarh.estimatedNetReturn > mathura.estimatedNetReturn);
});

test("Scenario 2: Crop with only one matching mandi in NCR snapshot (Wheat)", () => {
  const inputs = makeInputs({ crop: "Wheat", quantityQuintals: 40, district: "Aligarh" });
  const summary = compareMandis(inputs, ncrDataset.validRecords, {
    referenceDate: ncrDataset.snapshotDate,
  });

  assert.equal(summary.results.length, 1);
  assert.equal(summary.recommended?.mandi.mandiName, "Khair APMC");
  assert.equal(summary.recommended?.mandi.district, "Aligarh");
  assert.equal(summary.recommended?.modalPricePerQuintal, 2750);
  // Gross: 2750 * 40 = 110,000; Transport: (20+55)*40 = 3,000; Handling: (15+30)*40 = 1,800; Pkg+Other: 1,700 -> Net: 103,500
  assert.equal(summary.recommended?.estimatedNetReturn, 103500);
  assert.ok(summary.headlineInsight.includes("Only 1 matching mandi"));
});

test("Scenario 3: Crop unavailable in NCR dataset returns clear message without inventing prices or substituting crops", () => {
  const inputs = makeInputs({ crop: "Paddy(Common)", quantityQuintals: 50, district: "Agra" });
  const errors = validateFarmerInputs(inputs);
  assert.equal(Object.keys(errors).length, 0);

  const summary = compareMandis(inputs, ncrDataset.validRecords, {
    referenceDate: ncrDataset.snapshotDate,
  });

  assert.equal(summary.results.length, 0);
  assert.equal(summary.recommended, null);
  assert.equal(summary.highestModal, null);
  assert.ok(summary.unavailableReason?.includes("Paddy(Common)"));
  assert.ok(summary.warnings.length > 0);
});

test("Scenario 4: Different quantities for the same crop (Potato 50 qtl vs 100 qtl, plus Tomato 25 qtl vs 100 qtl)", () => {
  const potato50 = compareMandis(
    makeInputs({ crop: "Potato", quantityQuintals: 50, district: "Agra" }),
    ncrDataset.validRecords
  );
  const potato100 = compareMandis(
    makeInputs({ crop: "Potato", quantityQuintals: 100, district: "Agra" }),
    ncrDataset.validRecords
  );

  assert.equal(potato50.recommended?.mandi.mandiName, "Khairagarh APMC");
  assert.equal(potato100.recommended?.mandi.mandiName, "Khairagarh APMC");
  // 50 qtl: Gross 650*50=32,500; Transport (20+55)*50=3,750; Handling (15+30)*50=2,250; Pkg+Other 1,700 -> Net 24,800
  assert.equal(potato50.recommended?.expectedSaleValue, 32500);
  assert.equal(potato50.recommended?.totalCosts, 7700);
  assert.equal(potato50.recommended?.estimatedNetReturn, 24800);
  // 100 qtl: Gross 650*100=65,000; Transport (20+55)*100=7,500; Handling (15+30)*100=4,500; Pkg+Other 1,700 -> Net 51,300
  assert.equal(potato100.recommended?.expectedSaleValue, 65000);
  assert.equal(potato100.recommended?.totalCosts, 13700);
  assert.equal(potato100.recommended?.estimatedNetReturn, 51300);

  const smallInputs = makeInputs({
    crop: "Tomato",
    quantityQuintals: 25,
    district: "Agra",
    transportCost: 1000,
    transportCostMode: "total",
    loadingUnloadingCost: 10,
    loadingUnloadingCostMode: "per_quintal",
    packagingCost: 500,
    packagingCostMode: "total",
    otherCosts: 0,
    otherCostsMode: "total",
  });
  const largeInputs = makeInputs({ ...smallInputs, quantityQuintals: 100 });

  const small = compareMandis(smallInputs, ncrDataset.validRecords).recommended!;
  const large = compareMandis(largeInputs, ncrDataset.validRecords).recommended!;

  assert.equal(small.mandi.mandiName, "Fatehpur Sikri APMC");
  assert.equal(large.mandi.mandiName, "Fatehpur Sikri APMC");
  assert.equal(small.expectedSaleValue, 1700 * 25);
  assert.equal(large.expectedSaleValue, 1700 * 100);
  // Total-mode farmer costs remain fixed; per-quintal costs scale 4x
  assert.equal(small.farmerTransportTotal, 1000);
  assert.equal(large.farmerTransportTotal, 1000);
  assert.equal(large.mandiTransportTotal, small.mandiTransportTotal * 4);
  assert.equal(large.farmerHandlingTotal, small.farmerHandlingTotal * 4);
});

test("Scenario 5: Exact variety match vs variety mismatch fallback communication", () => {
  // Exact match: Potato + Desi -> Khairagarh APMC
  const exactSummary = compareMandis(
    makeInputs({ crop: "Potato", variety: "Desi", district: "Agra" }),
    ncrDataset.validRecords
  );
  assert.equal(exactSummary.results.length, 1);
  assert.equal(exactSummary.results[0].mandi.mandiName, "Khairagarh APMC");
  assert.equal(exactSummary.results[0].varietyMatchStatus, "exact");
  assert.equal(exactSummary.varietyNotice, null);

  // Variety mismatch: Potato + Kufri Jyoti (not in NCR) -> falls back to Potato mandis & communicates clearly
  const mismatchSummary = compareMandis(
    makeInputs({ crop: "Potato", variety: "Kufri Jyoti", district: "Agra" }),
    ncrDataset.validRecords
  );
  assert.equal(mismatchSummary.results.length, 9);
  assert.ok(mismatchSummary.varietyNotice?.includes("Kufri Jyoti"));
  assert.ok(mismatchSummary.varietyNotice?.includes("different or unspecified"));
  assert.ok(
    mismatchSummary.results.every(
      (r) => r.varietyMatchStatus === "different" || r.varietyMatchStatus === "unspecified"
    )
  );
  // Still never includes unrelated commodities
  assert.ok(mismatchSummary.results.every((r) => r.mandi.crop === "Potato"));
});

test("Scenario 6: Missing, invalid (price_record_valid=False), and outdated CSV price records handled safely", () => {
  const dirtyCsv = [
    "state,district,market,commodity,variety,grade,arrival_date,min_price,max_price,modal_price,price_record_valid",
    "Uttar Pradesh,Agra,Valid Current Mandi,Potato,Other,FAQ,2026-12-16,600.0,700.0,650.0,True",
    "Uttar Pradesh,Agra,Outdated Mandi,Potato,Other,FAQ,2026-11-20,650.0,750.0,700.0,True",
    "Uttar Pradesh,Agra,Invalid Flag Mandi,Potato,Other,FAQ,2026-12-16,900.0,900.0,900.0,False",
    "Uttar Pradesh,Agra,Missing Price Mandi,Potato,Other,FAQ,2026-12-16,,,NaN,True",
  ].join("\n");

  const parsed = parseMandiCsv(dirtyCsv);
  assert.equal(parsed.records.length, 4);
  assert.equal(parsed.validRecords.length, 2);
  assert.equal(parsed.skippedRowsCount, 2);

  // Pass all parsed records into compareMandis to verify runtime filtering too
  const summary = compareMandis(
    makeInputs({ crop: "Potato", district: "Agra" }),
    parsed.records as MandiSampleRecord[],
    { referenceDate: "2026-12-16", maxPriceAgeDays: 7 }
  );

  assert.equal(summary.results.length, 2);
  assert.equal(summary.skippedMandis.length, 2);

  const outdated = summary.results.find((r) => r.mandi.mandiName === "Outdated Mandi")!;
  assert.equal(outdated.isOutdatedPrice, true);
  assert.equal(outdated.priceDateStatus, "outdated");
  assert.equal(outdated.priceAgeDays, 26);
  assert.ok(summary.warnings.some((w) => w.includes("outdated price dated 2026-11-20")));
});
