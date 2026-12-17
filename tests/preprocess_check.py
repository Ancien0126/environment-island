"""Reproducible synthetic-raster tests. Outputs stay in TemporaryDirectory, never public/data."""
import unittest,tempfile,json,csv,subprocess,sys
from pathlib import Path
import numpy as np,rasterio
from rasterio.transform import from_origin
from pyproj import Transformer
ROOT=Path(__file__).resolve().parents[1]
class PreprocessTests(unittest.TestCase):
 def test_fixed_grid_area_zero_and_nodata(self):
  with tempfile.TemporaryDirectory(prefix='island-test-') as tmp:
   root=Path(tmp);xy=Transformer.from_crs('EPSG:4326','EPSG:6933',always_xy=True);lonlat=Transformer.from_crs('EPSG:6933','EPSG:4326',always_xy=True)
   x,y=xy.transform(108,36);x=round(x/30)*30;y=round(y/30)*30
   coords=[lonlat.transform(a,b) for a,b in [(x,y),(x+720,y),(x+720,y-720),(x,y-720),(x,y)]]
   (root/'boundary.geojson').write_text(json.dumps({'type':'Polygon','coordinates':[coords]}))
   tr=from_origin(x,y,30,30)
   def tif(name,arr,nodata):
    path=root/name
    with rasterio.open(path,'w',driver='GTiff',width=24,height=24,count=1,crs='EPSG:6933',transform=tr,dtype=arr.dtype,nodata=nodata) as dst:dst.write(arr,1)
    return path
   land=tif('land.tif',np.ones((24,24),dtype='uint8'),255)
   a=np.zeros((24,24),dtype='uint8');a[:,12:]=1;a[0:2,0:2]=255
   terrace=tif('terrace.tif',a,255)
   with (root/'index.csv').open('w',newline='') as f:
    w=csv.writer(f);w.writerow(['year','path']);w.writerow([2023,str(terrace)])
   out=root/'out.json'
   args=[sys.executable,str(ROOT/'scripts/preprocess_raster.py'),'--index',str(root/'index.csv'),'--boundary',str(root/'boundary.geojson'),'--boundary-source','test-only','--boundary-version','demo','--landmask',str(land),'--source','测试专用演示资料','--source-version','test-v1','--template',str(ROOT/'public/data/agri.terrace.json'),'--output',str(out),'--kind','terrace']
   subprocess.run(args,check=True,capture_output=True)
   d=json.loads(out.read_text(encoding='utf-8'));r=d['records'][0]
   self.assertEqual(len(r['cells']),144);self.assertEqual(r['cells'][0]['value'],None)
   self.assertEqual(r['cells'][1]['value'],0);self.assertEqual(r['cells'][-1]['value'],1)
   self.assertAlmostEqual(r['value'],288/572);self.assertEqual(r['validAreaM2'],572*900)
   subprocess.run(args,check=True,capture_output=True);self.assertEqual(json.loads(out.read_text(encoding='utf-8')),d)
 def test_series_import_preserves_zero_and_null(self):
  with tempfile.TemporaryDirectory(prefix='island-series-') as tmp:
   root=Path(tmp);d=json.loads((ROOT/'public/data/fish.bay.json').read_text(encoding='utf-8'))
   with (root/'data.csv').open('w',encoding='utf-8',newline='') as f:
    w=csv.writer(f);w.writerow(['year','value','unit','region','source']);w.writerow([2020,0,'kg',d['region'],'test-only']);w.writerow([2021,'','kg',d['region'],'test-only'])
   subprocess.run([sys.executable,str(ROOT/'scripts/import_series.py'),'--input',str(root/'data.csv'),'--template',str(ROOT/'public/data/fish.bay.json'),'--output',str(root/'out.json')],check=True,capture_output=True)
   out=json.loads((root/'out.json').read_text(encoding='utf-8'));self.assertEqual(out['records'][0]['value'],0);self.assertIsNone(out['records'][1]['value'])
 def test_fixed_station_turbidity_median(self):
  with tempfile.TemporaryDirectory(prefix='island-water-') as tmp:
   root=Path(tmp)
   with (root/'data.csv').open('w',encoding='utf-8',newline='') as f:
    w=csv.writer(f);w.writerow(['station','timestamp','value','unit']);w.writerows([['TEST',f'2021-01-01T{h:02}:00:00+08:00',v,'NTU'] for h,v in [(0,0),(4,20),(8,10),(12,30)]])
   subprocess.run([sys.executable,str(ROOT/'scripts/preprocess_turbidity.py'),'--input',str(root/'data.csv'),'--station','TEST','--unit','NTU','--source','test-only','--min-samples','4','--output',str(root/'out.json')],check=True,capture_output=True)
   d=json.loads((root/'out.json').read_text(encoding='utf-8'));self.assertEqual(d['records'][0]['value'],15)
if __name__=='__main__':unittest.main(verbosity=2)
