# 一座岛的环境年鉴 · 3D 资产

从西湾的木栈桥往北看，水下卵石、鱼群和远处山脊处于三个不同深度。往东转，田埂沿山坡弯曲，红瓦观测屋连着一条通往江湾的小路。五份课程说明与建模 prompt 提供分区和接口，参考图用于配色与微缩比例。岸线、物件和材质均由本地脚本生成。

![无灰霾的模型总览，48 条示意鱼，每个可用格 4 棵树或 2 片梯田](previews/overview.webp)

在项目根目录双击 `启动网页.cmd`，按窗口中的地址打开本地网站。鼠标左键拖动环绕、滚轮拉近、右键拖动平移。网页首页使用所选年份的数据与灰霾。上图使用固定美术验收值。

## 文件与坐标

正式目录为 [public/assets/island](../public/assets/island/)。[manifest.json](../public/assets/island/manifest.json) 版本 2.0.0，状态为 `ready`。四份标准 GLB 使用内嵌几何、PBR 材质和顶点色，Three.js 的 GLTFLoader 可直接读取。单位为场景世界单位。+Y 向上，+X 向东，−Z 向北。岛心靠近原点，水面 Y=0。加载后使用 GLB 的原变换。

| 文件 | 节点与原点 | 对应数据或用途 |
|---|---|---|
| `island.glb` | 根 `environment_island`，陆面 `island_ground`、河床 `riverbed`、外围河床渐隐 `offshore_fade`、独立水面 `water_surface` | 西湾、北坡、东田与岸边布景共用。水面承接 `fish.turbidity.waterHazeStrength` |
| `fish.glb` | `bay_fish` 原点在身躯中心，朝 +Z。子网格 `fish_body`、`tail_pivot` | `fish.bay.fishCount` 为长江干流的示意鱼数，0–60。活动盒由 `fish.min/max` 指定，中心深度 Y=−1.85 至 −0.61 |
| `tree.glb` | 根部原点，树干和圆冠合在 `slope_oak` | `forest.slope` 对应延安。按单格 `treeCount`（前端 `treeCounts[cellId]`）取前 0–8 个树位 |
| `terrace-segment.glb` | `terrace_plot` 的原点在地表基准面的中心，局部 +X 沿田埂，+Z 朝下一级田面 | `agri.terrace` 对应庄浪。按单格 `terraceCount`（前端 `terraceCounts[cellId]`）取前 0–4 个田位 |
| `manifest.json` | 相机、灯光、鱼群运动盒、两张网格、四个点位和预览参数 | `air.qingdao.airHazeStrength` 调节全场雾密度，青岛观测值保留 μg/m³ |

岛体的静态布景节点为 `boundary_woodland`、`shore_and_ridge_stones`、`field_station_and_jetty`、`survey_skiff`、`meadow_and_reeds` 和 `shoal_glints`。关闭林地图层后仍可看到岸边作为布景的树。只有北坡的 `slope_oak` 实例表示林地数值。

陆面、河床与外缘材质分别为 `island_ground_pigment`、`riverbed_pigment` 和 `offshore_fade_pigment`。水面为 `jade_water`，船为 `skiff_paint`，其余静态布景为节点名加 `_clay`。复用材质为 `fish_silver`、`fin_sage`、`oak_leaf_and_bark` 与 `terrace_soil_crop_rim`。鱼的整体游动由网页实例矩阵驱动。预留的 `tail_pivot` 在鱼体局部 Z=−0.60，可绕局部 Y 轴摆动。当前网页没有逐尾摆动，GLB 动画片段列表为空。

## 相机、光照与水体

首页相机位于 `[-42,70,99]`，观察点为 `[-8,0.2,4]`，距离范围 6–190。现有网页使用 38° 垂直视场与 ACESFilmic。总览预览将观察点移回岛中央，山林、梯田、江湾和低机位参数见 `preview.cameras`。

| 参数 | 初始值 / 验收端点 |
|---|---|
| 背景与环境光 | 背景 `#98c9c4`。环境光 `#e0eff5`，强度 1.27 |
| 方向光 | `#fff0d7`，强度 2.28，位置 `[-48,76,32]`，照向原点 |
| 空气灰霾 | `FogExp2`，颜色 `#abb3b4`。密度为 `0.018 × airHazeStrength`。验收值 0 与 0.55 |
| 清水 | 顶点基色 `#72c4ba`，材质颜色白色，不透明度 0.28，粗糙度 0.66，深度写入关闭 |
| 浑水美术预览 | 测试强度 0.8，材质乘色 `#819280`，不透明度 0.78。在同一鱼数、时间和相机下比较湾底石块与鱼影 |

正式网页保留现有的水体颜色插值。清单中的浑水不透明度已在验收脚本应用，留给前端接入。固定站点浊度的量程仍待核定，清水与浑水对照仅作渲染示意。首页年份和各数据层的实际来源年份由前端显示。

## 网格与启用顺序

两套网格各有 144 格，由北向南编行，由西向东编列。北坡有 68 个可用格、544 个固定树位。东坡有 116 个可用格、464 个固定田位。岸线、岩脊和留白处使用空数组。每年按 ID 查格、依次取前 N 个槽位。以下是正式农业清单中的完整一格。三元组依次为 XYZ 世界坐标、XYZ 欧拉角（弧度）及三个轴的缩放。

```json
{
  "cellId": "r00c04",
  "slots": [
    {"position":[17.8,9.64816,-8.20148],"rotation":[0,0.23052,-0.01765],"scale":[2.47484,0.74,0.6182]},
    {"position":[17.8,9.89229,-6.90148],"rotation":[0,0.23052,0.01573],"scale":[2.47476,0.74,0.6182]},
    {"position":[17.8,9.77747,-7.55148],"rotation":[0,0.23052,0.01318],"scale":[2.47467,0.74,0.6182]},
    {"position":[17.8,9.89906,-6.25148],"rotation":[0,0.23052,0.03395],"scale":[2.47588,0.74,0.6182]}
  ]
}
```

## 建模脚本与函数

下表路径以项目根目录为起点。使用 Node.js 24.20.0、Three.js 0.183.2，验收使用 Vite 7.3.8、Playwright 1.65.2 与本机 Edge。依赖版本由项目的 package-lock.json 锁定。布景种子 726041，每格种子按 19137 加行列偏移计算。外部素材和 API 成本为 0。

| 文件 | 函数与参数 | 返回值及修改范围 |
|---|---|---|
| `assets/modeling/terrain.mjs` | `shore(x,z)`、`elevation(x,z)`，参数为世界平面坐标 | 分别返回有符号岸距和曲面高度。改变岸线与湾口改前者，改变山高、田坡和滩底剖面改后者。两者会联动地形、河床与贴地槽位 |
| 同上 | `ground(x,z)`、`bow(x)` | 前者返回导出三角面上的插值高度。后者返回田埂在 Z 向的弯曲偏移，影响田坡和田位朝向 |
| 同上 | `gridSlots(kind)`，kind 取 `forest` 或 `terrace` | 返回 144 个 `{cellId,slots}`。移动一个区域，在对应分支改起点、间距或可用格判定。移动单格时按 row、col 改 X/Z，继续由 ground 求 Y；梯田旋转由相邻地面高差求得 |
| 同上 | `buildTerrain(shadows)`，shadows 为含 x、z、r、alpha 的地面遮阴列表 | 返回地面、河床、外缘和独立水面的 Mesh 数组。地表设色在同文件 `paintGround(x,z,y,shadows)`，返回线性 RGB 颜色 |
| `assets/modeling/props.mjs` | `plantTree(batch,x,y,z,s,kind,tint)`，传入几何批次、树根、比例、树种和颜色 | 将树干、树枝与树冠加入批次，返回 undefined。现有树种为 oak 与 pine。新增树种时在此增加分支，再在 `buildScenery()` 中选择，或由 `treeModel()` 选择为动态树 |
| 同上 | `treeModel()`、`fishModel()`、`terraceModel()` | 分别返回一个 Mesh、一个带尾部枢轴的 Group、一个 Mesh。依次控制复用树、鱼侧影与梯田横剖面 |
| 同上 | `buildScenery()`，无参数 | 返回 `{shadows,objects}`。树丛、岩脊、沉积滩、草、观测屋和码头都在此定位。房屋的 `cottage(batch,x,z,s,roof)` 和码头的 `makeJetty(batch)` 位于同文件 |
| `assets/modeling/mesh.mjs` | `Batch.mesh(name,mat?)`、`exportGlb(scene,filename)` | 前者合并批次并返回带顶点色的 Mesh；后者将 Three.js 场景写成自包含二进制 GLB，返回 Promise<void> |
| `assets/modeling/build.mjs` | 命令行入口，可选参数为目标目录 | 生成四个 GLB 和清单。修改首页镜头、太阳、鱼群活动盒与点位都在此文件；记录参数、失败原因与文件 SHA-256 到 `assets/modeling/build-log.json` |
| `assets/modeling/geometry-check.mjs`、`assets/modeling/preview.mjs` | Node 测试入口、浏览器验收入口；后者支持 `--dist` | 前者重读二进制并向实际三角面投射射线；后者运行临时本地服务，在 Edge 里加载网页并写出预览图与 JSON 结果 |

在工程根目录执行。直接运行第一行会重新生成正式资产。试做时可以在文件名后另传工作目录，例如 `node assets/modeling/build.mjs assets/draft`。如运行中断，可根据生成日志定位错误后重跑同一命令。

```powershell
node assets/modeling/build.mjs
node --test assets/modeling/geometry-check.mjs
npm run assets:check
npm test
npm run build
node assets/modeling/preview.mjs --dist
```

## 已验收的状态

两个独立 Node 进程重建，四份 GLB 和清单的 SHA-256 逐一相同。四项几何测试覆盖根变换、独立水面、全部可用槽位的贴地高度和鱼体相对河床、水面的净空。网页 36 项单元测试全部通过。旧的等待态测试读取原有 manifest.example.json；正式资产另由几何与浏览器测试覆盖。

浏览器直接打开构建后的 dist，核对鱼数 0、24、48、60，林地每格 0、4、8 棵，梯田每格 0、2、4 片，以及状态恢复和鱼群位移。最低档清空所有动态实例，最高档为 60 条鱼、544 棵树和 464 片田。合成测试档位只存在于验收时的浏览器会话。前端现行游动路径为椭圆绕行。

- [课程首页](previews/course-home.jpg) · [全岛中档](previews/overview.webp) · [关闭动态层](previews/empty.webp) · [全部启用](previews/full.webp)
- [北坡近景](previews/forest.webp) · [东坡梯田](previews/terraces.webp) · [沿江低机位](previews/low-angle.webp)
- [清水江湾](previews/bay-clear.webp) · [同机位浑水](previews/bay-turbid.webp) · [远山灰霾](previews/haze.webp)
- [浏览器验收记录](previews/verification.json) · [几何测试结果](previews/geometry-results.txt) · [生成日志和哈希](modeling/build-log.json)

交付前的等待态清单和前端交接说明保存在 [before-modeling](before-modeling/)。项目根 README 和早期浏览器验收报告记录的是正式模型接入前的状态。

