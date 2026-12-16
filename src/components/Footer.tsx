"use client";

import { DATASET_METADATA } from "@/data/mandiSampleData";
import { useLanguage } from "@/lib/i18n";
import { Info } from "lucide-react";

export function Footer() {
  const { isHindi } = useLanguage();

  return (
    <footer className="border-t border-slate-200 bg-slate-50/70">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            {isHindi ? (
              <p>
                <span className="font-semibold text-slate-800">
                  AGMARKNET / सरकारी मंडी डेटा ({DATASET_METADATA.lastUpdated})
                </span>
                : ये मंडी भाव उपलब्ध तारीख की सूची से हैं (लाइव भाव नहीं)। ढुलाई और लदाई का खर्च
                अनुमानित है।
              </p>
            ) : (
              <p>
                <span className="font-semibold text-slate-800">
                  {DATASET_METADATA.sourceLabel}
                </span>{" "}
                (Snapshot {DATASET_METADATA.lastUpdated}): {DATASET_METADATA.disclaimer}
              </p>
            )}
          </div>
          <p className="shrink-0 text-xs font-medium text-slate-500">
            MandiMind • {isHindi ? "किसान मंडी सहायक" : "Farmer Net Return Tool"}
          </p>
        </div>
      </div>
    </footer>
  );
}
