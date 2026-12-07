# 拍照识星：在线 API 接入

仅用 Node.js 20+，无需 npm 依赖、Docker、WSL 或本地解析星表。照片会发送给 https://nova.astrometry.net 。项目在本地127.0.0.1提供接口，不是可直接公开部署的多人服务。

## 启动与上传

1. 登录 https://nova.astrometry.net/ ，在 API / Profile 页面获取自己的 API Key。官方说明：https://astrometry.net/doc/net/api.html 。
2. 在项目根目录创建 `.local` 文件夹，把 `astrometry.example.json` 复制为 `.local/astrometry.json`，将其中的 `apiKey` 值换成自己的 Key。也可以设置服务端环境变量 `ASTROMETRY_API_KEY`，它优先于文件配置。文件以明文存放在本机，不应分享；`.local` 已被 Git 和源码打包排除。
3. 在 `F:\guantianzhishi\guantian-zhishi` 执行 `node preview.cjs`。如果旧预览服务占用4173端口，请在旧服务终端按 Ctrl+C，再启动；不要同时运行两份。也可设置环境变量 `PORT` 使用另一端口。
4. 打开 http://127.0.0.1:4173/photo.html ，或从“星空探索”的“拍照识星”进入。
5. 选择12 MB以内JPEG/PNG，预览，勾选发送说明，点击“上传并解析”。浏览器按EXIF朝向解码，最长边缩为3072，再编码JPEG以移除原始EXIF等元数据。请先从HEIC/RAW导出JPEG。
6. 等待排队、解析，成功后查看坐标、目录目标和官方标注图，下载结果JSON及WCS文件。画面保留的是待上传预览，当前没有在原照片上生成中文星官叠加。

上传请求设置 `publicly_visible:n`、`allow_commercial_use:n`、`allow_modifications:n`。这只是提交参数，不代表对方不会保存照片。是否正常执行需在真实测试中核实。API Key与session不会返回浏览器，不写日志。原照片不落本地磁盘，仅在浏览器和服务端内存短暂使用。

每次上传先登录再multipart提交；只在用户点击时上传，不自动重试提交。查询每6秒一次，同一任务服务端至少间隔4秒；本地最多保留30条任务记录，重启后清空。页面刷新通过sessionStorage恢复任务标识；服务器重启后用“官方查看提交”找回远端任务。停止本页查询不等于取消远端任务，也不删除照片。上传连接失败可能已被远端接受，请先核对官网后再重传。

## 测试状态

运行 `node --test tests/astrometry.test.cjs`。测试注入模拟上游响应，覆盖认证、multipart字段、队列中的null任务、成功/失败、网络错误、缺少Key、无上传确认、跨站拒绝及凭据不泄露。图片是协议测试字节，不是真实星空图片。

尚未完成真实上传与解算验证：需要用户配置有效Key并提交真实照片。不要将模拟测试通过称为真实识别成功。浏览器视觉验收需另行进行。

## 星官关联交接

成功结果包含 `schemaVersion:1`、`provider`、`calibration`（赤经、赤纬、旋转角、像素尺度、视野半径）、`objectsInField`、`machineTags` 和 `links`。

`links.wcs`：完整WCS文件；`links.correspondences`：匹配对应点；`links.annotations`：官方目录目标像素标注。浏览器能打开的官方文件是否需登录，由上游权限决定。暂不假设HD、NGC等编号等于HIP，不把目标名称模糊匹配为中文星名。

下一阶段先保存成功测试的WCS和对应点，在统一像素原点及图像朝向后核对坐标，按角距离与现代星表交叉匹配到HIP，再关联 `ChineseSkyData.objects[id].groups`。再用 `asterism-model.js` 取得星官、已核实的垣/宿关系。须区分“真正的匹配星点”与“投影到视野内的目录目标”，部分星官只画照片覆盖范围内经过验证的成员。当前 `association.status` 固定为 `not_started`，不会给出伪造的星官识别结果。

在线API依赖外部网络与公共服务排队，不保证秒级完成。当前没有修改或启动Docker的任何流程；早先未使用的Docker安装配置已移除。
