# 可拆解插图工具

**现有入口。** 用于生成可展开、旋转和观察结构关系的教学插图。先决定玩家需要观察哪处连接或遮挡，再选择视角。若一幅静态图已能解释关系，保留静态阅读路径。

| 任务 | 入口 |
| --- | --- |
| 等距投影、几何与管线 | [iso-kit](iso-kit.mjs)、[lathe](lathe.mjs)、[tube](tube.mjs) |
| 装配间隙、支撑、遮挡和路径审查 | [audit](audit.mjs) |
| 旋转数据、显示与多视角审查 | [turn-build](turn-build.mjs)、[turn](turn.mjs)、[turn-audit](turn-audit.mjs) |
| 构建示例 | [状态之图](../../games/boxy/build.mjs)、[QED](../../packages/qed/scripts/build.mjs) |

从仓库根目录进入 `site/`，安装依赖后执行。

```sh
npm run figures
node ../tools/figures.mjs --check
```

首条命令会重写生成物。只验证时执行第二条，它在临时目录重建并逐字节比较。[生成清单](../figures.mjs)还包含大厅用的印刷机插图。应修改各自构建源，避免手改生成结果。

**目标验收。** 比较合拢、半开、展开和反向操作。旋转时观察关键连接有没有被挡住，缩小后标识能否分辨。关闭动画仍能定位结构。只作教学说明的插图不能改变题目计算。另见[工具许可](LICENSE)，发布插图前单独确认媒体权利。
