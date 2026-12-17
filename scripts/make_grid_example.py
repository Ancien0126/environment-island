"""Write a complete, explicitly labelled demo format example outside production data."""
import argparse,json,hashlib
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--output',required=True);a=p.parse_args();out=Path(a.output)
root=Path(__file__).resolve().parents[1]
if 'public' in out.parts or out.resolve().is_relative_to(root/'public'):raise ValueError('Demo output must not be saved under public/')
cells=[dict(cellId=f'r{r:02}c{c:02}',value=None if c==11 else 0.5,validAreaM2=0 if c==11 else 900) for r in range(12) for c in range(12)]
d=dict(id='agri.terrace',title='演示数据：完整144格格式样例',unit='ratio',region='演示地区',status='demo',description='仅用于理解文件格式；不是真实观测，不可用于成果图表。',sourceUrl='',gaps=['全部为演示数据'],boundary=dict(source='演示边界',version='demo',sha256=hashlib.sha256(b'demo').hexdigest(),crs='EPSG:6933'),records=[dict(year=2023,value=.5,unit='ratio',region='演示地区',source='演示数据',validAreaM2=132*900,cells=cells)])
out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');print(out)
