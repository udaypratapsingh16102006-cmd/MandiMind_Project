import type { MandiSampleRecord } from "../types/mandi";

export interface ParsedCsvDataset {
  records: MandiSampleRecord[];
  validRecords: MandiSampleRecord[];
  skippedRowsCount: number;
  snapshotDate: string;
  commodities: string[];
  districts: string[];
  varietiesByCrop: Record<string, string[]>;
}

/**
 * RFC-4180 compliant single-line CSV parser supporting double-quoted fields with commas and escaped quotes.
 */
export function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }

  cells.push(current.trim());
  return cells;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function parsePrice(raw: string | undefined): number {
  if (!raw || raw.trim() === "") return Number.NaN;
  const parsed = Number(raw.trim());
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

/**
 * Parses an AGMARKNET / Government Open Data cleaned CSV snapshot into typed MandiSampleRecord entries.
 * Columns expected:
 * state,district,market,commodity,variety,grade,arrival_date,min_price,max_price,modal_price,price_record_valid
 */
export function parseMandiCsv(csvText: string): ParsedCsvDataset {
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0);

  if (lines.length === 0) {
    return {
      records: [],
      validRecords: [],
      skippedRowsCount: 0,
      snapshotDate: "",
      commodities: [],
      districts: [],
      varietiesByCrop: {},
    };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const colIndex = (name: string): number => headers.indexOf(name);

  const idxState = colIndex("state");
  const idxDistrict = colIndex("district");
  const idxMarket = colIndex("market");
  const idxCommodity = colIndex("commodity");
  const idxVariety = colIndex("variety");
  const idxGrade = colIndex("grade");
  const idxDate = colIndex("arrival_date");
  const idxMin = colIndex("min_price");
  const idxMax = colIndex("max_price");
  const idxModal = colIndex("modal_price");
  const idxValid = colIndex("price_record_valid");

  const records: MandiSampleRecord[] = [];
  const validRecords: MandiSampleRecord[] = [];
  const commoditySet = new Set<string>();
  const districtSet = new Set<string>();
  const varietySets: Record<string, Set<string>> = {};
  const dateCounts: Record<string, number> = {};
  let skippedRowsCount = 0;

  for (let rowIdx = 1; rowIdx < lines.length; rowIdx += 1) {
    const cells = parseCsvLine(lines[rowIdx]);
    if (cells.length < 10) {
      skippedRowsCount += 1;
      continue;
    }

    const state = (idxState >= 0 ? cells[idxState] : "") ?? "";
    const district = (idxDistrict >= 0 ? cells[idxDistrict] : "") ?? "";
    const market = (idxMarket >= 0 ? cells[idxMarket] : "") ?? "";
    const commodity = (idxCommodity >= 0 ? cells[idxCommodity] : "") ?? "";
    const variety = ((idxVariety >= 0 ? cells[idxVariety] : "") || "Other").trim();
    const csvGrade = ((idxGrade >= 0 ? cells[idxGrade] : "") || "FAQ").trim();
    const arrivalDate = (idxDate >= 0 ? cells[idxDate] : "") ?? "";

    const minPrice = parsePrice(idxMin >= 0 ? cells[idxMin] : undefined);
    const maxPrice = parsePrice(idxMax >= 0 ? cells[idxMax] : undefined);
    const modalPrice = parsePrice(idxModal >= 0 ? cells[idxModal] : undefined);
    const rawValidFlag = (idxValid >= 0 ? cells[idxValid] : "True") ?? "True";

    const isFlaggedValid = rawValidFlag.trim().toLowerCase() === "true";
    const hasCoreFields =
      market.length > 0 && commodity.length > 0 && district.length > 0 && state.length > 0;
    const hasValidPrice = Number.isFinite(modalPrice) && modalPrice > 0;
    const priceRecordValid = isFlaggedValid && hasCoreFields && hasValidPrice;

    const record: MandiSampleRecord = {
      id: `${slugify(commodity)}-${slugify(market)}-${slugify(variety)}-${rowIdx}`,
      mandiName: market,
      district,
      state,
      crop: commodity,
      variety,
      csvGrade,
      minPricePerQuintal: Number.isFinite(minPrice) && minPrice > 0 ? minPrice : modalPrice,
      maxPricePerQuintal: Number.isFinite(maxPrice) && maxPrice > 0 ? maxPrice : modalPrice,
      modalPricePerQuintal: modalPrice,
      date: arrivalDate,
      priceRecordValid,
      priceSource: "agmarknet_csv_snapshot",
      marketType: `${csvGrade} • ${variety}`,
    };

    records.push(record);

    if (priceRecordValid) {
      validRecords.push(record);
      commoditySet.add(commodity);
      districtSet.add(district);
      if (!varietySets[commodity]) {
        varietySets[commodity] = new Set<string>();
      }
      varietySets[commodity].add(variety);
      if (arrivalDate) {
        dateCounts[arrivalDate] = (dateCounts[arrivalDate] ?? 0) + 1;
      }
    } else {
      skippedRowsCount += 1;
    }
  }

  const latestDate =
    Object.keys(dateCounts).sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? "";

  const varietiesByCrop: Record<string, string[]> = {};
  for (const [crop, set] of Object.entries(varietySets)) {
    varietiesByCrop[crop] = Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  return {
    records,
    validRecords,
    skippedRowsCount,
    snapshotDate: latestDate,
    commodities: Array.from(commoditySet).sort((a, b) => a.localeCompare(b)),
    districts: Array.from(districtSet).sort((a, b) => a.localeCompare(b)),
    varietiesByCrop,
  };
}
