"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  Award,
  Calendar,
  CheckCircle2,
  Database,
  Edit3,
  Info,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { CORE_CROPS, CROP_GRADES, DATASET_METADATA } from "@/data/mandiSampleData";
import { compareMandis, formatINR, validateFarmerInputs } from "@/lib/calculator";
import {
  clearSavedFarmerInputs,
  getDefaultFarmerInputs,
  getStorageVersionServerSnapshot,
  getStorageVersionSnapshot,
  loadSavedFarmerInputs,
  saveFarmerInputs,
  subscribeStorageVersion,
} from "@/lib/storage";
import type {
  CropGrade,
  CropType,
  DatasetInfo,
  FarmerInputs,
  MandiSampleRecord,
} from "@/types/mandi";
import { NetReturnCharts } from "./NetReturnCharts";

interface ResultsDashboardProps {
  records: MandiSampleRecord[];
  commodities: string[];
  varietiesByCrop: Record<string, string[]>;
  snapshotDate: string;
  datasetCatalog: DatasetInfo[];
}

export function ResultsDashboard(props: ResultsDashboardProps) {
  const storageVersion = useSyncExternalStore(
    subscribeStorageVersion,
    getStorageVersionSnapshot,
    getStorageVersionServerSnapshot
  );

  if (storageVersion === -1) {
    return (
      <div className="flex min-h-[360px] items-center justify-center rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center gap-2.5 text-sm font-medium text-emerald-900">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading mandi comparison...
        </div>
      </div>
    );
  }

  return <ResultsDashboardClient key={storageVersion} {...props} />;
}

function ResultsDashboardClient({
  records,
  commodities,
  varietiesByCrop,
  snapshotDate,
  datasetCatalog,
}: ResultsDashboardProps) {
  const [inputs, setInputs] = useState<FarmerInputs>(
    () => loadSavedFarmerInputs() ?? getDefaultFarmerInputs()
  );
  const [quickQuantity, setQuickQuantity] = useState<string>(() =>
    String((loadSavedFarmerInputs() ?? getDefaultFarmerInputs()).quantityQuintals)
  );
  const [quickCrop, setQuickCrop] = useState<CropType>(
    () => (loadSavedFarmerInputs() ?? getDefaultFarmerInputs()).crop
  );
  const [quickVariety, setQuickVariety] = useState<string>(
    () => (loadSavedFarmerInputs() ?? getDefaultFarmerInputs()).variety || "Any"
  );
  const [quickGrade, setQuickGrade] = useState<CropGrade>(
    () => (loadSavedFarmerInputs() ?? getDefaultFarmerInputs()).grade
  );
  const [quickError, setQuickError] = useState<string | null>(null);
  const [isRecalculating, setIsRecalculating] = useState(false);

  const summary = useMemo(
    () =>
      compareMandis(inputs, records, {
        referenceDate: snapshotDate || DATASET_METADATA.lastUpdated,
      }),
    [inputs, records, snapshotDate]
  );

  const extraCommodities = useMemo(
    () => commodities.filter((c) => !CORE_CROPS.includes(c)),
    [commodities]
  );

  const quickCropVarieties = useMemo(() => {
    const matchKey = Object.keys(varietiesByCrop).find(
      (k) => k.toLowerCase() === quickCrop.trim().toLowerCase()
    );
    return matchKey ? varietiesByCrop[matchKey] : [];
  }, [varietiesByCrop, quickCrop]);

  const handleRecalculate = () => {
    const parsedQty = quickQuantity.trim() === "" ? NaN : Number(quickQuantity);
    const candidate: FarmerInputs = {
      ...inputs,
      crop: quickCrop,
      variety: quickVariety.trim() || "Any",
      grade: quickGrade,
      quantityQuintals: parsedQty,
    };

    const validation = validateFarmerInputs(candidate);
    if (validation.quantityQuintals) {
      setQuickError(validation.quantityQuintals);
      return;
    }

    setQuickError(null);
    setIsRecalculating(true);
    setTimeout(() => {
      setInputs(candidate);
      saveFarmerInputs(candidate);
      setIsRecalculating(false);
    }, 350);
  };

  const handleReset = () => {
    setIsRecalculating(true);
    setTimeout(() => {
      clearSavedFarmerInputs();
      const defaults = getDefaultFarmerInputs();
      setInputs(defaults);
      setQuickCrop(defaults.crop);
      setQuickVariety(defaults.variety || "Any");
      setQuickGrade(defaults.grade);
      setQuickQuantity(String(defaults.quantityQuintals));
      setQuickError(null);
      setIsRecalculating(false);
    }, 250);
  };

  const top = summary.recommended;
  const highestModal = summary.highestModal;

  return (
    <div className="space-y-7">
      {/* Header & Quick Actions */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            Step 2 of 2 • Net Return Comparison Dashboard
          </span>
          <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Mandi Comparison Results for {inputs.crop}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Comparing {summary.results.length}{" "}
            {summary.results.length === 1 ? "matching NCR mandi" : "matching NCR mandis"} for{" "}
            <span className="font-semibold text-slate-900 tabular-nums">
              {inputs.quantityQuintals} quintals
            </span>{" "}
            ({inputs.variety || "Any"} variety, {inputs.grade}) from{" "}
            <span className="font-semibold text-slate-900">{inputs.district}</span> • Snapshot:{" "}
            <span className="font-medium text-slate-800">{snapshotDate}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/input"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Edit3 className="h-4 w-4" />
            Edit Inputs
          </Link>
          <button
            type="button"
            onClick={handleReset}
            disabled={isRecalculating}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>
          <button
            type="button"
            onClick={handleRecalculate}
            disabled={isRecalculating}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800 disabled:opacity-75"
          >
            {isRecalculating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Recalculating...
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4" />
                Recalculate
              </>
            )}
          </button>
        </div>
      </div>

      {/* Quick Scenario Adjuster Bar */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="quickCrop" className="block text-xs font-semibold text-slate-700">
                Crop
              </label>
              <select
                id="quickCrop"
                value={quickCrop}
                onChange={(e) => {
                  setQuickCrop(e.target.value);
                  setQuickVariety("Any");
                }}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-emerald-700"
              >
                <optgroup label="Primary Crops">
                  {CORE_CROPS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Other NCR Commodities">
                  {extraCommodities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Unavailable in NCR Snapshot">
                  <option value="Paddy(Common)">Paddy(Common)</option>
                  <option value="Soyabean">Soyabean</option>
                </optgroup>
              </select>
            </div>

            <div>
              <label htmlFor="quickVariety" className="block text-xs font-semibold text-slate-700">
                Variety
              </label>
              <select
                id="quickVariety"
                value={quickVariety}
                onChange={(e) => setQuickVariety(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-emerald-700"
              >
                <option value="Any">Any available variety</option>
                {quickCropVarieties.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
                <option value="Unlisted Demo Variety">Unlisted Variety (Mismatch test)</option>
              </select>
            </div>

            <div>
              <label htmlFor="quickQty" className="block text-xs font-semibold text-slate-700">
                Quantity (Quintals)
              </label>
              <input
                id="quickQty"
                type="number"
                min="0.1"
                step="any"
                value={quickQuantity}
                onChange={(e) => setQuickQuantity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 tabular-nums outline-none focus:border-emerald-700"
              />
            </div>

            <div>
              <label htmlFor="quickGrade" className="block text-xs font-semibold text-slate-700">
                Crop Quality Grade
              </label>
              <select
                id="quickGrade"
                value={quickGrade}
                onChange={(e) => setQuickGrade(e.target.value as CropGrade)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-emerald-700"
              >
                {CROP_GRADES.map((g) => (
                  <option key={g} value={g}>
                    {g} ({inputs.gradeAdjustmentPercents[g] > 0 ? "+" : ""}
                    {inputs.gradeAdjustmentPercents[g]}%)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRecalculate}
            disabled={isRecalculating}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-800 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-950 transition-colors hover:bg-emerald-100 disabled:opacity-60"
          >
            {isRecalculating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Apply &amp; Recalculate
          </button>
        </div>

        {quickError && (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-red-600">
            <AlertCircle className="h-3.5 w-3.5" />
            {quickError}
          </p>
        )}
      </div>

      {/* Variety Match / Mismatch Notice */}
      {summary.varietyNotice && !summary.unavailableReason && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p className="leading-relaxed">
            <span className="font-semibold">Variety Matching Note:</span> {summary.varietyNotice}
          </p>
        </div>
      )}

      {/* Unavailable Crop Empty State */}
      {!top || !highestModal ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-8 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-amber-700" />
          <h2 className="mt-3 text-lg font-bold text-slate-950">{summary.headlineInsight}</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
            {summary.unavailableReason || summary.warnings[0]}
          </p>
          <p className="mx-auto mt-2 max-w-xl text-xs text-slate-500">
            MandiMind does not invent prices or substitute unrelated commodities. Choose a commodity
            available in the NCR snapshot ({commodities.slice(0, 6).join(", ")}, etc.) or reset
            to defaults.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              href="/input"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Edit3 className="h-4 w-4" />
              Edit Inputs
            </Link>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-900 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <RotateCcw className="h-4 w-4" />
              Reset to Potato (NCR)
            </button>
          </div>
        </div>
      ) : (
        <div
          className={`space-y-7 transition-opacity ${
            isRecalculating ? "opacity-50" : "opacity-100"
          }`}
        >
          {/* Best Estimated Option + Why #1 Ranks First */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Highlighted Winner Card */}
            <div className="rounded-2xl border-2 border-emerald-800 bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-800 p-6 text-white shadow-md lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-semibold text-emerald-100 border border-emerald-400/30">
                  <Award className="h-3.5 w-3.5 text-emerald-300" />
                  Best Estimated Option • Rank #1
                </span>
                {top.isLocalDistrictMatch && (
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-50">
                    Same District
                  </span>
                )}
              </div>

              <h2 className="mt-4 text-2xl font-bold tracking-tight">{top.mandi.mandiName}</h2>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-emerald-200">
                <MapPin className="h-4 w-4 shrink-0" />
                {top.mandi.district}, {top.mandi.state} • {top.mandi.variety} ({top.mandi.csvGrade})
              </p>

              <div className="mt-5 rounded-xl bg-white/10 p-4 backdrop-blur-xs">
                <p className="text-xs font-medium uppercase tracking-wider text-emerald-200">
                  Estimated Net Return
                </p>
                <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">
                  {formatINR(top.estimatedNetReturn)}
                </p>
                <p className="mt-1 text-xs text-emerald-100 tabular-nums">
                  {formatINR(top.netReturnPerQuintal)}/qtl net across {inputs.quantityQuintals}{" "}
                  quintals • Price date: {top.mandi.date}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3 border-t border-white/15 pt-4 text-xs tabular-nums">
                <div>
                  <p className="text-emerald-200">Modal Price</p>
                  <p className="mt-0.5 text-sm font-bold">
                    {formatINR(top.modalPricePerQuintal)}/qtl
                  </p>
                </div>
                <div>
                  <p className="text-emerald-200">Sale Value</p>
                  <p className="mt-0.5 text-sm font-bold">{formatINR(top.expectedSaleValue)}</p>
                </div>
                <div>
                  <p className="text-emerald-200">Total Costs</p>
                  <p className="mt-0.5 text-sm font-bold text-emerald-100">
                    -{formatINR(top.totalCosts)}
                  </p>
                </div>
              </div>
            </div>

            {/* Why It Ranks First Explanation Card */}
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
              <div>
                <div className="flex items-center gap-2 text-emerald-900">
                  <Sparkles className="h-4 w-4" />
                  <h2 className="text-base font-bold text-slate-950">
                    Why {top.mandi.mandiName} Ranks #1
                  </h2>
                </div>

                <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-sm font-semibold text-emerald-950">
                  {summary.headlineInsight}
                </p>

                <ul className="mt-4 space-y-2.5">
                  {summary.explanationPoints.map((point, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Formula Transparency Strip */}
              <div className="mt-5 rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs text-slate-600">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800">
                    Formula: Net Return = Expected Sale Value − (Transport + Handling + Packaging +
                    Other)
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-800 font-medium tabular-nums">
                    <TrendingUp className="h-3.5 w-3.5" />
                    {highestModal.mandi.id !== top.mandi.id
                      ? `+${formatINR(
                          top.estimatedNetReturn - highestModal.estimatedNetReturn
                        )} vs highest modal price`
                      : summary.results.length === 1
                      ? "Single matching mandi in NCR snapshot"
                      : "Leads both price & net return"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Charts: Net Return Bar Chart + Cost Breakdown Chart */}
          <NetReturnCharts results={summary.results} />

          {/* Detailed Comparison Table */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
              <h2 className="text-base font-bold text-slate-950">
                Full Mandi Comparison Table (Sorted by Estimated Net Return)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Modal prices, varieties, and dates are from the AGMARKNET NCR snapshot. Transport
                &amp; handling combine your farm-gate inputs with estimated route assumptions (no
                GPS distances).
              </p>
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-5 py-3.5">Rank &amp; Mandi</th>
                    <th className="px-4 py-3.5">District &amp; Variety</th>
                    <th className="px-4 py-3.5 text-right">Modal Price / qtl</th>
                    <th className="px-4 py-3.5 text-right">Gross Sale Value</th>
                    <th className="px-4 py-3.5 text-right">Transport (Est.)</th>
                    <th className="px-4 py-3.5 text-right">Handling (Est.)</th>
                    <th className="px-4 py-3.5 text-right">Pkg &amp; Other</th>
                    <th className="px-5 py-3.5 text-right">Est. Net Return</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {summary.results.map((r) => {
                    const pkgAndOther = r.packagingCostTotal + r.otherCostsTotal;
                    return (
                      <tr
                        key={r.mandi.id}
                        className={
                          r.isRecommended ? "bg-emerald-50/70 font-medium" : "hover:bg-slate-50/70"
                        }
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-start gap-2.5">
                            <span
                              className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                r.isRecommended
                                  ? "bg-emerald-900 text-white"
                                  : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {r.rank}
                            </span>
                            <div>
                              <p className="font-bold text-slate-950">{r.mandi.mandiName}</p>
                              <div className="mt-1 flex flex-wrap gap-1">
                                {r.isRecommended && (
                                  <span className="rounded bg-emerald-900 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                    Recommended
                                  </span>
                                )}
                                {r.isHighestModalPrice && (
                                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                                    Highest Modal Price
                                  </span>
                                )}
                                {r.isLocalDistrictMatch && (
                                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-900">
                                    Same District
                                  </span>
                                )}
                                {r.isOutdatedPrice && (
                                  <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-900">
                                    Outdated Price
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-slate-700">
                          <div>{r.mandi.district}</div>
                          <div className="text-xs text-slate-500">
                            {r.mandi.variety} ({r.mandi.csvGrade}) • {r.mandi.date}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-right">
                          <div className="font-semibold text-slate-900">
                            {formatINR(r.modalPricePerQuintal)}
                          </div>
                          {r.gradeAdjustmentPercent !== 0 && (
                            <div className="text-[11px] text-slate-500">
                              Adj ({inputs.grade}): {formatINR(r.expectedPricePerQuintal)}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-4 text-right font-semibold text-slate-900">
                          {formatINR(r.expectedSaleValue)}
                        </td>
                        <td className="px-4 py-4 text-right">
                          <div className="text-slate-800">{formatINR(r.transportCostTotal)}</div>
                          <div className="text-[11px] text-slate-500">
                            {formatINR(r.farmerTransportTotal)} + {formatINR(r.mandiTransportTotal)}{" "}
                            est.
                          </div>
                        </td>
                        <td className="px-4 py-4 text-right">
                          <div className="text-slate-800">{formatINR(r.handlingCostTotal)}</div>
                          <div className="text-[11px] text-slate-500">
                            {formatINR(r.farmerHandlingTotal)} + {formatINR(r.mandiHandlingTotal)}{" "}
                            est.
                          </div>
                        </td>
                        <td className="px-4 py-4 text-right">
                          <div className="text-slate-800">{formatINR(pkgAndOther)}</div>
                          <div className="text-[11px] text-slate-500">
                            {formatINR(r.packagingCostTotal)} + {formatINR(r.otherCostsTotal)}
                          </div>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div
                            className={`text-base font-bold ${
                              r.isRecommended ? "text-emerald-950" : "text-slate-900"
                            }`}
                          >
                            {formatINR(r.estimatedNetReturn)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {formatINR(r.netReturnPerQuintal)}/qtl net
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile / Tablet Card View */}
            <div className="divide-y divide-slate-200 lg:hidden">
              {summary.results.map((r) => (
                <div
                  key={r.mandi.id}
                  className={`p-4 sm:p-5 ${r.isRecommended ? "bg-emerald-50/70" : "bg-white"}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          r.isRecommended
                            ? "bg-emerald-900 text-white"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {r.rank}
                      </span>
                      <div>
                        <h3 className="font-bold text-slate-950">{r.mandi.mandiName}</h3>
                        <p className="text-xs text-slate-500">
                          {r.mandi.district}, {r.mandi.state} • {r.mandi.variety} (
                          {r.mandi.csvGrade}) • {r.mandi.date}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {r.isRecommended && (
                            <span className="rounded bg-emerald-900 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              Recommended
                            </span>
                          )}
                          {r.isHighestModalPrice && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                              Highest Modal Price
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="text-[11px] font-medium text-slate-500">Est. Net Return</p>
                      <p className="text-lg font-bold text-emerald-950">
                        {formatINR(r.estimatedNetReturn)}
                      </p>
                    </div>
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-slate-200/70 pt-3 text-xs tabular-nums">
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Modal/qtl:</dt>
                      <dd className="font-semibold text-slate-900">
                        {formatINR(r.modalPricePerQuintal)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Sale Value:</dt>
                      <dd className="font-semibold text-slate-900">
                        {formatINR(r.expectedSaleValue)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Transport (est.):</dt>
                      <dd className="text-slate-800">{formatINR(r.transportCostTotal)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Handling (est.):</dt>
                      <dd className="text-slate-800">{formatINR(r.handlingCostTotal)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Packaging:</dt>
                      <dd className="text-slate-800">{formatINR(r.packagingCostTotal)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Other Costs:</dt>
                      <dd className="text-slate-800">{formatINR(r.otherCostsTotal)}</dd>
                    </div>
                  </dl>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Data Source, Date & Transparency Disclosures */}
      <section className="rounded-2xl border border-emerald-900/15 bg-emerald-50/40 p-5 text-xs text-slate-700">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-start gap-2.5">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800" />
            <div>
              <p className="font-bold text-slate-900">
                Data Source: AGMARKNET / Government Open Data Snapshot
              </p>
              <p className="mt-1">
                Active dataset: <span className="font-medium">{DATASET_METADATA.fileName}</span> (
                {records.length} valid NCR records)
              </p>
              <p className="mt-0.5 flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-emerald-700" />
                Snapshot price date: <span className="font-semibold">{snapshotDate}</span> (Dated
                snapshot — not live or real-time)
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Expansion datasets stored:{" "}
                {datasetCatalog
                  .filter((d) => !d.isActive)
                  .map((d) => `${d.fileName} (${d.recordCount.toLocaleString("en-IN")} rows)`)
                  .join(" • ")}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800" />
            <div>
              <p className="font-bold text-slate-900">
                Dataset Prices vs. Estimated Cost Assumptions
              </p>
              <p className="mt-1 leading-relaxed">
                Modal, min, and max prices come from the AGMARKNET / Government Open Data CSV
                snapshot. Mandi-specific route transport &amp; handling charges are{" "}
                <span className="font-semibold">estimated assumptions</span> because GPS coordinates
                and road distances are not present in the CSV.
              </p>
              <p className="mt-1 leading-relaxed">
                Active grade rule ({inputs.grade}):{" "}
                <span className="font-semibold">
                  {inputs.gradeAdjustmentPercents[inputs.grade] > 0 ? "+" : ""}
                  {inputs.gradeAdjustmentPercents[inputs.grade]}%
                </span>{" "}
                (illustrative adjustment over CSV modal price).
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
