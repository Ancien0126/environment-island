"""Crop checksum-verified CLCD v1.0.5 COGs around a fixed WGS84 study area."""
import argparse
import csv
import hashlib
import json
from pathlib import Path

import numpy as np
import rasterio
from rasterio.warp import transform_bounds
from rasterio.windows import from_bounds
from shapely.geometry import shape

RECORD_URL = "https://zenodo.org/records/18180184"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input-dir", type=Path, required=True)
    parser.add_argument("--boundary", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--checksums", type=Path, required=True, help="JSON object mapping years to Zenodo MD5 values")
    args = parser.parse_args()
    checksums = json.loads(args.checksums.read_text(encoding="utf-8-sig"))
    boundary = shape(json.loads(args.boundary.read_text(encoding="utf-8-sig"))["geometry"])
    if not boundary.is_valid or boundary.is_empty:
        raise ValueError("Expected a valid WGS84 study area")
    if not checksums:
        raise ValueError("At least one CLCD year and published checksum are required")

    out = args.output_dir
    out.mkdir(parents=True, exist_ok=True)
    shared_land = None
    reference_grid = None
    rows = []
    inputs = {}
    for key, expected in sorted(checksums.items()):
        year = int(key)
        source_file = args.input_dir / f"CLCD_v01_{year}_albert.tif"
        with source_file.open("rb") as stream:
            if hashlib.file_digest(stream, "md5").hexdigest() != expected:
                raise ValueError(f"Zenodo MD5 mismatch: {source_file}")
        with source_file.open("rb") as stream:
            sha256 = hashlib.file_digest(stream, "sha256").hexdigest()
        with rasterio.open(source_file) as source:
            if not source.crs or not source.crs.is_projected or source.res != (30, 30) or source.count != 1:
                raise ValueError(f"Unexpected CLCD raster metadata: {source_file}")
            west, south, east, north = transform_bounds("EPSG:4326", source.crs, *boundary.bounds)
            window = from_bounds(west - 60, south - 60, east + 60, north + 60,
                                 source.transform).round_offsets().round_lengths()
            data = source.read(1, window=window, masked=True)
            transform = source.window_transform(window)
            grid = source.crs, transform, data.shape
            if reference_grid is None:
                reference_grid = grid
            if reference_grid != grid:
                raise ValueError(f"CLCD crop grid changed: {source_file}")
            valid = ~np.ma.getmaskarray(data)
            if np.any(valid & ((data.data < 1) | (data.data > 9))):
                raise ValueError(f"Unexpected CLCD class codes: {source_file}")
            land = valid & (data.data != 5)
            shared_land = land if shared_land is None else shared_land & land
            profile = dict(driver="GTiff", height=data.shape[0], width=data.shape[1], count=1,
                           crs=source.crs, transform=transform, compress="deflate", dtype="uint8")
            target = out / f"yanan-{year}.tif"
            with rasterio.open(target, "w", **profile, nodata=0) as cropped:
                cropped.write(data.filled(0), 1)
        url = f"{RECORD_URL}/files/{source_file.name}?download=1"
        rows.append({"year": year, "path": str(target), "source": url})
        inputs[key] = dict(source=url, filename=source_file.name, md5=expected,
                           sha256=sha256, bytes=source_file.stat().st_size)
        print(year, source_file.name, "MD5 OK, crop complete")

    if not np.any(shared_land):
        raise ValueError("No common valid non-water CLCD cells")
    with rasterio.open(out / "landmask.tif", "w", **profile, nodata=0) as mask:
        mask.write(shared_land.astype("uint8"), 1)
    with (out / "index.csv").open("w", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=["year", "path", "source"])
        writer.writeheader()
        writer.writerows(rows)
    (out / "inputs.json").write_text(json.dumps(inputs, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()

