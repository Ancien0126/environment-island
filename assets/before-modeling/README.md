# 模型交接接口（前端侧）

本工程不制作小岛、树、鱼或梯田的正式模型。当前 `public/assets/island/manifest.json` 的 `status` 为 `waiting`，只有空槽位示例；不是实际岛体布局。

建模同学交付到 `public/assets/island/`：`island.glb`、`fish.glb`、`tree.glb`、`terrace-segment.glb`、`manifest.json`。所有依赖纹理使用 GLB 内嵌或同目录相对资源，不使用远程 URL。前端目前未接入 Draco / Meshopt / KTX2 解码器，请导出未压缩标准 GLB。

坐标为 +Y 向上，+X 向东，−Z 向北，海平面 Y=0。岛体约 100 单位宽，根节点位置和旋转为零、缩放为 1。运行时不自动缩放、重新居中或修改坐标。静态地形中的 `water_surface` 和 `riverbed` 是独立命名节点；水面可以是 Mesh，也可以是包含多个 Mesh 的 Group。

动态模型采用静态网格实例绘制。支持一个 GLB 内的多网格、层级变换和原材质；不支持骨骼动画，当前不播放嵌入动画。鱼的运行时默认前向是 +Z，原点放身体中心；如最终约定 +X 前向，请统一调整 `src/scene.ts` 的鱼 `t.rotation.y`（添加相应固定偏角）或在建模软件中烘焙朝向。游速与大小不随数据变化。

清单完整样例见 [manifest.example.json](../public/assets/island/manifest.example.json)。`status: waiting` 会直接展示等待模型；交付时删除这个字段或改成 `ready`。字段与类型以 `src/types.ts` 的 `IslandManifest` 为准，由 `src/manifest.ts` 的 `validateManifest()` 验证：

```json
{
  "cellId": "r00c00",
  "slots": [
    {"position":[-9,8,-23],"rotation":[0,0,0],"scale":[1,1,1]},
    {"position":[-8,8.2,-22],"rotation":[0,0.7,0],"scale":[0.9,1.1,0.9]},
    {"position":[-7,8.4,-21],"rotation":[0,1.4,0],"scale":[1,1,1]},
    {"position":[-6,8.6,-20],"rotation":[0,2.1,0],"scale":[1,1,1]},
    {"position":[-5,8.8,-19],"rotation":[0,2.8,0],"scale":[1,1,1]},
    {"position":[-4,9,-18],"rotation":[0,3.5,0],"scale":[1,1,1]},
    {"position":[-3,9.2,-17],"rotation":[0,4.2,0],"scale":[1,1,1]},
    {"position":[-2,9.4,-16],"rotation":[0,4.9,0],"scale":[1,1,1]}
  ]
}
```

这是格式示例，不是已经核准的贴地坐标。林业可用格必须恰好 8 个槽位，农业可用格恰好 4 个，留白不可用格为 `[]`。两套网格各有 144 个不重复 ID，从 `r00c00` 到 `r11c11`。行北到南、列西到东；数组本身顺序不限，按 ID 关联数据。每格槽位依次启用，不重新随机抽位置。`rotation` 三轴均为弧度，`scale` 是三轴正比例。

`assets` 中键为 `island`、`fish`、`tree`、`terrace`；值是相对 `public/assets/island/` 的路径。`camera` 含 `position`、`target` 和可选距离范围。`scene` 含背景、环境光色和强度、太阳光色和强度及位置。`fish.min/max` 是严格在水下的活动包围盒、`fish.scale` 固定大小。`hotspots` 为点位 ID、世界坐标及含真实地区的标签。

应用接口：`src/scene.ts` 的 `loadIslandAssets(scene)` / `scene.loadIslandAssets()`；完成后自动建立实例池与点位按钮。`applyVisualState(scene, states)` 接收每层独立的来源年和视觉参数。`scene.resetCamera()` 仅在首次成功加载和用户点初始视角时改变镜头；年份和图表不会重设相机。`scene.getCamera()` 可读取视角用于联调。

鱼数量上限 60；单格树 8；单格梯田 4。空气采用雾层，不改光照。浊度暂用原水材质克隆后向灰绿插值的视觉示意，关闭时复制恢复原材质，不改鱼数量；没有把它当作物理光学模拟。真实浊度范围未核定，生产数据层不驱动它。

在根目录运行 `npm run assets:check` 检查清单与文件。缺主岛 GLB 时保留等待状态；单个动态模型缺失时保留能加载的岛体，并在“资料与来源”列出警告。替换完文件后点击页面“重新检查”；已加载后刷新页面可重新读取清单。

目前只用浏览器内存中的最小技术测试 GLB 检验加载、矩阵、实例数量和材质恢复，没有正式模型可供视觉验收。建模源文件、实际锚点贴地检查、材质名称与建模导出步骤由建模同学补充。最终交付后还须在真实岛体上检查全岛、北坡、梯田和浅水江湾视角。
