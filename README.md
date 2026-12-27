# UP主大乱斗 · 极限反击 V18

游戏保留单人对战、同机双人、四人乱斗、擂主之路、赵敏挑战和训练场。打开 `public/up-brawl/index.html` 即可离线玩。实时 3D 需要 WebGL 2，关闭实时渲染时会改用预渲染姿势。

![旭旭宝宝发动龙拳反轰](docs/images/counter.jpg)

## 如何练反击

在主菜单点「极限反击」，左右切换角色。点「实战练习」直接进入第 12 课。也可以进训练场，在「课堂」里选最后一课。

| 玩家 | 闪避 | 看到蓝光后重新点按 |
| --- | --- | --- |
| 1P | L | J |
| 2P | 3 | 1 |
| 手柄 | LB 或 RB | X |
| 触屏 | 闪避 | 亮起的反击键 |

空手闪避的前 6 帧内要有近战攻击真正进入判定范围。成功后有 27 帧（0.45 秒）可反击。按住攻击不会自动反击。对手仍可以拉开距离或再次闪避。投射物、道具、抓投、大招不会触发精准闪避。

课堂在陪练出拳时自动慢放，出拳前进度条会变金色。出现蓝光后再点一次攻击。训练场不会写入比赛战绩。正式比赛回放用绿色标记标出命中的反击。

| 角色 | 反击 | 起手帧 | 基础伤害 |
| --- | --- | --- | --- |
| Tim | 逆光回闪 | 5 | 14% |
| 旭旭宝宝 | 龙拳反轰 | 8 | 17% |
| 小Lin说 | 回调飞踢 | 5 | 14% |
| 何同学 | 反相脉冲 | 6 | 15% |
| 老番茄 | 爆茄回旋 | 6 | 15% |
| 罗翔 | 驳回重槌 | 8 | 17% |
| 中国BOY | 极限反肘 | 6 | 16% |
| 冯提莫 | 返场高音 | 5 | 14% |
| 赵敏 | 回潮推掌 | 7 | 16% |

## 动作和镜头

跑步起跳会接续上一步，落地按速度屈膝回弹，急停保留收步动作。实时 3D 渲染会根据关节位置放置命中火花。画舫灯会的回能提示在获奖选手状态栏里显示。双人近战有近景和短暂停顿，多人战会同时考虑其他选手的位置。设置可以关闭交手拉近和震动。减少动态效果模式会关闭冲击拉近和 3D 残影。

![八人主菜单](docs/images/home.jpg)

## 从源码构建

安装 Node.js 后在仓库根目录运行 `node tools/brawl-pack.mjs`，生成 `output/UP主大乱斗.html`。打包不需要额外依赖。可选运行 `node tools/brawl-serve.mjs` 预览，浏览器访问 [本地游戏](http://127.0.0.1:4194/up-brawl/index.html?v=18)。战绩和设置由本地浏览器保存，换浏览器、文件路径或端口后可能需要重新设置。

测试使用 Node.js 24、Playwright 和 Chrome。首次运行测试前可在仓库根目录执行 `npm ci` 安装测试依赖。打包后可在 PowerShell 运行以下命令。

```powershell
node --test tools/brawl-*.test.cjs tools/brawl-art.test.mjs
$env:BRAWL_HTML='output/UP主大乱斗.html'
node tools/brawl-combat.mjs
node tools/brawl-counter.mjs
node tools/brawl-moves.mjs
node tools/brawl-offline.mjs
node tools/brawl-interact.mjs local touch combo
```
