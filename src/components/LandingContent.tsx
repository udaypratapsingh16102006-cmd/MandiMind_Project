"use client";

import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Calculator,
  CheckCircle2,
  MapPin,
  Scale,
  TrendingUp,
} from "lucide-react";
import { formatINR } from "@/lib/calculator";
import { formatCropShort, formatDistrictName, useLanguage } from "@/lib/i18n";
import type { FarmerInputs, MandiComparisonResult } from "@/types/mandi";

interface LandingContentProps {
  snapshotDate: string;
  validRecordCount: number;
  commodityCount: number;
  previewInputs: FarmerInputs;
  winner: MandiComparisonResult | null;
  highestSticker: MandiComparisonResult | null;
}

export function LandingContent({
  snapshotDate,
  validRecordCount,
  commodityCount,
  previewInputs,
  winner,
  highestSticker,
}: LandingContentProps) {
  const { lang, isHindi } = useLanguage();
  const previewGain =
    winner && highestSticker
      ? winner.estimatedNetReturn - highestSticker.estimatedNetReturn
      : 0;

  const featureCards = isHindi
    ? [
        {
          title: "आसान मंडी तुलना",
          description:
            "सिर्फ मंडी का ऊँचा भाव नहीं, बल्कि हर मंडी की असली कमाई की सीधी तुलना करें — एक साथ साफ कार्ड में।",
          icon: BarChart3,
          highlight: `${validRecordCount} सरकारी मंडी रिकॉर्ड`,
        },
        {
          title: "ढुलाई और खर्च का हिसाब",
          description:
            "गाड़ी का किराया, लदाई-उतराई, बोरी-पैकिंग और अन्य खर्च जोड़कर सही मुनाफा जानें — बिना किसी उलझन के।",
          icon: Calculator,
          highlight: "सही रुपए-पैसे का हिसाब",
        },
        {
          title: "बेहतर बेचने का फैसला",
          description:
            "साफ भाषा में जानें कि कौन सी मंडी सबसे अच्छी है और आवाज़ में परिणाम सुनें।",
          icon: TrendingUp,
          highlight: "आवाज़ सुविधा के साथ",
        },
      ]
    : [
        {
          title: "Market Comparison",
          description:
            "Compare NCR mandis side by side using actual AGMARKNET / Government Open Data snapshot modal prices — ranked strictly by estimated net return instead of headline sticker price.",
          icon: BarChart3,
          highlight: `${validRecordCount} NCR snapshot records`,
        },
        {
          title: "Cost Intelligence",
          description:
            "Account for estimated mandi route transport and handling assumptions alongside your farm-gate transport, loading/unloading, packaging, and other expenses — with clean per-quintal or total conversion.",
          icon: Calculator,
          highlight: "Zero unit confusion",
        },
        {
          title: "Smarter Selling Decisions",
          description:
            "See a transparent breakdown of gross sale value, total deductions, variety matching status, and a plain-language explanation of why the #1 mandi wins.",
          icon: TrendingUp,
          highlight: "With voice support",
        },
      ];

  return (
    <div className="bg-white">
      {/* Hero Section */}
      <section className="border-b border-emerald-900/10 bg-gradient-to-b from-emerald-50/60 via-white to-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Copy */}
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-emerald-900">
                <Scale className="h-4 w-4 text-emerald-700" />
                {isHindi
                  ? "MandiMind • किसान मंडी कमाई सहायक"
                  : "MandiMind • Net-Return Decision Support"}
              </div>

              <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl lg:text-[44px] lg:leading-[1.18]">
                {isHindi ? (
                  <>
                    सिर्फ सबसे ऊँचा भाव न देखें।{" "}
                    <span className="text-emerald-900">खर्च काटकर सबसे अच्छी कमाई चुनें।</span>
                  </>
                ) : (
                  <>
                    Don&apos;t just find the highest price.{" "}
                    <span className="text-emerald-900">Find your highest return.</span>
                  </>
                )}
              </h1>

              <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-700 sm:text-lg">
                {isHindi
                  ? "कई बार दूर की मंडी में भाव ज़्यादा दिखता है, लेकिन गाड़ी भाड़ा और लदाई-उतराई का खर्च मुनाफा कम कर देता है। MandiMind आपकी फसल का मंडी भाव और पूरा खर्च जोड़कर बताता है कि किस मंडी में हाथ में सबसे ज़्यादा पैसा बचेगा।"
                  : "Farmers often lose money by hauling produce to whichever mandi displays the highest modal price — only to watch higher transport, unloading, and mandi handling charges erase the gain. MandiMind calculates your estimated net return after every cost so you can pick the most profitable mandi."}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/input"
                  className="inline-flex items-center gap-2.5 rounded-2xl bg-emerald-900 px-7 py-4 text-base font-bold text-white shadow-md transition-colors hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-2"
                >
                  {isHindi ? "मंडियों की तुलना करें" : "Compare Mandis"}
                  <ArrowRight className="h-5 w-5" />
                </Link>
                <Link
                  href="/results"
                  className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-4 text-base font-semibold text-slate-800 transition-colors hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-emerald-900"
                >
                  {isHindi ? "उदाहरण परिणाम देखें" : "View NCR Comparison"}
                </Link>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                  {isHindi
                    ? `${commodityCount} फसलों के मंडी भाव`
                    : `${commodityCount} NCR Snapshot Commodities`}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                  {isHindi ? "बोलकर लिखने व सुनने की सुविधा" : "Hindi Voice Input & Output"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                  {isHindi
                    ? `डेटा तारीख: ${snapshotDate} (लाइव नहीं)`
                    : `AGMARKNET snapshot (${snapshotDate})`}
                </span>
              </div>
            </div>

            {/* Right Grounded Comparison Preview Card */}
            {winner && highestSticker && (
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-emerald-900/15 bg-white p-5 shadow-md sm:p-6">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                        {isHindi
                          ? `उदाहरण • ${previewInputs.quantityQuintals} क्विंटल ${formatCropShort(
                              previewInputs.crop,
                              lang
                            )} (${formatDistrictName(previewInputs.district, lang)})`
                          : `NCR Snapshot • ${previewInputs.quantityQuintals} qtl ${previewInputs.crop} (${previewInputs.district})`}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {isHindi
                          ? `भाव तारीख ${winner.mandi.date}; ढुलाई खर्च अनुमानित`
                          : `Prices dated ${winner.mandi.date}; transport/handling estimated`}
                      </p>
                    </div>
                    <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-900">
                      {isHindi ? "सबसे अच्छी मंडी" : "Net Winner"}
                    </span>
                  </div>

                  <div className="mt-4 space-y-3">
                    {/* Rank 1 Card */}
                    <div className="rounded-xl border-2 border-emerald-700 bg-emerald-50/70 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-900 text-xs font-bold text-white">
                              {winner.rank}
                            </span>
                            <p className="text-base font-bold text-slate-950">
                              {winner.mandi.mandiName}
                            </p>
                          </div>
                          <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                            <MapPin className="h-3.5 w-3.5 text-emerald-700" />
                            {formatDistrictName(winner.mandi.district, lang)} •{" "}
                            {winner.mandi.variety}
                          </p>
                        </div>
                        <div className="text-right tabular-nums">
                          <p className="text-[11px] font-medium text-slate-500">
                            {isHindi ? "मंडी भाव" : "Modal Price"}
                          </p>
                          <p className="text-sm font-bold text-slate-900">
                            {formatINR(winner.modalPricePerQuintal)}/qtl
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex items-baseline justify-between border-t border-emerald-200/80 pt-2.5 tabular-nums">
                        <span className="text-xs font-semibold text-emerald-950">
                          {isHindi ? "खर्च काटकर अनुमानित कमाई" : "Estimated Net Return"}
                        </span>
                        <span className="text-xl font-bold text-emerald-950">
                          {formatINR(winner.estimatedNetReturn)}
                        </span>
                      </div>
                    </div>

                    {/* Highest Sticker Price Card */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-700">
                              {highestSticker.rank}
                            </span>
                            <p className="text-sm font-bold text-slate-900">
                              {highestSticker.mandi.mandiName}
                            </p>
                          </div>
                          <span className="mt-1 inline-block rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                            {isHindi
                              ? `सबसे ज़्यादा भाव (${formatDistrictName(
                                  highestSticker.mandi.district,
                                  lang
                                )})`
                              : `Highest Modal Price (${highestSticker.mandi.district})`}
                          </span>
                        </div>
                        <div className="text-right tabular-nums">
                          <p className="text-[11px] font-medium text-slate-500">
                            {isHindi ? "मंडी भाव" : "Modal Price"}
                          </p>
                          <p className="text-sm font-bold text-slate-900">
                            {formatINR(highestSticker.modalPricePerQuintal)}/qtl
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex items-baseline justify-between border-t border-slate-200 pt-2.5 tabular-nums">
                        <span className="text-xs font-medium text-slate-600">
                          {isHindi ? "खर्च काटकर अनुमानित कमाई" : "Estimated Net Return"}
                        </span>
                        <span className="text-base font-bold text-slate-800">
                          {formatINR(highestSticker.estimatedNetReturn)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 rounded-xl bg-emerald-900 px-4 py-3 text-xs sm:text-sm text-emerald-50">
                    {isHindi ? (
                      <>
                        <span className="font-bold text-emerald-200">नतीजा:</span> भाव कम होने के
                        बावजूद{" "}
                        <span className="font-bold text-white">{winner.mandi.mandiName}</span> में{" "}
                        <span className="font-bold text-white tabular-nums">
                          {formatINR(previewGain)}
                        </span>{" "}
                        ज़्यादा बचत होती है, क्योंकि ढुलाई और अन्य खर्च कम है।
                      </>
                    ) : (
                      <>
                        <span className="font-semibold text-emerald-200">Takeaway:</span>{" "}
                        {winner.mandi.mandiName} delivers{" "}
                        <span className="font-bold text-white tabular-nums">
                          {formatINR(previewGain)}
                        </span>{" "}
                        higher estimated net return despite a lower modal price, because estimated
                        transport and handling costs are lower.
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Three Feature Cards */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">
              {isHindi ? "किसानों के लिए आसान और पक्का हिसाब" : "Built for real net-return math"}
            </h2>
            <p className="mt-1 text-sm sm:text-base text-slate-600">
              {isHindi
                ? "खेत से मंडी तक हर खर्च जोड़कर सही कमाई जानें।"
                : "Every rupee from farm-gate transport to mandi unloading is accounted for clearly."}
            </p>
          </div>
          <Link
            href="/input"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-800 hover:text-emerald-950"
          >
            {isHindi ? "अपनी फसल की जानकारी भरें" : "Enter your batch details"}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {featureCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
              >
                <div>
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200/80">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-slate-950">{card.title}</h3>
                  <p className="mt-2 text-sm sm:text-base leading-relaxed text-slate-600">
                    {card.description}
                  </p>
                </div>
                <div className="mt-5 border-t border-slate-100 pt-3.5">
                  <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                    {card.highlight}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
