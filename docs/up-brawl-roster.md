# 八人觉醒 · V5 第二组角色

第二组四人以玩家本轮上传的四人合图为造型依据。老番茄手持番茄，罗翔配法槌和印有天平的法学书，中国BOY 戴露指手套并配胸挂相机，冯提莫使用粉白耳机和舞台麦克风。实战与选人页使用同一套角色模型。首次打开时展示第二组封面，对局结束后按 1P 角色组别显示相应封面。旧回放仍用原始角色 ID。

| 角色 | 资源 ID | 主要特征 | 大招 |
|---|---|---|---|
| 老番茄 | tomato | 蓬松黑发、红白运动外套、牛仔裤、红白球鞋 | 番茄轰炸 |
| 罗翔 | luo | 金属细框眼镜、藏蓝开领西装、浅蓝衬衣、黑皮鞋 | 终审落槌 |
| 中国BOY | tiger | 厚刘海、黑框眼镜、橙色连帽衫、束带运动相机 | 极限穿梭 |
| 冯提莫 | bunny | 栗色中分发、粉白耳机、粉色短外套、黑色阔腿裤 | 星海安可 |

## 运行时素材

八人使用 32 张透明头部贴图，普通、受击、濒危和觉醒四种状态按战斗事件切换。面部为用户立绘衍生的写实贴图，贴在带曲率的头部网格上，配合头颈转动。模型顶点和照片没有一一对应关系。单幅正面参考无法提供真人侧面或后脑扫描数据。

- 每名角色的 `-head.webp`、`-head-hit.webp`、`-head-danger.webp` 和 `-head-awake.webp` 是四种表情。`actors.js` 负责实时角色渲染，`hud.js` 负责同步信息牌。八人统一使用 `B.faceState`。
- `-face.webp` 为选人头像，`-awake.webp` 为觉醒近景。第二组立绘为 `poster-2.webp`。V8 的八人动态首页采用八张觉醒近景。两张早期四人封面 `title.webp` 和 `title2.webp` 仅在源码包留档。
- 无 WebGL 2 时使用按同一张参考图制作的八个姿势。每张 400 × 400，脚底对齐第 388 行。预渲染姿势没有实时换脸，信息牌和觉醒演出仍显示相应状态。
- 在 4 人选人界面点击「下排全选」后，依次分配老番茄、罗翔、中国BOY、冯提莫。点击「上排全选」恢复初始四人。
- 单文件打包先运行 `node tools/brawl-pack.mjs`。测试命令见[设计文档](up-brawl-design.md)。`tools/brawl-roster.mjs` 验证四位实战、表情、快捷选择和濒危状态。四格并排的演出截图采用独立的渲染测试，实际同帧施放与回放通过 `tools/brawl-awakening.mjs` 检验。

## 生成与导入

使用内置 imagegen 工具制作静态美术。常态头部与八姿势图使用玩家上传的四人合图作为源图。三套表情图以常态头部为第一张参考，合图为第二张。觉醒和立绘使用合图及常态头部。封面基于第一组的原始主界面，使用新选人头像和上传合图换人。导入时按图集切片，转换为 WebP。下列为采用的提示词。

## 角色头部

### 常态

```text
Use this precise uploaded four-person lineup as face and hair reference to create a transparent 2 by 2 game texture atlas of FOUR disembodied HEADS, one of each person. Preserve these four exact Chinese adults' age, facial geometry, unique features and hairstyle from the artwork, in very realistic high-detail photorealistic 3D style. Convert the ink shading to natural skin texture, realistic eyes, individual strands of hair. Faces all oriented slightly to screen RIGHT, with the full front of each face visible, just a 12 degree turn to the right of the viewer. No further caricature, no anime, no outlines. Beautiful soft directional studio lighting.
TOP LEFT from 1st red panel: young man without glasses, short messy textured spiky black hair, slim jaw, smiling eyes, characteristic bright broad grin with big front teeth.
TOP RIGHT from 2nd purple panel: middle-aged man, short black hair slightly combed to the side, distinctive thin metal rectangular glasses, mature face with gently furrowed brow, characteristic half-open speaking mouth.
BOTTOM LEFT from 3rd orange panel: cheerful young adult man, thick square black-framed glasses, longer dark brown shaggy fringe hanging down forehead, warm wide open-mouth laugh.
BOTTOM RIGHT from 4th pink panel: adult woman with dark chestnut straight hair center part tucked beneath both large white over-ear headphones with blush PINK details, slightly rounded cheeks, almond eyes, glossy lips and small confident smile. Cut hair at chin length. NO microphone.
All are just floating heads, cleanly isolated just below their chins. NO necks, shoulders, collars, props, hands, lettering, labels, graphics or background. TRUE TRANSPARENT alpha PNG. Precisely aligned 2x2 square contact sheet with EQUAL head sizes, full head inside each quadrant with generous transparent gutters and side margins for slicing. Preserve exactly the 4 faces and original hair and glasses/headphones.
```

### 受击

```text
Modify image 1, the four-head atlas. Keep exactly the same layout, silhouettes, canonical heads, skin tone, hair and rendering. This is for a facial state swap. Image 2 is the user's original four-person reference, for faithful likeness only. NO CLOTHES visible. Four isolated photorealistic floating heads of the four adults. CHANGE ONLY THEIR EXPRESSION to the following new, very readable expression on ALL FOUR HEADS: IMPACT REACTION. Eyes tightly squinted or closed, deeply pinched eyebrows, one cheek squeezed, teeth gritted in a very pronounced grimace of pain from a sports hit. Mouth open just enough to see the teeth. Exaggerated facial muscle tension, startled moment of contact. No object or fist touching them, NO injuries, bruising, blood, effects or stars.
Reproduce all four exact individuals including the hair, glasses and earphones with the same head angles, orientation, size and camera as image 1. Top left young man no glasses with tousled black hair, upper right middle-aged man short black hair and narrow metal glasses, bottom left young adult man with brown shaggy fringe and strong rectangular black glasses, bottom right woman with large white and pink headphones and chin length dark chestnut hair. Preserve distinctive Chinese facial features, age, ethnicity, identities and realism, do not cartoon them. Photoreal, game ready. IMPORTANT: No neck, no body, no shoulders, no clothing, no floating detached pieces, no painted labels. 2x2 evenly spaced square grid, centered in their same quadrants, generous transparent gutters, every head including hair fully surrounded by transparent background with clear margins. No cropping. Isolate on true transparent alpha PNG.
```

### 濒危

```text
Modify image 1, the four-head atlas. Keep exactly the same layout, silhouettes, canonical heads, skin tone, hair and rendering. This is for a facial state swap. Image 2 is the user's original four-person reference, for faithful likeness only. NO CLOTHES visible. Four isolated photorealistic floating heads of the four adults. CHANGE ONLY THEIR EXPRESSION to the following new, very readable expression on ALL FOUR HEADS: CRITICALLY EXHAUSTED after a very hard workout. Heavy eyelids visibly half closed, tired eyes with dark under eye shadows, eyebrows sloping upward at the inside, breathing through a slightly open slack mouth. Glistening SWEAT DROPLETS on temples and down cheeks, strongly flushed cheeks and damp hair, serious and extremely weary, no smile. Still alert enough to fight. Large reflective drops that will read in a small image. No wounds, no blood.
Reproduce all four exact individuals including the hair, glasses and earphones with the same head angles, orientation, size and camera as image 1. Top left young man no glasses with tousled black hair, upper right middle-aged man short black hair and narrow metal glasses, bottom left young adult man with brown shaggy fringe and strong rectangular black glasses, bottom right woman with large white and pink headphones and chin length dark chestnut hair. Preserve distinctive Chinese facial features, age, ethnicity, identities and realism, do not cartoon them. Photoreal, game ready. IMPORTANT: No neck, no body, no shoulders, no clothing, no floating detached pieces, no painted labels. 2x2 evenly spaced square grid, centered in their same quadrants, generous transparent gutters, every head including hair fully surrounded by transparent background with clear margins. No cropping. Isolate on true transparent alpha PNG.
```

### 觉醒

```text
Modify image 1, the four-head atlas. Keep exactly the same layout, silhouettes, canonical heads, skin tone, hair and rendering. This is for a facial state swap. Image 2 is the user's original four-person reference, for faithful likeness only. NO CLOTHES visible. Four isolated photorealistic floating heads of the four adults. CHANGE ONLY THEIR EXPRESSION to the following new, very readable expression on ALL FOUR HEADS: ULTIMATE POWER activation expression. Fierce battle cry, mouth open shouting, visible teeth, dramatically determined steeply lowered eyebrows, focused intense eyes directed forward, full of competitive fire and confidence. Slight warm rim light. No supernatural eye glow and no effects or accessories added.
Reproduce all four exact individuals including the hair, glasses and earphones with the same head angles, orientation, size and camera as image 1. Top left young man no glasses with tousled black hair, upper right middle-aged man short black hair and narrow metal glasses, bottom left young adult man with brown shaggy fringe and strong rectangular black glasses, bottom right woman with large white and pink headphones and chin length dark chestnut hair. Preserve distinctive Chinese facial features, age, ethnicity, identities and realism, do not cartoon them. Photoreal, game ready. IMPORTANT: No neck, no body, no shoulders, no clothing, no floating detached pieces, no painted labels. 2x2 evenly spaced square grid, centered in their same quadrants, generous transparent gutters, every head including hair fully surrounded by transparent background with clear margins. No cropping. Isolate on true transparent alpha PNG.
```

## 肖像和封面

### 选人肖像

```text
A 2×2 contact sheet of four beautifully rendered realistic action game ROSTER AVATARS based precisely on the supplied FOUR PERSON references. Image 1 is the original lineup, image 2 is the exact face model atlas. Match image 2 faces precisely with the original wardrobe from image 1. Convert to premium cinematic realistic 3D rendering with studio keylight, gentle colored bounce on cheek and bright rim light in hair, very clear life-like faces, same natural expressions and distinctive features. Fully square 1:1 image. Divide it into FOUR equal SQUARE portraits touching exactly across a cross at x=50% and y=50%. No grid lines, borders or gaps. A different character in each. Tightly framed from the top of their hair to the upper chest, head centered at x=50% within each square. Keep entire hair and chin inside. Eyes centered slightly above halfway. Faces occupy 75%-85% of each portrait height. Recognizable at small size. Behind each a radiant energetic color gradient with faint dot pattern and diagonal comic-book speed lines, no spark effects over faces. NO extra people. NO text, no captions, no UI, no watermarks.
Top left: first person from left, smiling young adult man, spiky messy black hair, NO glasses, red-white sports jacket, black t-shirt, holding a large fresh red tomato with green leaves in bottom right of his square. Cherry RED background.
Top right: second person, mature middle-aged man in thin metal rectangle eyeglasses, short black hair, pale blue shirt, dark navy suit, no tie, serious and speaking as in reference. Mahogany and gold gavel held at one side below his chin. Purple VIOLET background.
Bottom left: third person young adult man, distinct thick square black eyeglasses, layered brown bangs covering his forehead, gleeful open smile, orange hoodie and black camera harness. TANGERINE ORANGE background.
Bottom right: fourth person adult woman, center part chestnut hair, white over ear headphones with pink trim, satiny hot pink bomber jacket with white top, silver stage microphone held beneath chin, glossy half-smile. Hot PINK background.
```

### 全身立绘

```text
Make an upgraded photorealistic AAA 3D character roster poster from the image 1 reference provided by the user. Exactly the same four people, wardrobe, poses, actions, handheld items, color panels and exact names as image 1. Use image 2 as the EXACT facial guide for each of the four in reading order (top left, top right, bottom left, bottom right). Each face must closely match the identity of the corresponding adult in the 2nd picture. Natural lifelike faces and detailed 3D clothing, hair strands, individual realistic facial features, dramatic soft front light, warm highlights, saturated bright color rim. Slightly heroic game proportions with somewhat larger heads to improve legibility, about 5.0 heads tall, no further caricature. No inked outlines, no pixel art, no anime.
Layout: a single wide 16:9 landscape poster divided into four perfectly EQUAL vertical panels. Each person occupies exactly one quarter of the image, fully contained including feet and hair, no crossover between panels. Each full body must fit in the poster. Glossy studio floor below their shoes reflecting the colored streaks, brilliant luminous light speed lines and softly glowing particles in each background, with dark navy paint swash behind golden cream calligraphy at the bottom of each panel exactly like the source reference. No other letters.
LEFTMOST red panel: smiling adult man, black tousled hair, red white track jacket with black top, blue jeans, red white sneakers. Holding out a fresh red tomato. Label "老番茄".
SECOND purple panel: middle-aged man in thin rectangular metal glasses, navy open collar suit, pale blue shirt, dark polished shoes. Holds up the wooden gold banded judge's gavel, law book with a golden balance scale embraced in his left. Label "罗翔".
THIRD orange panel: young adult man with shaggy dark brown hair and heavy square black glasses, big open-mouthed smile, black fingerless gloves, bright orange hoodie under action camera harness, loose charcoal cargo pants, gray sneakers. Punching towards viewer. Label "中国BOY".
FOURTH pink panel: adult woman with dark chestnut hair and white/pink headphones, shiny pink jacket and white tank top, loose wide-leg black pants, chunky white platform sneakers. Holds silver microphone near mouth and stretches her hand toward viewer. Label "冯提莫".
```

### 主界面

```text
Edit the first image, the existing title screen of our game, to feature the four new characters shown in the other two reference images. Keep its 16:9 wide size, same blue sky, clouds, distant Shanghai skyline along the bottom and energetic blue to pink radiant speed lines, same polished premium photographic Chinese 3D game rendering and EXACT same central glossy chrome silver and gold two-line logo in the top middle reading "UP主" on first line "大乱斗" on the second. Keep the entire logo safely inside the top 53% of the canvas and in the upper central 52% width. No typography changes. Preserve the clean empty central area of blue sky and clouds UNDER the logo for the game menus to be added later. Absolutely no buttons, no UI and no extra text.
Change ALL FOUR PEOPLE exactly as follows. Use image 2 for face, expressions, hair, glasses, clothing and prop reference as four distinct adults and image 3 for wardrobe and the character identities. Keep realistic likeness and clearly distinct faces, same orientation and margins of character layout as image 1. No cartoon exaggeration. Preserve the faces of image 2 with close photographic accuracy. 
Upper left: replace the woman with coin by the smiling woman with dark chestnut hair, white/pink headphones and shiny pink jacket holding a silver stage microphone close to her face, from the bottom right of image 2.
Lower left: replace the man with camera by the adult smiling man with short tousled black hair and no glasses, red and white warm-up jacket, black shirt as in top left of image 2. A large bright red tomato with green leaves held up to the left near his cheek.
Upper right: replace the white hoodie man by the man with shaggy brown bangs, black squared glasses, excited open mouth and an orange hoodie with a chest action camera, from bottom left of image 2. Position face centered at x=83%, not too far right, leaving the top right edge of background free.
Lower right: replace the man with headphones by the middle aged man from top right of image 2, thin rectangular glasses, pale blue open collar shirt, navy suit, serious frowning brows, leaning into frame looking to the left, raising his polished judge's gavel with gold band.
Exactly these four people, no others, all four fully recognizable. Face portraits only, like first image, no full-length views. Do not crowd into the empty center.
```

## 四个大招的觉醒近景

### 老番茄

```text
Production transparent cinematic fighter CUTOUT for the ultimate awakening cut-in in a fighting game. A SINGLE large dynamic chest-up closeup of ONE person. User supplied image 1 is a reference lineup, image 2 is the face guide. Precisely preserve this specific adult person’s face, age, features, ethnicity, distinctive hair and clothing, rendered in the same semi-photorealistic Chinese 3D game promotional art style. Absolutely no cartooning of the face.
Use ONLY the FIRST adult man on red (top LEFT in head sheet). Short tousled spiky black hair with a middle part in fringe, slim jaw, dark smiling eyes, broad toothy grin, no glasses, black crewneck underneath a bright red and white athletic zip jacket with black cuffs, blue loose jeans, white and red sneakers. He barrels forward in a flying throw. The bright red tomato held tightly in his outstretched hand dominates the lower-right foreground. White piping and inner sleeves on crimson jacket. Bright red rim light. Precisely replicate their facial identity, hair, and age in their corresponding quadrant of image 2.
Dynamic three-quarter view of body and face turned toward the RIGHT. Dramatic wide-angle heroic perspective. Gorgeous sculpted details, photorealistic cloth folds, premium AAA fighting game promo art, crisp focused features, vivid contrast, sculpted studio shadows, subtle edge highlights and reflected light. NOT anime. Landscape 5:4, big expressive face at around x44% and y34%. ENTIRE crown of head and hair inside frame with a small clear top margin. Shoulders and arms lead diagonally to the lower right corner. Frame ends across the torso at the bottom edge. Fill the frame. No legs. No full-body view. No stickers or outlining. Isolate the person and held equipment only on TRANSPARENT empty background PNG. No smoke, no scene, no motion lines, no flames, no frame, no letters, absolutely no floating debris or graphic effects.
```

### 罗翔

```text
Production transparent cinematic fighter CUTOUT for the ultimate awakening cut-in in a fighting game. A SINGLE large dynamic chest-up closeup of ONE person. User supplied image 1 is a reference lineup, image 2 is the face guide. Precisely preserve this specific adult person’s face, age, features, ethnicity, distinctive hair and clothing, rendered in the same semi-photorealistic Chinese 3D game promotional art style. Absolutely no cartooning of the face.
Use ONLY the SECOND middle-aged adult man on purple (top RIGHT in head sheet). Short neatly combed black hair, subtly furrowed brow, narrow metal rectangular glasses, serious mature features, navy blue tailored suit, pale blue open-collared shirt with NO necktie and polished black dress shoes. He is slamming down a large polished dark wooden judge’s gavel with gold band to the lower right, forearm foreshortened and dynamic, under his other arm a leather law book embossed with golden balance scales. Mouth half-open delivering a commanding verdict. Bright violet rim light. Precisely replicate their facial identity, hair, and age in their corresponding quadrant of image 2.
Dynamic three-quarter view of body and face turned toward the RIGHT. Dramatic wide-angle heroic perspective. Gorgeous sculpted details, photorealistic cloth folds, premium AAA fighting game promo art, crisp focused features, vivid contrast, sculpted studio shadows, subtle edge highlights and reflected light. NOT anime. Landscape 5:4, big expressive face at around x44% and y34%. ENTIRE crown of head and hair inside frame with a small clear top margin. Shoulders and arms lead diagonally to the lower right corner. Frame ends across the torso at the bottom edge. Fill the frame. No legs. No full-body view. No stickers or outlining. Isolate the person and held equipment only on TRANSPARENT empty background PNG. No smoke, no scene, no motion lines, no flames, no frame, no letters, absolutely no floating debris or graphic effects.
```

### 中国BOY

```text
Production transparent cinematic fighter CUTOUT for the ultimate awakening cut-in in a fighting game. A SINGLE large dynamic chest-up closeup of ONE person. User supplied image 1 is a reference lineup, image 2 is the face guide. Precisely preserve this specific adult person’s face, age, features, ethnicity, distinctive hair and clothing, rendered in the same semi-photorealistic Chinese 3D game promotional art style. Absolutely no cartooning of the face.
Use ONLY the THIRD young ADULT man on orange (bottom LEFT in head sheet). Long tousled straight dark brown fringe falling across his forehead, black thick rectangular eyeglasses, wide open laughing mouth, bright tangerine orange hoodie with rolled sleeves, black action camera strapped to the center of chest by a black harness, black fingerless gloves, dark brown cargo pants and chunky gray running shoes. A very dynamic straight punch, his foreshortened black fingerless glove coming towards us at lower right, the black action camera and harness visible on his bright orange hoodie, exhilarated. Amber rim light. Precisely replicate their facial identity, hair, and age in their corresponding quadrant of image 2.
Dynamic three-quarter view of body and face turned toward the RIGHT. Dramatic wide-angle heroic perspective. Gorgeous sculpted details, photorealistic cloth folds, premium AAA fighting game promo art, crisp focused features, vivid contrast, sculpted studio shadows, subtle edge highlights and reflected light. NOT anime. Landscape 5:4, big expressive face at around x44% and y34%. ENTIRE crown of head and hair inside frame with a small clear top margin. Shoulders and arms lead diagonally to the lower right corner. Frame ends across the torso at the bottom edge. Fill the frame. No legs. No full-body view. No stickers or outlining. Isolate the person and held equipment only on TRANSPARENT empty background PNG. No smoke, no scene, no motion lines, no flames, no frame, no letters, absolutely no floating debris or graphic effects.
```

### 冯提莫

```text
Production transparent cinematic fighter CUTOUT for the ultimate awakening cut-in in a fighting game. A SINGLE large dynamic chest-up closeup of ONE person. User supplied image 1 is a reference lineup, image 2 is the face guide. Precisely preserve this specific adult person’s face, age, features, ethnicity, distinctive hair and clothing, rendered in the same semi-photorealistic Chinese 3D game promotional art style. Absolutely no cartooning of the face.
Use ONLY the FOURTH adult woman on pink (bottom RIGHT in head sheet). Same distinctive almond eyes and slight smile, smooth shoulder length chestnut brown hair parted at the center tucked under WHITE and pale pink over-ear headphones, glossy light pink bomber jacket over an ivory top, black belt, loose wide-leg black pants, white platform sneakers. She is singing powerfully into a metallic silver mesh microphone at chin height. Her free hand reaches dramatically toward camera at lower right and her chestnut hair blows back behind her. Pink satin jacket, pearly white headphones with blush pink trim. Rose pink rim light. Precisely replicate their facial identity, hair, and age in their corresponding quadrant of image 2.
Dynamic three-quarter view of body and face turned toward the RIGHT. Dramatic wide-angle heroic perspective. Gorgeous sculpted details, photorealistic cloth folds, premium AAA fighting game promo art, crisp focused features, vivid contrast, sculpted studio shadows, subtle edge highlights and reflected light. NOT anime. Landscape 5:4, big expressive face at around x44% and y34%. ENTIRE crown of head and hair inside frame with a small clear top margin. Shoulders and arms lead diagonally to the lower right corner. Frame ends across the torso at the bottom edge. Fill the frame. No legs. No full-body view. No stickers or outlining. Isolate the person and held equipment only on TRANSPARENT empty background PNG. No smoke, no scene, no motion lines, no flames, no frame, no letters, absolutely no floating debris or graphic effects.
```

## 兼容模式的角色姿势

### 老番茄

```text
Create a widescreen 2:1 game-ready production character pose atlas with a transparent background. EXACTLY 4 columns by 2 rows of 8 isolated full body 3D realistic rendered poses of the SAME SINGLE adult person selected from the uploaded image. Choose ONLY the FIRST adult man on red. Short tousled spiky black hair with a middle part in fringe, slim jaw, dark smiling eyes, broad toothy grin, no glasses, black crewneck underneath a bright red and white athletic zip jacket with black cuffs, blue loose jeans, white and red sneakers. Preserve the exact facial identity shown in the supplied reference drawing in a highly realistic style.
Crucial: the FACE must be unmistakably this particular person from the picture. Replicate that head with photographic accuracy, same eyes, nose, age, jaw, smile, facial quirks. Reproduce the same body, equipment, clothing and color from the reference in all 8 poses. No one else. Real person, premium AAA realistic 3D game rendering, strong natural light, beautiful material definition, crisp skin texture, individual hair and soft light rim. Preserve reference proportions 4.5 heads tall, face big for legibility without chibi or extra cartoon stylization. Detailed eyes. No outlines, no painted 2D style, no anime. Consistent scale, feet and faces pointing to screen RIGHT in a fixed 3/4 semi-frontal view, keep both eyes clearly visible as in photograph. Every pose distinct.
TOP ROW left to right precisely:
1) READY boxing guard, standing up with both clenched fists by chest, legs apart, face unobstructed, chin up. 
2) STRAIGHT PUNCH to screen right with one big fist stretched outward HORIZONTALLY, one foot back.
3) HIGH SIDE KICK, front leg horizontal extended to screen RIGHT at waist height, back leg planted.
4) AIRBORNE JUMP with knee tucked high, one arm up and the other swept back, both feet lifted.
BOTTOM ROW left to right precisely:
5) RUNNING hard to the right at full stride, one foot extended far forward, other leg stretched behind, opposite arms pumping.
6) RUNNING passing step, knee lifts forward bent, other leg grounded just underneath body, arms reversed.
7) HURT flinch, face turned to the right with a wince eyes shut, chest leaning way BACK to the left off balance, open hands flung out.
8) SPECIAL: He winds up to throw one plump ripe red tomato in his raised right hand at the viewer.
Each of 8 isolated renders has its OWN invisible square. Centers at 12.5%, 37.5%, 62.5%, 87.5% width and 25%, 75% height. Spacing is crucial. Leave CLEAR fully transparent gutters between all figures. Hands, toes and hair all fully inside their cell. NO touching or overlapping, no clipped feet. Transparent empty background, no shadows on floor, no ground, no checkerboard, no text, no panels or lines, no magic effects, no motion trails. No background panels or gesture effects. Absolutely no halos or text. Transparent background.
```

### 罗翔

```text
Create a widescreen 2:1 game-ready production character pose atlas with a transparent background. EXACTLY 4 columns by 2 rows of 8 isolated full body 3D realistic rendered poses of the SAME SINGLE adult person selected from the uploaded image. Choose ONLY the SECOND middle-aged adult man on purple. Short neatly combed black hair, subtly furrowed brow, narrow metal rectangular glasses, serious mature features, navy blue tailored suit, pale blue open-collared shirt with NO necktie and polished black dress shoes. Preserve the exact facial identity shown in the supplied reference drawing in a highly realistic style.
Crucial: the FACE must be unmistakably this particular person from the picture. Replicate that head with photographic accuracy, same eyes, nose, age, jaw, smile, facial quirks. Reproduce the same body, equipment, clothing and color from the reference in all 8 poses. No one else. Real person, premium AAA realistic 3D game rendering, strong natural light, beautiful material definition, crisp skin texture, individual hair and soft light rim. Preserve reference proportions 4.5 heads tall, face big for legibility without chibi or extra cartoon stylization. Detailed eyes. No outlines, no painted 2D style, no anime. Consistent scale, feet and faces pointing to screen RIGHT in a fixed 3/4 semi-frontal view, keep both eyes clearly visible as in photograph. Every pose distinct.
TOP ROW left to right precisely:
1) READY boxing guard, standing up with both clenched fists by chest, legs apart, face unobstructed, chin up. 
2) STRAIGHT PUNCH to screen right with one big fist stretched outward HORIZONTALLY, one foot back.
3) HIGH SIDE KICK, front leg horizontal extended to screen RIGHT at waist height, back leg planted.
4) AIRBORNE JUMP with knee tucked high, one arm up and the other swept back, both feet lifted.
BOTTOM ROW left to right precisely:
5) RUNNING hard to the right at full stride, one foot extended far forward, other leg stretched behind, opposite arms pumping.
6) RUNNING passing step, knee lifts forward bent, other leg grounded just underneath body, arms reversed.
7) HURT flinch, face turned to the right with a wince eyes shut, chest leaning way BACK to the left off balance, open hands flung out.
8) SPECIAL: He swings a large mahogany judge gavel with shiny gold band out to the right.
Each of 8 isolated renders has its OWN invisible square. Centers at 12.5%, 37.5%, 62.5%, 87.5% width and 25%, 75% height. Spacing is crucial. Leave CLEAR fully transparent gutters between all figures. Hands, toes and hair all fully inside their cell. NO touching or overlapping, no clipped feet. Transparent empty background, no shadows on floor, no ground, no checkerboard, no text, no panels or lines, no magic effects, no motion trails. No background panels or gesture effects. Absolutely no halos or text. Transparent background.
```

### 中国BOY

```text
Create a widescreen 2:1 game-ready production character pose atlas with a transparent background. EXACTLY 4 columns by 2 rows of 8 isolated full body 3D realistic rendered poses of the SAME SINGLE adult person selected from the uploaded image. Choose ONLY the THIRD young ADULT man on orange. Long tousled straight dark brown fringe falling across his forehead, black thick rectangular eyeglasses, wide open laughing mouth, bright tangerine orange hoodie with rolled sleeves, black action camera strapped to the center of chest by a black harness, black fingerless gloves, dark brown cargo pants and chunky gray running shoes. Preserve the exact facial identity shown in the supplied reference drawing in a highly realistic style.
Crucial: the FACE must be unmistakably this particular person from the picture. Replicate that head with photographic accuracy, same eyes, nose, age, jaw, smile, facial quirks. Reproduce the same body, equipment, clothing and color from the reference in all 8 poses. No one else. Real person, premium AAA realistic 3D game rendering, strong natural light, beautiful material definition, crisp skin texture, individual hair and soft light rim. Preserve reference proportions 4.5 heads tall, face big for legibility without chibi or extra cartoon stylization. Detailed eyes. No outlines, no painted 2D style, no anime. Consistent scale, feet and faces pointing to screen RIGHT in a fixed 3/4 semi-frontal view, keep both eyes clearly visible as in photograph. Every pose distinct.
TOP ROW left to right precisely:
1) READY boxing guard, standing up with both clenched fists by chest, legs apart, face unobstructed, chin up. 
2) STRAIGHT PUNCH to screen right with one big fist stretched outward HORIZONTALLY, one foot back.
3) HIGH SIDE KICK, front leg horizontal extended to screen RIGHT at waist height, back leg planted.
4) AIRBORNE JUMP with knee tucked high, one arm up and the other swept back, both feet lifted.
BOTTOM ROW left to right precisely:
5) RUNNING hard to the right at full stride, one foot extended far forward, other leg stretched behind, opposite arms pumping.
6) RUNNING passing step, knee lifts forward bent, other leg grounded just underneath body, arms reversed.
7) HURT flinch, face turned to the right with a wince eyes shut, chest leaning way BACK to the left off balance, open hands flung out.
8) SPECIAL: He leaps into a powerful uppercut with his black fingerless glove thrust forward at forty five degrees to screen right.
Each of 8 isolated renders has its OWN invisible square. Centers at 12.5%, 37.5%, 62.5%, 87.5% width and 25%, 75% height. Spacing is crucial. Leave CLEAR fully transparent gutters between all figures. Hands, toes and hair all fully inside their cell. NO touching or overlapping, no clipped feet. Transparent empty background, no shadows on floor, no ground, no checkerboard, no text, no panels or lines, no magic effects, no motion trails. No background panels or gesture effects. Absolutely no halos or text. Transparent background.
```

### 冯提莫

```text
Create a widescreen 2:1 game-ready production character pose atlas with a transparent background. EXACTLY 4 columns by 2 rows of 8 isolated full body 3D realistic rendered poses of the SAME SINGLE adult person selected from the uploaded image. Choose ONLY the FOURTH adult woman on pink. Same distinctive almond eyes and slight smile, smooth shoulder length chestnut brown hair parted at the center tucked under WHITE and pale pink over-ear headphones, glossy light pink bomber jacket over an ivory top, black belt, loose wide-leg black pants, white platform sneakers. Preserve the exact facial identity shown in the supplied reference drawing in a highly realistic style.
Crucial: the FACE must be unmistakably this particular person from the picture. Replicate that head with photographic accuracy, same eyes, nose, age, jaw, smile, facial quirks. Reproduce the same body, equipment, clothing and color from the reference in all 8 poses. No one else. Real person, premium AAA realistic 3D game rendering, strong natural light, beautiful material definition, crisp skin texture, individual hair and soft light rim. Preserve reference proportions 4.5 heads tall, face big for legibility without chibi or extra cartoon stylization. Detailed eyes. No outlines, no painted 2D style, no anime. Consistent scale, feet and faces pointing to screen RIGHT in a fixed 3/4 semi-frontal view, keep both eyes clearly visible as in photograph. Every pose distinct.
TOP ROW left to right precisely:
1) READY boxing guard, standing up with both clenched fists by chest, legs apart, face unobstructed, chin up. 
2) STRAIGHT PUNCH to screen right with one big fist stretched outward HORIZONTALLY, one foot back.
3) HIGH SIDE KICK, front leg horizontal extended to screen RIGHT at waist height, back leg planted.
4) AIRBORNE JUMP with knee tucked high, one arm up and the other swept back, both feet lifted.
BOTTOM ROW left to right precisely:
5) RUNNING hard to the right at full stride, one foot extended far forward, other leg stretched behind, opposite arms pumping.
6) RUNNING passing step, knee lifts forward bent, other leg grounded just underneath body, arms reversed.
7) HURT flinch, face turned to the right with a wince eyes shut, chest leaning way BACK to the left off balance, open hands flung out.
8) SPECIAL: She leans forward to sing into a black handheld microphone in one hand with her free arm outstretched.
Each of 8 isolated renders has its OWN invisible square. Centers at 12.5%, 37.5%, 62.5%, 87.5% width and 25%, 75% height. Spacing is crucial. Leave CLEAR fully transparent gutters between all figures. Hands, toes and hair all fully inside their cell. NO touching or overlapping, no clipped feet. Transparent empty background, no shadows on floor, no ground, no checkerboard, no text, no panels or lines, no magic effects, no motion trails. No background panels or gesture effects. Absolutely no halos or text. Transparent background.
```
