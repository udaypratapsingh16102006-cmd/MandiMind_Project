import fs from "node:fs";
import path from "node:path";
import type { DatasetInfo } from "@/types/mandi";
import { parseMandiCsv, type ParsedCsvDataset } from "./csvParser";

const DATASETS_DIR = path.join(process.cwd(), "src", "data", "datasets");

export const DATASET_FILES = {
  ncr: "mandimind_ncr_region_leads.csv",
  up: "mandimind_uttar_pradesh_prices.csv",
  all_india: "mandimind_mandi_prices_cleaned_all_india.csv",
} as const;

let cachedNcrDataset: ParsedCsvDataset | null = null;

/**
 * Loads and parses the active regional CSV snapshot (NCR Region Leads).
 * Future expansion datasets (UP, All India) remain stored in src/data/datasets/.
 */
export function loadNcrRegionalDataset(): ParsedCsvDataset {
  if (cachedNcrDataset) {
    return cachedNcrDataset;
  }

  const filePath = path.join(DATASETS_DIR, DATASET_FILES.ncr);
  const csvText = fs.readFileSync(filePath, "utf-8");
  cachedNcrDataset = parseMandiCsv(csvText);
  return cachedNcrDataset;
}

export function getDatasetCatalog(): DatasetInfo[] {
  const ncr = loadNcrRegionalDataset();
  return [
    {
      id: "ncr",
      label: "NCR Region Leads (Active)",
      fileName: DATASET_FILES.ncr,
      sourceLabel: "AGMARKNET / Government Open Data Snapshot (NCR Region)",
      snapshotDate: ncr.snapshotDate || "2026-12-16",
      recordCount: ncr.validRecords.length,
      isActive: true,
      disclaimer:
        "Dated snapshot from AGMARKNET / Government Open Data — not live or real-time prices. Mandi transport & handling charges are estimated assumptions (CSV lacks route coordinates).",
    },
    {
      id: "up",
      label: "Uttar Pradesh Snapshot (Expansion Ready)",
      fileName: DATASET_FILES.up,
      sourceLabel: "AGMARKNET / Government Open Data Snapshot (Uttar Pradesh)",
      snapshotDate: ncr.snapshotDate || "2026-12-16",
      recordCount: 308,
      isActive: false,
      disclaimer: "Stored for regional expansion beyond NCR.",
    },
    {
      id: "all_india",
      label: "All India Snapshot (Expansion Ready)",
      fileName: DATASET_FILES.all_india,
      sourceLabel: "AGMARKNET / Government Open Data Snapshot (All India)",
      snapshotDate: ncr.snapshotDate || "2026-12-16",
      recordCount: 17779,
      isActive: false,
      disclaimer: "Stored for national expansion.",
    },
  ];
}
