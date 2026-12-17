"""Rebuild the small, manually verified source tables. Never generates raster observations."""
import json, csv
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/data'
NR7 = 'https://cdn.climatepolicyradar.org/navigator/CHN/2026/china-7th-national-report-nr7-2026_4cb05024b160b272e39b20bfea9fab6c.pdf#page=147'
FISH = 'https://nyncw.cq.gov.cn/zwxx_161/ywxx/202604/t20260408_15596444.html'
def save(name, data):
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
def main():
    fish = dict(id='fish.bay', title='长江干流监测点位单位捕捞量 / 单位资源量', unit='kg', region='长江干流监测点位', status='verified',
        description='2021–2024 年国家报告表列单位捕捞量，2025 年公报称单位资源量，按可比 kg 指标衔接；监测努力量细节未完全列出，不能解释为总资源量。折线只连接真实资料年，不进行年度插值。示意鱼数量不是实测尾数。',
        sourceUrl=NR7, gaps=['2020 年无独立原表，按 2025 年 2.4 kg 为 2020 年两倍换算；保留公报报告精度。','跨报告监测点位与捕捞努力量的完整说明尚未取得，图表标出口径衔接假设。'], records=[])
    for year,value in zip(range(2020,2026),[1.2,1.5,1.8,2.1,2.3,2.4]):
        source = f'中国第七次生物多样性国家报告（2026），PDF 第 147–148 页，长江干流监测点位单位捕捞量；{NR7}' if 2021<=year<=2024 else f'长江流域水生生物资源及生境状况公报（2025 年），2026-04-08 官方转载；{FISH}'
        method = '由 2025 年公报换算：2.4 kg ÷ 2 = 1.2 kg，非 2020 年原表直接值' if year==2020 else '国家报告表中原始值（公斤）' if year<2025 else '2025 年公报单位资源量原始值（千克）'
        fish['records'].append(dict(year=year,value=value,unit='kg',region=fish['region'],source=source,method=method,reportYear=2026))
    save('fish.bay.json',fish)
    definitions=[
      ('forest.slope','延安林地有效面积加权占比','陕西省延安市','ratio','https://zenodo.org/records/18180184','CLCD 林地类别码 2；固定陆域及边界、固定 12×12 网格。全国森林覆盖率不驱动延安场景。',['CLCD v1.0.5 分类表已核验，2 为林地、5 为水体。2000–2025 年度栅格待取得。', '延安 OSM 边界已定位；固定边界文件与陆域掩膜待落盘。']),
      ('agri.terrace','庄浪梯田有效面积加权占比','甘肃省平凉市庄浪县','ratio','https://zenodo.org/records/17796301','LoessTerrace-30 v1：0 为非梯田，1 为梯田；资料实际止于 2023 年。2024–2025 解析至最近较早有效年。',['已核验 v1 为 1986–2023 年、1.3 GB ZIP，尚未取得并裁剪本地原始栅格。','缺少固定版本庄浪县行政边界及固定陆域掩膜；保留基础地形。']),
      ('air.qingdao','青岛年度 PM₂.₅ 网格估算','青岛固定陆域','μg/m³','https://data.tpdc.ac.cn/en/data/6168e75d-93ab-4e4a-b7ff-33152e49d0bf/','年度总 PM₂.₅ 按固定陆域面积加权。公报站点统计为独立对照，不混入网格主序列。',['尚未取得并裁剪 ChinaHighPM₂.₅ 年度总量网格与固定陆域边界。','已核验作者 Zenodo 21770406 v4 列有 2022–2025 年 Y1K、M1K、D1K 产品；2000–2021 另见 3539349。目录覆盖不等于本地已接入。']),
      ('fish.turbidity','长江固定站点年度浊度','待核定固定站点','待核定','https://www.geodata.cn/data/datadetails.html?dataguid=66000938869648&docId=3319','目标采用同一固定站点及统一采样规则的年度中位数；核验前不设真实量程。',['2021–2023 年数据需要加入订单审核后获取，未下载。','元数据列举蚌埠闸、李集桥、大屈等站点，与长江干流标题有疑点，须核对真实干流站点。','浊度单位、有效覆盖及固定归一化量程尚未核定。'])]
    for id,title,region,unit,url,description,gaps in definitions:
        d=dict(id=id,title=title,region=region,unit=unit,sourceUrl=url,description=description,gaps=gaps,status='missing',records=[])
        target = OUT / f'{id}.json'
        if target.exists():
            existing = json.loads(target.read_text(encoding='utf-8-sig'))
            if existing['status'] == 'verified' and existing['records']:
                d = existing
        if id=='air.qingdao':
            sources=[
              'https://www.qingdao.gov.cn/zwgk/xxgk/sthj/gkml/hygk/202206/t20220601_6090650.shtml',
              'https://www.qingdao.gov.cn/zwgk/zdgk/tjsj/hjzkgb/202305/t20230505_7172242.shtml',
              'https://www.qingdao.gov.cn/zwgk/zdgk/tjsj/hjzkgb/202406/t20240623_8091867.shtml',
              'https://www.qingdao.gov.cn/zwgk/xxgk/sthj/gkml/hygk/202506/t20250606_9623105.shtml',
              'https://www.qingdao.gov.cn/zwgk/zdgk/tjsj/hjzkgb/202606/t20260623_10640698.shtml']
            c=dict(id='air.qingdao.bulletin',title='青岛公报 PM₂.₅ 年均浓度',region='青岛市公报监测统计范围',unit='μg/m³',status='verified',description='2021–2025 青岛生态环境状况公报及官方发布会。独立站点统计对照；不替代固定陆域网格均值，不驱动主场景灰霾。',sourceUrl='https://www.qingdao.gov.cn/zwgk/zdgk/tjsj/hjzkgb/',gaps=[],records=[])
            for year,value,url in zip(range(2021,2026),[28,26,29,26,24],sources):
                c['records'].append(dict(year=year,value=value,unit=c['unit'],region=c['region'],source=f'{year} 年青岛市生态环境状况公报 / 官方解读；{url}',method='原始公报 PM₂.₅ 年均浓度，保留 μg/m³；不使用 AQI 跨年比较',reportYear=year+1))
            d['comparison']=c
        save(id+'.json',d)
    raw=ROOT/'data/curated';raw.mkdir(parents=True,exist_ok=True)
    for d in [fish,json.loads((OUT/'air.qingdao.json').read_text(encoding='utf-8'))['comparison']]:
        with (raw/(d['id']+'.csv')).open('w',encoding='utf-8-sig',newline='') as f:
            writer=csv.DictWriter(f,fieldnames=['year','value','unit','region','source','method','reportYear']);writer.writeheader();writer.writerows(d['records'])
    print('Wrote 5 layer packages, 6 verified fish records, 5 independent air comparison records.')
if __name__=='__main__':main()
