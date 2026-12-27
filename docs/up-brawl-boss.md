# 赵敏 · 御水宗师

## 玩法

主菜单点「超级 BOSS 赵敏」，可看正侧面设定、切换战衣，再选「挑战赵敏」或「用赵敏训练」。打开实时 3D 后，还可以查看三连击的慢动作及四种表情。普通对战选人时，可点头像区上方的「赵敏」或按 Z 让她加入。选中后点名字旁边的「换装」回到衣柜。

| 模式 | 规则 |
| --- | --- |
| 首领挑战 | 从八位 UP 主里选一名迎战赵敏。双方各三命，限时 120 秒，可选简单、普通、困难。赵敏开场满能量，所受击飞速度降低 25%，每次复活另加 35 点能量。 |
| 单人乱斗与本地双人 | 赵敏可以分配给玩家或电脑，与其他选手共用普通对战规则。 |
| 训练场 | 可在右上角随时换装，不重开对局。点「道具箱」里的「贴身练抓投」让陪练移到身边，点「能量充满」后按 I 尝试大招。 |

挑战时留意赵敏的起手动作。大招以赵敏为中心逐段扩大，身处边缘时可尝试向外闪避。使用赵敏时先靠近对手，三波全部命中可累积 38% 伤害。

| 1P 按键 | 招式 | 动作与判定 |
| --- | --- | --- |
| 长按 J | 三连击 | 云手拨掌、提膝破浪、回旋踢，全中 25%。 |
| K | 潮汐掌 | 前后两掌推出水浪，在 0.18 秒和 0.41 秒各有一次判定，冷却 2.9 秒。 |
| I | 泪流满面 | 满能量施放。觉醒近景展示泪光，赵敏擦眼后引出潮水。第 1、2 浪向中心聚拢，第 3 浪向外击飞。三段分别造成 6%、8%、24% 伤害。 |
| U | 拾取与抓投 | 先拿近处道具，空手靠近对手可抓人。再次按 U 或 J 投出，可配合方向键改变落点。 |

## 五套战衣

战衣只改变外观。选择会记录在当前浏览器中。战报另存对局时的服装编号，回放不会套用之后改选的衣服。

换装时点「半身」可近看肩颈。切换战衣会保留取景范围。点「招式」可在当前战衣下慢放潮汐掌和泪流满面，观察出掌、擦眼和收势。

| 设定图编号 | 名称 | 造型识别点 |
| --- | --- | --- |
| 01 | 云海练功服 | 蓝白立领、腕带、束腰和宽松练功裤 |
| 02 | 青竹侠衣 | 竹青披肩、金边叠襟、护臂与绑带长靴 |
| 03 | 深蓝战甲 | 蓝色拼接甲片、银色护肩、腰封和护膝 |
| 04 | 赤霞棒球衫 | 酒红夹克、条纹袖口、黑色工装裤与侧袋 |
| 05 | 白金长风衣 | 奶白长摆、金色纹边、深色内衬与皮靴 |

## 制作与验证

- V9 将赵敏的头部缩小约 5%，下调下颌位置。颈部从肩线向上逐渐收窄，下颌处加深阴影。五种领口各自沿颈侧抬高，前端随服装采用不同的开口与包边。更新预渲染姿势时同步核对眼睛与泪线的起点。
- 运行 `node tools/brawl-moves.mjs` 可在浏览器中检查五套半身视角和九人的 18 个招式。泪流满面全中应显示 3 次命中，累计伤害为 38%。

- 角色依据玩家上传的两张正侧面设定表制作。前一张含 01 至 03，后一张含 04 和 05。两张原图转换为 WebP 后保存在 `art/zhao-sheet1.webp` 和 `art/zhao-sheet2.webp`。换装界面的卡片和「设定图」都使用同一份素材。
- `actors.js` 用实时 3D 骨架驱动头颈、躯干、四肢和服饰。脸部使用曲面与四张透明表情贴图，分别对应常态、受击、濒危和觉醒。V8 根据下颌相对衣领的位置校正每个姿势，并将左右眼位置分别投影到对战画面。擦眼时手指与泪水使用同一组位置。
- `awakening.js` 的 `drawZhaoPortrait` 在换装页和特写里复用战斗时的流泪表情。五张半身图提供不同战衣的轮廓、衣领、手臂及水流，下颌以上使用统一的 `zhao-head-awake.webp`。特写和实战都在保留笑容的基础上增加泪滴和光点。场内水浪、命中和击飞分别由特效与战斗逻辑驱动。
- `roster.js` 的 `B.bossLook(i)` 返回独立的带服装编号角色。内部编号从 0 开始。原有八位角色保持原顺序。首领加成只在挑战模式的第二个席位启用。`replay.js` 记录模式、服装、道具开关、随机种子与每个席位的输入。
- 修改 3D 模型后，先运行 `node tools/brawl-bake-boss.mjs`，为不支持 WebGL 2 的设备重新生成 5 套共 80 个预渲染姿势。再运行 `node tools/brawl-pack.mjs` 生成单文件游戏。如果改过头部贴图，先运行一次打包脚本更新本地纹理包，再执行以上两步。
- 引擎验收使用 `node --test tools/brawl-boss.test.cjs`。执行 `node tools/brawl-boss.mjs` 可复查换装、觉醒、训练场、普通对战、本地双人、挑战、回放与无实时 3D 的表现。浏览器脚本需要 Playwright 和 Chrome。可用环境变量 `BRAWL_HTML` 指定打包后的 HTML 路径。

## 图像制作提示词

### 四态表情

```text
Adapt the adult Chinese woman in these two user-supplied character turnarounds into an expression texture atlas for a 3D fighting game. IMPORTANT exact identity match. Same warm tan complexion, full rounded dimpled smiling cheeks, broad smile, slightly wide nose, smiling dark almond eyes, eyebrows, face proportions and hairstyle as the reference image 01. Keep her distinctive actual realistic face, not a generic beautiful model, no makeup or anime. Dark brown hair center part, loose wispy side hair and the SMALL low messy bun visible on viewer left, small silver hoop earrings exactly like reference. Same flattering realistic three-dimensional quality and light. Create four head-only images of the SAME woman in a square PNG, precisely centered in four equal cells in a regular 2 columns by 2 rows grid, equal head sizes. Maintain consistent gaze slightly toward viewer RIGHT with about 12 degree turn toward screen right. Consistent mouth height and eyes. Each fully isolated, from top of hair to bottom of chin without any neck. Fully transparent background. No shoulders, NO clothes, necks, labels, text, no hands, no blood, no frame, no bars. Keep at least 9 percent completely clear transparent margin around each head. 
TOP LEFT: same broad toothy happy confident grin as original reference.
TOP RIGHT: bracing for a sudden impact, eyes tightly shut, teeth grit, brows frowning.
BOTTOM LEFT: tired, fatigued after a match, slightly open mouth, lowered lids with raised inner brows and a small bead of sweat on her temple. 
BOTTOM RIGHT: powering up, activating her 'flood of tears' superpower with intense determined expression, brows tilted in, mouth open in a battle shout, very prominent bright translucent aqua-blue tears visibly streaming down both cheeks from open eyes, realistic shiny tears with small dramatic drops falling off chin.
```

### 觉醒立绘

```text
Using these EXACT two character sheets of the SAME Chinese adult woman as the identity reference, create a single dramatic AAA fighting game victory/ultimate move artwork. A square PNG on TRUE TRANSPARENT background. The character is isolated from waist up in her exact deep navy and cream white traditional Kung Fu warm-up tracksuit from outfit 01 with dark fingerless gloves, small silver hoop earrings, wispy hair and low dark messy bun. Preserve her unique realistic facial features, subtle round full face with distinct dimples, nose and eye shapes, realistic facial textures and dark brown hair, no glamour filter, do NOT replace her likeness. Depict her in a commanding powerful martial arts stance, turned slightly towards screen RIGHT. Head is prominent, looks directly ahead (slightly toward screen right), left hand in front at shoulder height, stretched out with open palm aiming powerful magic, other hand chambered at waist. Fierce intense expression, knitted brows, mouth open shouting. Both eyes pouring brilliant translucent BLUE flowing tears down cheeks, vividly visible from a distance. The tear streams descend from eyes to the chin turning into swirling elegant clear turquoise magic water torrents in a C-shape around the lower arms with suspended crystal droplets and brilliant glossy white highlights. Do not cover her face. Cinematic warm skin light, strong icy blue edge lights, high end richly detailed semi-realistic 3D render. Her face and hair positioned in upper center-left of canvas, large and unobstructed, top of hair and fists completely inside frame with margin. Crop straight through waist at the bottom of the canvas. No text, no numbers, no panels, no background or sky, transparent alpha only.
```

### 泪流满面题字

```text
Horizontal wide single-line gamelogo calligraphy. Render EXACTLY FOUR simplified Chinese characters, reading left-to-right "泪流满面" (泪 流 满 面) on TRUE TRANSPARENT background. The entire text is one neat row of four legible bold Chinese hand-painted gold brush characters. Only those FOUR glyphs. They MUST be written correctly. Arcade martial arts fighting game ultimate move logotype in the same style as reference lettering. Brush calligraphy with chunky strong diagonal motion and gleaming perspective. Metallic polished champagne gold brushstrokes, shiny warm white to yellow gradient, golden bevel and rich gold edges, a dark navy cast shadow closely outlining the strokes. Some extremely restrained blue glints. Tight energetic composition tilted slightly up, soaring, fierce. No extra graphics, circles, panels, no frames, no backdrop, no people, no Latin letters. All brush tips inside canvas with generous transparent padding all around. Landscape.
```

### 海潮换装场景

```text
A gorgeous deep-blue oceanic action FIGHTING GAME CHARACTER SELECTION screen BACKGROUND PLATE with NO characters and absolutely no UI. 16:9 ultra-wide landscape. A romantic magical Chinese sea palace at midnight, heroic, lush premium illustrated 3D mobile game key art, incredibly polished cinematographic light and stylized forms. IMPORTANT asymmetrical composition: LEFT ONE QUARTER point is center of a hero spotlight, glowing bright moon in a gradient of turquoise blue moonlit mist in the upper LEFT third, a few distant floating Chinese palace pagodas on jagged rocks at the leftmost edge. Stunning arc of crystal clear bioluminescent water crashing up the extreme LEFT border and in the bottom foreground, framing an EMPTY, quiet, clear figure sized area of sky with gentle atmospheric gaps and high contrast. A broad flat circular black jade stone display plinth with fine gold and luminous turquoise concentric inlay pattern rises out of waves in LOWER LEFT, slightly downwards view. The horizontal oval surface has its center at exactly 24 percent from the left edge and 82 percent from the top of the image; the entire raised pedestal spans about 38 percent image width. No person on it. Wave splashes around its rim. The right half of the image tapers into a dark navy blue space with subdued blue misty layered mountains, dark water, pinpoints like water droplets, only the faintest silhouettes of Chinese pagoda roofs in this area. The right side must be calm reserved negative space with dark navy low contrast, no bright element. Intricate details, rich refreshing shades of emerald turquoise, lapis and midnight blue, realistic specular highlights, painterly dramatic skies. No graphics no panels no logos no borders no letters.
```

### 青竹侠衣与深蓝战甲

```text
Costume edit of the user-supplied character for a fighting game. Image 1 is the EXACT template of the battle portrait that must have its clothing changed. Image 2 is the wardrobe reference of the same woman. Produce a wide 2:1 split sprite sheet with TWO SEPARATE square images horizontally next to each other, each showing a different wardrobe version of the first image. Copy the same exact realistic adult Chinese woman and pose and face and lighting of Image 1 into BOTH left and right halves, maintain proportions to match Image 1 EXACTLY. ONLY change outfit. No changes to her face, do not beautify her. Same distinct facial structure, very realistic face with dark brown hair and low messy bun, silver hoop earrings, intense knitted brows shouting open mouth, with both bright translucent cyan streams of tears visibly streaming down her cheeks from both eyes, foaming blue magic water splashes around wrists. Half body from head to waist, outstretched open palm on viewer right, fist on lower left, powerful martial arts gesture. Both women face to the RIGHT with the same pose, not mirrored. LEFT portrait: wear outfit 02 only, the DARK JADE GREEN and antique gold embroidered traditional Chinese kung fu tunic with a mandarin collar, ornate golden braided frog fasteners, gold bamboo patterns, long ivory undersleeves, dark and gold ornate bracers, dark fingerless gloves. Match row 02. RIGHT portrait: wear outfit 03 only, a BLUE and navy fitted high-tech armored superhero combat suit with silver geometric shoulder armor, dark blue gloves, structured blue chest plates with silver trim. Match row 03. Match the original camera framing, head top at y=3%, eye center y=26%, waist bottom flush with bottom of canvas. Each composition touches the bottom edge and is entirely contained in its square half, both completely separate with a transparent vertical gap at center. Clear TRANSPARENT background. No labels, text, numbers, borders, no boxes or panels. Exactly TWO half-body fighting portraits.
```

### 赤霞棒球衫与白金长风衣

```text
Costume edit of the user-supplied character for a fighting game. Image 1 is the EXACT template of the battle portrait that must have its clothing changed. Image 2 is the wardrobe reference of the same woman. Produce a wide 2:1 split sprite sheet with TWO SEPARATE square images horizontally next to each other, each showing a different wardrobe version of the first image. Copy the same exact realistic adult Chinese woman and pose and face and lighting of Image 1 into BOTH left and right halves, maintain proportions to match Image 1 EXACTLY. ONLY change outfit. No changes to her face, do not beautify her. Same distinct facial structure, very realistic face with dark brown hair and low messy bun, silver hoop earrings, intense knitted brows shouting open mouth, with both bright translucent cyan streams of tears visibly streaming down her cheeks from both eyes, foaming blue magic water splashes around wrists. Half body from head to waist, outstretched open palm on viewer right, fist on lower left, powerful martial arts gesture. Both women face to the RIGHT with the same pose, not mirrored. LEFT portrait: wear outfit 04 only, the unzipped deep BURGUNDY red varsity bomber jacket with off-white stripe on sleeves, trim on collar, black shirt and short black fingerless gloves. Match row 04. RIGHT portrait: wear outfit 05 only, her beautiful IVORY WHITE kung fu long coat with embroidered thin gold geometric trim, high collar, wide sleeves and a black inner shirt and NO gloves. Match row 05. Match the original camera framing, head top at y=3%, eye center y=26%, waist bottom flush with bottom of canvas. Each composition touches the bottom edge and is entirely contained in its square half, both completely separate with a transparent vertical gap at center. Clear TRANSPARENT background. No labels, text, numbers, borders, no boxes or panels. Exactly TWO half-body fighting portraits.
```
