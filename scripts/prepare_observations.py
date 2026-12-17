"""Build compact, column-indexed observations from the delivery CSV files."""
import csv
import json
import sys
from pathlib import Path

source = Path(sys.argv[1])
target = Path(__file__).resolve().parents[1] / "public" / "observations"
target.mkdir(exist_ok=True)
for path in sorted(source.glob("*.csv")):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.reader(stream)
        fields = next(reader)
        rows = [[v or None for v in row] for row in reader]
    with (target / (path.stem + ".json")).open("w", encoding="utf-8") as out:
        json.dump(dict(fields=fields, rows=rows), out, ensure_ascii=False, separators=(",", ":"))
    print(path.stem, len(rows))
