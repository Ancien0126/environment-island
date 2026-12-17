# 一座岛的环境年鉴

本地运行的 Three.js + ECharts 可视化课程工程。双击「启动网页.cmd」后打开终端中显示的网址。首页载入岛体、鱼群、林地和梯田模型。顶部「空气观测」和「农业观测」可浏览两类资料的全部 16 张表。点选网格或监测井可查看该点历史，点选日历可查看日均 PM2.5 和有效小时数。选择 2000–2025 范围内的观测期或趋势点会同步小岛年份。

## 当前交付情况

| 图层 | 实际接入 | 场景状态 |
|---|---|---|
| `fish.bay` | 2020–2025，6 条 kg 记录；2020 为公报倍数换算 | 数量映射可用，等待正式鱼和岛体模型 |
| `forest.slope` | 2000–2025 逐年 26 期，每期 144 格 | 按当年各格的林地占比映射树木数量 |
| `agri.terrace` | 2000–2023，24 年，每年 144 格 | 2024/2025 自动沿用 2023 |
| `air.qingdao` | 网格已载入 2000、2005、2006、2010、2015、2020、2021、2022、2023、2024、2025；独立公报对照为 2021–2025 | 网格均值驱动灰霾，缺年显示实际来源年 |
| `fish.turbidity` | 需订单审核，站点、单位与量程待核验 | 可选层默认关闭，真实映射未启用 |

完整来源、缺口和取得方式见 [data/SOURCES.md](data/SOURCES.md)。小组原说明为五份 Word。本轮取得的原始文件、边界与裁剪产物在 data/raw/。正式网页没有随机或合成观测值。测试中的“演示数据”仅存在于测试进程和临时目录。

## Windows 安装、启动和验收

正式课程目录：`D:\xxl\作业\大三\可视化\实验\课设\environment-island`。以下命令均在此目录执行（PowerShell）：

```powershell
Set-Location -LiteralPath 'D:\xxl\作业\大三\可视化\实验\课设\environment-island'
npm ci
npm run dev -- --port 5173
```

打开 `http://127.0.0.1:5173`。首次安装依赖需要网络；运行时所有脚本、数据、模型均走本地，不依赖 CDN 或付费 API。`启动开发.cmd` 可复用已安装依赖。浏览器使用支持 WebGL2 的现代 Edge / Chrome。

交付包内含已构建 `dist/`，查看无需安装 Node 依赖。安装 Python 后双击 `启动网页.cmd`，或运行：

```powershell
python -m http.server 4173 --bind 127.0.0.1 --directory dist
```

打开 `http://127.0.0.1:4173`。不要直接双击 `dist/index.html`，`file://` 无法按网页规则加载本地数据和模型。保持命令窗口运行，按 Ctrl+C 停止。

构建与检查：

```powershell
npm test
npm run build
npm run data:verify
npm run assets:check
npm run preview -- --port 4173
```

`npm run assets:check` 在 `status=waiting` 时列出缺的 GLB 并正常退出；正式清单标记为 ready 时缺文件会失败。浏览器自动验收需本机安装 Microsoft Edge；先启动 5173 开发预览，然后另开 PowerShell：

```powershell
node scripts/browser-check.mjs
# 检验生产构建：先启动 4173，再运行
$env:PREVIEW_URL='http://127.0.0.1:4173'
node scripts/browser-check.mjs
```

结果在 `reports/browser-results.json`，含桌面、平板和手机截图、实际导出的 CSV 和 PNG。它创建隔离的无头 Edge 会话，不操作个人浏览器资料；模型加载项使用内存中的最小技术 GLB，不会保存为正式岛屿资产。

## 交互约定

初始 2000 年且暂停，四个主开关开启，浊度关闭。拖动绕岛、滚轮缩放、右键拖动平移；移动设备使用 OrbitControls 触控手势。年份步进与播放均止于 2025；在 2025 点击播放会从 2000 重新播放。图表切换、年份与开关不改变视角。

每层独立解析来源年份：当年有效值 → 最近较早有效年 → 没有较早值时最早较晚年。`0` 是有效观测，`null` 是缺失；不会为了贴合时间轴插入假观测。选年与来源年同时显示。图上只有原始记录点，连线只辅助阅读，不提供插值数据；点圆点使全岛跳年。对比数字使用能比较的最早和最新记录。

图层名本身是图表入口；右侧“看数据”打开上次图层。青岛可以在“网格主序列”和“公报对照”之间切换，两者不混算。未接入图层保留空状态与缺口。手机图层默认收起，右上角展开；图表抽屉内容可滚动，底部保留导出。

## 数据文件、格式与预处理

目录：`data/raw/` 放原始资料（默认不提交）、`data/curated/` 放已核定小表，`public/data/` 为网页轻量 JSON；`scripts/` 为离线处理。原始 Word 不写入工程、不改写。

最小标量 CSV（`value` 空白 / null / NoData / NA 均导入成 null，真实零必须写 `0`）：

```csv
year,value,unit,region,source,method,reportYear
2020,1.2,kg,长江干流监测点位,2025年公报官方转载,2.4除以2换算,2026
2025,2.4,kg,长江干流监测点位,2025年公报官方转载,单位资源量原始值,2026
```

这是已接入序列的子集格式示例。正式数据使用完整来源 URL，见 `data/curated/fish.bay.csv`。列类型：year/reportYear 为整数，value 为有限数或空，unit/region/source/method 为字符串；source、unit、region 必填，不允许混合单位和地区。重复年份拒绝。

最小 JSON 包：

```json
{
  "id":"fish.bay", "title":"长江干流监测点位单位捕捞量 / 单位资源量",
  "unit":"kg", "region":"长江干流监测点位", "status":"verified",
  "description":"注明跨报告口径与换算依据", "sourceUrl":"https://example.org/report",
  "gaps":[],
  "records":[{"year":2025,"value":2.4,"unit":"kg","region":"长江干流监测点位","source":"报告及精确链接","method":"直接摘录","reportYear":2026}]
}
```

`example.org` 仅是说明格式，不是生产来源。`status` 为 `verified`、`missing`、`demo`；生产加载器拒绝 demo 包。缺资料包使用 `status=missing, records=[]`，不要放未经核定的工作参考值。记录来源不是网页选年，不能把来源 2020 的值写成 2000 记录。

空间记录增加 `validAreaM2`（平方米）和 `cells`，每个年份必须恰好 144 格：

```json
{"year":2023,"value":0.5,"unit":"ratio","region":"甘肃省平凉市庄浪县","source":"真实数据集版本和链接","validAreaM2":1800,
 "cells":[{"cellId":"r00c00","value":0,"validAreaM2":900},{"cellId":"r00c01","value":1,"validAreaM2":900}]}
```

上面只缩写展示前两格，不能直接作为完整包导入。完整可复制 144 格格式样例由下述命令输出到 `work/`，明确标为演示数据，不放进 `public/data/`：

```powershell
python scripts/make_grid_example.py --output work/grid-demo.json
```

正式空间包还须有 `boundary`（source/version/sha256/crs）；每格 `value` 是 0–1 比例或 null，`validAreaM2` 非负，非 null 值要求有效面积大于零。年度 value 必须等于有效格的面积加权均值，不能平均 144 个格子的百分比。前端图表会把 ratio 格式化成百分比，CSV 一直保留原始比例。

仅导入已核定 CSV，不做年份填补：

```powershell
python scripts/import_series.py --input data/curated/fish.bay.csv --template public/data/fish.bay.json --output work/fish-import.json
```

确认来源后再复制到正式路径。该脚本不允许把空间总量 CSV 当成逐格空间数据。重新生成交付中的小表：`python scripts/seed_data.py`（会覆盖五个现有数据包；接入新资料后不要随意重跑）。

栅格处理安装在项目独立环境：

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r scripts/requirements.txt
.\.venv\Scripts\python.exe tests/preprocess_check.py
```

原始栅格位于 `data/raw/`。行政边界 GeoJSON 使用 EPSG:4326，按来源冻结版本；陆域掩膜为有地理定位的栅格，大于 0 的有效值计入陆地。三层均对该图层各年度使用一套边界。

`scripts/prepare_clcd.py` 的 `main() -> None` 接收 `--input-dir`、`--boundary`、`--output-dir` 和 `--checksums`。校验表为以年份为键、作者公布的 MD5 为值的 JSON 对象。脚本逐年核验原 TIFF、截取延安区域，输出区域 TIFF、年度索引、源文件校验记录和所有已导入年份共有的非水体像元掩膜。新下载的文件加入校验表后，可重新汇总全部已取得年份。输入校验和、地理网格或类别异常时拒绝导入。

```powershell
python scripts/prepare_clcd.py --input-dir data/raw --boundary data/raw/yanan-osm-3020001.geojson --output-dir data/raw/clcd-yanan --checksums data/raw/clcd-checksums.json
python scripts/preprocess_raster.py --kind forest --resolution 30 --index data/raw/clcd-yanan/index.csv --boundary data/raw/yanan-osm-3020001.geojson --boundary-source "OSM relation 3020001" --boundary-version "2026-12-08, 0.002 degree simplification" --landmask data/raw/clcd-yanan/landmask.tif --source "CLCD v1.0.5" --source-version "common valid non-water CLCD pixels" --template public/data/forest.slope.json --output data/raw/clcd-yanan/forest.slope.json
```

青岛和庄浪也可在本地重新裁剪。两个预处理脚本的入口均为 `main() -> None`。`prepare_chap_pm25.py` 接收 `--input-dir`、`--boundary` 和 `--output-dir`，校验年度文件及变量，生成青岛逐年 TIFF、陆域掩膜、索引和源文件校验记录。`prepare_loess_terrace.py` 接收 `--archive`、`--boundary` 和 `--output-dir`，校验 v1 压缩包及栅格类别，生成庄浪逐年 TIFF、陆域掩膜和索引。文件校验、单位、网格或类别不符时拒绝导入。

```powershell
python scripts/prepare_chap_pm25.py --input-dir data/raw --boundary data/raw/qingdao-osm-3469133.geojson --output-dir data/raw/chap-qingdao
python scripts/preprocess_raster.py --kind pm25 --input-unit ug/m3 --scale 0.1 --resolution 1000 --index data/raw/chap-qingdao/index.csv --boundary data/raw/qingdao-osm-3469133.geojson --boundary-source "OSM relation 3469133" --boundary-version "2026-12-08, 0.002 degree simplification" --landmask data/raw/chap-qingdao/landmask.tif --source "ChinaHighPM2.5 v4" --source-version "CHAP Y1K v4, common valid land pixels" --template public/data/air.qingdao.json --output data/raw/chap-qingdao/air.qingdao.json
python scripts/prepare_loess_terrace.py --archive data/raw/LoessTerrace-30_1986-2023.zip --boundary data/raw/zhuanglang-osm-2696782.geojson --output-dir data/raw/loess-zhuanglang
python scripts/preprocess_raster.py --kind terrace --resolution 30 --index data/raw/loess-zhuanglang/index.csv --boundary data/raw/zhuanglang-osm-2696782.geojson --boundary-source "OSM relation 2696782" --boundary-version "2026-12-08, 0.00001 degree precision" --landmask data/raw/loess-zhuanglang/landmask.tif --source "LoessTerrace-30 v1" --source-version "common valid class pixels, 2000 to 2023" --template public/data/agri.terrace.json --output data/raw/loess-zhuanglang/agri.terrace.json
```

核对生成包的范围、值和来源后，用它更新 `public/data/` 下的对应 JSON，再运行 `npm run data:verify` 和 `npm run build`。青岛补年后会按新的共同有效像元重新汇总全部已导入年份。`seed_data.py` 可刷新鱼类和空气公报源表，已导入的主序列会保留。

共同处理：投影到等面积 EPSG:6933，固定包围盒、分辨率、最近邻重采样和像元中心边界判定，按北到南、西到东分成 12×12；每年相同变换与规则。记录有效面积与边界/陆域文件 SHA256。该方法是可复现像元近似，不是精确的分数像元海岸线积分。输入缺 CRS、重复年、分类不符、错误单位或全部无效会拒绝或产生明确 null，而非捏造覆盖率。

浊度先申请原始资料并核验同一干流站点，CSV 为 `station,timestamp,value,unit`，timestamp 使用 `2021-01-01T00:00:00+08:00` 格式，重复站点时间拒绝，零保留、空值跳过：

```powershell
python scripts/preprocess_turbidity.py --input data/raw/turbidity.csv --station "核验后的固定站名" --unit "核验后的单位" --source "原始来源URL" --output work/fish.turbidity.json
```

默认年度有效样本数至少 1642.5（即约 75% 四小时记录，实际整数要求至少 1643），不满足则该年 null。数量门槛不代表季节覆盖充分，仍须审查月份与缺测分布。核定后再在 `src/config.ts` 的 `fish.turbidity` 配置中增加 `range:[真实下限,真实上限]`，其后才可复制到生产目录；没有 range 的真实浊度包会被加载器拒绝。

## 接口与函数

下列均为实际文件和函数。`LayerData` / `Resolution` / `VisualState` / `IslandManifest` 的字段在 `src/types.ts`。

| 文件 | 签名、参数与返回 | 调用时机及非法/缺失处理 |
|---|---|---|
| `src/data.ts` | `loadLayerData(config:LayerConfig, signal?:AbortSignal):Promise<LayerData>` | 启动逐层读取 `/data/文件名`；网络、格式或单位错误转为 missing 包和具体 gaps，不使整页失败；demo 被拒绝 |
| `src/data.ts` | `validateLayerData(input:unknown, expectedId?:string):LayerData` | 导入后校验结构、有限值、重复年、同单位地区、144 格及面积汇总；返回排序副本；非法抛错 |
| `src/data.ts` | `resolveYear(records:RecordValue[], selectedYear:number):Resolution` | 每次选年按层解析，返回选年、来源年、原记录和 fallback；全缺失 sourceYear/record 为 null；非整数选年抛错 |
| `src/data.ts` | `normalizeValue(raw:number\|null,min:number,max:number):number\|null` | 固定量程归一化并夹到 0–1；null/非有限 raw 返回 null；非法量程抛错，原数据不改 |
| `src/data.ts` | `airStrength(raw:number):number` | 按固定浓度控制点线性查表；超界取端值，非有限值返回 0；不是浓度单位转换 |
| `src/data.ts` | `mapToVisual(config:LayerConfig,resolution:Resolution,enabled:boolean):VisualState` | 状态更新时返回鱼数量、逐格树/梯田数量或雾强度；关闭/缺失仅保留元信息，不输出动态参数；浊度无量程不归一化 |
| `src/store.ts` | `IslandStore.setYear(year:number):void` | 滑条、步进、播放和图表点调用；只接受 2000–2025 整数，更新订阅者，到 2025 停止；不操作相机 |
| `src/store.ts` | `IslandStore.setLayerVisible(id:LayerId,visible:boolean):void` | 独立开关，保留其他层；未知 ID 抛错 |
| `src/store.ts` | `play():void`, `pause(notify=true):void`, `visualStates():VisualState[]`, `subscribe(fn:()=>void):()=>boolean` | 播放计时器 850 ms/年；订阅取消函数移除监听；dispose 清理定时器 |
| `src/scene.ts` | `loadIslandAssets(scene:IslandScene):Promise<AssetResult>` / `scene.loadIslandAssets()` | 启动或重新检查；读取清单、主 GLB、复用 GLB；返回 ready/message/warnings；缺主模型等待、缺复用模型给警告，不用替代模型冒充 |
| `src/manifest.ts` | `validateManifest(input:unknown):IslandManifest` | GLB 加载前验证相对路径、坐标、光照、两套网格、槽位与点位；非法抛错，loader 转等待说明 |
| `src/scene.ts` | `applyVisualState(scene:IslandScene,states:VisualState[]):void` / `scene.applyVisualState(states)` | 每次资料/年份/开关变化；更新固定实例池、独立空气和水材质；缺失/关闭隐藏对应动态实例、恢复基础材质，不重设镜头 |
| `src/scene.ts` | `scene.registerSceneLayer(id:LayerId,apply:(state:VisualState)=>void):()=>void` | 新图层将其状态绑定到自定义 3D 对象；同 ID 重复注册抛错；返回解绑函数，注册时若已有状态会立即应用 |
| `src/scene.ts` | `getCamera():{position:number[],target:number[]}`, `resetCamera():void`, `zoom(factor:number):void`, `dispose():void` | 读取镜头、显式回首页、缩放与销毁；无模型时 reset 无操作，无 WebGL 时数据链仍运行 |
| `src/charts.ts` | `buildChartOption(layer:LayerData,year:number):EChartsCoreOption` | 打开抽屉/选年时组装图表；原年原值、选年与来源年标线；空序列仍返回坐标配置；浏览器运行环境 |
| `src/charts.ts` | `layerCsv(layer:LayerData):string`, `exportLayerCsv(layer:LayerData):void` | 导出原序列与空间逐格数据、有效面积、口径；UTF-8 BOM / CSV 引号转义，文本公式前缀防护；null 留空，不补年 |
| `src/charts.ts` | `exportChartPng(chart:EChartsType,layer:LayerData,year:number):void` | 将实际图表、选年、来源年、单位、地区、来源与缺口合成 PNG 下载；画布高度按来源长度增长 |
| `src/main.ts` | `window.environmentIsland = {store,scene,openChart,checkAssets,getChart}` | 页面启动完成后暴露的联调入口；`openChart(id)` 打开已注册图层，`checkAssets():Promise<void>` 重查模型，`getChart()` 返回实例或 null |

实际数据加载、状态更新和渲染调用链：`main.ts → loadLayerData → store.data → setYear/notify → resolveYear/mapToVisual → scene.applyVisualState + buildChartOption`。Python CLI 的参数是函数输入、JSON/CSV 文件为输出，错误返回非零退出码；入口均为各脚本 `main()`。

## 完整例子一：替换已有资料，保持相同场景映射

1. 复制 `data/curated/fish.bay.csv` 到 `data/raw/fish-reviewed.csv`，按相同监测范围与 kg 口径更新记录，保留来源 URL 和 2020 换算方法。原始值不先归一化。
2. 执行 `python scripts/import_series.py --input data/raw/fish-reviewed.csv --template public/data/fish.bay.json --output work/fish-reviewed.json`。重新打开 JSON 检查单位、地区、实际年份、缺口说明；不要直接删掉尚未解决的口径限制。
3. 审核通过后执行 `Copy-Item -LiteralPath work/fish-reviewed.json -Destination public/data/fish.bay.json`，再运行 `npm run data:verify` 和 `npm test`。这里 `verify_data.py` 末尾有本次基线的 6 值断言：**替换成不同的新资料时必须同步改成新审核值**，保留 schema 和换算校验；不要为通过测试改回旧数字。
4. 保持 `src/config.ts` 中鱼群 `range:[0,3]` 和 `LIMITS.fish=60` 不变；同样 1.2 kg 在新旧包中都映射 24 条，2.4 kg 都是 48 条。`npm run build` 更新 dist，重启或刷新网页验证 2000→来源2020、2025→来源2025、CSV 中只有真实年份。正式模型到位后再核对实际鱼影。

## 完整例子二：注册一个新图层，接通数据、图表和 3D

以 `fish.pond` 新鱼群为接口教学例子，不预置该站的真实资料。**先取得可比 kg 资料及建模同学提供的 `pond-fish.glb`**，没有数据时只注册 missing 包，不造数。

1. 在 `src/config.ts` 的 `LAYERS` 末尾添加（量程先经审核，示例继续用相同 kg 口径的 0–3）：

```ts
{ id:'fish.pond',name:'池塘鱼群',region:'核验后的实际地区',icon:'fish',kind:'fish',
  file:'fish.pond.json',defaultVisible:false,range:[0,3] }
```

`LayerId` 允许扩展字符串，不需改类型联合。将 `EXTENSIONS` 中对应待接入条目删除，避免重复显示。

2. 新建 `public/data/fish.pond.json`，按标量 JSON 格式填写 `id/region/unit/title/description/sourceUrl/gaps/records`。用 `import_series.py` 导入已审核 CSV。`LAYERS` 自动接通数据读取、开关、年份解析、图表菜单和两种导出，不需复制图表代码。

3. 新建 `src/pond.ts`，用建模方给出的固定世界坐标摆放同一模型的 60 个实例（以下代码以清单提供的 `pondSlots` 为输入，不随机换位置）：

```ts
import {Group} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import type {IslandScene} from './scene';
import type {Slot} from './types';

export async function attachPond(scene:IslandScene, pondSlots:Slot[]) {
  if(pondSlots.length!==60) throw new Error('需要60个固定鱼位');
  const model=await new GLTFLoader().loadAsync('/assets/island/pond-fish.glb');
  const group=new Group();
  for(const slot of pondSlots){
    const fish=model.scene.clone(true);
    fish.position.fromArray(slot.position);
    fish.rotation.set(...slot.rotation);
    fish.scale.fromArray(slot.scale);
    group.add(fish);
  }
  scene.scene.add(group);
  const unbind=scene.registerSceneLayer('fish.pond',state=>{
    group.visible=state.enabled&&state.available;
    group.children.forEach((fish,i)=>fish.visible=i<(state.fishCount??0));
  });
  return ()=>{unbind();scene.scene.remove(group)};
}
```

4. 在 `src/main.ts` 创建 `scene` 之后调用 `attachPond(scene, 建模同学提供的60个Slot)`，捕获模型错误并显示缺资产提示；热更新/卸载时调用返回的清理函数。固定 Slot JSON 放 `public/assets/island/pond-slots.json` 并用 fetch 读取，不使用临时随机点。这个示例采用普通克隆便于理解，规模大时仿照 `src/scene.ts` 的 InstancedMesh 批量绘制。注意克隆共享几何和材质，统一释放时只 dispose 一次。
5. 若需要场景点击入口，在 manifest.hotspots 添加 `{id:'fish.pond',position:[实际x,实际y,实际z],label:'真实地区 · 池塘'}`。前端根据 ID 打开图表。运行测试/构建；检查缺资料时不出鱼、零值确实 0 条、切年保留视角、关闭池塘不影响江湾。

这个例子复用已有 fish 数量映射。如果新指标不是 kg，应增加新的 config.kind、对应映射与单位测试，不能仅换单位标签沿用 0–3 kg。

## 改哪里

| 想改什么 | 文件 / 字段 |
|---|---|
| 固定原始量程、PM₂.₅ 控制点 | `src/config.ts` 的 LAYERS.range / AIR_POINTS；修改后重跑规则测试并更新口径说明 |
| 初始视角、背景和光照 | `public/assets/island/manifest.json` 的 camera / scene；由建模方提供最终方案 |
| 鱼总上限、单格树和梯田上限 | `src/config.ts` 的 LIMITS；树/梯田槽位数量与 `src/manifest.ts` 的固定 8/4 校验须一并更新 |
| 鱼速度、前向与路径 | `src/scene.ts` 的 updateBatches；固定种子 RANDOM_SEED、稳定鱼 ID |
| 替换模型或坐标 | `public/assets/island/` 的 GLB / manifest，参见 [assets/README.md](assets/README.md) |
| 浮动面板、响应布局 | `src/style.css`；控件结构和状态文案为 `src/main.ts` |
| 数据和核验缺口 | `public/data/*.json`、`data/curated/*.csv` 和 `data/SOURCES.md` |

## 可复现性、限制与验收路径

实际环境：Windows、Node 24.20.0、npm 11.19.0、Python 3.13.3；TypeScript 5.9.3、Vite 7.3.8、Three 0.183.2、ECharts 6.1.0、Vitest 4.1.12。Node 依赖完整版本锁定在 package-lock.json。Python 实测版本见 reports/environment.json，重建依赖时使用 scripts/requirements-lock.txt。固定种子 20261207；美术方向抽签 seed 825899969，仅影响界面方案记录，不影响数据。无付费 API、付费素材、外部遥测代码或密钥。

图层之间各自独立：鱼数量只看资源量；树/梯田按各自覆盖比例；空气只改雾，不改灯光；水浊度只改水材质。渲染截断不修改原序列。PM₂.₅ 灰霾和水浊度是示意，未声称物理光学精度。公报监测与网格估算不是同一统计总体；不能把动画当作治理因果的定量证明。

已执行：36 项单元断言、3 项 Python 预处理测试、12 项实际浏览器检查、生产构建、数据/资产 schema 检查和三宽度视觉检查。记录在 [reports/TEST-RESULTS.md](reports/TEST-RESULTS.md)。正式模型与三套区域栅格缺失的验收尚未完成，不将内存测试件算作正式模型验收。模型 GLB 到位后还要在真实岛体上检验锚点贴地、鱼在水下可见性、遮挡与近景细节。

同学验收路径：启动网页 → 确认首页 2000 暂停与“等待模型” → 点击江湾图层/看数据 → 核对选年2000、资料2020、1.2 kg及换算说明 → 点 2022 原始圆点，全岛到2022 → 时间轴2025显示2.4 kg → 导出 CSV/PNG → 查看空气公报的2023=29、2025=24 μg/m³及独立对照标签 → 关闭图表、关一层并拖年份 → 从2020播放并在2025自动停止 → 将年份恢复2000。模型到位后同视角对比2020/2025鱼群与灰霾，再返回原年；若网格仍缺失，灰霾保持基底并显示待接入。
