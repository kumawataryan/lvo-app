"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";

import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

// Lovely purple, black and a light lilac: the app's own colours, told apart by lightness, legend and tooltip.
export const SERIES = { mid: "#992bf1", dark: "#000000", light: "#d8b4fe" } as const;

type Point = { day: string; downloads: number; prints: number; signups: number; monthly: number; yearly: number; lifetime: number };

const dayLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const formatDay = (value: string) => dayLabel.format(new Date(`${value}T00:00:00Z`));
const number = new Intl.NumberFormat("en-IN");

const AXIS = { tickLine: false, axisLine: false, tick: { fill: "rgb(0 0 0 / 0.45)", fontSize: 12 } } as const;

/** The little trend line along the bottom of a headline tile. */
export function Sparkline({ values, color }: { values: number[]; color: string }) {
  const id = useId().replace(/:/g, "");
  // A 5-day rolling average: daily counts are spiky, and the tile only needs the direction.
  const data = values.map((_, index) => {
    const window = values.slice(Math.max(0, index - 4), index + 1);
    return { index, value: window.reduce((sum, value) => sum + value, 0) / window.length };
  });
  return (
    <ChartContainer config={{ value: { label: "Value", color } }} className="aspect-auto h-16 w-full" initialDimension={{ width: 280, height: 64 }}>
      <AreaChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.35} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area dataKey="value" type="monotone" stroke={color} strokeWidth={2.5} fill={`url(#spark-${id})`} isAnimationActive={false} />
      </AreaChart>
    </ChartContainer>
  );
}

const METRICS = [
  { id: "downloads", label: "Downloads" },
  { id: "sales", label: "Sales" },
  { id: "signups", label: "Sign-ups" },
] as const;
type Metric = (typeof METRICS)[number]["id"];

const activityConfig = { downloads: { label: "Downloads", color: SERIES.mid }, prints: { label: "Prints", color: SERIES.dark } } satisfies ChartConfig;
const salesConfig = { monthly: { label: "Monthly", color: SERIES.mid }, yearly: { label: "Yearly", color: SERIES.dark }, lifetime: { label: "Lifetime", color: SERIES.light } } satisfies ChartConfig;
const signupsConfig = { signups: { label: "Sign-ups", color: SERIES.mid } } satisfies ChartConfig;
const ORDER = ["downloads", "prints", "monthly", "yearly", "lifetime"];

/** One big chart card that switches between downloads, sales and sign-ups, with the period's total on top. */
export function TrendPanel({ data, range }: { data: Point[]; range: number }) {
  const [metric, setMetric] = useState<Metric>("downloads");
  const sum = (pick: (point: Point) => number) => data.reduce((total, point) => total + pick(point), 0);
  const totals: Record<Metric, { value: number; note: string }> = {
    downloads: { value: sum((point) => point.downloads + point.prints), note: `${number.format(sum((point) => point.prints))} of them printed` },
    sales: { value: sum((point) => point.monthly + point.yearly + point.lifetime), note: "paid checkouts" },
    signups: { value: sum((point) => point.signups), note: "new accounts" },
  };
  const tooltip = <ChartTooltipContent labelFormatter={(value) => formatDay(String(value))} indicator="dot" />;
  const legend = <ChartLegend content={<ChartLegendContent className="pt-4" />} itemSorter={(item) => ORDER.indexOf(String(item.dataKey))} />;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-black/55">Last {range} days</p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="text-3xl font-semibold leading-none tracking-tight tabular-nums">{number.format(totals[metric].value)}</span>
            <span className="text-sm text-black/55">{totals[metric].note}</span>
          </p>
        </div>
        <div role="tablist" aria-label="Chart" className="inline-flex gap-1 rounded-lg bg-white p-1">
          {METRICS.map((item) => (
            <button key={item.id} type="button" role="tab" aria-selected={metric === item.id} onClick={() => setMetric(item.id)} className={`rounded-md px-3.5 py-1.5 text-sm font-semibold transition ${metric === item.id ? "bg-black text-white" : "text-black/60"}`}>
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {metric === "downloads" ? (
          <ChartContainer config={activityConfig} className="aspect-auto h-[300px] w-full">
            <AreaChart data={data} margin={{ left: -8, right: 8, top: 8 }}>
              <defs>
                {(["downloads", "prints"] as const).map((key) => (
                  <linearGradient key={key} id={`trend-${key}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={`var(--color-${key})`} stopOpacity={0.32} />
                    <stop offset="100%" stopColor={`var(--color-${key})`} stopOpacity={0} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid vertical={false} stroke="#e8e8e8" />
              <XAxis dataKey="day" {...AXIS} tickMargin={10} minTickGap={32} tickFormatter={formatDay} />
              <YAxis {...AXIS} width={40} allowDecimals={false} />
              <ChartTooltip cursor={{ stroke: "rgb(0 0 0 / 0.15)", strokeWidth: 1.5 }} content={tooltip} />
              <Area dataKey="prints" type="monotone" fill="url(#trend-prints)" stroke="var(--color-prints)" strokeWidth={2.5} activeDot={{ r: 5, strokeWidth: 2, stroke: "#fff" }} />
              <Area dataKey="downloads" type="monotone" fill="url(#trend-downloads)" stroke="var(--color-downloads)" strokeWidth={2.5} activeDot={{ r: 5, strokeWidth: 2, stroke: "#fff" }} />
              {legend}
            </AreaChart>
          </ChartContainer>
        ) : metric === "sales" ? (
          <ChartContainer config={salesConfig} className="aspect-auto h-[300px] w-full">
            <BarChart data={data} margin={{ left: -8, right: 8, top: 8 }} barCategoryGap="22%">
              <CartesianGrid vertical={false} stroke="#e8e8e8" />
              <XAxis dataKey="day" {...AXIS} tickMargin={10} minTickGap={32} tickFormatter={formatDay} />
              <YAxis {...AXIS} width={40} allowDecimals={false} />
              <ChartTooltip cursor={{ fill: "rgb(0 0 0 / 0.04)" }} content={tooltip} />
              {/* A 2px white stroke keeps a gap between stacked segments. */}
              <Bar dataKey="monthly" stackId="plan" fill="var(--color-monthly)" stroke="#fff" strokeWidth={2} />
              <Bar dataKey="yearly" stackId="plan" fill="var(--color-yearly)" stroke="#fff" strokeWidth={2} />
              <Bar dataKey="lifetime" stackId="plan" fill="var(--color-lifetime)" stroke="#fff" strokeWidth={2} radius={[6, 6, 0, 0]} />
              {legend}
            </BarChart>
          </ChartContainer>
        ) : (
          <ChartContainer config={signupsConfig} className="aspect-auto h-[300px] w-full">
            <BarChart data={data} margin={{ left: -8, right: 8, top: 8 }} barCategoryGap="22%">
              <defs>
                <linearGradient id="trend-signups" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={SERIES.mid} />
                  <stop offset="100%" stopColor="#c4b5fd" />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#e8e8e8" />
              <XAxis dataKey="day" {...AXIS} tickMargin={10} minTickGap={32} tickFormatter={formatDay} />
              <YAxis {...AXIS} width={40} allowDecimals={false} />
              <ChartTooltip cursor={{ fill: "rgb(0 0 0 / 0.04)" }} content={tooltip} />
              <Bar dataKey="signups" fill="url(#trend-signups)" radius={[6, 6, 6, 6]} />
            </BarChart>
          </ChartContainer>
        )}
      </div>
    </div>
  );
}

/** Active paid plans as a ring, with the total in the middle and a labelled row per plan. */
export function PlanDonut({ counts }: { counts: { monthly: number; yearly: number; lifetime: number } }) {
  const rows = [
    { key: "monthly", label: "Monthly", value: counts.monthly, color: SERIES.mid },
    { key: "yearly", label: "Yearly", value: counts.yearly, color: SERIES.dark },
    { key: "lifetime", label: "Lifetime", value: counts.lifetime, color: SERIES.light },
  ];
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row xl:flex-col 2xl:flex-row">
      <div className="relative size-[168px] shrink-0">
        <ChartContainer config={salesConfig} className="aspect-square size-full" initialDimension={{ width: 168, height: 168 }}>
          <PieChart>
            <ChartTooltip content={<ChartTooltipContent hideLabel nameKey="key" />} />
            <Pie data={total ? rows : [{ key: "none", label: "None", value: 1, color: "#e8e8e8" }]} dataKey="value" nameKey="key" innerRadius={56} outerRadius={80} paddingAngle={total && rows.filter((row) => row.value).length > 1 ? 3 : 0} cornerRadius={6} stroke="none" isAnimationActive={false}>
              {(total ? rows : [{ key: "none", color: "#e8e8e8" }]).map((row) => <Cell key={row.key} fill={row.color} />)}
            </Pie>
          </PieChart>
        </ChartContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold leading-none tabular-nums">{total}</span>
          <span className="mt-1 text-xs font-medium text-black/55">paid plans</span>
        </div>
      </div>
      <ul className="w-full space-y-2">
        {rows.map((row) => (
          <li key={row.key} className="flex items-center gap-3 rounded-lg bg-white px-3.5 py-2.5">
            <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: row.color }} />
            <span className="flex-1 text-sm font-medium">{row.label}</span>
            <span className="text-base font-bold tabular-nums">{row.value}</span>
            <span className="w-10 text-right text-xs tabular-nums text-black/55">{total ? Math.round((row.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 7 / 30 / 90 day switch. It's a link, so the page reloads its numbers on the server for the new range. */
export function RangeTabs({ value, options = [7, 30, 90] }: { value: number; options?: number[] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return (
    <div role="tablist" aria-label="Date range" className="inline-flex gap-1 rounded-lg bg-[#f2f2f2] p-1">
      {options.map((days) => {
        const params = new URLSearchParams(searchParams);
        params.set("range", String(days));
        const selected = days === value;
        return (
          <Link key={days} role="tab" aria-selected={selected} scroll={false} href={`${pathname}?${params}`} className={`rounded-md px-3.5 py-1.5 text-sm font-semibold transition ${selected ? "bg-white shadow-sm" : "text-black/60"}`}>
            {days === 365 ? "1 year" : `${days} days`}
          </Link>
        );
      })}
    </div>
  );
}

/** Downloads and prints per day, stacked, so each bar is that day's total. */
export function DownloadsChart({ data }: { data: { day: string; downloads: number; prints: number }[] }) {
  return (
    <ChartContainer config={activityConfig} className="aspect-auto h-[280px] w-full">
      <BarChart data={data} margin={{ left: -8, right: 8, top: 8 }} barCategoryGap="22%">
        <CartesianGrid vertical={false} stroke="#e8e8e8" />
        <XAxis dataKey="day" {...AXIS} tickMargin={10} minTickGap={32} tickFormatter={formatDay} />
        <YAxis {...AXIS} width={40} allowDecimals={false} />
        <ChartTooltip cursor={{ fill: "rgb(0 0 0 / 0.04)" }} content={<ChartTooltipContent labelFormatter={(value) => formatDay(String(value))} indicator="dot" />} />
        {/* A 2px white stroke keeps a gap between the two segments. */}
        <Bar dataKey="downloads" stackId="day" fill="var(--color-downloads)" stroke="#fff" strokeWidth={2} />
        <Bar dataKey="prints" stackId="day" fill="var(--color-prints)" stroke="#fff" strokeWidth={2} radius={[4, 4, 0, 0]} />
        <ChartLegend content={<ChartLegendContent className="pt-4" />} />
      </BarChart>
    </ChartContainer>
  );
}
