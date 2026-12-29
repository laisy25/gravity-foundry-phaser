# 来源与授权 / Sources and licences

## 制作事实

- 本包是为一个合成游戏开发评测题从零制作的原创项目，不是任何真实客户的委托、脱敏项目或已验收案例。
- 题面、关卡、程序、测试、截图和文档由本项目的 AI 编程代理实际完成。没有人类专家评审、具名人类作者或真人试玩记录；不虚构这些身份。
- 没有使用真实生产数据、个人信息、有效凭证、客户内部资料，也没有复制其他仓库的游戏代码或素材。
- 没有外部图片、音频文件、字体文件或数据库；界面用系统字体栈，图形由 Phaser Graphics 程序绘制，音效由 Web Audio 现场合成。画面和测试截图为同一参考成品的产物。

## 本包原创内容

| 文件 | 来源 | 许可 |
| --- | --- | --- |
| `src/*.js`（levels、simulation、solutions、scene、main、audio） | 本项目从零编写 | MIT（`LICENSE`） |
| `tests/*.mjs`、`scripts/*.mjs` | 本项目从零编写 | MIT |
| `input/levels.json`、`input/reference-board.svg` | 本项目从零编写/绘制 | CC0-1.0（`LICENSE-CONTENT.md`） |
| `docs/*.md`、`README.md`、`THIRD_PARTY_NOTICES.md` | 本项目从零编写 | CC0-1.0 |
| `evidence/*.png`、`evidence/*.json` | 本项目参考成品与测试运行产出 | CC0-1.0 |
| `favicon.svg` | 本项目从零绘制 | CC0-1.0 |
| `index.html`、`css/style.css` | 本项目从零编写 | MIT（代码） / CC0-1.0（文字与设计） |
| `vendor/phaser.min.js` | Phaser 3.90.0，npm 包原样复制 | MIT（`vendor/LICENSE-phaser.md`） |
| `vendor/matter.cjs` | Matter.js 0.20.0，`build/matter.js` 原样复制并改扩展名供 Node 读取 | MIT（`vendor/LICENSE-matter.md`） |

## 第三方依赖与许可证

### Phaser 3.90.0

- 来源：<https://github.com/phaserjs/phaser>，npm `phaser@3.90.0`。
- 用途：游戏场景、Canvas 渲染、输入、缩放与文本。
- 许可：MIT；许可证全文随包放在 `vendor/LICENSE-phaser.md`。
- 调整：`dist/phaser.min.js` 原样分发，未改动。
- 浏览器使用 Phaser 3.90.0 随附的 Matter 0.20.0 核心；没有另行加载 CDN。

### Matter.js 0.20.0

- 来源：<https://github.com/liabru/matter-js>，npm `matter-js@0.20.0`。
- 用途：二维刚体物理、碰撞检测和固定步进求解。浏览器端经 Phaser 自带构建调用；Node 测试经 `vendor/matter.cjs` 调用同版本。
- 许可：MIT；全文随包放在 `vendor/LICENSE-matter.md`。
- 调整：Node 测试文件只是把 `build/matter.js` 改名为 `.cjs` 以便在 ESM 项目里用 Node 的 CommonJS 加载器读取，未改动源码。

### 系统字体

界面使用本机已有的 Segoe UI / Microsoft YaHei / Cascadia Mono 等字体栈；**仓库不包含任何字体文件**，也不要求下载字体。不同操作系统会回退到其系统字体。

## 授权范围

- **代码与测试**：MIT License，允许使用、复制、修改、合并、发布、分发、再许可和销售，保留版权声明与许可声明即可。
- **文档、关卡数据、原创视觉与截图**：CC0 1.0 Universal，作者放弃版权及相关权利，可用于任何目的。
- 两类许可均**允许 AI 模型训练、微调、评测、基准测试、复制、改写与再分发**；项目没有在这些权利上附加禁止 AI 训练的限制。
- 第三方 Phaser/Matter 的 MIT 许可同样允许上述使用；再分发时保留其版权声明和许可文本。

本文件是来源与授权说明，不替代正式许可证文本。如有冲突，以 `LICENSE`、`LICENSE-CONTENT.md` 和第三方许可证原文为准。

## 不包含的内容

- 真实委托、客户名称、报价、评审意见、会话记录、平台内部资料或凭证。
- 其他团队项目的源码、截图或素材；仓库中只有本包。
- 真实玩家行为数据、人类难度研究、第三方音频/图像/字体。
