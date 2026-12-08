# 田间图像生成记录

## 作物近景

使用 OpenAI 内置 imagegen 生成 `dist/assets/inspection-rice.webp`、`inspection-wheat.webp` 和 `inspection-corn.webp`。每张图按左上、右上、左下、右下排列四个生长阶段，浏览器按当前节气取景。

共同的提示词要求 3:2 横图、等宽等高的四张无分隔近景、真实的农业纪实摄影风格、低机位、自然晨光和一致的背景。植株居中，根基接触土面或水面，给裁切留下空间。画面不放文字、人物或道具。

- 水稻，江南浅水稻田。四格呈现细长秧叶、带浅绿幼穗的稻丛、颗粒可见的金色垂穗，以及湿泥中的短茬。
- 冬小麦，华北旱田。四格呈现成簇短苗、带细芒的嫩绿麦穗、直立饱满的金色麦穗，以及干土里的麦茬。
- 夏玉米，华北夏玉米田。四格呈现宽叶幼苗、茎顶雄穗和叶腋果穗、苞叶里整齐的金黄色籽粒，以及残留的粗短玉米茬。

## 四季田景

工具：OpenAI 内置 image_gen，生成完成后转换为 WebP 以供网页使用。

项目资源：`dist/assets/field-seasons.webp`。这是 2×2 的四季图集，网页以背景定位切换四组画面。

提示词：

Use case: illustration-story. Create a premium editorial landscape asset atlas for a Chinese solar-terms educational web experience. A precise 2x2 grid of FOUR equally sized 16:9 landscape illustrations (overall image ratio 16:9 as well; each tile same wide ratio). No gutters, no borders, no text, no lettering, no symbols or UI. The EXACT SAME camera, rural Jiangnan Chinese rice paddy composition in every panel: elevated oblique wide view over layered rectangular rice paddies and curved earthen banks, a narrow stream through the middle-right, a small white plaster black-tile farmhouse at upper right, a few willow trees, distant hazy soft hills in upper quarter. Hand-painted sophisticated gouache / refined storybook illustration with delicate grain, soft watercolor atmospheric depth, detailed rice stems in foreground, elegant restrained museum-quality style, NOT cartoon 3D or low-poly. Main open fields center and lower part, detailed farm house on right. TOP LEFT: late spring, flooded mirror-like paddies, tiny pale green nursery plants, pale mint and jade water reflections, soft morning mist, cherry-white flowering tree. TOP RIGHT: early summer Mangzhong planting season, shallow blue-jade flooded paddies with bright young rice seedlings in ordered rows, very small farmer wearing conical hat planting at center-right, lush willow, warm cream sunlight. BOTTOM LEFT: autumn harvest time, ripe golden ochre rice fields with gently curving gold rows, tiny farmer harvesting center-right, apricot light, sage trees. BOTTOM RIGHT: winter resting paddies, harvested pale straw stubble and earthen field grids, thin frost at field edges, muted gray-green mist, bare willow, cool ivory sky, no thick snow. Warm parchment off-white #f6f5ed with deep forest #29483d, sage #97ad88, muted wheat #c9b775, watery pale blue #c7ded5. All four scenes should be harmonious art-directed variants, immersive detailed beautiful environment, luminous natural light. Crop safely each tile will be displayed as a wide background with content overlay left and lower. No modern buildings, machinery, roads, electricity, signage. This is an evocative illustrative teaching scene, not archaeological reconstruction.
