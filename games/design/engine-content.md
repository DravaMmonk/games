# 内容组织 · 一份题，多种编排

**现有入口。** 内容分为可复用的包和选择这些包的作品。源文件记录作者的声明，检查与试玩使用装配后的结果。先看 `inspect`，再决定改哪一层。

| 你的意图 | 所属位置 | 检查是否改对 |
| --- | --- | --- |
| 增加一道公共题，改变测试或参考构造 | `packages/<包>/levels/` | 在包里单独运行，再检查使用它的作品 |
| 提供新元件、词条或关联 | 所选包支持的 `parts/`、`entries/`、`relations/` 等 | 核对类型所属包、引用和消费者 |
| 选择依赖、标题、章节顺序 | `games/<作品>/game.json` | 核对 `packages`、`chapters` 和版本范围 |
| 编排某章顺序与地图 | `games/<作品>/chapters/` | 查看 `levels` 与可选 `rows`，实际走一次先修路线 |
| 只改一部作品中的共享文字 | `games/<作品>/overrides/` | 原包和另一作品的文字保持不变 |
| 追溯改动 | 各层的 `changes.jsonl`，以及版本控制差异 | 检查操作、原因、文件和日志外改动 |

## 读懂一条引用

[状态之图的作品声明](../state-graph/game.json)选中 `@state-graph/paper`。[章节文件](../state-graph/chapters/paper.json)引用 `state-graph/trace`。[关卡文件](../../packages/state-graph/levels/trace.json)里的 `@level.trace.title` 是本地文字键。相同的前缀在不同字段含义不同，由字段类型决定。

```json
{
  "machine": null,
  "chapter": {
    "title": "@course.eras.paper.chapter.title",
    "desc": "@course.eras.paper.chapter.desc"
  },
  "levels": ["state-graph/trace", "state-graph/lastStep", "state-graph/city"]
}
```

```sh
npm run --silent inspect -- state-graph chapter=@state-graph/paper
npm run --silent inspect -- --package state-graph level=state-graph/trace
npm run --silent inspect -- state-graph level=state-graph/trace
```

对照后两份输出可以找出作品覆盖。显示编号随编排变化。持久引用用稳定身份。不要把 `inspect` 输出整份粘回源文件，其中可能有展开的文字、来源键、全名和派生信息。

## 关卡的最小结构

关卡含至少一个任务。标题、共同引言和收束内容放在关卡层，任务各有 `id` 和玩法要求。任务字段由选定能力决定。例如[一拍延迟](../../packages/tick/levels/1-2.json)使用 `inputs`、`tests`、`want` 和 `solution`，[找路线](../../packages/state-graph/levels/trace.json)使用点、边和起终点。不要给所有玩法硬塞一套接线字段。

任务 ID 在作品内唯一，可以与所在关卡同名，不能借用其他关卡的身份。移动任务时保持 ID。拆分已发行任务时先列出旧档映射和旧成果处理方式，再改结构。源数据校验不能替代存档迁移。

## 编辑、依赖与覆盖

- `npm run op -- list` 列出可用操作和参数。`--package <包>` 打开包，作品名打开作品。一次变更集只写一个层。跨层时先让依赖可用，再添加消费者，撤回时反序操作。
- 一个变更集由 `ops` 数组和可选的 `why` 组成。`--file` 的路径相对发起 npm 命令的目录。先 `--dry-run` 看差异，确认后应用。完整样例见[新增一关](first-level.md)。
- 修改有序集合先看操作语义。整列表赋值会替换旧成员。托盘显示顺序、无序标签成员和先修关系各自独立。地图空位不能充当依赖。
- 作品先选直接及所需依赖，再放入关卡。要移除依赖，先处理引用它的章节和依赖它的包。清单写版本范围，`lock.json` 记录解析结果。升级时检查来源、版本及差异。
- 作品只覆盖类型政策允许的字段。公共关卡的文案可以局部覆盖，要改变公开规则则建立有独立身份的变体并重测。查看[类型政策](../kit/engine/kind-policy.js)。

**目标验收。** 两部作品共用一道题时，分别改变 A 的题名、B 的路线和源包的测试。前两次只影响各自作品，第三次应列出双方供复验。作者能定位每个最终值的声明与覆盖来源，撤销一次操作只恢复对应层。
