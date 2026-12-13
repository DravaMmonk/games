# 迁移基线 · 验证旧作行为

**现有入口。** 适用于重组包、改名、替换计算或调整内容装配。迁移前保存一个可复现的旧版本，迁移后对同一批目标重新计算。命令在 `site/` 运行，示例使用同一工作副本的改动前后两个时点。

## 先保存，再比较

```sh
npm run baseline -- save state-graph
npm run baseline -- save --package tick
```

核对日志中的目标、关卡数、任务数和记录数。保存会重写同名文件。把仓库根目录下的 `output/modules-baseline/` 复制到独立、受控的位置以便复核。固定提交、依赖、运行环境和检查输出。确认原版的失败项得到解释后再做迁移。

```sh
npm run baseline -- compare state-graph
npm run baseline -- compare --package tick
```

不指定目标时，`save` 或 `compare` 覆盖作品和包。若旧快照在另一份副本，设置 `GAMES_BASELINE_ROOT` 指向存放快照 JSON 的目录。输出差异仍写到当前副本。快照可能含作者答案与未公开材料，按原内容权限保管。

## 结果解读

| 输出 | 含义与下一步 |
| --- | --- |
| `game-<id>.json` 或 `package-<id>.json` | 保存的名称、作者检查、结构和行为记录。采用内部编码，使用工具比较 |
| `*.diff.json` | 完整差异。终端只显示前一部分，逐个核对路径和前后值 |
| `outside the locked corpus` | 当前目标没有旧快照，另建新增目标清单 |
| `snapshot has no installed target` | 旧目标已移除或更名，检查映射或退役计划 |
| `no baseline observer` | 任务没有相应观察器，需补充观察或独立回归 |
| `0 differences` | 参与比较的记录未发现差异。另核对目标覆盖、原始检查状态和实际试玩 |

装配可包含未编入当前章节的其他关卡。日志中的结构数量与玩家实际路线长度可能不同。包级观察和整部作品中的工具供给也不同。两者都要验证。

## 有意改名时

仅在确认语义保持时提供映射。`compare --migration <文件>` 的路径按命令工作目录解析，默认也会读旧基线目录下的 `migration.json`。例如下列示意表示旧包 `old-topic` 改名为 `new-topic`。

```json
{"packageRenames":{"old-topic":"new-topic"}}
```

旧映射样本在 [tools/baseline-migrations](../../../tools/baseline-migrations/)。不要整份套用到新迁移。审核映射是否会吞掉真实变化。先比较原始差异，再比较必要的等价归一化结果。保留无法等价的反例、行为版本和回退措施。

## 签收

迁移负责人记录旧版、候选版、覆盖目标、未观察范围、预期差异、实际差异和理由。新输出不能反过来覆盖验收用的旧基线。最后以旧存档运行关键关卡，验证已保存组件、成本、首次分歧和恢复。实现见[入口](baseline.mjs)、[归一化](baseline-value.js)和[行为观察](baseline-reports.js)。
