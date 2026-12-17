# 生态小岛数据 · 空气质量与农业

整理日期为 2026-12-09（北京时间）。CSV 使用 UTF-8 BOM、逗号分隔和英文列名。日期以北京时间为准。空白单元格表示缺值或指标未公开，程序读入时可转为 null。数据保持原单位，场景需要的归一化和素材数量可在现有后端计算。

## 空气质量

| 文件 | 粒度 | 用途 |
|---|---|---|
| air_china_annual.csv | 2016–2025，年 | 全国城市 PM2.5 长期变化 |
| air_china_monthly.csv | 2024-01–2026-10，月 | 339 城 PM2.5、PM10、O3、SO2、NO2、CO 和优良天数比例 |
| air_qingdao_annual.csv | 2021–2025，年 | 青岛公报年度 PM2.5 |
| air_qingdao_daily.csv | 2024-01-01–2026-12-07，日 | 青岛空气日历与同季对照 |

全国年值来自生态环境部 2024 年公报图 1-6 和 2025 年公报。全国月表取每份月报的**当月**数据。CO 的单位是 mg/m³，其余浓度列是 μg/m³。青岛年值沿用市级公报口径。

青岛日表来自 [中国空气质量历史数据](https://quotsoft.net/air/)，原始数据为中国环境监测总站发布的城市均值。用自然日内的 1 小时 PM2.5 均值计算日均，设 20 小时为最低有效门槛。表中 `valid_hours` 为实际小时数，`status` 记录缺测或小时不足。1,072 个日期中 1,048 天有有效日均值，22 天小时数不足，2 天缺归档记录。日表是基于小时归档计算的可视化序列，官方年均值应直接使用年表。

## 农业

| 文件 | 粒度与覆盖 | 用途 |
|---|---|---|
| agri_china_fertilizer_cereal_annual.csv | 1961–2024，全国年表 | 化肥施用及谷物总产量、水稻、玉米、小麦产量 |
| agri_china_cropland_npk_annual.csv | 1961–2023，全国年表，按元素与指标拆行 | 对比氮磷钾投入、产出、养分收支和矿物肥料投入 |
| agri_china_soil_erosion_annual.csv | 2019–2025，全国年表 | 全国水土流失面积及水土保持率 |
| agri_zhuanglang_terrace_annual.csv | 1986–2023，逐年，庄浪县 | 梯田面积年度变化 |
| agri_zhuanglang_terrace_2km.csv | 1986–2023，年 × 2 km 网格 | 小岛地图上的梯田空间变化 |
| agri_china_mulch_use_region_annual.csv | 1992–2022，地区 × 年 | 分地区农膜投入量和覆膜面积 |
| agri_china_mulch_residue_samples.csv | 2005–2020，采样记录 | 地膜残留点位图，共 3,145 条记录，其中 3,072 条有公开残留浓度 |
| agri_china_mulch_residue_region_year.csv | 2005–2020，地区 × 采样年 | 残留量均值、中位数和有效样本量 |
| agri_gansu_mulch_recovery_annual.csv | 2020、2022、2024、2025，甘肃 | 废旧农膜治理案例。2025 年公开数字采用处置率，见 `metric` |
| agri_north_china_groundwater_monthly.csv | 2005-01–2024-12，地区 × 含水层 × 月 | 使用论文图 3 的埋深距平、趋势和区间，适合直接画时序 |
| agri_north_china_groundwater_wells.csv | 2005-01–2024-12，井 × 月 | 190,832 条有效水井记录，适合点位图和钻取 |
| agri_shijiazhuang_replenishment_monthly.csv | 2018-09–2022-12，月 | 生态补水研究图 7，含模型与情景对比 |

### 来源与读图口径

- **化肥与谷物。** [FAOSTAT](https://www.fao.org/faostat/en/) 的 RFN、ESB 和 QCL 批量数据，地区是 `China, mainland`。RFN 的磷和钾按 P₂O₅、K₂O 报告，化肥合计是 N + P₂O₅ + K₂O。ESB 的养分收支保留原来的元素和单位，`fao_flag` 中 A 为官方值，E 为估计，I 为插补，X 为外部来源。谷物按 FAOSTAT 的 `Cereals, primary` 口径。
- **水土流失与梯田。** [全国水土流失数据目录](https://www.geodata.cn/data/datadetails.html?dataguid=230463164983742&docid=344) 配套的全国总量按各年水利部门公开监测结果整理，逐年链接在 CSV。庄浪数据取自 [LoessTerrace-30](https://doi.org/10.5281/zenodo.21272124)，以[庄浪县边界](https://geo.datav.aliyun.com/areas_v3/bound/620800_full.json)裁切等积投影栅格，再按像元面积加总。网格坐标为 WGS84 网格中心，网格面积仅计县内像元。梯田面积反映遥感分类，水土流失面积反映另一项监测指标。庄浪原先列出的 [2013–2017 年侵蚀分级统计表](https://www.ncdc.ac.cn/portal/metadata/baa317f9-1b5a-43ea-ab84-558186a9bfc9) 需要申请，未收录。
- **农膜。** 使用量来自 [Dryad Data S1](https://doi.org/10.5061/dryad.6hdr7srcd)，残留来自 [Dryad Data S2](https://doi.org/10.5061/dryad.5hqbzkhhp)。73 条未公开浓度的样本保留位置和年份并标记 `withheld_by_provider`。地区年度汇总仅统计有公开值的观测，区域间样本分布差异较大。采样点浓度、使用量和回收或处置率是三个不同指标。甘肃表保留列出的真实年份，2025 年用量和处置量来自当地公开报道。
- **地下水。** 来自 [论文及作者公开的数据仓库](https://github.com/YuanchengXu2718/GroundwaterNCP_open/tree/v1.0)，对应原选的 [Zenodo 记录](https://doi.org/10.5281/zenodo.15797080)。井表将原表展开成逐月长表，`depth_m` 表示埋深，数值下降表示水位向地表回升。超出作者定义范围的含水层类型保留原类型码并标为 `unclassified`。石家庄研究来自 [公开补水工作簿](https://doi.org/10.5281/zenodo.18278148)，其中情景和模型列按原口径保留。
- **三大主粮空间图层。** 当时选的 [国家生态科学数据中心 GeoTIFF](https://nesdc.org.cn/collection/view/681c745a7e28174acd11832e) 需要登录下载，未纳入这个包。全国化肥和谷物年表里的稻麦玉米产量可用于全国趋势图。
