# UP主大乱斗 · 第三版美术与音频

本文保留第三版的制作记录。当前版本已替换后四位选手，详情见[第五版角色美术](up-brawl-roster.md)。

## 角色与舞台

- 默认战斗角色由 [actors.js](../public/up-brawl/actors.js) 使用 Three.js r174 和 WebGL 2 实时绘制。躯干、手臂、腿、鞋、手与装备为三维几何体，按游戏状态驱动肩、肘、膝关节。每个角色分开渲染到透明画布，再按站位与场景前后层合成。
- Tim、旭旭宝宝、小Lin说和何同学采用用户上传的四人合图。发型、眼镜和表情与脸部一起烘焙成透明纹理，贴在带曲率和鼻梁起伏的头部网格上。该模型服务于横版主视角，缺少背面、口型及表情捕捉数据。光照和表情已部分固化在贴图中。
- 老番茄、罗翔、中国BOY、冯提莫使用原创职业选手。网上找到的参考图片用于静态肖像与设定图。资料详见[肖像参考](up-brawl-portraits.md)。
- [游戏素材](../public/up-brawl/art/)中 `intro-sky.webp` 和 `intro-mark.webp` 分别为八人动态首页的天际线和标题。八张角色近景独立载入。`city.webp` 为城市，`poster-1.webp` 与 `poster-2.webp` 为图鉴，`-face.webp` 为记分牌，`-head.webp` 为首发四人的头部纹理。
- 每位角色另有 8 帧 400 × 400 透明图，脚底基线为 388。选人页用它展示站姿和招式。关闭实时 3D 或 WebGL 2 不可用时，战斗使用这套预渲染素材，命中判定与回放数据保持不变。文件名为角色 ID 加后缀，顺序为站姿、`-punch`、`-kick`、`-jump`、`-run`、`-step`、`-hit`、`-special`。
- `actors.js` 仅负责模型和姿态，`fx.js` 处理普通出招特效、粒子和投射物，`ult-fx.js` 按 `roster.js` 中每名角色的生效时刻与距离绘制大招的前后层。平台、镜头与计分牌均实时绘制。
- `battle.mp3` 是 Sound 生成的 48 秒原创街机音乐。角色专属音效和界面音效由 Web Audio 合成。
- 内置 `three.min.js` 来自 Three.js 0.174.0 的按需打包版本，含 RoundedBoxGeometry，许可证见 [THREE-LICENSE.txt](../public/up-brawl/THREE-LICENSE.txt)。`heads.local.js` 为离线打开源码时使用的内嵌纹理，由打包命令自动生成。

## 内置 ImageGen 提示词

战斗用的首发四人来源为用户最新提供的四人图，其他四位的预渲染姿势采用原创形象。图鉴和开场属于静态美术。下列为最终绘制或修订时使用的提示词。

### 四人头部贴图

```text
An exact photographic asset extraction from this image. Create a new TRANSPARENT PNG 2x2 square atlas of the four EXACT SAME HEADS ONLY. Top row left Tim (spectacles and black fringe), right 旭旭宝宝 (red headphones, squinted laughing eyes, cheek wrinkles, buzzcut), bottom row left 小Lin说 (long dark hair, arched eyebrows and smirk), right 何同学 (glasses and upswept hair). Place each head in the center of a square quadrant. Show just the head including all hair and ears and the complete jaw. No neck, no shoulders. Cut hair for the woman no longer than just below chin. No hands intruding. Reproduce the exact hair, glasses, features, wrinkles, earphones, eye shape and expressions of each of the four people. ABSOLUTELY LOCK FACIAL LIKENESS. Use subjects from the provided picture with no embellishment, no further caricature. Keep the frontal three-quarter head angles looking slightly towards screen RIGHT. Background completely transparent alpha, no neck, shoulders, outlines, necklines, props, or letters. Generous transparent margins. Aligned two rows, two columns, like a square 2x2 contact sheet of precisely extracted head cutouts.
```

### Tim

```text
Create a widescreen 2:1 game-ready production character pose atlas with a transparent background. EXACTLY 4 columns by 2 rows of 8 isolated full body 3D realistic rendered poses of the SAME SINGLE adult person selected from the uploaded image. ONLY use the FIRST from left, Tim in front of the blue panel. Young man with short tousled black hair, angular long face, visible square thin black glasses, open-mouth smile, black T-shirt with BLUE PHOTOGRAPHER VEST, yellow strap, charcoal cargo pants and large black sneakers with white soles. Professional black boxy cinema camera with a turquoise lens slung on a yellow strap on chest in EVERY POSE. NOT a boy or cartoon.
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
8) SPECIAL: He raises his cinema camera in both hands, looking at its display and aiming the huge circular cyan lens straight towards the right.
Each of 8 isolated renders has its OWN invisible square. Centers at 12.5%, 37.5%, 62.5%, 87.5% width and 25%, 75% height. Spacing is crucial. Leave CLEAR fully transparent gutters between all figures. Hands, toes and hair all fully inside their cell. NO touching or overlapping, no clipped feet. Transparent empty background, no shadows on floor, no ground, no checkerboard, no text, no panels or lines, no magic effects, no motion trails. No background panels or gesture effects. Absolutely no halos or text. Transparent background.
```

### 旭旭宝宝

```text
Create a widescreen 2:1 game-ready production character pose atlas with a transparent background. EXACTLY 4 columns by 2 rows of 8 isolated full body 3D realistic rendered poses of the SAME SINGLE adult person selected from the uploaded image. ONLY use the SECOND from left, 旭旭宝宝 in front of the red panel: red-black gaming headphones over very short dark buzz cut with shaved sides, long angular specific older adult Chinese man's lean face with high cheekbones, squinting grin and pronounced crow's feet, lips comically puckered like reference. He wears a shiny jet black horizontal quilted puffer jacket, white tee, black joggers and white sneakers. NO boxing gloves, bare fists. Headphones present in EVERY pose.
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
8) SPECIAL: He crouches down on bent knees and slams one bare fist to the ground just ahead of him on the right, the other arm bent behind.
Each of 8 isolated renders has its OWN invisible square. Centers at 12.5%, 37.5%, 62.5%, 87.5% width and 25%, 75% height. Spacing is crucial. Leave CLEAR fully transparent gutters between all figures. Hands, toes and hair all fully inside their cell. NO touching or overlapping, no clipped feet. Transparent empty background, no shadows on floor, no ground, no checkerboard, no text, no panels or lines, no magic effects, no motion trails. No background panels or gesture effects. Absolutely no halos or text. Transparent background.
```

### 小Lin说

```text
Create a widescreen 2:1 game-ready production character pose atlas with a transparent background. EXACTLY 4 columns by 2 rows of 8 isolated full body 3D realistic rendered poses of the SAME SINGLE adult person selected from the uploaded image. ONLY use the THIRD from left, 小Lin说 in front of the yellow panel. Highly recognizable adult Chinese woman in her thirties, long loose dark brown-black hair side-parted cascading past shoulders, lifted expressive brows, almond eyes, restrained knowing ironic smile, NO glasses. Pearl stud earrings. Cream white blouse with ruffles down the front and sleeves pushed up, high-waisted ankle length clean deep navy sharply tailored pants, black belt with gold buckle and pointed black dress heels.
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
8) SPECIAL: With a subtle raised eyebrow, she extends her hand and presents a giant thick golden coin with an embossed chart in her palm facing right.
Each of 8 isolated renders has its OWN invisible square. Centers at 12.5%, 37.5%, 62.5%, 87.5% width and 25%, 75% height. Spacing is crucial. Leave CLEAR fully transparent gutters between all figures. Hands, toes and hair all fully inside their cell. NO touching or overlapping, no clipped feet. Transparent empty background, no shadows on floor, no ground, no checkerboard, no text, no panels or lines, no magic effects, no motion trails. No background panels or gesture effects. Absolutely no halos or text. Transparent background.
```

### 何同学

```text
Create a widescreen 2:1 game-ready production character pose atlas with a transparent background. EXACTLY 4 columns by 2 rows of 8 isolated full body 3D realistic rendered poses of the SAME SINGLE adult person selected from the uploaded image. ONLY use the FOURTH from left, 何同学 in front of the green panel. Young adult Chinese man with high swept up black hair, wide rounded black glasses, unique small cheeky closed smile. Bone white hooded sweatshirt with drawstrings and front pocket, loose charcoal cuffed pants, chunky off-white sneakers, holding a little black smartphone.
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
8) SPECIAL: He holds up a large gray smartphone, arm extended right with the phone cameras pointing right as in original.
Each of 8 isolated renders has its OWN invisible square. Centers at 12.5%, 37.5%, 62.5%, 87.5% width and 25%, 75% height. Spacing is crucial. Leave CLEAR fully transparent gutters between all figures. Hands, toes and hair all fully inside their cell. NO touching or overlapping, no clipped feet. Transparent empty background, no shadows on floor, no ground, no checkerboard, no text, no panels or lines, no magic effects, no motion trails. No background panels or gesture effects. Absolutely no halos or text. Transparent background.
```

### 游戏解说员

```text
A production-ready CHARACTER ACTION SPRITE SHEET for a platform fighting game. Wide 2:1 aspect ratio transparent PNG. EXACTLY EIGHT separate full-body renders of ONE new ORIGINAL fictional adult Chinese fighter, in an evenly spaced 4 column x 2 row grid. Use the supplied image ONLY to match the vibrant big-headed premium stylized 3D CGI arcade rendering and cute yet fierce proportions. Never copy any of its characters, poses, hats, title, composition or scene. No real person likeness, no celebrity, no Christmas hats, no animals.
DESIGN LOCK: A cheerful athletic young adult male gaming presenter with a cluster of short unruly dark red curls under his backwards vermilion snapback, thick eyebrows, freckles on cheeks, energetic grin. Red varsity jacket with ivory sleeves, white T shirt with a small round tomato graphic, baggy blue denim pants and red white sneakers. Maintain one absolutely consistent hairstyle, clothes, facial features, skin color, props and proportions across all 8 poses.
RENDERING: looks like small high budget 3D animation film figurines in a polished console brawler. BIG expressive charismatic face (head with hair is 1/3 of total height), short compact body, oversized fists and big sneakers. Adult characters. Sculpted hair locks, soft round shapes, fabrics, delicious saturated hues and bright studio key light, cool rim highlights, eye catchlights, warm subsurface skin, dimensional shadows and reflected light, real depth. Clean silhouette, no outlines. NOT flat, no line art, no ink, no anime. Fixed orthographic view slightly in front of character, a RIGHT-facing three-quarter profile for every pose. Eyes looking RIGHT, keep both eyes visible. Even head scale. Dynamic readable silhouettes.
TOP ROW left to right precisely:
1) READY boxing guard, standing up with both clenched fists by chest, legs apart, face unobstructed, chin up. 
2) STRAIGHT PUNCH to screen right with one big fist stretched outward HORIZONTALLY, one foot back.
3) HIGH SIDE KICK, front leg horizontal extended to screen RIGHT at waist height, back leg planted.
4) AIRBORNE JUMP with knee tucked high, one arm up and the other swept back, both feet lifted.
BOTTOM ROW left to right precisely:
5) RUNNING hard to the right at full stride, one foot extended far forward, other leg stretched behind, opposite arms pumping.
6) RUNNING passing step, knee lifts forward bent, other leg grounded just underneath body, arms reversed.
7) HURT flinch, face turned to the right with a wince eyes shut, chest leaning way BACK to the left off balance, open hands flung out.
8) SPECIAL: He winds up to throw a big shiny red tomato with its green stem in his raised right hand like a baseball, the other arm outstretched. Tomato stays in his hand.
Each of 8 isolated renders has its OWN invisible square. Centers at 12.5%, 37.5%, 62.5%, 87.5% width and 25%, 75% height. Spacing is crucial. Leave CLEAR fully transparent gutters between all figures. Hands, toes and hair all fully inside their cell. NO touching or overlapping, no clipped feet. Transparent empty background, no shadows on floor, no ground, no checkerboard, no text, no panels or lines, no magic effects, no motion trails.
```

### 法律讲师

```text
A production-ready CHARACTER ACTION SPRITE SHEET for a platform fighting game. Wide 2:1 aspect ratio transparent PNG. EXACTLY EIGHT separate full-body renders of ONE new ORIGINAL fictional adult Chinese fighter, in an evenly spaced 4 column x 2 row grid. Use the supplied image ONLY to match the vibrant big-headed premium stylized 3D CGI arcade rendering and cute yet fierce proportions. Never copy any of its characters, poses, hats, title, composition or scene. No real person likeness, no celebrity, no Christmas hats, no animals.
DESIGN LOCK: An elegant stern athletic middle aged male barrister, chin dimple, sharp brows, swept back thick silver hair with dark sides, thin silver square framed spectacles. Rich purple three-piece suit and trousers, white shirt, gold necktie, polished black oxford shoes with chunky soles. In every pose a small brown leather law book with a gold scale symbol tucked firmly into a strap at his hip. Maintain one absolutely consistent hairstyle, clothes, facial features, skin color, props and proportions across all 8 poses.
RENDERING: looks like small high budget 3D animation film figurines in a polished console brawler. BIG expressive charismatic face (head with hair is 1/3 of total height), short compact body, oversized fists and big sneakers. Adult characters. Sculpted hair locks, soft round shapes, fabrics, delicious saturated hues and bright studio key light, cool rim highlights, eye catchlights, warm subsurface skin, dimensional shadows and reflected light, real depth. Clean silhouette, no outlines. NOT flat, no line art, no ink, no anime. Fixed orthographic view slightly in front of character, a RIGHT-facing three-quarter profile for every pose. Eyes looking RIGHT, keep both eyes visible. Even head scale. Dynamic readable silhouettes.
TOP ROW left to right precisely:
1) READY boxing guard, standing up with both clenched fists by chest, legs apart, face unobstructed, chin up. 
2) STRAIGHT PUNCH to screen right with one big fist stretched outward HORIZONTALLY, one foot back.
3) HIGH SIDE KICK, front leg horizontal extended to screen RIGHT at waist height, back leg planted.
4) AIRBORNE JUMP with knee tucked high, one arm up and the other swept back, both feet lifted.
BOTTOM ROW left to right precisely:
5) RUNNING hard to the right at full stride, one foot extended far forward, other leg stretched behind, opposite arms pumping.
6) RUNNING passing step, knee lifts forward bent, other leg grounded just underneath body, arms reversed.
7) HURT flinch, face turned to the right with a wince eyes shut, chest leaning way BACK to the left off balance, open hands flung out.
8) SPECIAL: He lifts a chunky wooden judge's gavel overhead ready to slam in front of himself, feet set wide, a determined expression. No book in hand.
Each of 8 isolated renders has its OWN invisible square. Centers at 12.5%, 37.5%, 62.5%, 87.5% width and 25%, 75% height. Spacing is crucial. Leave CLEAR fully transparent gutters between all figures. Hands, toes and hair all fully inside their cell. NO touching or overlapping, no clipped feet. Transparent empty background, no shadows on floor, no ground, no checkerboard, no text, no panels or lines, no magic effects, no motion trails.
```

### 户外挑战者

```text
A production-ready CHARACTER ACTION SPRITE SHEET for a platform fighting game. Wide 2:1 aspect ratio transparent PNG. EXACTLY EIGHT separate full-body renders of ONE new ORIGINAL fictional adult Chinese fighter, in an evenly spaced 4 column x 2 row grid. Use the supplied image ONLY to match the vibrant big-headed premium stylized 3D CGI arcade rendering and cute yet fierce proportions. Never copy any of its characters, poses, hats, title, composition or scene. No real person likeness, no celebrity, no Christmas hats, no animals.
DESIGN LOCK: A boisterous tall athletic young adult male outdoor challenge creator, light tan skin, chin-length tousled espresso hair with one gold highlight, amber wraparound goggles pushed UP over his forehead. Vibrant orange hooded jacket, army green baggy cargo pants, dark brown fingerless gloves, white orange sneakers. Always has a little black action camera on a dark harness at the center of his chest. Maintain one absolutely consistent hairstyle, clothes, facial features, skin color, props and proportions across all 8 poses.
RENDERING: looks like small high budget 3D animation film figurines in a polished console brawler. BIG expressive charismatic face (head with hair is 1/3 of total height), short compact body, oversized fists and big sneakers. Adult characters. Sculpted hair locks, soft round shapes, fabrics, delicious saturated hues and bright studio key light, cool rim highlights, eye catchlights, warm subsurface skin, dimensional shadows and reflected light, real depth. Clean silhouette, no outlines. NOT flat, no line art, no ink, no anime. Fixed orthographic view slightly in front of character, a RIGHT-facing three-quarter profile for every pose. Eyes looking RIGHT, keep both eyes visible. Even head scale. Dynamic readable silhouettes.
TOP ROW left to right precisely:
1) READY boxing guard, standing up with both clenched fists by chest, legs apart, face unobstructed, chin up. 
2) STRAIGHT PUNCH to screen right with one big fist stretched outward HORIZONTALLY, one foot back.
3) HIGH SIDE KICK, front leg horizontal extended to screen RIGHT at waist height, back leg planted.
4) AIRBORNE JUMP with knee tucked high, one arm up and the other swept back, both feet lifted.
BOTTOM ROW left to right precisely:
5) RUNNING hard to the right at full stride, one foot extended far forward, other leg stretched behind, opposite arms pumping.
6) RUNNING passing step, knee lifts forward bent, other leg grounded just underneath body, arms reversed.
7) HURT flinch, face turned to the right with a wince eyes shut, chest leaning way BACK to the left off balance, open hands flung out.
8) SPECIAL: He twists in a dynamic rising UPPERCUT! Fist up at eye level, other arm cocked back, face powerful, bent knees, pushing off the ground.
Each of 8 isolated renders has its OWN invisible square. Centers at 12.5%, 37.5%, 62.5%, 87.5% width and 25%, 75% height. Spacing is crucial. Leave CLEAR fully transparent gutters between all figures. Hands, toes and hair all fully inside their cell. NO touching or overlapping, no clipped feet. Transparent empty background, no shadows on floor, no ground, no checkerboard, no text, no panels or lines, no magic effects, no motion trails.
```

### 舞台歌手

```text
A production-ready CHARACTER ACTION SPRITE SHEET for a platform fighting game. Wide 2:1 aspect ratio transparent PNG. EXACTLY EIGHT separate full-body renders of ONE new ORIGINAL fictional adult Chinese fighter, in an evenly spaced 4 column x 2 row grid. Use the supplied image ONLY to match the vibrant big-headed premium stylized 3D CGI arcade rendering and cute yet fierce proportions. Never copy any of its characters, poses, hats, title, composition or scene. No real person likeness, no celebrity, no Christmas hats, no animals.
DESIGN LOCK: A charismatic adult female pop vocalist, youthful round adult face, beauty mark under eye, short asymmetrical dark plum bob with a candy pink highlight, huge over-ear rose metallic headphones, fuchsia satin bomber jacket, ivory tee, dark high waist pants, pink and white platform sneakers. A little star pendant. Maintain one absolutely consistent hairstyle, clothes, facial features, skin color, props and proportions across all 8 poses.
RENDERING: looks like small high budget 3D animation film figurines in a polished console brawler. BIG expressive charismatic face (head with hair is 1/3 of total height), short compact body, oversized fists and big sneakers. Adult characters. Sculpted hair locks, soft round shapes, fabrics, delicious saturated hues and bright studio key light, cool rim highlights, eye catchlights, warm subsurface skin, dimensional shadows and reflected light, real depth. Clean silhouette, no outlines. NOT flat, no line art, no ink, no anime. Fixed orthographic view slightly in front of character, a RIGHT-facing three-quarter profile for every pose. Eyes looking RIGHT, keep both eyes visible. Even head scale. Dynamic readable silhouettes.
TOP ROW left to right precisely:
1) READY boxing guard, standing up with both clenched fists by chest, legs apart, face unobstructed, chin up. 
2) STRAIGHT PUNCH to screen right with one big fist stretched outward HORIZONTALLY, one foot back.
3) HIGH SIDE KICK, front leg horizontal extended to screen RIGHT at waist height, back leg planted.
4) AIRBORNE JUMP with knee tucked high, one arm up and the other swept back, both feet lifted.
BOTTOM ROW left to right precisely:
5) RUNNING hard to the right at full stride, one foot extended far forward, other leg stretched behind, opposite arms pumping.
6) RUNNING passing step, knee lifts forward bent, other leg grounded just underneath body, arms reversed.
7) HURT flinch, face turned to the right with a wince eyes shut, chest leaning way BACK to the left off balance, open hands flung out.
8) SPECIAL: Her hand raises a black wireless performance microphone with pink grille just in front of her singing mouth. Big singing expression and other arm reaching to the RIGHT, knees bent firmly planted.
Each of 8 isolated renders has its OWN invisible square. Centers at 12.5%, 37.5%, 62.5%, 87.5% width and 25%, 75% height. Spacing is crucial. Leave CLEAR fully transparent gutters between all figures. Hands, toes and hair all fully inside their cell. NO touching or overlapping, no clipped feet. Transparent empty background, no shadows on floor, no ground, no checkerboard, no text, no panels or lines, no magic effects, no motion trails.
```

### 静态头像

```text
Re-render this STATIC 4x2 headshot contact print, image 1, with identical composition, likeness, expressions and hairstyles as premium dimensional 3D animated-film-quality caricature busts. Image 2 is ONLY the colorful 3D sculpted lighting style, ignore all items, characters and text pictured in it. Use eight adult Chinese faces from image 1 only, emphasise likeness. Exactly same pose and framing of each portrait, identical hair colors, dark hairlines and natural differences of ages, eye shapes, glasses, cheeks, cut of chin, mouth and expressions. Exaggerate the specific signature expressions of each person. Absolutely keep the squint smile lines and slender face of the second man, the short straight hair and black rectangular glasses of the first, the arched brows and knowing look of the third. Do NOT give them identical generic doll faces. High-end caricature figurines, soft studio key, edge light, saturated colors matching each panel, beautiful rounded 3D materiality, glossy wet eyes and sculpted hair. No outline, no hand drawn effects, no pixelation, no hats. 2:1 wide, exactly eight equal square tiles with no margins, NO LETTERS. Static photography print.
```

### 静态图鉴第一页

```text
Create a SINGLE STILL printable Chinese creator fan poster. Use image 1 as the original poster with EXACT identities, facial proportions, skin, clothes, poses, name labels, exact spelling, and equipment to keep. Image 2 is a photographic portrait sheet for likeness only, use the TOP row, ignore the bottom, 4 faces from left to right. Image 3 is ONLY for rendering medium: richly 3D sculpted soft vinyl caricatures with large heads about one third of height and premium 3-D film lighting. Do not import its characters, holiday hats, props or text.
Re-render all four people in image 1 as exceptionally polished dimensional 3D cartoon Chinese adult caricature statues in their individual columns. Recognizable real facial likeness and adult age are very important. Retain the facial differences of the four people, including their real Asian eye shapes, mouth expression, hair color and natural hairlines. No generic anime faces. Preserve the human likeness over any chibi cuteness. Tim: short messy black fringe, thin rectangular glasses, long face, smiling with mouth open, hand on cinema camera. 旭旭宝宝: shaved short buzzcut, lean mature angular cheekbones with deep smile lines, winking squint and puckered smirking mouth, black puffer and red headset. 小Lin说: long loose dark side parted hair, expressive lifted brow and very characteristic wry knowing smile, white blouse and a shiny coin. 何同学: shaved sides and short raised dark hair, round black glasses, hoodie and smartphone.
16:9 wide rectangle. Keep four precisely equal vertical panels with saturated colored studio backgrounds, caustic light rays. Full body shown. 3D RENDER all characters, detailed skin, hair, clothing folds and sculpted eyes, glossy bounce light, sky-bluish rim light, no ink, no lineart, no pixelation. Exact bottom name labels as on image 1. One single static collectible illustration.
```

### 静态图鉴第二页

```text
Create a SINGLE STILL printable Chinese creator fan poster. Use image 1 as the original poster with EXACT identities, facial proportions, skin, clothes, poses, name labels, exact spelling, and equipment to keep. Image 2 is a photographic portrait sheet for likeness only, use the BOTTOM row, ignore the top, 4 faces from left to right. Image 3 is ONLY for rendering medium: richly 3D sculpted soft vinyl caricatures with large heads about one third of height and premium 3-D film lighting. Do not import its characters, holiday hats, props or text.
Re-render all four people in image 1 as exceptionally polished dimensional 3D cartoon Chinese adult caricature statues in their individual columns. Recognizable real facial likeness and adult age are very important. Retain the facial differences of the four people, including their real Asian eye shapes, mouth expression, hair color and natural hairlines. No generic anime faces. Preserve the human likeness over any chibi cuteness. From left 老番茄 (tomato in hand, short choppy black hair, joyful squint), 罗翔 (middle aged lecturer, black hair side part, rectangular wire glasses, very characteristic raised brow expression, suit, law book and gavel), 中国BOY (brown spiky straight hair over his eyebrows, black rectangle glasses and wide laugh, orange hoodie), 冯提莫 (headphones, long dark brown hair and microphone).
16:9 wide rectangle. Keep four precisely equal vertical panels with saturated colored studio backgrounds, caustic light rays. Full body shown. 3D RENDER all characters, detailed skin, hair, clothing folds and sculpted eyes, glossy bounce light, sky-bluish rim light, no ink, no lineart, no pixelation. Exact bottom name labels as on image 1. One single static collectible illustration.
```

### 主视觉

```text
Render a dimensional high budget CGI feature film poster. FIRST image is the title screen layout and must remain identical in composition - keep exact center title and clear sky across the middle for UI. SECOND image is a close likeness reference, printed Chinese creators headshots, top row of 4 only; maintain these persons' realistic looks and unique smiles. Third image is the desired lighting and rounded glossy CG style reference, do not reproduce any characters, poses, text or assets from that. Restyle the first image as a gorgeous high budget ultra-detailed premium 3D cartoon game STATIC title graphic. Upgrade all the hand-drawn characters to glossy, delightful and unmistakably dimensional sculpted 3D caricature collectible busts with big heads, art-directed warm lights, detailed sculpted hair locks, soft skin subsurface scattering, fabric, glass. Exact identifying features of their faces, expressions, ages, proportions, glasses and hairlines must be recognizable, dark hair. Boldly extruded thick beveled readable title in the same position with exactly these Chinese words on two lines TOP CENTER "UP主" and below "大乱斗" gold and orange. Title block ends before halfway down image. The bottom center third and middle MUST remain empty light blue sky, clouds and distant futuristic city. Other text forbidden. KEEP ENTIRE COMPOSITION. No menu buttons. No Christmas hats. No ink, no flatness, no halftone. No pixel art. 16:9.
```

### 城市底图

```text
Rebuild this city skyline for a 3D cartoon platform-fighter game as a beautifully polished full-bleed 3D animated feature film backdrop. Stylized 3D architecture, high-end global illumination. No pixel art, no comic lines, no ink outlines, no halftone. A radiant sapphire blue sky fading into a soft milky blue horizon; towering soft plump sunlit white cotton candy clouds, warm sunlight, highlights and warm shadows. Same composition and overall positions of the architecture at left and right screen edges, little antennas, the exact text "UP" on both bright LED boards, a few meticulously sculpted pink cherry blossoms, in the background atmospheric distant Shanghai impression with stylized rounded skyscrapers, river, creamy haze, subtle depth of field. Keep the middle half of the frame a really clear unobstructed open sky, low contrast and open air. No objects in the foreground obstruct the future arena. No characters, no floors, NO pixelation, no flags in foreground, no extra text. wide 16:9 clean symmetrical composition.
```
