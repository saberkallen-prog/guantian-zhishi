# Chinese 星官数据导入

上游：https://github.com/Stellarium/stellarium-skycultures/tree/2d80ce70984c14bba7da2d31a0f9b27e292861c9/chinese

原始文件 `index.json`、`description.md`、`zh_CN.po` 及 `revision.txt` 固定保留。原许可、作者和参考书目见 `description.md` 的 Authors / License；文字及连线标为 CC BY-SA，原文件未给出具体版本。转换后的资料保留同一许可标注，代码使用项目原许可。

重建：

1. `node tools/match-chinese-stars.cjs` 在真实本地 WASM 与星表中解析所有相关 HIP 标识，生成 `engine-matches.json`。不依赖在线查询，也不按名称相似度猜配。
2. `python tools/build-chinese-catalogue.py` 生成 `dist/data` 下的 JSON、浏览器 JS、UTF-8 BOM CSV、缺项报告及运行时星官图层。
3. `node --test tests/asterisms.test.cjs` 与 `node tests/engine-smoke.cjs` 校验资料关系和原生对象接口。
4. 运行 `node tests/sky-http-smoke.cjs`，通过临时端口检查页面、数据、WASM 和引擎源码包的 HTTP 加载。测试结束后自动关闭服务。

`tools/patches/chinese-asterisms-engine.patch` 保留本次相对项目原引擎源码包的修改；完整已修改源码及构建说明在 `dist/vendor/stellarium/engine-source.zip`，无需依赖被Git忽略的本地工具链目录来保存修改。

统计：318 个星官，300 个图形成员匹配完整、12 个部分匹配、6 个原数据没有成员图形；312 个可绘制。60 个单星星官采用重复 HIP 的点标记表示。1,385 颗图形成员恒星；包含增星及非恒星目标后有3,034个天体条目，匹配2,954个，缺74个HIP目标和6个其他目标。

`objects.groups` 为原始图形成员，`objects.nameGroups` 为可由资料名称证实的关联（含增星），二者不可合并后拿来造线。罗马数字中文名称生成规则及输入记录在 `derivedNames`；保留原英文名称。7 个图形HIP对象在原资料中无星名，使用目录编号，不补造名字。六个没有图形的星官使用 `kind: unmapped`，不能算作0星或单星星官。

运行数据的 `runtimeLines` 只保留两端都匹配的原始边，不跨过缺失成员连接；无连接的已匹配成员以圆环表示。六个没有图形的条目继续参与检索，但不能定位。

来源采用综合整理体系，不能宣称穷尽所有朝代。尚未进行逐条古籍校勘。后续文化内容建议独立使用 `cultureNotes[asterismId]` / `objectNotes[objectId]`，注明年代、引用与审校状态；更换历史版本时新增数据集，避免覆盖此固定版本。

验证边界：WASM及数据测试不涉及 WebGL 实际出图。当前浏览器连接不可用，需补人工视觉检查：默认无连线；选摇光仅高亮北斗；总开关显示全部可见结构；关闭恢复选中结构；改选天狼出现圆环；点击空白清除；搜索未匹配目标显示资料而不误定位；地平线遮挡及手机滚动。
