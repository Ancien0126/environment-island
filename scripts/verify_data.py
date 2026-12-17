"""Independent, dependency-free checks for delivery JSON and provenance."""
import json,math
from pathlib import Path
def check(d):
    assert d['status'] in ('verified','missing','demo')
    assert d['status']!='demo','Production must not ship demo data'
    years=[]
    for r in d['records']:
        assert isinstance(r['year'],int) and r['year'] not in years
        years.append(r['year']);assert r['unit']==d['unit'] and r['region']==d['region'] and r['source']
        assert r['value'] is None or isinstance(r['value'],(int,float)) and math.isfinite(r['value'])
        if 'cells' in r:
            assert len(r['cells'])==144
            assert len({c['cellId'] for c in r['cells']})==144
            valid=[c for c in r['cells'] if c['value'] is not None]
            for c in valid:assert 0<=c['value']<=1 and c['validAreaM2']>0
            area=sum(c['validAreaM2'] for c in valid)
            assert area==r['validAreaM2']
            assert (r['value'] is None) if not area else abs(r['value']-sum(c['value']*c['validAreaM2'] for c in valid)/area)<1e-7
    assert years==sorted(years)
    if d.get('comparison'):check(d['comparison'])
    print(d['id'], d['status'], len(d['records']), 'records')
root=Path(__file__).resolve().parents[1]
for path in sorted((root/'public/data').glob('*.json')):check(json.loads(path.read_text(encoding='utf-8')))
fish=json.loads((root/'public/data/fish.bay.json').read_text(encoding='utf-8'))
assert [r['value'] for r in fish['records']]==[1.2,1.5,1.8,2.1,2.3,2.4]
assert '换算' in fish['records'][0]['method']
print('All data packages valid. Missing datasets remain explicitly missing.')
