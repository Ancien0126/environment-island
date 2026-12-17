"""Fixed-boundary, fixed-land-mask, equal-area annual raster aggregation.

Sources are local files, not silently fetched. Administrative boundary must be GeoJSON
EPSG:4326. raster-index CSV: year,path. NetCDF total-PM2.5 may use a GDAL subdataset
path NETCDF:"path.nc":variable after verifying variable, scale and unit.
"""
import argparse,csv,hashlib,json,math
from pathlib import Path
def main():
    p=argparse.ArgumentParser(description=__doc__)
    for key in ['index','boundary','boundary-source','boundary-version','landmask','source','template','output']:p.add_argument('--'+key,required=True)
    p.add_argument('--kind',choices=['forest','terrace','pm25'],required=True)
    p.add_argument('--resolution',type=float,default=30);p.add_argument('--scale',type=float,default=1);p.add_argument('--offset',type=float,default=0)
    p.add_argument('--input-unit',default='class');p.add_argument('--source-version',required=True)
    a=p.parse_args()
    if a.resolution<=0 or not all(math.isfinite(v) for v in [a.resolution,a.scale,a.offset]):raise ValueError('Invalid numeric arguments')
    if a.kind=='pm25' and a.input_unit not in ['μg/m³','ug/m3']:raise ValueError('Verify the total PM2.5 variable and convert units before running (μg/m³)')
    import numpy as np, rasterio
    from rasterio.vrt import WarpedVRT
    from rasterio.enums import Resampling
    from rasterio.features import geometry_mask
    from rasterio.windows import Window
    from rasterio.transform import from_origin
    from shapely.geometry import shape,mapping
    from shapely import transform
    from shapely.ops import unary_union
    from pyproj import Transformer
    boundary=Path(a.boundary);b=json.loads(boundary.read_text(encoding='utf-8-sig'))
    if 'crs' in b and '4326' not in json.dumps(b['crs']):raise ValueError('GeoJSON boundary must use EPSG:4326')
    geom=unary_union([shape(f['geometry']) for f in b['features']]) if b.get('type')=='FeatureCollection' else shape(b['geometry'] if b.get('type')=='Feature' else b)
    if not geom.is_valid or geom.is_empty:raise ValueError('Invalid boundary geometry')
    geo=transform(geom,Transformer.from_crs('EPSG:4326','EPSG:6933',always_xy=True).transform,interleaved=False)
    geometry=mapping(geo)
    xmin,ymin,xmax,ymax=geo.bounds
    # Identical transform, resolution, mask, and grid are reused for every year.
    res=a.resolution;left=math.floor(xmin/res)*res;top=math.ceil(ymax/res)*res
    width=math.ceil((xmax-left)/res);height=math.ceil((top-ymin)/res)
    tr=from_origin(left,top,res,res);d=json.loads(Path(a.template).read_text(encoding='utf-8-sig'));records=[]
    expected={'forest':'forest.slope','terrace':'agri.terrace','pm25':'air.qingdao'}[a.kind]
    if d['id']!=expected:raise ValueError('Template does not match kind')
    rows=list(csv.DictReader(Path(a.index).open(encoding='utf-8-sig',newline='')))
    years=[int(r['year']) for r in rows]
    if len(set(years))!=len(years):raise ValueError('Duplicate year')
    if a.kind=='terrace' and any(y>2023 for y in years):raise ValueError('LoessTerrace-30 has no 2024/2025 observations; do not copy observations')
    land_path=Path(a.landmask)
    with land_path.open('rb') as stream:land_sha=hashlib.file_digest(stream,'sha256').hexdigest()
    opts=dict(crs='EPSG:6933',transform=tr,width=width,height=height,resampling=Resampling.nearest)
    with rasterio.open(a.landmask) as land_src, WarpedVRT(land_src,**opts) as land:
        for row in sorted(rows,key=lambda r:int(r['year'])):
            year=int(row['year']);cells=[];total=0.;total_area=0.
            with rasterio.open(row['path']) as src:
                if src.crs is None:raise ValueError('Input raster has no CRS')
                if a.kind=='terrace' and src.nodata==0:raise ValueError('Terrace 0 is non-terraced land: reconcile ambiguous nodata=0 metadata before processing')
                with WarpedVRT(src,**opts) as vrt:
                    for r in range(12):
                        for c in range(12):
                            x0=round(c*width/12);x1=round((c+1)*width/12);y0=round(r*height/12);y1=round((r+1)*height/12)
                            if x1<=x0 or y1<=y0:raise ValueError('Resolution too coarse for 12x12 grid')
                            win=Window(x0,y0,x1-x0,y1-y0);arr=vrt.read(1,window=win,masked=True);lm=land.read(1,window=win,masked=True)
                            inside=geometry_mask([geometry],out_shape=arr.shape,transform=vrt.window_transform(win),invert=True,all_touched=False)
                            valid=inside&~np.ma.getmaskarray(arr)&~np.ma.getmaskarray(lm)&(lm.data>0)&np.isfinite(arr.data)
                            values=arr.data[valid]
                            if a.kind=='forest':
                                # CLCD 5 = water; fixed landmask defines the coastline for every year.
                                values=values[(values>=1)&(values<=9)&(values!=5)]
                                value=float(np.mean(values==2)) if len(values) else None
                            elif a.kind=='terrace':
                                if np.any(~np.isin(values,[0,1])):raise ValueError('Unexpected terrace classification values; inspect source')
                                value=float(np.mean(values==1)) if len(values) else None
                            else:
                                values=values*a.scale+a.offset
                                if np.any(values<0):raise ValueError('Negative PM2.5: check NoData, unit and scale')
                                value=float(np.mean(values)) if len(values) else None
                            area=int(len(values))*res*res
                            if value is not None:total+=value*area;total_area+=area
                            cells.append(dict(cellId=f'r{r:02}c{c:02}',value=value,validAreaM2=area))
            record=dict(year=year,value=total/total_area if total_area else None,unit=d['unit'],region=d['region'],source=row.get('source') or a.source,validAreaM2=total_area,
                method=f'{a.source_version}; EPSG:6933; nearest resampling to fixed {res}m equal-area grid; pixel-centre boundary mask; fixed terrestrial mask; area weighted; scale={a.scale}, offset={a.offset}')
            if a.kind!='pm25':record['cells']=cells
            records.append(record);print(year,record['value'],total_area)
    d.update(records=records,status='verified' if any(r['value'] is not None for r in records) else 'missing',boundary=dict(source=a.boundary_source,version=a.boundary_version,sha256=hashlib.sha256(boundary.read_bytes()).hexdigest(),crs='EPSG:6933',landmaskSha256=land_sha,resolution=res,grid='12x12 north-to-south, west-to-east',bounds=[left,top-height*res,left+width*res,top]))
    # A successful import removes only old missing-file notes; scientific caveats stay in description.
    d['gaps']=[f'实际导入年份：{", ".join(map(str,sorted(years)))}；未导入年份不补造。']
    Path(a.output).parent.mkdir(parents=True,exist_ok=True);Path(a.output).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
if __name__=='__main__':main()
