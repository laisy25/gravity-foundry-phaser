# 验证记录 / Verification

## 环境

| 项 | 值 |
| --- | --- |
| OS | Windows 11 家庭版 中文版 (10.0.26300, build 26300) |
| Node.js | v24.14.0 |
| npm | 11.9.0 |
| 浏览器 | Google Chrome 159.0.8154.113（headless） |
| Phaser | 3.90.0（MIT，`vendor/phaser.min.js`，与 npm 包同版本） |
| Matter.js | 0.20.0（MIT；浏览器使用 Phaser 3.90.0 随附的 Matter 构建，Node 验收使用 `vendor/matter.cjs`，同样为 0.20.0） |

未运行 npm install、Vite、构建步骤或其他第三方服务。运行时只由静态服务器提供本地文件。

## 命令与结果

在仓库根目录：

```sh
npm start                # http://127.0.0.1:4173（端口占用时自动顺延）
npm test                 # Node / Matter 固定步进检查
npm run test:browser     # 需 Node >=22 和本机 Chrome/Edge；启动私有静态服务器和无头浏览器
node scripts/manifest.mjs --check   # 仅当已生成 MANIFEST.sha256 后
```

### 1. Node / Matter 确定性检查

```text
23/23 checks passed
```

覆盖：Matter 0.20.0、6 个唯一关卡、输入素材与参考数据同步、几何校验、每关 3 枚晶体、6 条参考路线、120 Hz 固定步长、非法/重复重力、初始下落、缺少晶体不能过关、坩埚块触发配重板与闸门锁存、熔渣失败与失败冻结、6 条路线胜利与星级阈值、两次独立运行完全一致、重置到零状态。

原始结果：[`evidence/levels-results.json`](../evidence/levels-results.json)。其中参考路线结果为：

| 关 | id | 完成用时 | 翻转数 / par | 晶体 |
| --- | --- | --- | --- | --- |
| 01 第一炉 | salvage | 2.96 s | 1 / 1 | 3/3 |
| 02 折返道 | switchback | 8.88 s | 4 / 4 | 3/3 |
| 03 配重门 | counterweight | 5.45 s | 3 / 3 | 3/3 |
| 04 熔渣沟 | slag | 5.97 s | 4 / 4 | 3/3 |
| 05 双轨秤 | see-saw | 6.92 s | 4 / 4 | 3/3 |
| 06 总成 | foundry | 9.22 s | 5 / 5 | 3/3 |

这些时间是 120 Hz 模拟时间，不是人工游玩统计。没有把结果当作真人难度证据。

### 2. Chromium 可玩性检查

```text
32/32 browser checks passed
```

覆盖：Phaser/Matter 版本、标题、六个 DOM 关卡按钮、六关数据、960×600 画布、16:10 CSS、时钟推进、核心下落、键盘方向键、`R` 重置、屏幕控制板、暂停、静音、关卡选择、6 条参考路线全部通关（每关 3/3 晶体、三星）、全部完成与最后结算、进度文字、浏览器内再次重放全部路线、同源资源、1024/390/1360 三视口无横向溢出、无控制台异常。

值得注意的实测值：

- 1360×1000：canvas CSS 946×591.25，页面 `scrollWidth = 1360`；
- 1024×768：canvas CSS 958×598.75，页面 `scrollWidth = 1024`；
- 390×844：canvas CSS 352×220，页面 `scrollWidth = 390`；屏幕方向按钮仍然可操作。

原始结果与截图为：

- [`evidence/browser-results.json`](../evidence/browser-results.json)
- [`evidence/01-level1-start.png`](../evidence/01-level1-start.png)
- [`evidence/02-all-levels-complete.png`](../evidence/02-all-levels-complete.png)
- [`evidence/03-mobile-390.png`](../evidence/03-mobile-390.png)

浏览器检查的全关胜利使用同一个物理内核、同一组预设时间点的重力命令；其中真实键盘检查只验证了方向键和 `R` 的现场输入。不能把“脚本可通关”说成“真实 GUI Agent 已独立通关”。

## 固定步进与可复现性

- 仿真步长 `STEP_MS = 1000/120`，每帧按累计时间补步；暂停时累计器和物理时间均冻结。
- 关卡输入只有几何、重力方向和时间，无随机数、网络、系统时间或输入设备依赖。
- 浏览器与 Node 的 Matter 版本均为 0.20.0；参考路线在两边都被重放。
- `tests/levels.test.mjs` 对每条路线做“两次全新运行逐字段一致”的断言。

## 已知边界

- 未验证 Firefox、Safari/WebKit、Linux/macOS 实机、真实手机硬件、触屏手感、低端机长时间帧率。
- 390 px 布局仅用无头浏览器设备指标验证，未做真实手机操作测试。
- 没有独立人类或 GUI Agent 的完整通关记录；`docs/agent-playtest.md` 是待执行的试玩方案。
- 没有对真实玩家的难度分布做统计；困难度由六关、每关 3 晶体、重力/惯性、重物锁存门、熔渣与 par 阈值构成。
- 浏览器检查依赖本机 Chromium 159；如找不到浏览器，脚本会以退出码 2 明确指出，不伪装成通过。
