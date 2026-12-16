"use client";

import { useSyncExternalStore } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatINR } from "@/lib/calculator";
import type { MandiComparisonResult } from "@/types/mandi";

const emptySubscribe = () => () => {};

interface NetReturnChartsProps {
  results: MandiComparisonResult[];
}

function shortMandiLabel(name: string): string {
  return name
    .replace(" Krishi Upaj Mandi", "")
    .replace(" Devi Ahilya Mandi", "")
    .replace(" Chimanganj Mandi", "")
    .replace(" Karond Mandi", "")
    .replace(" Naveen Galla Mandi", "")
    .replace(" APMC Mandi", "")
    .replace(" Saatanpur Mandi", "")
    .replace(" Chakarpur Mandi", "")
    .replace(" APMC Market", "")
    .replace(" Yeshwanthpur APMC", " (Blr)")
    .replace(" Tomato Market", "")
    .replace(" APMC", "");
}

function formatAxisINR(value: number): string {
  if (Math.abs(value) >= 100000) {
    return `₹${(value / 100000).toFixed(1)}L`;
  }
  if (Math.abs(value) >= 1000) {
    return `₹${(value / 1000).toFixed(0)}k`;
  }
  return `₹${value}`;
}

export function NetReturnCharts({ results }: NetReturnChartsProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const netReturnData = results.map((r) => ({
    name: shortMandiLabel(r.mandi.mandiName),
    fullName: r.mandi.mandiName,
    netReturn: Math.round(r.estimatedNetReturn),
    saleValue: Math.round(r.expectedSaleValue),
    totalCosts: Math.round(r.totalCosts),
    isRecommended: r.isRecommended,
  }));

  const costBreakdownData = results.map((r) => ({
    name: shortMandiLabel(r.mandi.mandiName),
    fullName: r.mandi.mandiName,
    Transport: Math.round(r.transportCostTotal),
    "Handling / Loading": Math.round(r.handlingCostTotal),
    Packaging: Math.round(r.packagingCostTotal),
    Other: Math.round(r.otherCostsTotal),
  }));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Chart 1: Estimated Net Return Comparison */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-4">
          <h3 className="text-base font-bold text-slate-950">
            Estimated Net Return by Mandi
          </h3>
          <p className="text-xs text-slate-500">
            Sorted highest to lowest after all transport, handling, packaging &amp; other costs.
          </p>
        </div>

        <div className="h-72 w-full">
          {mounted ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={netReturnData}
                margin={{ top: 10, right: 12, left: 4, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#334155", fontSize: 12 }}
                  axisLine={{ stroke: "#cbd5e1" }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatAxisINR}
                  tick={{ fill: "#475569", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  cursor={{ fill: "#f0fdf4" }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const item = payload[0].payload;
                    return (
                      <div className="rounded-xl border border-emerald-200 bg-white p-3 text-xs shadow-lg">
                        <p className="font-bold text-slate-950">{item.fullName}</p>
                        <div className="mt-1.5 space-y-1 tabular-nums">
                          <p className="flex justify-between gap-4 text-slate-600">
                            <span>Expected Sale Value:</span>
                            <span className="font-semibold text-slate-900">
                              {formatINR(item.saleValue)}
                            </span>
                          </p>
                          <p className="flex justify-between gap-4 text-slate-600">
                            <span>Total Costs:</span>
                            <span className="font-semibold text-rose-700">
                              -{formatINR(item.totalCosts)}
                            </span>
                          </p>
                          <p className="flex justify-between gap-4 border-t border-slate-100 pt-1 text-emerald-900 font-bold">
                            <span>Estimated Net Return:</span>
                            <span>{formatINR(item.netReturn)}</span>
                          </p>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="netReturn" name="Estimated Net Return" radius={[8, 8, 0, 0]} maxBarSize={56}>
                  {netReturnData.map((entry, idx) => (
                    <Cell
                      key={`cell-${idx}`}
                      fill={entry.isRecommended ? "#14532d" : "#4ade80"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full w-full animate-pulse rounded-xl bg-slate-100" />
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs bg-[#14532d]" />
            #1 Recommended Mandi
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs bg-[#4ade80]" />
            Other Compared Mandis
          </span>
        </div>
      </div>

      {/* Chart 2: Cost Breakdown by Mandi */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-4">
          <h3 className="text-base font-bold text-slate-950">Cost Breakdown Comparison</h3>
          <p className="text-xs text-slate-500">
            Total deductions split across transport, handling/loading, packaging, and other costs.
          </p>
        </div>

        <div className="h-72 w-full">
          {mounted ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={costBreakdownData}
                margin={{ top: 10, right: 12, left: 4, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#334155", fontSize: 12 }}
                  axisLine={{ stroke: "#cbd5e1" }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatAxisINR}
                  tick={{ fill: "#475569", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  cursor={{ fill: "#f8fafc" }}
                  formatter={(value) => formatINR(Number(value))}
                  contentStyle={{
                    borderRadius: "12px",
                    borderColor: "#cbd5e1",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                <Bar dataKey="Transport" stackId="costs" fill="#14532d" maxBarSize={52} />
                <Bar dataKey="Handling / Loading" stackId="costs" fill="#16a34a" maxBarSize={52} />
                <Bar dataKey="Packaging" stackId="costs" fill="#86efac" maxBarSize={52} />
                <Bar
                  dataKey="Other"
                  stackId="costs"
                  fill="#cbd5e1"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={52}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full w-full animate-pulse rounded-xl bg-slate-100" />
          )}
        </div>
      </div>
    </div>
  );
}
