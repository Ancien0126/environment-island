"""Validate/convert an already audited annual CSV to a layer JSON; no gap filling."""
import argparse, csv, json, math
from pathlib import Path
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--input',required=True);p.add_argument('--template',required=True);p.add_argument('--output',required=True)
    a=p.parse_args();d=json.loads(Path(a.template).read_text(encoding='utf-8-sig'));records=[];seen=set()
    with Path(a.input).open(encoding='utf-8-sig',newline='') as f:
        reader=csv.DictReader(f)
        if not {'year','value','unit','region','source'}.issubset(reader.fieldnames or []):raise ValueError('CSV 缺少必要列')
        for row in reader:
            year=int(row['year']);value=None if row['value'].strip().lower() in ('','null','nodata','na') else float(row['value'])
            if year in seen or not 1900<=year<=2100 or (value is not None and not math.isfinite(value)):raise ValueError('年份重复/越界或非有限值')
            if row['unit']!=d['unit'] or row['region']!=d['region'] or not row['source'].strip():raise ValueError('单位、地区与模板不一致或来源缺失')
            seen.add(year);r=dict(year=year,value=value,unit=row['unit'],region=row['region'],source=row['source'])
            for key in ('method','reportYear'):
                if row.get(key):r[key]=int(row[key]) if key=='reportYear' else row[key]
            records.append(r)
    if d['id'] in ('forest.slope','agri.terrace'):raise ValueError('空间图层必须使用 preprocess_raster.py，不能用总量替代逐格数据')
    d['records']=sorted(records,key=lambda r:r['year']);d['status']='verified' if any(r['value'] is not None for r in records) else 'missing'
    Path(a.output).parent.mkdir(parents=True,exist_ok=True);Path(a.output).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(f"Imported {len(records)} actual records to {a.output}; existing gap notes preserved for manual review.")
if __name__=='__main__':main()
