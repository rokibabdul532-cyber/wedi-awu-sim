"use client";

import React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNumber, formatRupiah } from "@/lib/utils";
import type { DailyVisitorPoint, MonthlyCashPoint } from "@/types";

interface DashboardChartsProps {
  visitorTrend: DailyVisitorPoint[];
  monthlyCashflow: MonthlyCashPoint[];
}

export function DashboardCharts({
  visitorTrend,
  monthlyCashflow,
}: DashboardChartsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Area Chart: Tren Kunjungan (7 Hari Terakhir) */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
          <div className="min-w-0">
            <CardTitle className="text-base sm:text-lg leading-snug">
              Tren Kunjungan (7 Hari Terakhir)
            </CardTitle>
            <p className="text-xs text-[#64748B] mt-0.5">
              Rekap total penumpang penitipan motor &amp; mobil 7 hari terakhir
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-[#E7F2FF] px-2.5 py-1 text-[11px] font-semibold text-[#006398]">
            Harian
          </span>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={visitorTrend}
                margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="oceanArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284C7" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#0284C7" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2E8F0"
                />
                <XAxis
                  dataKey="dateLabel"
                  tick={{ fill: "#64748B", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#64748B", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #E2E8F0",
                    boxShadow: "0 4px 12px rgba(15,23,42,0.08)",
                    fontSize: "12px",
                  }}
                  formatter={(value: number, name: string) => [
                    `${formatNumber(value)} orang`,
                    name === "total" ? "Total Pengunjung" : name,
                  ]}
                  labelFormatter={(label, payload) => {
                    const row = payload?.[0]?.payload as
                      | DailyVisitorPoint
                      | undefined;
                    return row
                      ? `${row.dayName}, ${row.fullDate}${row.isWeekend ? " (Akhir Pekan)" : ""}`
                      : String(label);
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke="#0284C7"
                  strokeWidth={2.5}
                  fill="url(#oceanArea)"
                  activeDot={{ r: 5, fill: "#006398" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Bar Chart: Pemasukan vs Pengeluaran (Bulanan) */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
          <div className="min-w-0">
            <CardTitle className="text-base sm:text-lg leading-snug">
              Pemasukan vs Pengeluaran (Bulanan)
            </CardTitle>
            <p className="text-xs text-[#64748B] mt-0.5">
              Perbandingan arus kas operasional 6 bulan terakhir (dalam Rupiah)
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-[#B3FFF3] px-2.5 py-1 text-[11px] font-semibold text-[#006A61]">
            Bulanan
          </span>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyCashflow}
                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2E8F0"
                />
                <XAxis
                  dataKey="month"
                  tick={{ fill: "#64748B", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#64748B", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${Math.round(v / 1000000)}Jt`}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #E2E8F0",
                    boxShadow: "0 4px 12px rgba(15,23,42,0.08)",
                    fontSize: "12px",
                  }}
                  formatter={(value: number, name: string) => [
                    formatRupiah(value),
                    name === "pemasukan" ? "Pemasukan" : "Pengeluaran",
                  ]}
                />
                <Legend
                  iconType="circle"
                  wrapperStyle={{ fontSize: "12px", paddingTop: "6px" }}
                  formatter={(val) =>
                    val === "pemasukan" ? "Pemasukan" : "Pengeluaran"
                  }
                />
                <Bar
                  dataKey="pemasukan"
                  fill="#0D9488"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="pengeluaran"
                  fill="#EF4444"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
