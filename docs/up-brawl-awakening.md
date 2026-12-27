# 觉醒特写与战斗表情

本文记录第四版演出与首发四人素材。第五版对后四人的替换、服装、表情、头像和演出近景见[八人觉醒](up-brawl-roster.md)。

## 美术口径

首发四位选手沿用玩家上传的 Tim、旭旭宝宝、小Lin说、何同学四人图，保持眼镜、耳机、发型和服装的区别。头部采用附着在弧面上的透明面部贴图和后脑体积，连接到可转动的颈部。三种新表情与常态共用相同的骨架、头部尺寸和颈部枢轴。脸部不是完整的三维扫描件。其余四支队伍沿用原创的实况解说员、法律讲师、户外挑战者、舞台歌手，眉眼和嘴部使用立体几何形状变换。

八个大招各有一幅独立近景和一张金色手写招式名。画面由游戏在运行时组合，叠加与大招匹配的光效。选人界面和实战调用同一个特写绘制函数。特写为插画演出，接下来的三段打击由实战引擎和实时角色模型完成。

## 文件约定

- `art/{id}-head.webp` 与 `art/{id}-head-{hit,danger,awake}.webp` 是前四人的 16 张透明头部贴图。角色 3D 模型和信息牌共享表情判定。
- `art/{id}-awake.webp` 与 `art/{id}-title.webp` 是八张近景和八张招式名。后四支队伍的近景仅以各自的原创战斗造型为参考。
- `tools/brawl-pack.mjs` 生成 `heads.local.js` 的数据与单文件包。替换头部图后需重新打包，才能同步双击打开时使用的贴图。
- 用 `node tools/brawl-awakening.mjs` 检查 99% 与 100% 的表情切换、受击优先级、复活、双人大招同帧播放、暂停和回放一致性。`node tools/brawl-finishers.mjs` 检查八人的三段判定。

以下记录图像生成提示词。原始图集在导入时按透明间隔拆分并转换为 WebP。

## 表情图集

### 受击

```text
Modify image 1, the four-head atlas. Keep exactly the same layout, silhouettes, canonical heads, skin tone, hair and rendering. This is for a facial state swap. Image 2 is the user's original four-person reference, for faithful likeness only. NO CLOTHES visible. Four isolated photorealistic floating heads of the four adults. CHANGE ONLY THEIR EXPRESSION to the following new, very readable expression on ALL FOUR HEADS: IMPACT REACTION. Eyes tightly squinted or closed, deeply pinched eyebrows, one cheek squeezed, teeth gritted in a very pronounced grimace of pain from a sports hit. Mouth open just enough to see the teeth. Exaggerated facial muscle tension, startled moment of contact. No object or fist touching them, NO injuries, bruising, blood, effects or stars.
Reproduce all four exact individuals including the hair, glasses and earphones with the same head angles, orientation, size and camera as image 1. Top left short haired man with black rectangle glasses, upper right lean mature buzzcut man with red headphones, bottom left woman with long swept dark hair down to chin level and no glasses, bottom right man with swept up black hair and big round glasses. Preserve distinctive Chinese facial features, age, ethnicity, identities and realism, do not cartoon them. Photoreal, game ready. IMPORTANT: No neck, no body, no shoulders, no clothing, no floating detached pieces, no painted labels. 2x2 evenly spaced square grid, centered in their same quadrants, generous transparent gutters, every head including hair fully surrounded by transparent background with clear margins. No cropping. Isolate on true transparent alpha PNG.
```

### 濒危

```text
Modify image 1, the four-head atlas. Keep exactly the same layout, silhouettes, canonical heads, skin tone, hair and rendering. This is for a facial state swap. Image 2 is the user's original four-person reference, for faithful likeness only. NO CLOTHES visible. Four isolated photorealistic floating heads of the four adults. CHANGE ONLY THEIR EXPRESSION to the following new, very readable expression on ALL FOUR HEADS: CRITICALLY EXHAUSTED after a very hard workout. Heavy eyelids visibly half closed, tired eyes with dark under eye shadows, eyebrows sloping upward at the inside, breathing through a slightly open slack mouth. Glistening SWEAT DROPLETS on temples and down cheeks, strongly flushed cheeks and damp hair, serious and extremely weary, no smile. Still alert enough to fight. Large reflective drops that will read in a small image. No wounds, no blood.
Reproduce all four exact individuals including the hair, glasses and earphones with the same head angles, orientation, size and camera as image 1. Top left short haired man with black rectangle glasses, upper right lean mature buzzcut man with red headphones, bottom left woman with long swept dark hair down to chin level and no glasses, bottom right man with swept up black hair and big round glasses. Preserve distinctive Chinese facial features, age, ethnicity, identities and realism, do not cartoon them. Photoreal, game ready. IMPORTANT: No neck, no body, no shoulders, no clothing, no floating detached pieces, no painted labels. 2x2 evenly spaced square grid, centered in their same quadrants, generous transparent gutters, every head including hair fully surrounded by transparent background with clear margins. No cropping. Isolate on true transparent alpha PNG.
```

### 觉醒

```text
Modify image 1, the four-head atlas. Keep exactly the same layout, silhouettes, canonical heads, skin tone, hair and rendering. This is for a facial state swap. Image 2 is the user's original four-person reference, for faithful likeness only. NO CLOTHES visible. Four isolated photorealistic floating heads of the four adults. CHANGE ONLY THEIR EXPRESSION to the following new, very readable expression on ALL FOUR HEADS: ULTIMATE POWER activation expression. Fierce battle cry, mouth open shouting, visible teeth, dramatically determined steeply lowered eyebrows, focused intense eyes directed forward, full of competitive fire and confidence. Slight warm rim light. No supernatural eye glow and no effects or accessories added.
Reproduce all four exact individuals including the hair, glasses and earphones with the same head angles, orientation, size and camera as image 1. Top left short haired man with black rectangle glasses, upper right lean mature buzzcut man with red headphones, bottom left woman with long swept dark hair down to chin level and no glasses, bottom right man with swept up black hair and big round glasses. Preserve distinctive Chinese facial features, age, ethnicity, identities and realism, do not cartoon them. Photoreal, game ready. IMPORTANT: No neck, no body, no shoulders, no clothing, no floating detached pieces, no painted labels. 2x2 evenly spaced square grid, centered in their same quadrants, generous transparent gutters, every head including hair fully surrounded by transparent background with clear margins. No cropping. Isolate on true transparent alpha PNG.
```

## 特写近景

### tim-awake.webp

```text
Production transparent cinematic fighter CUTOUT for the ultimate awakening cut-in in a fighting game. A SINGLE large dynamic chest-up closeup of ONE person. User supplied image 1 is a reference lineup, image 2 is the face guide. Precisely preserve this specific adult person’s face, age, features, ethnicity, distinctive hair and clothing, rendered in the same semi-photorealistic Chinese 3D game promotional art style. Absolutely no cartooning of the face.
Use ONLY Tim, the FIRST person in image 1 with blue background, also top LEFT face of image 2. Same young man with short choppy black fringe, black rectangular glasses, wide focused eyes and the characteristic slightly open mouth in a confident ready-for-action grin. Dark short sleeve top, detailed cobalt utility photography vest and yellow strap. He holds a giant cinema camera with two hands at sternum height, swinging its gorgeous luminous sapphire CYAN lens aggressively into the lower right foreground. Keep face completely unobstructed, both eyes through glasses. Bright cobalt blue rim lighting.
Dynamic three-quarter view of body and face turned toward the RIGHT. Dramatic wide-angle heroic perspective. Gorgeous sculpted details, photorealistic cloth folds, premium AAA fighting game promo art, crisp focused features, vivid contrast, sculpted studio shadows, subtle edge highlights and reflected light. NOT anime. Landscape 5:4, big expressive face at around x44% and y34%. ENTIRE crown of head and hair inside frame with a small clear top margin. Shoulders and arms lead diagonally to the lower right corner. Frame ends across the torso at the bottom edge. Fill the frame. No legs. No full-body view. No stickers or outlining. Isolate the person and held equipment only on TRANSPARENT empty background PNG. No smoke, no scene, no motion lines, no flames, no frame, no letters, absolutely no floating debris or graphic effects.
```

### bao-awake.webp

```text
Production transparent cinematic fighter CUTOUT for the ultimate awakening cut-in in a fighting game. A SINGLE large dynamic chest-up closeup of ONE person. User supplied image 1 is a reference lineup, image 2 is the face guide. Precisely preserve this specific adult person’s face, age, features, ethnicity, distinctive hair and clothing, rendered in the same semi-photorealistic Chinese 3D game promotional art style. Absolutely no cartooning of the face.
Use ONLY 旭旭宝宝, the SECOND man on the red panel in image 1, top RIGHT face of image 2. Keep the unmistakable squinting smile and aged angular cheekbones, laugh lines, extremely close cropped black crewcut, red-black over-ear headphones and shiny quilted black down jacket over white T-shirt. Iconic exaggerated cocky battle grimace with squinted eyes, brimming with confidence. He powers forward with one dramatically foreshortened bare closed fist bursting into the lower right foreground (low so his FACE remains fully visible), other fist cocked. Intense scarlet and fiery orange rim light on his jacket.
Dynamic three-quarter view of body and face turned toward the RIGHT. Dramatic wide-angle heroic perspective. Gorgeous sculpted details, photorealistic cloth folds, premium AAA fighting game promo art, crisp focused features, vivid contrast, sculpted studio shadows, subtle edge highlights and reflected light. NOT anime. Landscape 5:4, big expressive face at around x44% and y34%. ENTIRE crown of head and hair inside frame with a small clear top margin. Shoulders and arms lead diagonally to the lower right corner. Frame ends across the torso at the bottom edge. Fill the frame. No legs. No full-body view. No stickers or outlining. Isolate the person and held equipment only on TRANSPARENT empty background PNG. No smoke, no scene, no motion lines, no flames, no frame, no letters, absolutely no floating debris or graphic effects.
```

### lin-awake.webp

```text
Production transparent cinematic fighter CUTOUT for the ultimate awakening cut-in in a fighting game. A SINGLE large dynamic chest-up closeup of ONE person. User supplied image 1 is a reference lineup, image 2 is the face guide. Precisely preserve this specific adult person’s face, age, features, ethnicity, distinctive hair and clothing, rendered in the same semi-photorealistic Chinese 3D game promotional art style. Absolutely no cartooning of the face.
Use ONLY 小Lin说 the THIRD person on the gold panel in image 1, bottom LEFT face of image 2. Keep her distinctive raised eyebrow, knowing confident smirk, and long, voluminous dark side-parted wavy hair fanning out to the left behind her in the wind. Pearl studs. Ivory blouse with ruffles and sleeves pushed up. Facing three-quarters right, her extended hand holds up a beautifully engraved large brilliant gold coin embossed with a rising bar chart as a weapon in the right foreground at shoulder height next to her face. Keep face unobstructed. Gold rim light catches hair.
Dynamic three-quarter view of body and face turned toward the RIGHT. Dramatic wide-angle heroic perspective. Gorgeous sculpted details, photorealistic cloth folds, premium AAA fighting game promo art, crisp focused features, vivid contrast, sculpted studio shadows, subtle edge highlights and reflected light. NOT anime. Landscape 5:4, big expressive face at around x44% and y34%. ENTIRE crown of head and hair inside frame with a small clear top margin. Shoulders and arms lead diagonally to the lower right corner. Frame ends across the torso at the bottom edge. Fill the frame. No legs. No full-body view. No stickers or outlining. Isolate the person and held equipment only on TRANSPARENT empty background PNG. No smoke, no scene, no motion lines, no flames, no frame, no letters, absolutely no floating debris or graphic effects.
```

### he-awake.webp

```text
Production transparent cinematic fighter CUTOUT for the ultimate awakening cut-in in a fighting game. A SINGLE large dynamic chest-up closeup of ONE person. User supplied image 1 is a reference lineup, image 2 is the face guide. Precisely preserve this specific adult person’s face, age, features, ethnicity, distinctive hair and clothing, rendered in the same semi-photorealistic Chinese 3D game promotional art style. Absolutely no cartooning of the face.
Use ONLY 何同学 the FOURTH person on the mint panel in image 1, bottom RIGHT face of image 2. Distinct swept-up high black hair with shaved sides, round black glasses, characteristically pressed lips and a cool challenging raised chin, light grey white hoodie with detailed cords. Facing three-quarters to the right, arm reaching towards viewer to the right, holding a prominent titanium smartphone with triple rear cameras, surrounded by subtle turquoise light in lower right foreground. Phone must not obstruct face. Mint green rim lighting.
Dynamic three-quarter view of body and face turned toward the RIGHT. Dramatic wide-angle heroic perspective. Gorgeous sculpted details, photorealistic cloth folds, premium AAA fighting game promo art, crisp focused features, vivid contrast, sculpted studio shadows, subtle edge highlights and reflected light. NOT anime. Landscape 5:4, big expressive face at around x44% and y34%. ENTIRE crown of head and hair inside frame with a small clear top margin. Shoulders and arms lead diagonally to the lower right corner. Frame ends across the torso at the bottom edge. Fill the frame. No legs. No full-body view. No stickers or outlining. Isolate the person and held equipment only on TRANSPARENT empty background PNG. No smoke, no scene, no motion lines, no flames, no frame, no letters, absolutely no floating debris or graphic effects.
```

### tomato-awake.webp

```text
Production transparent cinematic fighter CUTOUT for the ultimate awakening cut-in in a fighting game. A SINGLE large dynamic chest-up closeup of ONE person. Use the reference sprite sheet solely to replicate the ONE ORIGINAL FICTIONAL character it contains, preserve their unique design, high quality dimensional rendered skin, detailed hair, confident adult expression and clothing. No real person likeness.
This one original adult young male athlete with short curly burgundy hair, red backwards cap, curious lively brown eyes, freckles, ivory-sleeved red varsity jacket over white tee. Huge mischievous grin. Leaning forward, hurling one brilliant juicy tomato with leafy stem held in his near hand towards the lower right of the frame like a baseball. Keep face fully visible. Warm vermilion edge lighting.
Dynamic three-quarter view of body and face turned toward the RIGHT. Dramatic wide-angle heroic perspective. Gorgeous sculpted details, photorealistic cloth folds, premium AAA fighting game promo art, crisp focused features, vivid contrast, sculpted studio shadows, subtle edge highlights and reflected light. NOT anime. Landscape 5:4, big expressive face at around x44% and y34%. ENTIRE crown of head and hair inside frame with a small clear top margin. Shoulders and arms lead diagonally to the lower right corner. Frame ends across the torso at the bottom edge. Fill the frame. No legs. No full-body view. No stickers or outlining. Isolate the person and held equipment only on TRANSPARENT empty background PNG. No smoke, no scene, no motion lines, no flames, no frame, no letters, absolutely no floating debris or graphic effects.
```

### luo-awake.webp

```text
Production transparent cinematic fighter CUTOUT for the ultimate awakening cut-in in a fighting game. A SINGLE large dynamic chest-up closeup of ONE person. Use the reference sprite sheet solely to replicate the ONE ORIGINAL FICTIONAL character it contains, preserve their unique design, high quality dimensional rendered skin, detailed hair, confident adult expression and clothing. No real person likeness.
This one original mature adult male barrister fighter with distinctive silver swept-back pompadour, glasses, sharp brows, rich purple suit and gold tie. Intimidating unwavering stare, taking command and swinging an imposing gold-banded dark wooden judge's gavel forward into the lower right foreground, keep face unobstructed. Violet rim lighting.
Dynamic three-quarter view of body and face turned toward the RIGHT. Dramatic wide-angle heroic perspective. Gorgeous sculpted details, photorealistic cloth folds, premium AAA fighting game promo art, crisp focused features, vivid contrast, sculpted studio shadows, subtle edge highlights and reflected light. NOT anime. Landscape 5:4, big expressive face at around x44% and y34%. ENTIRE crown of head and hair inside frame with a small clear top margin. Shoulders and arms lead diagonally to the lower right corner. Frame ends across the torso at the bottom edge. Fill the frame. No legs. No full-body view. No stickers or outlining. Isolate the person and held equipment only on TRANSPARENT empty background PNG. No smoke, no scene, no motion lines, no flames, no frame, no letters, absolutely no floating debris or graphic effects.
```

### tiger-awake.webp

```text
Production transparent cinematic fighter CUTOUT for the ultimate awakening cut-in in a fighting game. A SINGLE large dynamic chest-up closeup of ONE person. Use the reference sprite sheet solely to replicate the ONE ORIGINAL FICTIONAL character it contains, preserve their unique design, high quality dimensional rendered skin, detailed hair, confident adult expression and clothing. No real person likeness.
This one original adult young male adventurer fighter with dark brown messy warm highlights, orange brass goggles on his FOREHEAD above his eyes, dark fingerless gloves, orange hoodie with little sports camera at chest. Ferocious battle yell filled with joy. Driving one strong clenched fist downstage in foreshortened perspective in front of his chest towards screen right. Do NOT overlap face. Amber rim light.
Dynamic three-quarter view of body and face turned toward the RIGHT. Dramatic wide-angle heroic perspective. Gorgeous sculpted details, photorealistic cloth folds, premium AAA fighting game promo art, crisp focused features, vivid contrast, sculpted studio shadows, subtle edge highlights and reflected light. NOT anime. Landscape 5:4, big expressive face at around x44% and y34%. ENTIRE crown of head and hair inside frame with a small clear top margin. Shoulders and arms lead diagonally to the lower right corner. Frame ends across the torso at the bottom edge. Fill the frame. No legs. No full-body view. No stickers or outlining. Isolate the person and held equipment only on TRANSPARENT empty background PNG. No smoke, no scene, no motion lines, no flames, no frame, no letters, absolutely no floating debris or graphic effects.
```

### bunny-awake.webp

```text
Production transparent cinematic fighter CUTOUT for the ultimate awakening cut-in in a fighting game. A SINGLE large dynamic chest-up closeup of ONE person. Use the reference sprite sheet solely to replicate the ONE ORIGINAL FICTIONAL character it contains, preserve their unique design, high quality dimensional rendered skin, detailed hair, confident adult expression and clothing. No real person likeness.
This one original adult female pop singer with short asymmetrical purple black bob and bright pink fringe highlight, metallic over-ear rose pink headphones, pink satin jacket with ivory undershirt. Wild energy and determination as she sings a high note, powerful lively happy expression, silver and black microphone in her hand with shimmery pink grille close to her mouth on the lower right. Hair swept by wind. Keep face visible. Fuchsia rim light.
Dynamic three-quarter view of body and face turned toward the RIGHT. Dramatic wide-angle heroic perspective. Gorgeous sculpted details, photorealistic cloth folds, premium AAA fighting game promo art, crisp focused features, vivid contrast, sculpted studio shadows, subtle edge highlights and reflected light. NOT anime. Landscape 5:4, big expressive face at around x44% and y34%. ENTIRE crown of head and hair inside frame with a small clear top margin. Shoulders and arms lead diagonally to the lower right corner. Frame ends across the torso at the bottom edge. Fill the frame. No legs. No full-body view. No stickers or outlining. Isolate the person and held equipment only on TRANSPARENT empty background PNG. No smoke, no scene, no motion lines, no flames, no frame, no letters, absolutely no floating debris or graphic effects.
```

## 招式题字

### 首发四人

```text
Create a PRINT-QUALITY TYPOGRAPHY SPRITE SHEET. Exactly four Chinese titles on transparent background. Wide 2.75:1 canvas, 2 columns by 2 rows, evenly spaced. Each row contains two separate titles. Each title consists of EXACTLY FOUR large Chinese characters written horizontally from left to right in one line. NO punctuation. DO NOT draw quotation marks. Typeset each phrase exactly in Simplified Chinese.
TOP LEFT quadrant: "万帧追光"
TOP RIGHT quadrant: "红莲裂地"
BOTTOM LEFT quadrant: "涨停风暴"
BOTTOM RIGHT quadrant: "量子磁场"
Hand-painted, powerful, explosive CHINESE MARTIAL ARTS brush calligraphy made by a master calligrapher for a fighting game super move. Thick powerful strokes alternate with clean sharp flying tails. Bold dynamic forward-slanting running script 行楷, clear highly legible printed character structures and some beautiful dry brush ink texture but overall a solid readable shape. ALL STROKES ARE LUMINOUS IVORY WHITE at the top fading smoothly into METALLIC YELLOW GOLD at the bottom of letters. Slight dimensional bevel highlights, subtle dark contour. Same font, size, palette, style throughout. No backing stroke, no extraneous slashes. Perfect transparent cutout with letters only. Leave a clean generous transparent CROSS-shaped gutter between the four titles to allow splitting exactly down the middle into 4 separate strips with no overlap. All characters fully inside their quadrant, transparent space on all four sides of each line. Nothing else, no logos, no labels, no border, no seals, no shadows or particles.
```

### 其他四队，采用下排

```text
Create a PRINT-QUALITY TYPOGRAPHY SPRITE SHEET. Exactly four Chinese titles on transparent background. Wide 2.75:1 canvas, 2 columns by 2 rows, evenly spaced. Each row contains two separate titles. Each title consists of EXACTLY FOUR large Chinese characters written horizontally from left to right in one line. NO punctuation. DO NOT draw quotation marks. Typeset each phrase exactly in Simplified Chinese.
TOP LEFT quadrant: "番茄轰炸"
TOP RIGHT quadrant: "终审落槌"
BOTTOM LEFT quadrant: "极限穿梭"
BOTTOM RIGHT quadrant: "星海安可"
Hand-painted, powerful, explosive CHINESE MARTIAL ARTS brush calligraphy made by a master calligrapher for a fighting game super move. Thick powerful strokes alternate with clean sharp flying tails. Bold dynamic forward-slanting running script 行楷, clear highly legible printed character structures and some beautiful dry brush ink texture but overall a solid readable shape. ALL STROKES ARE LUMINOUS IVORY WHITE at the top fading smoothly into METALLIC YELLOW GOLD at the bottom of letters. Slight dimensional bevel highlights, subtle dark contour. Same font, size, palette, style throughout. No backing stroke, no extraneous slashes. Perfect transparent cutout with letters only. Leave a clean generous transparent CROSS-shaped gutter between the four titles to allow splitting exactly down the middle into 4 separate strips with no overlap. All characters fully inside their quadrant, transparent space on all four sides of each line. Nothing else, no logos, no labels, no border, no seals, no shadows or particles.
```

### 番茄轰炸与终审落槌定稿

```text
Create a typography sprite sheet with two super move titles written in Simplified Chinese. Landscape 1.7:1 canvas exactly two lines center aligned with a transparent gap between. The FIRST line reads exactly “番茄轰炸”. Pay attention to the third character 轰 containing 车 at the top and 双 below. The SECOND line reads exactly “终审落槌”. The fourth character 槌 consists of a 木 on the left and a 追 on the right. Please check all 8 Chinese characters. Do not print any other words or punctuation, no quote marks. Use the attached gold brush handlettering art as a color and material reference, but improve the clarity and accuracy of the Chinese letters, use bold and dynamic legible semi-regular calligraphy (行楷，规范书写，笔画分明，字形准确). Thick powerful brush strokes that are ivory white on top fading to rich metallic gold at the bottom, with slight bevel highlights and subtle dark contour. Transparent cutout. Each row fits fully inside the canvas with transparent margins on all sides. No backdrop, no ornament, no shadows, no additional effects.
```
