# 本地星图解析备选

页面 `photo.html` 选择“本地备选 · tetra3”，选择JPEG/PNG，点击“在本机解析”。在线服务失败后也可直接切换，同一张已选择的照片无需重选。本地解析不需要勾选外部上传同意，不调用Astrometry.net，失败后不会自动上传。

## 安装与启动

本机已在 `.local/tetra3-venv` 安装完成，Python 3.13。复制项目到另一台机器后，用Python 3.13和Git执行 `python tools/setup-tetra3.py`，再运行 `node preview.cjs`。首次安装需下载源码、依赖与约49 MB数据库；安装后解析不联网。无需Docker或WSL，也不改变全局Python环境。

上游：https://github.com/esa/tetra3 ，ESA，Apache-2.0。固定提交 `f9fa2eb9a32a5efc529e2d86f0b59f35b1e9028d`。固定依赖NumPy 2.5.5、Pillow 13.0.0、SciPy 1.18.1。安装脚本将上游已不受NumPy 2支持的 `np.math.factorial` 替换为Python标准库调用。源码及许可证保留在 `.local/tetra3-source`。此目录与虚拟环境不进入Git和项目源码包，可用安装脚本重建。

## 当前范围

已从实际数据库确认：水平视野10°–30°，星等上限7，Hipparcos编号，J2000分点及2023年自行历元。不是任意手机、任意照片都能识别：超广角、鱼眼、严重拖线、少星点、建筑遮挡与小视野深空照片可能失败。NGC 891那张约半度视野的照片不在默认库适用范围。后续可按相机视野生成额外索引，不能靠放大或缩小像素改变实际视野。

当前仅用默认数据库进行局部视野解算；不做自动裁图或全天球拼接。星点匹配阶段限时15秒，整个Python进程最多60秒；单服务一次只运行一个本地解析任务。原照片不落盘，经过内存解码、灰度化和最长边2048缩放后求解，结果包含对应图像尺寸。

结果保留中心赤经/赤纬、水平视野、tetra3 Roll、匹配数量、残差、误匹配概率估计、HIP编号、匹配星点像素坐标及赤经赤纬。Roll不直接冒充Astrometry的orientation；当前不生成WCS文件。像素坐标是处理后图像的(y,x)，左上像素中心为(0.5,0.5)。关联星官时需按这些尺寸映射回预览，不能直接将原图坐标与缩放后坐标混用。

中文星官关联尚未启用，结果中 `association.status=not_started`。后续以 `matches.catalog=hip_main` 和 `catalogIds` 与现有HIP索引精确连接，并保留未匹配与不完整星官的说明。

## 验证

`node --test tests/local-solver.test.cjs` 验证本地路由、离线隔离、错误和并发限制。

`node tests/local-solver-smoke.cjs` 将上游两张16位样例线性归一化为8位JPEG，经过真实本地HTTP接口与Python解算，再验证纯黑图片不会伪报成功。这是上游样例验证，不代表用户截图中银河照片已被成功识别。浏览器视觉效果仍需实际检查。
