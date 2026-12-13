# 扩展包 · 把专题能力接到公共引擎

**目标规范。** 对“想教什么”的改动落在内容里。只有引擎还无法表达“怎样计算、怎样操作或怎样检查”时才扩展能力。把一个专题换成另一个专题，公共壳层不必识别两个专题的名字。

| 决定放在哪里 | 应负责 | 验收办法 |
| --- | --- | --- |
| 内核与公共壳 | 身份、装配、运行协议、进度、编辑操作、公共布局 | 不安装某专题时仍能载入另一专题 |
| 领域计算 | 原子、预设、状态转换、比较和错误位置 | 无浏览器即可跑固定用例 |
| 领域视图 | 画出值、采集玩家意图、提供可访问描述 | 换成表格或键盘路径后同解同判 |
| 内容包 | 可复用关卡、词条、工具定义和测试 | 不改执行代码即可换一批问题 |
| 作品 | 选择包和路线，定义作品自己的表述 | 改一部作品的章节不牵动另一部 |

## 现有入口

`packages/<id>/package.json` 的 `kind` 可选 `feature`、`ext`、`course`、`lib`。可分别参考 [circuit](../../packages/circuit/package.json)、[tick](../../packages/tick/package.json)、[state-graph](../../packages/state-graph/package.json) 和 [numlib](../../packages/numlib/package.json)。类别是用途提示。具体导入和对象权限以声明及校验为准。

```sh
npm run new-package -- my-topic --kind course --empty
npm run check -- --package my-topic
```

上例会创建新目录、清单、初始语言目录和锁。`--from <包>` 可复制已有包，复制前检查许可和所有跨包引用。只需另编课程时用[新作品流程](author-workflow.md)。

- **入口。** 包内 `core/index.js` 和 `view/index.jsx` 提供公共导出。`uses` 声明依赖。通过包名或 `包名/view` 使用已声明的公共入口。包内相对路径不能越界读取其他包的私有实现。
- **计算端。** 使用 `kernel` 和必要的 `kernel/words`。核心不读 JSX、CSS、浏览器布局或视图状态。公共入口见[内核](../kit/engine/index.js)。
- **界面端。** 可用 `kernel/view`、本包计算与声明过的依赖视图。可用的库和本地声明例外见[导入检查](../kit/engine/plugin-boundaries.js)。文字走目录，避免写在判定器里。
- **运行协议。** 对提供运行时的实现，核对 [contract.js](../kit/engine/contract.js) 中的 `vocabulary`、`prepare`、`spec`、`validate` 与 `play.open / play.attempt`。从 [tick 核心](../../packages/tick/core/index.js) 追到[视图入口](../../packages/tick/view/index.jsx)，观察如何让检查与实玩共享计算。

## 交付新能力

先给出一个现有机制无法表达的输入和预期，再写最小计算、边界用例、失败诊断、回放和两种输入方式。确定性计算只读取声明的参数、状态和可复现随机源。提供一个最小使用示例和一项已知限制。依次验证包、消费者、[迁移基线](../kit/engine/baseline.md)和桌面、触控实玩。

**信任边界。** JSON 内容验证、导入限制和代码审查承担不同职责。导入规则不能隔离恶意代码。社区上传默认按纯数据审核，拒绝执行任意脚本。运行第三方代码前需独立评审、隔离运行及资源限制。尚无可靠隔离时，只装经信任的实现。发行细则见[社区与发行](release-community.md)。
