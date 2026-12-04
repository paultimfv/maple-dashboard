"use client";
import { useMemo, useState } from "react";
import { ResponsiveContainer, BarChart, AreaChart, Area, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from "recharts";
import { usePalette } from "@/components/charts";
import { fmtUsd } from "@/lib/fmt";
import { YEARS, HIST, ROWS, params, run, type Params, type Col, type Assumptions } from "@/lib/syrup-model";
import { modelActuals } from "@/lib/model-actuals";
import assumptions from "../../config/syrup-model-assumptions.json";

const AS = assumptions as Assumptions;
const A = modelActuals();
const pct = (v: number | null | undefined, d = 2) => (v == null ? "—" : `${(v * 100).toFixed(d)}%`);
const usd = (v: number) => (Math.abs(v) >= 1e12 ? `$${(v / 1e12).toFixed(2)}T` : fmtUsd(v));
const px = (v: number) => `$${v.toFixed(4)}`;
const tok = (v: number) => `${(v / 1e6).toLocaleString("en-US", { maximumFractionDigits: 1 })}M`;
const n = (c: Col, r: number) => Number(c[r] ?? 0);
const BASE = params(A, AS);
const E = run(A, BASE)[HIST - 1];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const longDate = (d: string) => `${Number(d.slice(8, 10))} ${MON[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

function Slider({ id, label, value, min, max, step, fmt, onChange, hint }: {
  id: string; label: string; value: number; min: number; max: number; step: number; fmt: (v: number) => string; onChange: (v: number) => void; hint?: string;
}) {
  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm text-ink-2">{label}</label>
        <span className="num text-sm font-semibold text-ink">{fmt(value)}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full" />
      {hint && <div className="text-xs text-muted">{hint}</div>}
    </div>
  );
}

const FMT = { usd: (v: number) => usd(v), pct: (v: number) => pct(v), tokens: tok, mult: (v: number) => `${v.toFixed(2)}x`, price: px };
const SECTION: Record<number, string> = { 4: "Growth drivers", 11: "Protocol balances", 28: "Protocol revenue", 34: "Token buybacks", 38: "Token valuation" };
const BOLD = new Set([31, 36, 38, 41]);

export default function Model({ livePrice, liveDay }: { livePrice?: number; liveDay?: string }) {
  const [p, setP] = useState<Params>(BASE);
  const set = (k: keyof Params) => (v: number) => setP((x) => ({ ...x, [k]: v }));
  const isBase = JSON.stringify(p) === JSON.stringify(BASE);
  const rows = useMemo(() => run(A, p), [p]);
  const end = rows[rows.length - 1];
  const ref = n(E, 41);

  const grid = useMemo(() => {
    const ss = [1e12, 2e12, 3e12, 5e12];
    const ms = [5.3, 9.4, 14, 20];
    return { ss, ms, cells: ss.map((s) => ms.map((m) => n(run(A, { ...p, stable2030: s, ps: m })[6], 41))) };
  }, [p]);

  const pal = usePalette();
  const tick = { fill: pal.axis, fontSize: 11, fontFamily: "var(--font-num)" };
  const tipStyle = { background: pal.ink, border: 0, borderRadius: 2, fontSize: 12, color: pal.surface };
  const chart = rows.map((r, i) => ({ year: YEARS[i], revenue: n(r, 31), price: n(r, 41) }));

  return (
    <div className="grid gap-8">
      <div className="grid items-end gap-x-10 gap-y-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <div className="text-[14px] text-ink-2">SYRUP price in 2030, {isBase ? "sheet defaults" : "on these settings"}</div>
          <div className="mt-2 text-[40px] font-bold leading-none tracking-[-0.03em] text-ink">{px(n(end, 41))}</div>
          <div className={`mt-2 text-[14px] font-semibold ${n(end, 41) >= ref ? "text-up" : "text-down"}`}>{(n(end, 41) / ref).toFixed(1)}× the 2026 reference price of {px(ref)}</div>
          {livePrice ? <div className="mt-1 text-[13px] text-muted">{(n(end, 41) / livePrice).toFixed(1)}× the market price of ${livePrice.toFixed(3)} on {liveDay ? longDate(liveDay) : "the latest day"} (CoinGecko)</div> : null}
        </div>
        <div className="stats grid grid-cols-3">
          {[["Revenue", usd(n(end, 31)), `vs ${usd(n(E, 31))} in 2026 to ${longDate(A.as_of).replace(/^\d+ /, "").replace(/ \d+$/, "")}`],
            ["Buybacks", usd(n(end, 36)), p.mip021 ? `MIP-021 tiers, ${pct(n(end, 35), 0)}` : `${pct(p.buybackRate, 0)} of revenue`],
            ["FDV", usd(n(end, 38)), `${p.ps.toFixed(1)}× revenue`]].map(([l, v, sub]) => (
            <div key={l} className="stat"><div className="stat-l">{l}, 2030</div><div className="stat-v">{v}</div><div className="stat-s">{sub}</div></div>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className="grid content-start gap-5 self-start rounded-[2px] border-t-2 border-ink bg-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-bold tracking-tight text-ink">Market</span>
            <button onClick={() => setP(BASE)} disabled={isBase} className="rounded-full border border-ink px-3 py-1 text-[12px] font-medium text-ink hover:bg-ink hover:text-page disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-ink">Reset to sheet</button>
          </div>

          <Slider id="s2030" label="Stablecoin supply, 2030" value={p.stable2030} min={0.5e12} max={6e12} step={0.1e12} fmt={usd} onChange={set("stable2030")}
            hint={`2026 ${usd(n(E, 4))} · ${pct(n(rows[3], 5), 1)} a year to get there`} />
          <Slider id="ys" label="Yield share of stablecoin supply" value={p.yieldShare} min={0.01} max={0.15} step={0.0005} fmt={(v) => pct(v)} onChange={set("yieldShare")} hint={`2026 ${pct(BASE.yieldShare)}`} />
          <Slider id="ls" label="Loan share of stablecoin supply" value={p.loanShare} min={0.05} max={0.25} step={0.0005} fmt={(v) => pct(v)} onChange={set("loanShare")} hint={`2026 ${pct(BASE.loanShare)}`} />
          <div className="border-t border-line pt-4 text-[13px] font-bold tracking-tight text-ink">Maple</div>
          <Slider id="ms" label="Maple share of yield stables" value={p.share11} min={0.03} max={0.35} step={0.001} fmt={(v) => pct(v)} onChange={set("share11")} hint={`2026 ${pct(n(E, 11))} · sets syrupUSD supply`} />
          <Slider id="ml" label="Maple share of onchain loans" value={p.share18} min={0.02} max={0.2} step={0.0005} fmt={(v) => pct(v)} onChange={set("share18")} hint={`2026 ${pct(n(E, 18))} · sets the loan book, and so revenue`} />
          <Slider id="ut" label="Utilization" value={p.utilization} min={0.8} max={1} step={0.001} fmt={(v) => pct(v)} onChange={set("utilization")} hint={`2026 ${pct(BASE.utilization)}`} />
          <Slider id="tr" label="Take rate on prior-year loan book" value={p.takeRate} min={0.004} max={0.02} step={0.0001} fmt={(v) => pct(v)} onChange={set("takeRate")} hint={`2026 ${pct(n(E, 32))} annualized · 2025 ${pct(n(rows[1], 32))}`} />
          <Slider id="bb" label="Buyback rate" value={p.buybackRate} min={0} max={0.5} step={0.01} fmt={(v) => pct(v, 0)} onChange={set("buybackRate")} hint={p.mip021 ? "Off while MIP-021 tiers are on" : `2026 ${pct(n(E, 35))} actual`} />
          <label className="-mt-2 flex items-center gap-2 text-[13px] text-ink-2">
            <input type="checkbox" checked={p.mip021} onChange={(e) => setP((x) => ({ ...x, mip021: e.target.checked }))} />
            MIP-021 tiers (10% under $1.5M a month, 20% to $2M, 30% above)
          </label>
          <div className="border-t border-line pt-4 text-[13px] font-bold tracking-tight text-ink">Valuation</div>
          <Slider id="ps" label="P/S multiple (FDV ÷ revenue)" value={p.ps} min={3} max={40} step={0.1} fmt={(v) => `${v.toFixed(1)}x`} onChange={set("ps")} hint={`2026 ${n(E, 40).toFixed(1)}x · 2025 ${n(rows[1], 40).toFixed(1)}x`} />
          <Slider id="sup" label="Circulating supply" value={p.circ} min={1e9} max={1.5e9} step={1e6} fmt={(v) => `${(v / 1e6).toFixed(0)}M`} onChange={set("circ")} hint={`2026 ${tok(n(E, 39))}`} />
        </div>

        <div className="grid content-start gap-6">
          <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
            <div className="fig">
              <div className="fig-t mb-3 block">Total revenue <span className="font-normal text-muted">· pool + OTC</span></div>
              <div className="h-64">
                <ResponsiveContainer>
                  <BarChart data={chart}>
                    <CartesianGrid stroke={pal.grid} vertical={false} />
                    <XAxis dataKey="year" tick={tick} tickLine={false} axisLine={{ stroke: pal.grid }} />
                    <YAxis orientation="right" tickFormatter={(v) => usd(Number(v))} tick={tick} tickLine={false} axisLine={false} width={58} />
                    <Tooltip cursor={{ fill: pal.grid, fillOpacity: 0.4 }} contentStyle={tipStyle} labelStyle={{ color: pal.surface, fontWeight: 600 }} itemStyle={{ color: pal.surface, padding: 0 }} formatter={(v) => usd(Number(v))} />
                    <Bar dataKey="revenue" fill={pal.entity.maple} maxBarSize={40} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="fig">
              <div className="fig-t mb-3 block">SYRUP price <span className="font-normal text-muted">· dashed = 2026 reference</span></div>
              <div className="h-64">
                <ResponsiveContainer>
                  <AreaChart data={chart} margin={{ top: 28 }}>
                    <CartesianGrid stroke={pal.grid} vertical={false} />
                    <XAxis dataKey="year" tick={tick} tickLine={false} axisLine={{ stroke: pal.grid }} />
                    <YAxis orientation="right" tickFormatter={(v) => `$${Number(v).toFixed(2)}`} tick={tick} tickLine={false} axisLine={false} width={44} />
                    <Tooltip contentStyle={tipStyle} labelStyle={{ color: pal.surface, fontWeight: 600 }} itemStyle={{ color: pal.surface, padding: 0 }} formatter={(v) => px(Number(v))} />
                    <ReferenceLine y={ref} stroke={pal.axis} strokeDasharray="3 3" />
                    <Area dataKey="price" stroke={pal.series[0]} strokeWidth={2} fill={pal.series[0]} fillOpacity={0.1}
                      dot={{ r: 3.5, fill: pal.series[0], stroke: pal.surface, strokeWidth: 2 }} activeDot={{ r: 5, stroke: pal.surface, strokeWidth: 2 }} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="fig overflow-x-auto">
            <div className="fig-t mb-2 block">2030 price by stablecoin supply and P/S <span className="font-normal text-muted">· other settings as set; × the 2026 reference price</span></div>
            <table className="w-full text-xs tabular-nums">
              <thead><tr className="text-left text-muted">
                <th className="py-1 pr-3 font-normal">Stablecoins 2030</th>
                {grid.ms.map((m) => <th key={m} className="py-1 pr-3 text-right font-normal">{m}x</th>)}
              </tr></thead>
              <tbody className="num">
                {grid.ss.map((s, i) => (
                  <tr key={s} className="border-t border-line">
                    <td className="py-1.5 pr-3 font-sans text-ink-2">{usd(s)}</td>
                    {grid.cells[i].map((v, j) => (
                      <td key={j} className={`py-1.5 pr-3 text-right ${v >= ref ? "text-ink" : "text-down"}`}>{px(v)} <span className="text-muted">{(v / ref).toFixed(1)}x</span></td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="fig overflow-x-auto">
        <table className="w-full min-w-[760px] text-xs tabular-nums">
          <thead><tr className="text-left text-muted">
            <th className="py-1 pr-3 font-normal"></th>
            {YEARS.map((y, i) => <th key={y} className={`py-1 pr-3 text-right font-normal ${i === HIST ? "border-l border-line pl-3" : ""}`}>{y}</th>)}
          </tr></thead>
          <tbody className="num">
            {ROWS.flatMap((r) => [
              ...(SECTION[r.row] ? [<tr key={`s${r.row}`}><td colSpan={YEARS.length + 1} className="pt-4 pb-1 font-sans text-[11px] font-bold uppercase tracking-wide text-ink">{SECTION[r.row]}</td></tr>] : []),
              <tr key={r.row} className={`border-t border-line ${BOLD.has(r.row) ? "font-semibold text-ink" : ""}`}>
                <td className="py-1.5 pr-3 font-sans text-ink-2">{r.label}</td>
                {rows.map((c, i) => <td key={i} className={`py-1.5 pr-3 text-right ${i < HIST ? "text-muted" : ""} ${i === HIST ? "border-l border-line pl-3" : ""}`}>{c[r.row] == null ? "—" : FMT[r.fmt](Number(c[r.row]))}</td>)}
              </tr>,
            ])}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-muted">2024–2026 are actuals (2026 through {longDate(A.as_of)}). Forecast: stablecoins grow at a constant rate to the 2030 setting; yield stablecoins and onchain loans are fixed shares of supply; syrupUSD = yield stables × Maple&apos;s share; loan book = onchain loans × Maple&apos;s share; loans = loan book × utilization; collateral, AUM and each pool keep their 2026 proportions; pool revenue = prior year&apos;s loan book × take rate, with syrupUSD (part of pool) and OTC revenue in their 2026 proportions; buybacks = revenue × buyback rate; FDV = revenue × P/S; price = FDV ÷ circulating supply. Output at /api/forecast.csv. Not investment advice.</p>
      </div>
    </div>
  );
}
