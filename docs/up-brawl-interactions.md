# UP主大乱斗 V6 · 动作、抓投和场内道具

进入「训练场」，在角色下方点「连招」查看三段命中姿势。左右方向键与左上角箭头都可翻页。「慢动作」按三分之一速度依次播放三招，点「看定格」能提前回到三幅定格画面。关掉预览不会改变选人结果。需要 WebGL 2 和已开启的「实时 3D 角色」。

## 角色动作

所有角色继续使用玩家提供的两张四人图所对应的造型。站姿、重心、步宽、抬脚高度、跨步、跳跃、闪避、三次普通攻击、专属技及投掷随动由实时骨架驱动。受击、被举起和投出对手时会切换面部表情。伤害达到 100% 时保留濒危状态。实时 3D 不可用时，游戏使用原有的预渲染帧和简化投掷姿态，保留同一套判定。

| 选手 | 第一击 | 第二击 | 第三击 | 投掷收势 | 平投基础伤害 |
|---|---|---|---|---|---:|
| Tim | 镜头前顶 | 低位直拳 | 抬腿高踢 | 副手托腕，向前送出 | 14% |
| 旭旭宝宝 | 刺拳 | 后手摆拳 | 双拳砸落 | 两脚扎稳，双拳下压 | 18% |
| 小Lin说 | 金币挑击 | 低扫腿 | 转身高踢 | 掌心上挑，后腿抬起 | 14% |
| 何同学 | 手机虚晃 | 反手推掌 | 双手震击 | 转体后展开双臂 | 15% |
| 老番茄 | 护茄直拳 | 番茄上挑 | 跃身飞踢 | 向前扑投，后脚上扬 | 14% |
| 罗翔 | 法典格击 | 横扫法槌 | 重槌落定 | 稳步落臂，模拟落槌 | 17% |
| 中国BOY | 铲勾拳 | 提膝撞击 | 跃步升龙 | 后肩前送，跨步跟进 | 16% |
| 冯提莫 | 甩麦轻击 | 展臂推掌 | 舞步侧踢 | 抬起脚跟，高举展臂 | 14% |

空手长按普攻可以连续出招。三段基础伤害依次为 6%、7%、12%，全部命中共 25%。站位、滞空和对手闪避均会影响命中。角色表现使用不同姿势，普通攻击共用出招时长与判定窗口，便于对练。

## 抓投练习

1. 训练场内点「道具箱」和「贴身练抓投」。两人会回到主台中央，相隔 72 像素，陪练恢复静止。已有道具、投射物和伤害清空。
2. 1P 按 U，2P 按 4，触屏点「抓投」，标准手柄用 RT。优先拾取身边已经落地的道具。没有道具时向身前伸手抓人，抓取范围约 92 像素。对手闪避、开大或有复活保护时抓不住。
3. 举人后左右移动或转身，再按抓投键或普攻投出。平投随角色改变击飞角度，向上加投为挑飞，向下加投为下砸并额外增加 3% 伤害。等到 1.55 秒会自动投出。被扔出的人在 0.42 秒内可撞到其他人，对每名旁观对手至多再造成 9% 伤害。
4. 被举起 0.38 秒后，如果还没被投出且闪避已冷却，看到「挣脱」再按闪避键。1P 按 L，2P 按 3，手柄可按 LB 或 RB。提前长按不会自动挣脱。两人同时抓向对方会弹开，第三人也能出招打断举人。
5. 快速连按拾取和投掷，会保留第二次按键时的投掷方向。抓空、被打断或出界后取消待执行的投掷。举人者走出平台也有一起出局的风险。

## 六种随机道具

默认第 1.65 秒开始空投，训练场第 3.5 秒开始。后续随机间隔约 5.25 到 8.05 秒。常规空投最多同时保有三件落下或等待拾取的道具。连续两次自然掉落的品种不同。掉落光环标出落点，落地后靠近可见拾取提示。每人可携带一件，受到攻击或被人抓起会脱手。正式比赛可在「游戏设置」中关闭随机掉落，训练道具箱始终可用。

| 道具 | 伤害 | 用法 |
|---|---:|---|
| 重拳手套 | 17% | 水平击飞强，适合将对手推出台边。 |
| 弹力篮球 | 13% | 在平台上最多弹跳三次，打到人会向上挑飞。 |
| 冰镇汽水 | 10% | 让目标的移动速度降至 48%，持续 2.25 秒。 |
| 弹幕炸弹 | 21% | 撞到人或地面引爆，半径 165 像素内可波及多名对手。 |
| 回旋唱片 | 9% × 2 | 去程与回程分别判定。扔出后移动，可以改变返回路径。 |
| 加速火箭 | 15% | 朝前加速，自动向前方目标的高度修正。 |

## 开发和验证

- `engine.js` 在每秒 60 步的模拟中统一处理动作、控制关系、碰撞和掉落。AI 通过 `ai.js` 发出与玩家相同的按键。难度影响抓取、拾取、预判、投掷和挣脱。
- `actors.js` 解析关节位置，`items.js` 让道具图标跟随手掌，`fx.js` 负责轨迹、冲击、粒子与角色叠放。舞台采用横向平台战斗，手持道具为随 3D 骨架定位的透明图标。道具贴图和人物头部的制作方式不同。
- `hud.js` 与 `items.js` 根据站位和手中物品显示操作提示。键盘、手柄与触屏共用 `input.js`，`audio.js` 响应拾取、投出和碰撞事件。
- `replay.js` 保存随机种子、随机掉落开关和按键。回放不重算 AI 决策。规则 2 的旧录像仍使用旧输入格式并禁用掉落。
- `node --test tools/brawl-grapple.test.cjs` 核对抓人、争抢、反制、快速输入、六种命中和多人碰撞。`node tools/brawl-interact.mjs` 使用 Playwright 驱动 Chrome，覆盖八人、双人本地按键与仿真触屏。`node tools/brawl-interact.mjs combo` 单独验证 24 个定格与慢动作。实体触屏与手柄仍需实机验证。

## 道具图制作

使用 imagegen 根据以下提示生成一张透明道具图集，再按三列两行提取为六张独立 WebP。文件依次为 `item-glove`、`item-ball`、`item-soda`、`item-bomb`、`item-disc`、`item-rocket`，存放在 `public/up-brawl/art/`。提示词保留原文供复现。

```text
Produce a professional production game POWER-UP asset sheet. True transparent PNG, landscape 3:2, SIX isolated objects on an invisible regular grid of THREE columns and TWO rows. Six separate collectible props, each centered in its own perfect square cell, EQUAL scale occupying 73% of its cell, at least 12% empty transparent space on each side. High-end glossy 3D arcade brawler game icons, punchy saturated jewel colors, each object substantial and very recognizable from a distance, sharp directional top left highlights and high contrast with soft reflections, dark navy contour in the shadows and pale rim highlights. One object per cell, precisely six, nothing else. No label, no text, no background, no floor, no panel or tile behind objects, no shadow on ground, no scattered particles and no detached pieces, no floating effects around silhouette.
TOP LEFT: a saturated scarlet RED boxing glove, chunky clenched fist, black wrist cuff with golden lightning motif, tilted 30 degrees up toward the right.
TOP CENTER: a perfectly ROUND orange basketball with dark black grooves and faint pebble grain, premium shiny game ball.
TOP RIGHT: a slightly tilted thick icy cyan energy soda can with frosty blue crystals around the bottom, a bold white six-point snowflake emblem on the aluminum can. 
BOTTOM LEFT: a charming round glossy black cartoon arcade bomb, short fat black fuse with an attached bright yellow-orange starburst spark on its tip, golden collar and bold yellow caution stripes around the bottom. No face.
BOTTOM CENTER: a single circular glossy rich purple and black vinyl LP record, face-on perfectly round, hot pink center label with one large white musical note and bright lilac and turquoise rainbow reflection in the grooves. No turntable.
BOTTOM RIGHT: one sleek dynamic bright yellow and white toy space rocket with red fins and dazzling blue round window, big red nose and little blue jet flame attached at the tail. Tilted diagonally 30 degrees up toward the RIGHT. No smoke trail.
Keep all six completely inside these cells. True alpha, no shadows outside the props, no icons touching each other.
```
