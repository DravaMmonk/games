# 可拼装的学习游戏引擎

在《证明完毕》里，玩家先学会从「A」和「A → B」推出「B」，再把同一条已知分给两条推理，最后将结论连成完整的证明。换成另一组命题，接线依然成立。

这套引擎让专题作者把值得学的判断写成可操作、可验证的谜题。《证明完毕》《状态之图》和《视觉完备》共用游戏大厅、拼装工作台、提交验证和关卡编辑器。

## 在游戏里做第一关

打开任意一款游戏，在设置中打开**开发者模式**。点关名或题面就能修改，也可以挑选已有玩法，新建一部自己的课程。用“试玩本关”检查玩家看到的开局，再把关卡或整部课程存为 JSON，或导出可直接游玩的 HTML。详见[从第一关到独立游戏](games/design/author-workflow.md)。

## 先试一关

使用 Node.js 22（22.15 及以上）或 Node.js 24，在仓库根目录执行以下命令。

```sh
cd site
npm ci
npm run dev
```

打开终端显示的地址，进入游戏大厅。选择《视觉完备》，在第一关依次点输入和输出端口接线，再点右下角的旗子提交验证。

在 `site/` 执行 `GAME=qed npm run build:game` 可单独构建《证明完毕》，产物位于 `dist-games/qed/`。要生成便于分享的单文件游戏，请在开发者模式中导出 HTML。

| 你想完成的事 | 从这里开始 |
| --- | --- |
| 从现有关卡样本开始出题 | [备课与导入](tools/ai-authoring/README.md) · [一把钥匙两把锁](tools/ai-authoring/examples/one-key.level.json) |
| 不写代码，编排一关并换上自己的标题 | [作者实作](games/design/author-workflow.md) · [新增一关](games/design/first-level.md) · [编辑器操作](games/kit/studio/README.md) |
| 从教学终点推导关卡，设计反例和暗示 | [课程设计](games/design/curriculum.md) · [写一关](games/design/writing-levels.md) |
| 设计键鼠和触控工作台 | [双端交互](games/design/engine-ui.md) |
| 开发计算、玩法和工具 | [引擎设计](games/design/engine.md) · [本地开发](site/README.md) |
| 评估发行、贡献和授权 | [发行与社区](games/design/release-community.md) |

[设计手册总览](games/design/README.md)区分现有入口、目标规范和设计示例。目标规范是下一步建设和验收的依据。

## 使用与授权

[代码许可](LICENSE)采用 MIT。[仓库游戏内容](LICENSE-CONTENT)采用 CC BY-NC-SA 4.0，包含关卡、测试、参考答案、译文及媒体等。商业发行需要逐项确认素材来源和授权。使用引擎开发自己的专题时，请单独管理原创内容和受限样例。项目从拼装解谜玩法汲取灵感，与《图灵完备》及其权利人无隶属关系。
