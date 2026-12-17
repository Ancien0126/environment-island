#!/usr/bin/env python3
"""Process dataset 2 CSV files to JSON format for observations"""
import json
import csv
from pathlib import Path
from typing import List, Dict, Any

def read_csv_to_json(csv_path: Path) -> Dict[str, Any]:
    """Read CSV and convert to fields+rows JSON format"""
    with open(csv_path, 'r', encoding='utf-8-sig') as f:
        reader = csv.DictReader(f)
        fields = reader.fieldnames or []
        rows = []
        for row in reader:
            # Convert to list maintaining field order, preserve None for empty values
            row_values = [row[field] if row[field] else None for field in fields]
            rows.append(row_values)

    return {
        'fields': list(fields),
        'rows': rows
    }

def main():
    # Base paths
    input_dir = Path('D:/visualizationFinalProject/数据集2/extracted')
    output_dir = Path('D:/visualizationFinalProject/environment-island/public/observations')
    output_dir.mkdir(parents=True, exist_ok=True)

    # CSV files to process
    csv_files = [
        'air_china_annual.csv',
        'air_china_monthly.csv',
        'air_qingdao_annual.csv',
        'air_qingdao_daily.csv',
        'agri_china_fertilizer_cereal_annual.csv',
        'agri_china_cropland_npk_annual.csv',
        'agri_china_soil_erosion_annual.csv',
        'agri_zhuanglang_terrace_annual.csv',
        'agri_zhuanglang_terrace_2km.csv',
        'agri_china_mulch_use_region_annual.csv',
        'agri_china_mulch_residue_samples.csv',
        'agri_china_mulch_residue_region_year.csv',
        'agri_gansu_mulch_recovery_annual.csv',
        'agri_north_china_groundwater_monthly.csv',
        'agri_north_china_groundwater_wells.csv',
        'agri_shijiazhuang_replenishment_monthly.csv'
    ]

    processed = []
    for csv_file in csv_files:
        input_path = input_dir / csv_file
        if not input_path.exists():
            print(f"Warning: {csv_file} not found, skipping")
            continue

        json_file = csv_file.replace('.csv', '.json')
        output_path = output_dir / json_file

        try:
            data = read_csv_to_json(input_path)
            with open(output_path, 'w', encoding='utf-8') as f:
                json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
            processed.append(csv_file)
            print(f"✓ {csv_file} -> {json_file} ({len(data['rows'])} rows)")
        except Exception as e:
            print(f"✗ {csv_file}: {e}")

    print(f"\nProcessed {len(processed)}/{len(csv_files)} files successfully")

if __name__ == '__main__':
    main()
