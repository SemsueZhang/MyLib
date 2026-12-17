# MyLib

MyLib 是一个 macOS Tahoe 风格的个人资料库。可以把 Markdown 讲义和 PDF 习题册分别开在两个窗口里，边查定义边做题。作者在本地管理文件，静态构建产物可部署到 GitHub Pages。

**本地版已完成 M1 至 M7 的开发与发布演练，尚未上线。** 当前有六个学科目录、七篇原创 Markdown 示例和两份原创 PDF。见[逐阶段审查记录](docs/验证/M1-M7-阶段审查.md)。

![本地版首页，左上为日历与天气，右侧为常用文件夹，中间默认打开访达](docs/验证/访达实测.png)

## 本地运行

从干净目录开始时使用 Node.js 22.13 及以上版本，推荐 Node.js 24。

```sh
npm ci
npm run dev
```

浏览器打开 [MyLib](http://127.0.0.1:4173/)。已有依赖和 `dist/` 时可以直接运行 `npm run preview`。本地服务只监听回环地址，默认端口可用 `PORT` 修改。`npm run dev` 先构建一次再启动静态服务。修改内容后在另一个终端运行 `npm run build`，刷新浏览器即可。

- 电脑端单击选中，双击或回车打开。普通打开会复用同一路径的窗口。右键选择“在新窗口中打开”可增加独立视图。
- 试着从“组合数学 → 生成函数”打开“普通生成函数”，再点文末的 PDF 链接。两份资料各有目录和缩放控制。拖动标题栏或窗口边缘来调整位置与大小。
- ⌘K 或 Ctrl+K 搜索全库。访达内可以切换当前目录和全库。阅读器内用 ⌘F 或 Ctrl+F 查找。收藏、添加书签、分享、打印和打开原件都在阅读选项中。
- 手机上轻触打开，用左上角返回和顶部“窗口”切换。天气初始为标明的示例，点天气后可授权定位或手动查询城市。

## 放入自己的资料

1. 在 [content](content/) 下按学科建目录，放入 `.md` 或 `.pdf`。文件夹会自动生成。把本地图片放在讲义旁的 `images/` 下。写法见[示例讲义](content/组合数学/生成函数/普通生成函数.md)和[文章规范](docs/04-文章编写规范.md)。
2. 在 [library.config.mjs](library.config.mjs) 中调整 `desktop` 的常用一级文件夹、`folders` 的排序、`macros` 的站点宏。需要兼容旧讲义时将相对目录列入 `legacy`，或给单篇文章设置 `legacy: true`。
3. 运行 `npm run build`，检查 `dist/` 的资料清单与原件。所有文件均可由访问者下载。`_drafts/`、隐藏文件、`draft: true` 文章和未引用的图片不进入站点。公开仓库中的源文件也可能被访问，私人资料请留在仓库之外。
4. 主题、阅读位置、收藏、书签和窗口状态保存在当前浏览器。MyLib 菜单提供清除阅读记录操作，收藏单独保留。天气查询采用 [Open-Meteo](https://open-meteo.com/)，授权定位后发送保留一位小数的坐标，手动查询时发送城市名称。

## 验证和 GitHub Pages

```sh
npm test
npm run build
npx playwright install chromium webkit
WEBKIT=1 npm run e2e
```

`npm test` 使用独立临时资料。`npm run e2e` 是针对当前示例库的浏览器回归，用 `4198` 端口临时启动服务。替换全部示例后需同步修改场景中的资料名。单独运行 `npm run build` 包含类型、路径、资源、PDF 哈希、工作流配置及 1 GB 站点上限检查。

在本机模拟项目站时，构建和预览需用同一前缀。

```sh
BASE_PATH=/MyLib/ npm run build
BASE_PATH=/MyLib/ PORT=4174 npm run preview
```

此时打开 [项目站预览](http://127.0.0.1:4174/MyLib/)。之后运行 `npm run build` 恢复根路径产物。

[GitHub Actions 工作流](.github/workflows/pages.yml)默认只做构建检查。未来准备发布时，在目标仓库的 Pages 设置中选择 GitHub Actions，从默认分支手动运行 MyLib Pages 并勾选 `publish`。若以后需要自动发布，可将仓库变量 `MYLIB_AUTO_DEPLOY` 设为 `true`，默认分支推送才会触发自动部署。发布时从 Pages 配置取得实际前缀，只上传 `dist/`。拉取请求不部署。

## 设计资料

| 主题 | 文档 |
| --- | --- |
| 首版范围 | [01 产品需求](docs/01-产品需求文档.md) |
| Tahoe 比例、中文及数学字体 | [02 视觉设计](docs/02-视觉设计规范.md) |
| 窗口、导航与阅读 | [03 交互设计](docs/03-交互设计规范.md) |
| Markdown、公式、组件及 PDF | [04 文章编写](docs/04-文章编写规范.md) |
| 内容构建、窗口状态和发布 | [05 技术架构](docs/05-技术架构设计.md) |
| 开发与审查 | [06 开发计划](docs/06-开发计划.md) · [07 验收标准](docs/07-验收标准.md) |
| 实测 | [M0 兼容性](docs/验证/M0-兼容性验证.md) · [M1–M7 阶段审查](docs/验证/M1-M7-阶段审查.md) |
