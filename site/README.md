# 本地开发与构建

**现有入口。** 站点提供游戏大厅、作品页面和本地工作室。命令定义见 [package.json](package.json)。使用与 CI 一致的近期 Node.js 22（至少 22.15，需支持 `node:module.registerHooks`）或 Node.js 24。以下命令从仓库根目录开始。

```sh
cd site
npm ci
npm run dev
```

使用终端显示的开发地址。`/` 打开游戏大厅 `/game/index.html`，各游戏有独立入口，例如 `/game/state-graph/index.html`。新建作品后若路由没有更新，重启开发服务。项目根目录的 `package.json` 不包含这些 npm 脚本。

## 编辑与诊断

另起终端时先进入 `site/`。`npm run studio` 启动本地编辑器，使用 `127.0.0.1:5274/studio.html`。该模式具有本地写入能力，限可信开发环境。见[工作室操作](../games/kit/studio/README.md)。

| 目的 | 命令 | 注意事项 |
| --- | --- | --- |
| 读一关 | `npm run --silent inspect -- state-graph level=state-graph/trace` | 适合查看装配后文字和引用 |
| 验证一个作品 | `npm run check -- --game state-graph --authoring` | 按需核对作品内容与参考解 |
| 验证一个包 | `npm run check -- --package tick --authoring` | 还需检查使用该包的作品 |
| 静态检查 | `npm run lint`、`npm run lint:kit` | 分别看站点和内核、包代码 |
| 引擎回归 | `npm test` | [测试工作流](../.github/workflows/test-kit.yml)只运行装配和基本行为测试 |
| 按需核对词条与插图 | `npm run words -- --check`、`npm run figures -- --check` | 独立于常驻测试 |
| 更新插图 | `npm run figures` | 重新写入生成文件，检查差异后提交 |
| 启动检查 | `npm run check` | 装配可发现的作品和包，加载运行时与视图。教学评估见[验收说明](../games/design/rules-and-checks.md) |

缺少 `espree` 或 `esbuild` 时先确认在 `site/` 安装了含开发工具的锁定依赖。若 `kernel` 导入失败，优先使用已有 npm 脚本，它们会注册公共模块入口。同名包和作品用 `--package` 与 `--game` 区分。

## 游戏内开发者模式

三款游戏都能从“设置 → 开发者模式”进入[原位创作](../games/design/author-workflow.md)。作者可在当前关微调文案与规则，按章节整理关卡，再用单关或课程 JSON 交换内容。可选的[备课工具](../tools/ai-authoring/README.md)在游戏外独立使用。

本地开发服务器导出独立游戏时会读取生产构建的离线运行文件，避免把开发服务脚本写进作品。首次使用或修改玩法代码后，在 `site` 下运行 `npm run build:games`，再用 `npm run test:developer` 验证配置文件往返、独立游戏、编辑恢复与进度隔离。浏览器测试使用 Playwright，可通过 `CHROME` 指定 Chromium 路径。

## 双端交互回归

常驻用例以引擎基本行为为边界。需要排查样式时可用 `npm run styles` 查看分区统计，数值不参与验收。浏览器脚本共用 `play-test.mjs` 加载本地成品、隔离存档和模拟触摸。修改功能后，由实现者在对应玩法里从头操作并查看实际画面，复核正常与错误反馈。参考[检查与试玩](../games/design/rules-and-checks.md)。

在 `site/` 目录先运行完整构建，再用 Playwright 在隔离的浏览器中检查本地成品。设置环境变量 `CHROME` 可以指定已安装的 Chromium 可执行文件。

```sh
npm run build:games
npm run test:screen
npm run test:engine
npm run test:panels
npm run test:assembly
```

大厅测试包含卡通、简约和夜间主题、静音与音量、错答与锁定提示、系列和章节跳转、关卡侧栏、直接进关、继续关卡、收起题面、提示、找路、真值表改错、图像电路、提交后查看结果、另存电路、导入导出与无效文件保护、接线显示、托盘、详情返回和撤销。默认测试 1366 像素宽的桌面和[两种最低游玩尺寸](../games/design/engine-ui.md#当前版本的操作)，可通过环境变量 WIDTHS 指定逗号分隔的宽度。屏幕测试另行检查小屏提示、旋转恢复、快捷键隔离和未保存的编辑。固定栏测试使用长电路检查到顶、到底时的自动收展和验证期间的监视锁定。在真实触屏设备上还需复核手指遮挡、浏览器地址栏收起、安全区与软键盘。

托管时，完整发布 `dist-games/` 中的大厅、共享资源和各作品子目录。将站点入口指向该目录里的 `index.html`。

## 选择构建范围

```sh
GAME=state-graph npm run build:game
```

上述 POSIX 命令只重建 `dist-games/state-graph/`。需要大厅和离线缓存时运行完整构建。

```sh
npm run build:games
npm run preview:games
```

完整构建先清理 `site/dist-games/`，再写入大厅、各作品和服务工作线程。预览从站点根路径进入，单作路径为 `/state-graph/index.html`。验收时核对首载、刷新、版本更新和离线恢复。

`npm run publish:content -- state-graph` 校验并更新已有构建目录里的内容资产，要求目标页面已经存在。它不会重新打包代码或完整离线清单。`npm run publish -- <包名>` 属于包版本工具，会更改本地版本和发布工件。两者都不用于普通预览。

[部署工作流](../.github/workflows/deploy-games.yml)仅在 GitHub Actions 手动运行「Deploy games」时发布。提交到 `main` 保留自动测试，公开站点继续使用上次发布的版本。手动发布前确认[授权、版本和恢复](../games/design/release-community.md)。
