"""Fixed-station annual median from audited four-hourly CSV; no actual observations bundled."""
import argparse,csv,json,math,statistics,datetime
from pathlib import Path
def main():
    p=argparse.ArgumentParser(description=__doc__)
    for key in ['input','station','unit','source','output']:p.add_argument('--'+key,required=True)
    p.add_argument('--min-samples',type=int,default=365*6*.75);a=p.parse_args()
    groups={};seen=set()
    with Path(a.input).open(encoding='utf-8-sig',newline='') as f:
        for row in csv.DictReader(f):
            if row['station']!=a.station:continue
            if row['unit']!=a.unit:raise ValueError('Inconsistent units')
            dt=datetime.datetime.fromisoformat(row['timestamp'])
            if dt.tzinfo is None:raise ValueError('Use ISO8601 timestamps with +08:00 timezone')
            dt=dt.astimezone(datetime.timezone(datetime.timedelta(hours=8)))
            if dt in seen:raise ValueError('Duplicate fixed-station timestamp')
            seen.add(dt)
            if row['value'].strip().lower() in ('','null','nodata','na'):continue
            value=float(row['value'])
            if not math.isfinite(value) or value<0:raise ValueError('Invalid turbidity')
            groups.setdefault(dt.year,[]).append(value)
    region='长江干流固定站点：'+a.station
    records=[dict(year=y,value=statistics.median(v) if len(v)>=a.min_samples else None,unit=a.unit,region=region,source=a.source,method=f'固定站点四小时样本中位数；n={len(v)}；阈值={a.min_samples}；缺测不填补；须先核定站点属于干流') for y,v in sorted(groups.items())]
    d=dict(id='fish.turbidity',title='固定站点年度浊度中位数',unit=a.unit,region=region,status='verified',records=records,sourceUrl=a.source,description='同一固定站点、原始四小时样本年度中位数。样本阈值只检查数量，不等同于季节覆盖充分；需检查采样分布后审核。',gaps=['尚须在 src/config.ts 核定并固定浊度 range，完成采样覆盖审查后才能用于真实场景。'])
    Path(a.output).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');print('Annual medians written; range review still required.')
if __name__=='__main__':main()
