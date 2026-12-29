# 观天知时

## 运行最终版

Windows 安装 Node.js 22 或更新版本后，双击 `启动观天知时.cmd` 进入[首页](http://127.0.0.1:4191/index.html)。也可以在此目录运行 `node preview.cjs`。

- [圭表](http://127.0.0.1:4191/farm.html?term=21#guibiao)在节气农田的时间轴下方，[日晷](http://127.0.0.1:4191/terms.html?term=3#sundial)在节气图鉴的“节气看太阳”下方，也可双击对应的演示脚本。
- 在[星空探索](http://127.0.0.1:4191/sky.html)中搜索“土星”“月球”或“天玑”，选中后点击“查看三维模型”。
- 分享包不含私人密钥。需要 AI 问答时，在节气农田的“AI 共用设置”中配置。


## 星空AI问答

选中已收录的恒星或星官后，可以用「问问 AI」查看推荐问题，使用图鉴问答的同一份 DeepSeek 配置。切换目标会中止正在等待的回答。启用新版接口需要重启预览服务。[星空问答说明](docs/SKY-GUIDE.md)

## 节气图鉴的 DeepSeek 问答

本地预览使用 Node.js 22 或更新版本。在本机农田首页的「AI 共用设置」保存 DeepSeek 密钥，也可以在项目根目录的 `.env` 中配置 `DEEPSEEK_API_KEY`。项目配置优先，未填写时读取同名环境变量。[DeepSeek 密钥管理](https://platform.deepseek.com/api_keys)

运行 `node preview.cjs`，在浏览器打开 [二十四节气图鉴](http://127.0.0.1:4191/terms.html)。若端口已被占用，可运行 `node preview.cjs --port=4183` 并打开 [备用端口的图鉴](http://127.0.0.1:4183/terms.html)。保存密钥后即可提问，也可以在「对比两个节气」中选择另一个节气再问。同一节气可接着追问，切换节气或对比对象会清空当前问答。未配置密钥时，介绍按钮会显示本地图鉴资料。

「考考我」使用本地资料出题和判分，答完可以让 AI 讲解。未配置密钥时仍能使用测验。

同一 Wi-Fi 下，主机可用 `node preview.cjs --share=192.168.1.10` 启用图鉴问答共享，将示例 IPv4 换成本机网卡地址。打开本机「AI 共用设置」并复制邀请链接，组员凭链接提问，消耗主机 DeepSeek 账户额度。服务重启后需要重新复制邀请链接。

服务端通过 `deepseek-flash` 生成回答，每次提问会发送所选节气的图鉴资料、当前问题及最多两轮上下文。在线调用使用自己的 DeepSeek API 账户额度。[DeepSeek 接入文档](https://api-docs.deepseek.com/zh-cn/)

## 拍照识星

打开 `http://127.0.0.1:4191/photo.html`，也可从星空页进入。拍照页默认使用 SkySolver，另有 Astrometry.net 与 tetra3。在线方式在确认后上传所选照片。tetra3 需要在当前机器安装本地解析器，安装后可离线运行。[tetra3 安装说明](docs/TETRA3.md)

SkySolver 或 tetra3 解算成功后可匹配中文星名与星官，并在照片上缩放、平移和查看标注。也可导入已有的解算 JSON 并关联原照片。索引覆盖 8,818 颗部分 HIP 亮星，其中 2,256 颗有中文目录条目。TAN 和 TAN-SIP 投影支持补充推算位置，默认关闭。[中文关联方式和适用范围](docs/PHOTO-CHINESE.md)

使用 Astrometry.net 时，将 `astrometry.example.json` 复制为 `.local/astrometry.json`，填入自己的 API Key，再运行 `node preview.cjs`。页面可查询解析进度并下载天空坐标、WCS 和对应点文件。Node.js 24.5+ 可使用本机现有代理。密钥保存在本地服务端配置中，`.local` 由 Git 和源码包排除。[Astrometry.net 接入说明](docs/ASTROMETRY.md)

## 星空探索试验接入

运行 `node preview.cjs`，打开 `http://127.0.0.1:4191/sky.html`。原有三个页面的导航已加入星空入口，并传递当前节气。星空页必须通过 HTTP 打开，不能直接双击 HTML。

- Stellarium Web Engine 已从固定源码提交 `2103935134e09ba1715171241769fce03cebebe4` 编译为本地 JS/WASM；无需 API Key，无云端计算费用。
- 基础星表、银河、日月低分辨率纹理和 Guéreins 示例地景均位于 `dist/vendor/stellarium`，本版运行所需资源不依赖外部 CDN。并非完整 Gaia 星表。
- 收录318个中国星官及3,034个天体条目，提供中文名／现代名称／HIP搜索、成员列表、全部星官总开关、选中恒星关联高亮和单星圆环。300个星官成员完整匹配、12个部分匹配、6个原资料缺图形；2,954个天体匹配本地星表，缺项保留说明。另支持时间播放、三城市切换、大气／地景／网格开关及本地手记。
- 固定 UTC+8 显示，季节按钮选择2026年节气附近示例日期的21:00，不代表精确交节瞬间；原太阳页仍使用北纬35°教学模型。
- `sky-model.js` 管理观测数据，`sky.js` 负责引擎适配和页面交互，`asterism-model.js` 管理星官关联。固定来源、可重建数据管线、统计口径和后续扩展方式见 `data-sources/chinese/README.md`。文化故事暂未扩展。
- `sky-sources.html` 提供资料来源、许可、引擎源码下载和[项目源码](https://github.com/saberkallen-prog/guantian-zhishi)链接。新接入代码按 AGPL-3.0 提供，上游依赖和素材保留各自许可。
- 校验：`node --test tests/model.test.cjs tests/learning.test.cjs tests/sky.test.cjs tests/asterisms.test.cjs`；`node tests/engine-smoke.cjs` 验证实际 WASM 初始化、坐标转换、312个星官对象及独立于恒星选择的高亮，不包含画面渲染测试。
- 验证限制：当前浏览器自动化连接不可用，桌面/手机实际渲染、触摸和视觉布局仍需在浏览器检查。不得将核心测试通过视为视觉验收通过。

引擎构建使用 Emscripten 1.39.17（与上游 Dockerfile 一致），工具仅安装于被 Git 忽略的 `.build-tools/`。对应源码包包含 Windows 构建适配、高分屏画布尺寸修复、触屏坐标修复，以及具名恒星 HIP 编号补全。完整步骤见源码包中的 `BUILDING-GUANTIAN.txt`。如需本地项目源码包，可运行 `python tools/package-sky-source.py`。生成的 `dist/source/guantian-source.zip` 仅供本地使用，不提交到 Git。

二维互动农田原型采用原生 HTML / CSS / JavaScript；新增星空页使用本地 Stellarium Web Engine。

## 本地使用

直接双击 `dist/index.html`，或在本目录运行 `node preview.cjs`，然后打开终端打印的地址。

## 功能

- 切换江南水田和华北旱田，保留当前节气。拖动滑杆连续观察水稻、冬小麦、夏玉米的形态变化，也可自动播放。
- 华北田按夏收麦、夏种玉米、秋收玉米、秋播冬麦展示轮作。进入收获时段后可播放逐行收割，观察成熟作物变成田间残茬。
- 提供天文知识与资料来源弹窗。
- 田间随节气渐变四季底景，支持切换晴、雨、雪。点击画面中的庄稼，可拉近并连续观察一种作物的生长。
- `terms.html`：24 节气图鉴，包含名称含义、自然变化和生活农事，可按四季筛选。观日区支持拖动和播放，太阳黄经、地球公转位置、直射纬度、北纬 35° 正午影长和白昼时长与图鉴当前节气联动。
- `sun.html`：旧观日链接跳转至 `terms.html#solar`，并保留链接指定的节气。
- 适配桌面和手机，支持键盘、原生弹窗及减少动态效果偏好。

## 验证

`node --test tests/*.test.cjs`

## 内容边界

以江南单季稻作和华北部分地区的麦玉轮作为例。作物阶段依据示意农时编排，具体播种和收获时间随地区、品种和天气变化。田间底景和作物近景由 AI 生成，田野中的庄稼由 Canvas 按生长关键状态实时绘制。日期为常见公历交节范围。

雨雪是艺术化天气演示，不表示江南某个节气必然下雨或下雪。太阳页面使用现代定气法与简化圆形公转图，太阳直射纬度按黄赤交角约23.44°近似计算；正午日影和白昼时长采用北纬35°的几何模型，忽略大气折射、太阳视半径和地形，不作精确天文年历或古代历法复原。

## 文件

- `dist/index.html` 为导览首页，`dist/farm.html` 为节气农田。旧的 `index.html?term=8` 等带节气参数的链接仍可直达农田。
- `dist/style.css`：响应式样式。
- `dist/model.js`：节气、作物生长与天气数据。
- `dist/field.js`：南北农田、水稻、小麦、玉米与收割茬口的实时绘制。
- `dist/field.css`：连续时间滑块样式。
- `dist/weather.js`：田间雨雪效果。
- `dist/learning.js`、`dist/learning.css`：节气图鉴与太阳页面的交互及样式。
- `dist/app.js`：交互与浏览器存储。
- `dist/assets/field-base.webp`、`dist/assets/field-north.webp` 及两地春、秋、冬底景：固定视角的四季插画。
- `ASSET-PROMPT.md`：图像生成提示词及工具说明。

数据来源可在网页“素材与出处”中查看。


