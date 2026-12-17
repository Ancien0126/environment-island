"""Reduce delivered observations to the annual indicators shown on the island."""
import json
from collections import defaultdict
from pathlib import Path
from statistics import mean, median

folder = Path(__file__).resolve().parents[1] / "public" / "observations"
specs = [
    ("agri.erosion", "agri_china_soil_erosion_annual", "year", "soil_conservation_pct", mean),
    ("agri.cereal", "agri_china_fertilizer_cereal_annual", "year", "cereals_production_t", mean),
    ("agri.fertilizer", "agri_china_fertilizer_cereal_annual", "year", "fertilizer_npk_total_t", mean),
    ("agri.film", "agri_china_mulch_residue_samples", "sampling_year", "residue_kg_ha", median),
    ("agri.replenishment", "agri_shijiazhuang_replenishment_monthly", "month", "ecological_water_replenishment_100million_m3", sum),
]
series = {}
for point, filename, period, measurement, reduce in specs:
    table = json.loads((folder / (filename + ".json")).read_text(encoding="utf-8"))
    fields = table["fields"]
    period_col, value_col = fields.index(period), fields.index(measurement)
    grouped = defaultdict(list)
    for row in table["rows"]:
        if row[value_col] is not None:
            grouped[row[period_col][:4]].append(float(row[value_col]))
    # 2018 starts in September. Require all 12 months for annual water totals.
    series[point] = {year: round(reduce(values), 3) for year, values in sorted(grouped.items())
                     if reduce is not sum or len(values) == 12}
    print(point, len(series[point]))
table = json.loads((folder / "agri_north_china_groundwater_monthly.json").read_text(encoding="utf-8"))
fields = table["fields"]
area_col, aquifer_col, month_col, depth_col = map(fields.index, ("area", "aquifer", "month", "depth_anomaly_m"))
grouped = defaultdict(list)
for row in table["rows"]:
    if row[area_col] == "NCP" and row[aquifer_col] == "unconfined" and row[depth_col] is not None:
        grouped[row[month_col][:4]].append(float(row[depth_col]))
series["agri.well"] = {year: round(mean(values), 3) for year, values in sorted(grouped.items())}
(folder / "island-annual.json").write_text(json.dumps(series, separators=(",", ":")) + "\n", encoding="utf-8")
