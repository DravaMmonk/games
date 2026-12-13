# 工作室预览性能测量

**现有入口。** [preview.mjs](preview.mjs)测量作者工具在 Node 进程中的耗时。默认预览使用空变更集并关闭检查。它不能代表玩家画布帧时、完整保存耗时或网络延迟。

## 在 site 目录运行

```sh
node --import ../games/kit/engine/package-imports.mjs ../games/kit/engine/bench/preview.mjs --target game state-graph
node --import ../games/kit/engine/package-imports.mjs ../games/kit/engine/bench/preview.mjs --tools --target package tick
```

去掉筛选时，默认覆盖所有已安装的包和作品。`--tools` 切换到词汇、名称和项目列表工具。仅排查单次执行时可用 `--sample preview game state-graph`。批量模式每个目标启动三个新进程，每个进程连续运行两次。

## 如何读一行结果

- `target` 标出工具、层和目标。`first` 与 `second` 分别为三次进程中首次与再次调用的中位耗时，单位毫秒。进程首次调用不等于磁盘完全冷启动。
- `samples[].times` 为经过时间，`cpu` 为进程消耗的 CPU 毫秒，`hashes` 为两次结果序列化后的摘要。先确认输出可比，再讨论加速。
- 同目录中的 JSONL 为历史样本。比较新旧版本时固定设备、Node、依赖、作品规模和后台负载。记录三组原始值，波动明显时补测。摘要变化先查输出差异与必要的顺序变化。

**目标验收。** 除空预览外，在真实工作室中测一次改单词、移动一关、批量换测试并应用。分别记录输入到预览、检查完成、落盘完成的时间，确认旧响应不会盖掉新值。玩家侧测法另见[检查与试玩](../../../design/rules-and-checks.md)。
