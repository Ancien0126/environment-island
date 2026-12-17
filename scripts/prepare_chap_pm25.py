"""Verify and crop CHAP v4 annual NetCDF files for preprocess_raster.py."""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import re

import numpy as np
import rasterio
from rasterio.windows import from_bounds
from shapely.geometry import shape

ANNUAL_FILE = re.compile(r"CHAP_PM2\.5_Y1K_(20(?:0[0-9]|1[0-9]|2[0-5]))_V4\.nc")
ZENODO_MD5 = dict(enumerate((
    "c2382335a8d03bbac0be4b4bbb83f3d8", "cf767a8708d670d667ee3361afe7a39a",
    "5f1b9c5624a4f4b26ac062daea116331", "3d804997cefbf42a7099c7ae59551d85",
    "09d9ec13d4e6b3ad792226676b0308aa", "7fbcc6c6641c2124e67aaf4c3157f79d",
    "a5157d4888b7f150c0ef75f2b17be076", "1f7d51de0abb23206477ab3642a450c0",
    "6f874ede13910e1875875537a084e571", "dcb2b47146b6fa8e2da9f5c47d547907",
    "b52874277d6e376ab4d89a5f9a106471", "5a944e71a03127ef6dcca4eddfe8de47",
    "fee023f9ef76dbb7c4e1c3dc804abeac", "076811cf62dc70aee8b5b3b57ffce2e6",
    "e8b2a8567b3e7112b108cda6fcdfd7f4", "ba03a02bb4e4082aa993ff8387e28eaa",
    "5b93a3cba04c910f32420b5069eff06b", "cf570537f85d45ef3501305354ef997e",
    "e5ad8460e2b3933a6082eab2dfceced6", "b2bbb5e17724504b6b86bab5d2b8d982",
    "5ff0cdf7630f4d359e24047e4cec6e28", "6e4bec8415f28f69950b19dbc91b3b7a",
    "f484925215022c1c8e415375a5c98f0a", "0e0c2b4479535e29efb6af5a27b43c2a",
    "cb330b15ad3b93887f27e879d52704a9", "aa2695d43d6d4bee438abb2cf49a85d3",
), start=2000))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input-dir", type=Path, required=True)
    parser.add_argument("--boundary", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()

    boundary = json.loads(args.boundary.read_text(encoding="utf-8-sig"))
    area = shape(boundary["geometry"])
    if area.is_empty or not area.is_valid:
        raise ValueError("Expected a valid WGS84 study-area feature")

    annual = {}
    for path in sorted(args.input_dir.glob("*.nc")):
        match = ANNUAL_FILE.fullmatch(path.name)
        if match:
            annual[int(match[1])] = path
    if not annual:
        raise ValueError("No ChinaHighPM2.5 v4 annual NetCDF files found")

    args.output_dir.mkdir(parents=True, exist_ok=True)
    out = args.output_dir
    rows = []
    inputs = {}
    reference_grid = None
    shared_valid = None
    for year, path in annual.items():
        with path.open("rb") as stream:
            md5 = hashlib.file_digest(stream, "md5").hexdigest()
        if md5 != ZENODO_MD5[year]:
            raise ValueError(f"Zenodo MD5 mismatch: {path}")
        with rasterio.open(path) as source:
            metadata = source.tags(1)
            units = metadata.get("units", "").replace("µ", "u").replace("μ", "u")
            if (source.count != 1 or metadata.get("NETCDF_VARNAME") != "PM2.5"
                    or units not in {"ug/m3", "ug m-3"} or source.nodata != 65535
                    or float(metadata["scale_factor"]) != 0.1
                    or float(metadata["add_offset"]) != 0):
                raise ValueError(f"Unexpected PM2.5 variable metadata: {path}")
            if source.crs is not None and source.crs.to_epsg() != 4326:
                raise ValueError(f"Unexpected CRS: {path}")
            grid = source.transform, source.width, source.height
            if reference_grid is None:
                reference_grid = grid
            if not grid[0].almost_equals(reference_grid[0], precision=1e-8) or grid[1:] != reference_grid[1:]:
                raise ValueError(f"Grid changed: {path}")

            # Include a two-pixel margin so the later equal-area warp has neighbours.
            west, south, east, north = area.bounds
            window = from_bounds(west - 0.02, south - 0.02, east + 0.02, north + 0.02,
                                 source.transform).round_offsets().round_lengths()
            data = source.read(1, window=window, masked=True)
            profile = dict(driver="GTiff", height=data.shape[0], width=data.shape[1], count=1,
                           crs="EPSG:4326", transform=source.window_transform(window), compress="deflate")
            target = out / f"qingdao-{year}.tif"
            with rasterio.open(target, "w", **profile, dtype="uint16", nodata=65535) as crop:
                crop.write(data.filled(65535), 1)
            valid = ~np.ma.getmaskarray(data)
            shared_valid = valid if shared_valid is None else (shared_valid & valid)
        record = 6398971 if year <= 2021 else 21770406
        url = f"https://zenodo.org/records/{record}/files/{path.name}?download=1"
        rows.append({"year": year, "path": str(target), "source": url})
        with path.open("rb") as stream:
            sha256 = hashlib.file_digest(stream, "sha256").hexdigest()
        inputs[str(year)] = {"filename": path.name, "source": url, "md5": md5, "sha256": sha256,
                             "bytes": path.stat().st_size}
        print(year, path.name, "MD5 OK")

    if not np.any(shared_valid):
        raise ValueError("The annual files have no common valid land cells")
    with rasterio.open(out / "landmask.tif", "w", **profile, dtype="uint8", nodata=0) as mask:
        mask.write(shared_valid.astype("uint8"), 1)
    with (out / "index.csv").open("w", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=["year", "path", "source"])
        writer.writeheader()
        writer.writerows(rows)
    (out / "inputs.json").write_text(json.dumps(inputs, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
