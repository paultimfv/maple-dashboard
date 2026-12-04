// GET /api/forecast.csv — the engine's output at the sheet's defaults, one row per model row, columns C–I.
import { params, run, type Assumptions } from "@/lib/syrup-model";
import { forecastCsv } from "@/lib/model-csv";
import { modelActuals } from "@/lib/model-actuals";
import assumptions from "../../../../config/syrup-model-assumptions.json";

export function GET() {
  const a = modelActuals();
  return new Response(forecastCsv(run(a, params(a, assumptions as Assumptions))), { headers: { "content-type": "text/csv; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400", "access-control-allow-origin": "*" } });
}
