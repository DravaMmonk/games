# 新增一关 · 晚一拍的回声

这次从空内容包开始，复用 `tick` 的时序工作台和寄存器，写一关「回声」。玩家要让每一次击鼓都在下一拍响起。

在独立工作副本中从 `site/` 执行命令。先按[站点说明](../../site/README.md)安装依赖。确认 `rhythm-lab` 和 `echo-lab` 尚未使用。以下演示对应仓库的 `0.0.0` 依赖版本。前后两次清单设置属于模板准备，作者日常修改的题在第 2 步。

## 1 · 选择时序玩法

```sh
npm run new-package -- rhythm-lab --kind course --empty
```

打开 `../packages/rhythm-lab/package.json`，只将 `uses` 的值由 `{}` 改成 `{"tick":"^0.0.0"}`。保留脚手架生成的标题、描述键和语言目录，再生成依赖锁。

```sh
npm run deps -- lock --package rhythm-lab
```

## 2 · 填入自己的题

将下面内容保存为 `site/echo.json`。这是交给作者工具的一次变更集，无需手工生成语言键。

```json
{
  "why": "检验首拍与连续变化",
  "ops": [{
    "op": "level.add",
    "level": "echo",
    "data": {
      "title": {"zh": "晚一拍的回声", "en": "A beat later"},
      "intro": [{"t": {"zh": "上拍击鼓，这拍响起回声。开始前一片寂静。", "en": "Echo the previous beat. Start in silence."}}],
      "adds": ["tick/reg", "tick/keep"],
      "tasks": [{
        "id": "echo",
        "play": "tick/board",
        "brief": {"zh": "让回声比鼓点晚一拍。", "en": "Echo each drum hit one beat later."},
        "talks": true,
        "inputs": [{"name": "b", "label": {"zh": "鼓点", "en": "Drum"}}],
        "tests": [
          {"line": "....", "inputs": {"b": [1, 0, 0, 1]}},
          {"line": ".....", "inputs": {"b": [0, 1, 1, 0, 0]}}
        ],
        "want": {"say": {"tick/delayed": {"input": "b", "first": 0}}},
        "solution": [
          "r = tick/reg[reg=A, start=0]()",
          "k = tick/keep[reg=A](b)",
          "say <- r"
        ]
      }]
    }
  }]
}
```

`line` 的长度决定运行拍数，点表示外部线路不发言。`b` 提供本拍鼓点。`want` 选择固定的期望计算。参考解读出 A 的旧值，把本拍输入存入 A 供下一拍读取，并报出刚读到的旧值。

| 鼓点 | 期望 | 在检验什么 |
| --- | --- | --- |
| `1001` | `0100` | 首拍初值和末拍不补输出。直连第一拍就会失败 |
| `01100` | `00110` | 连续击鼓两拍就应听到两声回声，可排除只看变化的解 |

```sh
npm run op -- --package rhythm-lab --file echo.json --dry-run
npm run op -- --package rhythm-lab --file echo.json
npm run check -- --package rhythm-lab --authoring
npm run --silent inspect -- --package rhythm-lab level=rhythm-lab/echo
```

先看差异是否只涉及新关和包的语言目录。写入后查找 `rhythm-lab/echo` 的 `answer PASS (2 tests, 9 ticks)`。重复运行 `level.add` 会撞名，之后用构建工作区修改已有题。

## 3 · 在独立作品里验证

```sh
npm run new-game -- echo-lab --from state-graph --title 回声实验室
```

只对这个新空作品操作。在 `../games/echo-lab/game.json` 中把 `packages` 的值完整换成下方对象，其余字段保持原样。原模板的章节标题和描述可稍后在工作室改写。

```json
{
  "rhythm-lab": "^0.0.0",
  "tick": "^0.0.0",
  "numlib": "^0.0.0",
  "progress": "^0.0.0",
  "circuit": "^0.0.0",
  "wiki": "^0.0.0",
  "workshop": "^0.0.0"
}
```

```sh
npm run deps -- lock --game echo-lab
npm run op -- echo-lab chapter.set chapter=main path=levels 'value=["rhythm-lab/echo"]'
npm run op -- echo-lab override.put layer=@echo-lab kind=tag member=circuit/part name=circuit/primitives 'data={"values":{"add":["tick/reg","tick/keep"]}}'
npm run check -- --game echo-lab --authoring
GAME=echo-lab npm run build:game
```

`adds` 指定本关引入的工具。`circuit/primitives` 声明这些工具属于可直接使用的原子。包单独试题时工具可能齐全，漏掉作品里的原子声明仍会报 `not a primitive`。遇到这个错误先检查是遗漏起始工具，还是前置关本应产出该组件。

构建产物在 `site/dist-games/echo-lab/`。本地用 `npm run dev` 打开 `/game/echo-lab/index.html`，先把输入直接输出，再设置初值为 0，分别读写同一寄存器，检查第一拍纠正了什么。完成后再写一个能区分“上一拍”和“累计出现过”的测试。练习借用了模板与包资产，正式发行前检查[内容许可](release-community.md)。
