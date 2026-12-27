# UP主大乱斗 · 五版离线说明

推荐直接打开 V14。每一版包含前一版的功能。游戏支持单人对电脑、同机双人，最多四名角色同台，不需账号。电脑玩家使用与真人相同的按键。所有战绩保存在当前浏览器，直接打开不同 HTML 文件或改用本机预览地址时，存档可能各自独立。网页存储被禁用时进度只在当前页面有效。

## V10 蓄力破阵

- 重击使用 1P 的 Q、2P 的 6、标准手柄 LT 或屏幕「重击」。按住 0.65 秒可蓄满，松开挥击。横击伤害为 11% 到 22%。蓄力中被打会中断。
- 蓄力时按住上可改为上挑，伤害为 10% 到 21%。空中按下加重击触发重踏，落地产生 14% 冲击。只按下会快速下落。主台上按住下再点左右可原地转身。
- 在选人页点「招式演练」，可慢放每个人的专属技、大招和三种重击。九人共 45 段，全部使用实战判定。
- 角色身体用实时 3D 骨架，脸部用玩家提供的参考图制作曲面贴图。不支持 WebGL 2 时使用预渲染姿势，重击动作会简化，仍有蓄力提示、打击轨迹和命中效果。

## V11 实战课堂

- 进入训练场，选角色和舞台后点左上角「课堂」。八课依次练习移动跳跃、三连、蓄力、重踏、抓投、投掷、专属技和大招。可任选一课重练。通过后自动进阶。
- 点「实验室」可设半速，选择静止、硬直结束反击、硬直结束闪避、自由还击。点「贴身重置」可把双方放回近身距离。右上角记录输入、硬直帧数、连击和累计伤害。
- 课堂关闭随机道具和场景机关，以便反复练习。退出课堂后恢复自由训练。训练和招式演练不计入正式战绩。

## V12 奇境擂台

- 三张原有舞台保留。新舞台「画舫灯会」有三盏红灯，普攻、重击和重踏可击破。每盏补充最多 15 点能量，10 秒后重亮。
- 「潮生月殿」是赵敏挑战的默认舞台。台沿金色箭头提示两秒后喷发，每 8 秒一轮。跳入水柱可回到高处，不会补回已经用掉的跳跃次数。
- 选图页有动态预览，可以用左右键换图或点击「随机舞台」。

## V13 擂主之路

- 主菜单选「擂主之路」，八人任选一位。每位选手的三档难度分开存档。通关一轮会遇到其余七位 UP 主和首领赵敏。
- 五关分别是两命单挑、三人争擂、一命决胜、灯会四人乱斗、月殿首领战。中途退出可以从当前关继续，失败可以重试，平局不进阶。
- 「荣誉室」收录九人熟练度，每次完成正式对战时 1P 角色 +1，赢得比赛额外 +1。六套光环由参战、命中、击飞、获胜、尝试三人、击败赵敏解锁。可试穿、装备或卸下。只影响外观。旧版总战绩延续，角色熟练度可从保留的最近十张战报补录。

## V14 巅峰时刻

- 两至四人对局有开场对阵和终局击飞特写。点「跳过」或按 Enter 略过，可在设置里关闭。超时和平局不会假造击飞镜头。减少动态效果模式下自动跳过。
- 结算时保留对战舞台背景。选「回放」可拖动时间轴，或点两侧按钮跳至下一个大招或击飞前。选中时间轴后，左右键跳一秒，上下键切精彩片段。点左上角速度可在 1 倍、2 倍和 0.5 倍之间切换。
- 仅保存最近十场战报和三份录像。回放不会增加战绩、光环进度或赛程进度。旧版规则 2、3 的可用录像沿用原输入格式。

## 十项分工与复查

| 版本 | 分工 | 复查要点 |
|---|---|---|
| V10 | 01 重击判定与输入记录，02 动作和特效 | 轻点、蓄满、被打断、同帧互击和旧录像 |
| V11 | 03 训练实验室，04 八节实战课 | 陪练首帧反击，九人五图的通关条件 |
| V12 | 05 画舫灯会，06 潮生月殿 | 回能上限、重生、涌泉返场、回放一致性 |
| V13 | 07 五关赛程，08 荣誉与光环 | 失败重试、独立存档、获胜结算、解锁与装备 |
| V14 | 09 对阵及终局演出，10 回放时间轴 | 演出不推进模拟，跳转后战局保持一致 |

[参考游戏的公开页面和更新说明](https://www.spawn.co/@hitbox/streamer-brawl)介绍了平台击飞、独立快速下落与重踏、陪练反击及互动地图。此项目定制了自己的赛程、训练任务和场景反馈。没有接入参考游戏的网络服务，没有线上匹配、联机房间、账号或云存档。

从源码根目录运行 `node tools/brawl-pack.mjs` 生成最新版本的单文件游戏。执行 `node --test tools/brawl-*.test.cjs tools/brawl-art.test.mjs` 运行各模块测试。用 Chrome 和 Playwright 运行 `node tools/brawl-offline.mjs` 可检查双人重击、击飞、结算、回看、时间轴和竖屏触控。设置环境变量 BRAWL_HTML 可指定打包后的页面。

## 新舞台素材

「画舫灯会」远景由内置 imagegen 工具生成，保存为 `public/up-brawl/art/lantern.webp`。画舫、平台、灯笼和烟花粒子由游戏程序绘制。下方是远景的完整生成提示词。

> A premium painted 3D animated film background plate, widescreen 16:9, for an original Chinese platform fighting game. NO people, NO characters, NO stage platform, NO HUD, NO text or any writing. Camera looking straight out across a misty Chinese river valley during a festive lantern evening in a magical mountainside city, blue hour. Grand traditional curved flying eaves with vermilion carved wood, luminous warm gold windows, red silk lanterns and hanging golden tassels frame the far LEFT and far RIGHT sides only. A beautiful big, distant tiered pagoda on the left hillside. Deep layers of dusk-blue mountain peaks and glistening river reflections fading to a clear jewel-toned moonlit teal mist in the middle. Upper sky rich indigo grading to clear turquoise, a small full moon off center, beautiful large blooming gold peach and red fireworks HIGH in the sky and a few glowing sky lanterns. Middle 60% of the whole image is uncluttered luminous medium blue mist and sky in the distance for combat legibility. Bottom fifth darkens into midnight turquoise water. No floor, no bridges in foreground, no prominent foreground shapes in center. Rich and crisp polished AAA console game environment, stylized proportions, sculptural silhouettes, exquisite warm rim lighting, atmospheric depth. Not pixel art. Full bleed horizontal landscape illustration.
