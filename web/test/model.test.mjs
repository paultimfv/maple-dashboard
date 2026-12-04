// node --test test/   (Node 24 runs the TypeScript engine directly)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FIXTURE, params, run, INPUTS } from "../src/lib/syrup-model.ts";
import { actualsCsv } from "../src/lib/model-csv.ts";

const AS = JSON.parse(readFileSync(new URL("../config/syrup-model-assumptions.json", import.meta.url)));
const cols = run(FIXTURE, params(FIXTURE, AS));

// The sheet, every dollar row, columns C–I (screenshots of 3 Dec 2026). null = blank on the sheet.
const USD = {
  4: [203763644082, 304427076510, 292360000000, 523261496080, 936525493510, 1676179131000, 3000000000000],
  6: [null, 12564442805, 12187601374, 21813184186, 39040906388, 69874822428, 125060897940],
  8: [26441000000, 36676000000, 31896805070, 57088418187, 102175985460, 182873029880, 327303376690],
  12: [82449654, 2007349041, 1487230186, 2661822042, 4764088740, 8526693807, 15260947318],
  13: [187305215, 2105353779, 1867844184, 3343039206, 5983320893, 10708857032, 19166549979],
  14: [179002669, 2032578122, 1834055440, 3282564624, 5875084403, 10515137004, 18819832809],
  16: [254731700, 2463865676, 2557673858, 4577685899, 8193072828, 14663837549, 26245114154],
  17: [442036915, 4569219455, 4425518042, 7920725105, 14176393721, 25372694581, 45411664133],
  19: [57723505, 1314998294, 930376020, 1665172897, 2980301208, 5334097924, 9546887604],
  20: [55385100, 1295075644, 918721521, 1644313851, 2942968005, 5267279522, 9427297041],
  21: [24726147, 694558407, 298860565, 534896109, 957348947, 1713448633, 3066704388],
  22: [24250050, 645750000, 297660717, 532748639, 953505438, 1706569579, 3054392362],
  23: [0, 0, 318666908, 570345201, 1020795195, 1827003766, 3269943645],
  24: [0, 0, 298950015, 535056205, 957635485, 1713961474, 3067622264],
  25: [0, 95797078, 319940691, 572624999, 1024875542, 1834306709, 3283014342],
  26: [0, 91752478, 318723187, 570445929, 1020975475, 1827326429, 3270521142],
  28: [259790, 6172929, 11251412, 18843737, 33726234, 60362702, 108036250],
  29: [1665927, 7895605, 12270772, 20550949, 36781777, 65831467, 117824162],
  30: [1153122, 7373785, 4495595, 7529171, 13475597, 24118418, 43166780],
  31: [2819049, 15269390, 16766367, 28080120, 50257374, 89949885, 160990941],
  34: [0, 1272449.17, 1677556, 2340010, 4188114, 7495824, 13415912],
  36: [0, 2413622.21, 972982, 5616024, 10051475, 17989977, 32198188],
  38: [187096325, 397221254, 158002759, 263953130, 472419312, 845528923, 1513314848],
  39: [1154915586, 1216231641, 1267875000, 1267875000, 1267875000, 1267875000, 1267875000],
};
// Cells the screenshot cuts off: compare only the digits shown.
const TRUNC = { "4,3": 1e3, "4,4": 1e3, "4,5": 1e6, "4,6": 1e3, "6,6": 10, "8,4": 10, "8,5": 10, "8,6": 10 };
const PCT = {
  5: [null, 0.494, -0.0396, 0.7898, 0.7898, 0.7898, 0.7898], 7: [null, 0.0413, 0.0417, 0.0417, 0.0417, 0.0417, 0.0417],
  9: [0.1298, 0.1205, 0.1091, 0.1091, 0.1091, 0.1091, 0.1091], 11: [null, 0.1598, 0.122, 0.122, 0.122, 0.122, 0.122],
  15: [0.9557, 0.9654, 0.9819, 0.9819, 0.9819, 0.9819, 0.9819], 18: [0.0071, 0.0574, 0.0586, 0.0586, 0.0586, 0.0586, 0.0586],
  32: [0.0157, 0.0075, 0.011, 0.011, 0.011, 0.011, 0.011], 35: [0, 0.1581, 0.058, 0.2, 0.2, 0.2, 0.2],
};
const PS = [66.4, 26.0, 9.4, 9.4, 9.4, 9.4, 9.4];
const PRICE = [0.15, 0.32, 0.1354, 0.2082, 0.3726, 0.6669, 1.1936];

test("every row matches the sheet", () => {
  const bad = [];
  for (const [r, xs] of Object.entries(USD)) xs.forEach((want, i) => {
    if (want == null) return;
    const got = cols[i][r], t = TRUNC[`${r},${i}`];
    const ok = t ? Math.abs(Math.floor(got / t) - Math.floor(want / t)) <= 1 : Math.abs(got - want) <= 1.5;
    if (!ok) bad.push(`row ${r} col ${i}: ${got} vs ${want}`);
  });
  for (const [r, xs] of Object.entries(PCT)) xs.forEach((want, i) => {
    if (want != null && Math.abs(Math.round(cols[i][r] * 1e4) / 1e4 - want) > 1e-9) bad.push(`row ${r} col ${i}: ${cols[i][r]} vs ${want}`);
  });
  PS.forEach((want, i) => { if (Math.abs(Math.round(cols[i][40] * 10) / 10 - want) > 1e-9) bad.push(`row 40 col ${i}: ${cols[i][40]}`); });
  PRICE.forEach((want, i) => { if (Math.abs(Math.round(cols[i][41] * 1e4) / 1e4 - want) > 1e-9) bad.push(`row 41 col ${i}: ${cols[i][41]}`); });
  assert.deepEqual(bad, []);
});

test("acceptance figures", () => {
  const [, , , F, G, H, I] = cols;
  const usd = (got, want, l) => assert.ok(Math.abs(got - want) <= 1.5, `${l}: ${got} vs ${want}`);
  usd(F[31], 28080120, "2027 revenue"); usd(F[36], 5616024, "2027 buybacks"); assert.equal(F[41].toFixed(4), "0.2082");
  usd(G[31], 50257374, "2028 revenue"); assert.equal(G[41].toFixed(4), "0.3726");
  usd(H[31], 89949885, "2029 revenue"); assert.equal(H[41].toFixed(4), "0.6669");
  assert.equal(I[4], 3e12); usd(I[13], 19166549979, "2030 loan book"); usd(I[31], 160990941, "2030 revenue");
  usd(I[36], 32198188, "2030 buybacks"); usd(I[38], 1513314848, "2030 FDV"); assert.equal(I[41].toFixed(4), "1.1936");
});

test("MIP-021 tiers", () => {
  const on = run(FIXTURE, { ...params(FIXTURE, AS), mip021: true });
  assert.equal(on[3][35], 0.3); // 2027 monthly revenue $2.34M is above $2M
  const low = run(FIXTURE, { ...params(FIXTURE, AS), mip021: true, takeRate: 0.006 });
  assert.equal(low[3][35], 0.1);
});

test("actuals.csv lists every input row", () => {
  const lines = actualsCsv(FIXTURE).trim().split("\n");
  assert.equal(lines.length, INPUTS.length + 1);
});
