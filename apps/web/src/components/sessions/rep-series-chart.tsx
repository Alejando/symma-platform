"use client";

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { usePercentFormatter } from "@/hooks/use-percent-formatter";

export function RepSeriesChart({ series }: { series: number[] }) {
  const formatPercent = usePercentFormatter();

  return (
    <div className="mt-3 h-24 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series.map((value, index) => ({ rep: index + 1, value }))}>
          <XAxis dataKey="rep" hide />
          <YAxis hide domain={[0, 100]} />
          <Tooltip formatter={(value: number) => formatPercent(value, 1)} />
          <Bar dataKey="value" fill="#0D9488" radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
