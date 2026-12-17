"""Schema examples only: no terrain, mesh, or GLB is generated."""
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'public/assets/island';root.mkdir(parents=True,exist_ok=True)
empty=[dict(cellId=f'r{r:02}c{c:02}',slots=[]) for r in range(12) for c in range(12)]
d=dict(version='1.0.0',status='waiting',assets=dict(island='island.glb',fish='fish.glb',tree='tree.glb',terrace='terrace-segment.glb'),
 camera=dict(position=[100,85,110],target=[0,0,0],minDistance=15,maxDistance=260),
 scene=dict(background='#dce9eb',ambientColor='#ffffff',ambientIntensity=1.8,sunColor='#ffffff',sunIntensity=2.5,sunPosition=[35,65,30]),
 fish=dict(min=[-38,-5,-10],max=[-15,-1,16],scale=[1,1,1]),
 grids=dict(forest=empty,terrace=empty),hotspots=[dict(id='fish.bay',position=[-25,2,4],label='长江 · 江湾'),dict(id='forest.slope',position=[-6,12,-22],label='延安 · 山坡'),dict(id='agri.terrace',position=[24,8,-1],label='庄浪 · 梯田'),dict(id='air.qingdao',position=[10,29,-8],label='青岛 · 空气')])
for name in ['manifest.json','manifest.example.json']:
 p=root/name
 if name=='manifest.json' and p.exists():continue
 p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Manifest examples written. Empty slots mean unavailable cells. Replace with author coordinates before setting status=ready.')
