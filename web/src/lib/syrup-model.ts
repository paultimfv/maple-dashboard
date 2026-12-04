// SYRUP 2030 valuation model. Same rows and formulas as Paul's Google Sheet (rows 4–41).
// Columns: C 2024, D 2025, E 2026 YTD (10 months, to the as-of date), F–I 2027E–2030E.
// No imports: tests run this file directly with node.

export const YEARS = ["2024", "2025", "2026 YTD", "2027E", "2028E", "2029E", "2030E"] as const;
export const COLS = ["c_2024", "d_2025", "e_2026", "f_2027", "g_2028", "h_2029", "i_2030"] as const;
export const HIST = 3; // first three columns are actuals

export type Col = Record<number, number | null>;

/** Hardcoded actual rows (C–E). Ratio rows are computed. */
export const INPUTS: { row: number; key: string; label: string; unit: "usd" | "tokens" | "usd_per_token"; source: string }[] = [
  { row: 4, key: "stablecoin_supply", label: "Total Stablecoin Supply", unit: "usd", source: "defillama" },
  { row: 6, key: "yield_stablecoins", label: "Yield Stablecoins Supply (Top 15)", unit: "usd", source: "defillama" },
  { row: 8, key: "onchain_loans", label: "Outstanding Onchain Loans", unit: "usd", source: "defillama" },
  { row: 12, key: "syrupusd_supply", label: "Total SyrupUSD Supply", unit: "usd", source: "onchain" },
  { row: 13, key: "loan_book", label: "Loan Book (Total deposits)", unit: "usd", source: "maple" },
  { row: 14, key: "loans_outstanding", label: "Total Outstanding Loans", unit: "usd", source: "maple" },
  { row: 16, key: "collateral", label: "Collateral", unit: "usd", source: "maple" },
  { row: 19, key: "syrupusdc_deposits", label: "SyrupUSDC Deposits", unit: "usd", source: "maple" },
  { row: 20, key: "syrupusdc_loans", label: "SyrupUSDC Loans", unit: "usd", source: "maple" },
  { row: 21, key: "syrupusdt_deposits", label: "SyrupUSDT Deposits", unit: "usd", source: "maple" },
  { row: 22, key: "syrupusdt_loans", label: "SyrupUSDT Loans", unit: "usd", source: "maple" },
  { row: 23, key: "syrupusdg_deposits", label: "SyrupUSDG Deposits", unit: "usd", source: "maple" },
  { row: 24, key: "syrupusdg_loans", label: "SyrupUSDG Loans", unit: "usd", source: "maple" },
  { row: 25, key: "other_pools_deposits", label: "Other Pools Deposits", unit: "usd", source: "maple" },
  { row: 26, key: "other_pools_loans", label: "Other Pools Loans", unit: "usd", source: "maple" },
  { row: 28, key: "syrupusd_revenue", label: "SyrupUSD Revenue (part of Pool)", unit: "usd", source: "onchain" },
  { row: 29, key: "pool_revenue", label: "Pool Revenue", unit: "usd", source: "onchain" },
  { row: 30, key: "otc_revenue", label: "OTC Revenue", unit: "usd", source: "maple" },
  { row: 36, key: "buybacks", label: "SYRUP Buybacks", unit: "usd", source: "maple" },
  { row: 38, key: "fdv", label: "SYRUP FDV", unit: "usd", source: "coingecko" },
  { row: 39, key: "circulating_supply", label: "SYRUP Circ. Supply", unit: "tokens", source: "coingecko" },
  { row: 41, key: "price", label: "SYRUP Price", unit: "usd_per_token", source: "coingecko" },
];

export type Actuals = { as_of: string; months: number; C: Col; D: Col; E: Col };

/** The sheet's actuals (2026 YTD to 31 Oct 2026). */
export const FIXTURE: Actuals = {
  as_of: "2026-10-31",
  months: 10,
  C: { 4: 203763644082, 6: null, 8: 26441000000, 12: 82449654, 13: 187305215, 14: 179002669, 16: 254731700,
    19: 57723505, 20: 55385100, 21: 24726147, 22: 24250050, 23: 0, 24: 0, 25: 0, 26: 0,
    28: 259790, 29: 1665927, 30: 1153122, 36: 0, 38: 187096325, 39: 1154915586, 41: 0.15 },
  D: { 4: 304427076510, 6: 12564442805, 8: 36676000000, 12: 2007349041, 13: 2105353779, 14: 2032578122, 16: 2463865676,
    19: 1314998294, 20: 1295075644, 21: 694558407, 22: 645750000, 23: 0, 24: 0, 25: 95797078, 26: 91752478,
    28: 6172929, 29: 7895605, 30: 7373785, 36: 2413622.21, 38: 397221254, 39: 1216231641, 41: 0.32 },
  E: { 4: 292360000000, 6: 12187601374, 8: 31896805070, 12: 1487230186, 13: 1867844184, 14: 1834055440, 16: 2557673858,
    19: 930376020, 20: 918721521, 21: 298860565, 22: 297660717, 23: 318666908, 24: 298950015, 25: 319940691, 26: 318723187,
    28: 11251412, 29: 12270772, 30: 4495595, 36: 972982, 38: 158002759, 39: 1267875000, 41: 0.1354 },
};

const PAIRS: [number, number][] = [[19, 20], [21, 22], [23, 24], [25, 26]];
const v = (c: Col, r: number) => Number(c[r] ?? 0);
const div = (a: number | null | undefined, b: number | null | undefined) => (a == null || b == null || !b ? null : a / b);
const ytdDays = (asOf: string) => Math.round((Date.parse(asOf) - Date.parse(asOf.slice(0, 4) + "-01-01")) / 864e5) + 1;

/** columns C–E: the inputs plus the sheet's formula rows */
export function history(a: Actuals): Col[] {
  const ytdMonths = ytdDays(a.as_of) / (365 / 12); // the sheet's monthly average: YTD revenue over elapsed months
  return [a.C, a.D, a.E].map((x, i) => {
    const c: Col = { ...x };
    const prev = i ? [a.C, a.D][i - 1] : null;
    c[5] = prev ? v(x, 4) / v(prev, 4) - 1 : null;
    c[7] = div(x[6], x[4]); c[9] = div(x[8], x[4]); c[11] = div(x[12], x[6]);
    c[15] = div(x[14], x[13]); c[17] = v(x, 13) + v(x, 16); c[18] = div(x[13], x[8]);
    c[31] = v(x, 29) + v(x, 30);
    c[32] = i === 2 ? (v(c, 31) * 12) / a.months / v(x, 14) : v(c, 31) / v(x, 14);
    c[34] = i === 0 ? 0 : i === 1 ? v(c, 31) / 12 : v(c, 31) / ytdMonths;
    c[35] = v(c, 31) ? v(x, 36) / v(c, 31) : 0;
    c[40] = v(x, 38) / v(c, 31);
    return c;
  });
}

/** MIP-021 tiers on monthly revenue: 10% under $1.5M, 20% $1.5–2M, 30% over $2M */
export const mip021 = (monthly: number) => (monthly < 1.5e6 ? 0.1 : monthly <= 2e6 ? 0.2 : 0.3);

/** What the forecast columns run on. Shares and rates apply to every year F–I. */
export type Params = {
  stable2030: number; yieldShare: number; loanShare: number;
  share11: number; share18: number; utilization: number;
  takeRate: number; buybackRate: number; mip021: boolean; ps: number; circ: number;
};

export type Assumptions = {
  stablecoins_2030: number; maple_share_of_yield_stables: number | "hold_2026"; take_rate: number;
  buyback_rate: number; mip021_tiers: boolean; ps_multiple: number; circulating_supply: number;
};

/** default slider values: the sheet's input cells; shares and utilization hold their 2026 actuals */
export function params(a: Actuals, as: Assumptions): Params {
  const E = history(a)[2];
  return {
    stable2030: as.stablecoins_2030, yieldShare: v(E, 7), loanShare: v(E, 9),
    share11: as.maple_share_of_yield_stables === "hold_2026" ? v(E, 11) : as.maple_share_of_yield_stables,
    share18: v(E, 18), utilization: v(E, 15),
    takeRate: as.take_rate, buybackRate: as.buyback_rate, mip021: as.mip021_tiers, ps: as.ps_multiple, circ: as.circulating_supply,
  };
}

/** all seven columns, C–I */
export function run(a: Actuals, p: Params): Col[] {
  const cols = history(a);
  const E = cols[2];
  const g = Math.pow(p.stable2030 / v(E, 4), 1 / 4) - 1;
  for (let k = 1; k <= 4; k++) {
    const P = cols[cols.length - 1], c: Col = {};
    c[4] = k < 4 ? v(E, 4) * Math.pow(1 + g, k) : p.stable2030;
    c[5] = v(c, 4) / v(P, 4) - 1;
    c[7] = p.yieldShare; c[6] = v(c, 4) * p.yieldShare;
    c[9] = p.loanShare; c[8] = v(c, 4) * p.loanShare;
    c[11] = p.share11; c[12] = v(c, 6) * p.share11;
    c[18] = p.share18; c[13] = v(c, 8) * p.share18;
    c[15] = p.utilization; c[14] = v(c, 13) * p.utilization;
    c[16] = (v(c, 14) * v(E, 16)) / v(E, 14);
    c[17] = (v(c, 13) * v(E, 17)) / v(E, 13);
    for (const [d, l] of PAIRS) { c[d] = (v(c, 13) * v(E, d)) / v(E, 13); c[l] = v(E, d) ? (v(c, d) * v(E, l)) / v(E, d) : 0; }
    c[32] = p.takeRate;
    c[29] = v(P, 13) * p.takeRate;                // prior-year loan book × take rate
    c[28] = (v(c, 29) * v(E, 28)) / v(E, 29);    // memo: part of pool revenue, not added
    c[30] = (v(c, 29) * v(E, 30)) / v(E, 29);
    c[31] = v(c, 29) + v(c, 30);
    c[34] = v(c, 31) / 12;
    c[35] = p.mip021 ? mip021(v(c, 34)) : p.buybackRate;
    c[36] = v(c, 31) * v(c, 35);
    c[40] = p.ps; c[38] = v(c, 31) * p.ps;
    c[39] = p.circ; c[41] = v(c, 38) / p.circ;
    cols.push(c);
  }
  return cols;
}

/** model rows for tables and /api/forecast.csv */
export const ROWS: { row: number; key: string; label: string; fmt: "usd" | "pct" | "tokens" | "mult" | "price" }[] = [
  { row: 4, key: "stablecoin_supply", label: "Total stablecoin supply", fmt: "usd" },
  { row: 5, key: "stablecoin_growth", label: "Total supply growth", fmt: "pct" },
  { row: 6, key: "yield_stablecoins", label: "Yield stablecoins supply (top 15)", fmt: "usd" },
  { row: 7, key: "yield_share", label: "Yield share of total stablecoin supply", fmt: "pct" },
  { row: 8, key: "onchain_loans", label: "Outstanding onchain loans", fmt: "usd" },
  { row: 9, key: "loan_share", label: "Loan share of total stablecoin supply", fmt: "pct" },
  { row: 11, key: "maple_share_yield", label: "Maple share of yield stables", fmt: "pct" },
  { row: 12, key: "syrupusd_supply", label: "Total syrupUSD supply", fmt: "usd" },
  { row: 13, key: "loan_book", label: "Loan book (total deposits)", fmt: "usd" },
  { row: 14, key: "loans_outstanding", label: "Total outstanding loans", fmt: "usd" },
  { row: 15, key: "utilization", label: "Utilization rate", fmt: "pct" },
  { row: 16, key: "collateral", label: "Collateral", fmt: "usd" },
  { row: 17, key: "aum", label: "Assets under management", fmt: "usd" },
  { row: 18, key: "maple_share_loans", label: "Maple share of outstanding onchain loans", fmt: "pct" },
  { row: 19, key: "syrupusdc_deposits", label: "syrupUSDC deposits", fmt: "usd" },
  { row: 20, key: "syrupusdc_loans", label: "syrupUSDC loans", fmt: "usd" },
  { row: 21, key: "syrupusdt_deposits", label: "syrupUSDT deposits", fmt: "usd" },
  { row: 22, key: "syrupusdt_loans", label: "syrupUSDT loans", fmt: "usd" },
  { row: 23, key: "syrupusdg_deposits", label: "syrupUSDG deposits", fmt: "usd" },
  { row: 24, key: "syrupusdg_loans", label: "syrupUSDG loans", fmt: "usd" },
  { row: 25, key: "other_pools_deposits", label: "Other pools deposits", fmt: "usd" },
  { row: 26, key: "other_pools_loans", label: "Other pools loans", fmt: "usd" },
  { row: 28, key: "syrupusd_revenue", label: "syrupUSD revenue (part of pool)", fmt: "usd" },
  { row: 29, key: "pool_revenue", label: "Pool revenue", fmt: "usd" },
  { row: 30, key: "otc_revenue", label: "OTC revenue", fmt: "usd" },
  { row: 31, key: "total_revenue", label: "Total revenue", fmt: "usd" },
  { row: 32, key: "take_rate", label: "Take rate on loan book", fmt: "pct" },
  { row: 34, key: "monthly_revenue", label: "Monthly revenue", fmt: "usd" },
  { row: 35, key: "buyback_rate", label: "Buyback rate", fmt: "pct" },
  { row: 36, key: "buybacks", label: "SYRUP buybacks", fmt: "usd" },
  { row: 38, key: "fdv", label: "SYRUP FDV", fmt: "usd" },
  { row: 39, key: "circulating_supply", label: "SYRUP circulating supply", fmt: "tokens" },
  { row: 40, key: "ps", label: "P/S multiple (FDV ÷ revenue)", fmt: "mult" },
  { row: 41, key: "price", label: "SYRUP price", fmt: "price" },
];
