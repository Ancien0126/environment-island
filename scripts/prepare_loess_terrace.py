"""Verify a LoessTerrace-30 v1 archive and stage fixed-region binary annual TIFFs."""
import argparse
import csv
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

import numpy as np
import rasterio
from rasterio.io import MemoryFile
from rasterio.warp import transform_bounds
from rasterio.windows import from_bounds
from shapely.geometry import shape

ARCHIVE_MD5 = "99ada3f966c44b1554dc6c07d182d4ec"
RECORD_URL = "https://doi.org/10.5281/zenodo.17796301"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, required=True)
    parser.add_argument("--boundary", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()

    with args.archive.open("rb") as stream:
        if hashlib.file_digest(stream, "md5").hexdigest() != ARCHIVE_MD5:
            raise ValueError("LoessTerrace-30 archive does not match the v1 Zenodo checksum")
    boundary = shape(json.loads(args.boundary.read_text(encoding="utf-8-sig"))["geometry"])
    if not boundary.is_valid or boundary.is_empty:
        raise ValueError("Expected a valid WGS84 study area")

    out = args.output_dir
    out.mkdir(parents=True, exist_ok=True)
    shared_valid = None
    reference_grid = None
    rows = []
    with ZipFile(args.archive) as archive:
        for year in range(2000, 2024):
            entry = f"LoessTerrace-30_1986-2023/LoessTerrace-30_{year}.tif"
            with MemoryFile(archive.read(entry)) as memory, memory.open() as source:
                if not source.crs or not source.crs.is_projected or source.nodata != 255 or source.count != 1:
                    raise ValueError(f"Unexpected raster metadata: {entry}")
                grid = source.crs, source.transform, source.width, source.height
                if reference_grid is None:
                    reference_grid = grid
                if reference_grid != grid:
                    raise ValueError(f"Grid changed: {entry}")

                west, south, east, north = transform_bounds("EPSG:4326", source.crs, *boundary.bounds)
                window = from_bounds(west - 60, south - 60, east + 60, north + 60,
                                     source.transform).round_offsets().round_lengths()
                data = source.read(1, window=window, masked=True)
                if not np.all(np.isin(data.compressed(), (0, 1))):
                    raise ValueError(f"Unexpected terrace classes: {entry}")
                valid = ~np.ma.getmaskarray(data)
                shared_valid = valid if shared_valid is None else (shared_valid & valid)
                profile = dict(driver="GTiff", height=data.shape[0], width=data.shape[1], count=1,
                               crs=source.crs, transform=source.window_transform(window),
                               compress="deflate", dtype="uint8")
                target = out / f"zhuanglang-{year}.tif"
                with rasterio.open(target, "w", **profile, nodata=255) as crop:
                    crop.write(data.filled(255), 1)
            rows.append({"year": year, "path": str(target), "source": f"{RECORD_URL} · {entry}"})
            print(year, entry, "CRC and class codes verified")

    if not np.any(shared_valid):
        raise ValueError("The annual rasters have no common valid land cells")
    with rasterio.open(out / "landmask.tif", "w", **profile, nodata=0) as mask:
        mask.write(shared_valid.astype("uint8"), 1)
    with (out / "index.csv").open("w", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=["year", "path", "source"])
        writer.writeheader()
        writer.writerows(rows)


if __name__ == "__main__":
    main()
