# V8 美术与验收

## 八人首页

`main.js` 从 `B.roster` 为每位 UP 主建立一个独立图层。`intro.css` 控制人物错位、轮廓明暗、移动幅度与节奏。标题和各角色的道具分别有高光。背景的射线按自己的速度由中心向外运动。弹窗覆盖主界面时暂停，离开首页后动画随节点移除。系统启用减少动态效果时，八人同屏静态显示。

执行 `node tools/brawl-home.mjs`，可检查八人立绘解码、动画播放和恢复、上下排对战后回到首页、手机横竖屏点击区域以及减少动态效果设置。

## 赵敏头颈和泪水

原有头部参考包含侧面的发髻，矩形中心会偏离实际下颌位置。V8 在四张表情图中标注下巴和双眼，旋转头部后将下颌对齐衣领中心。实时战斗在渲染时保存眼部投影，粒子绘制读取同一帧的位置。在不支持 WebGL 2 的设备上，游戏使用重新导出的五套预渲染造型及对应的眼部位置。

换装页、特写、战斗模型和头像统一使用同一张流泪表情图。进入「超级 BOSS 赵敏」后逐套选装，再点「预览特写」可对照五套战衣。执行 `node tools/brawl-boss.mjs` 可校验实际绘制所选衣装与表情，并覆盖普通对战、双人、训练、首领挑战、录像和预渲染模式。

## 图像制作提示词

### 赵敏笑中带泪

参考游戏素材中的 `zhao-head.webp`。

```text
Extremely precise small photo retouch of this exact transparent head asset for the exact same woman. Keep the reference head including outline and alpha, hairstyle, hair wisps, dimple, fine texture, eye creases, earrings, eyebrow shapes, original skin tones, original happy slightly asymmetrical smile showing the SAME TEETH and her original gaze to camera left absolutely pixel identical to this input. Just add the following overlay: touching the lower eyelids from each eye, two shimmering glossy pale aqua tear trails cascading down her cheeks like tears of joy, with droplets sparkling cyan and crystal clear white catches of light. At the outer edge of hair and bun add just a subtle thin electric blue edge light from the left behind. Same exact angle and slightly full cheeks smiling, preserve identity and likeness precisely. No open mouth, no rage, no extra accessories, no skin smoothing, don't remodel or reinterpret her. No neck, no shoulders, no background, just exact same tightly framed 378 by 426 proportional floating head. Keep hair entirely within the frame. True transparent background.
```

### 标题图层

参考游戏素材中的 `title2.webp`。

```text
Extract only the exact six glyph 3D game title logo from this reference to a clean isolated transparent PNG, in a horizontal aspect ratio about 1.85:1. Preserve the exact typography, shape, slant and lettering in the original image, especially the massive readable white silver metal "UP主" on the top row, and prominent orange gold beveled "大乱斗" below. Keep all its dark extruded thickness with rich dark blue outline, the little gold lightning flares and gold stars and pink speed slashes wrapped tightly around the logo. All edges sharp, fill most of the canvas. NO background behind the lettering and no sky, NO people at all, no faces or trophies or hands, no UI, no other text. Fully isolated graphic asset on transparent background.
```

### 首页天际线

原创背景。

```text
A polished widescreen 16:9 backdrop texture for a premium hyper energetic pop arcade brawler title screen. Environment ONLY, no logos, no typography, no characters. Stylized high end 3D game key art. The viewer looks across a vibrant sunlit futuristic Shanghai rooftop skyline at ground height, buildings with shiny glass lit by a very bright summer sky, Shanghai Oriental Pearl tower and puffy sunlit clouds. Horizon and entire city compressed into bottom 18% of canvas. Upper 82% bright deep blue gradient sky. A luminous comic book radial speed-line energy explosion centered in the middle at (50%,52%) emanating towards all the outer edges, crisp lightning streaks and halftone accents. Sky on left is saturated electric cobalt blue and aqua, sky on right is vivid fuchsia pink and warm orange, brilliant blue sky around upper center. Windblown little colorful confetti catch the light near edges, sweeping diagonal motion. Snappy high contrast, energetic dramatic punchy graphic composition with a relatively calm and uncluttered middle, rich colors, clean game-ready finish. No logos, letters, title, text, type, panels, UI or characters, no fighters.
```
