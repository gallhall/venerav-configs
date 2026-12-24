# Venera-V 源仓库

简体中文 · [English](README.en.md) · [下载 Venera-V](https://github.com/gallhall/venera-v/releases/latest) · [反馈源问题](https://github.com/gallhall/venerav-configs/issues)

这里维护 [Venera-V](https://github.com/gallhall/venera-v) 使用的漫画源和视频源。**应用已内置仓库地址**，首次使用时选择需要的源安装即可。

## 安装和更新

1. 打开「漫画源」，在添加源的区域选择「漫画源列表」。
2. 找到需要的源并安装。部分源需要在源设置中登录或填写服务器地址。
3. 已安装的源可在「漫画源」中点「检查更新」。源脚本可以独立更新，无需重新安装应用。

如果改过「仓库地址」，可以恢复默认值，或粘贴以下地址：

```text
https://sources.ggmorning.top/sources/index.json
```

默认地址不可用时，Venera-V 会依次尝试备用镜像和 GitHub。需要手动配置时，也可以使用 [GitHub 源索引](https://github.com/gallhall/venerav-configs/releases/download/source-index/index.json)。请勿将仓库首页、单个脚本或 [Animeko BT 订阅](animeko_bt.json) 填入漫画源列表地址。

## 各源使用指南

按应用源列表顺序排列。点击源名可查看脚本，安装请在应用内完成。站点可用性和阅读权限以实际访问为准。

| 源 | 首次使用与常见问题 |
|---|---|
| [拷贝漫画](copy_manga.js) | 先搜作品名，使用站内收藏时从源设置登录。 |
| [拷贝漫画(多账号)](copy_manga_multi_accounts.js) | 主账号正常登录，附属账号只合并收藏。配置方法见下方。 |
| [Komiic](komiic.js) | 从分类选择主题，需要同步站内收藏时登录。 |
| [包子漫画](baozi.js) | 在源设置切换简繁。目录正常但图片加载失败时检查「图片资源站域名」。 |
| [Picacg](picacg.js) | 先登录，再打开最新或日、周、月榜。喜欢数显示规则见下方。 |
| [nhentai](nhentai.js) | 从热门或最新进入，支持内置网页登录，API Key 可留空。 |
| [紳士漫畫](wnacg.js) | 从「最新」或分类进入，使用账号功能时在源设置登录。 |
| [ehentai](ehentai.js) | 从最新或热门进入。使用关注列表前在内置网页登录。 |
| [禁漫天堂](jm.js) | 从「每週必看」进入。连接失败时在源设置刷新域名列表。 |
| [MangaDex](manga_dex.js) | 按标签找作品，在源设置选择图片质量，账号功能使用网页登录。 |
| [爱看漫](ikmmh.js) | 先在本机浏览器确认官网可访问，再填「站点地址」。站点有地区限制。 |
| [少年ジャンプ＋](shonen_jump_plus.js) | 从「官网公开连载」选作品，只能阅读站点公开的章节。 |
| [hitomi.la](hitomi.js) | 先按语言缩小范围，再选类别。 |
| [comick](comick.js) | 在「主页源」选择列表，再按类型筛选。 |
| [优酷漫画](ykmh.js) | 从热门推荐或最新更新进入。若返回 HTTP 520，稍后再试。 |
| [再漫画](zaimanhua.js) | 从更新或排行榜进入。使用签到和账号收藏前先登录。 |
| [漫画柜](manhuagui.js) | 从热门漫画最新更新进入，或按类型筛选。 |
| [漫蛙吧](manwaba.js) | 首次加载慢或图片打不开时，点「线路与图床一键设置」中的「检测并设置」。 |
| [Lanraragi](lanraragi.js) | 先填自己的 API 地址和 APIKEY，再打开 ALL。详见下方。 |
| [Komga](komga.js) | 设置服务器地址并登录，从「书库」或「合集」选择。 |
| [カドコミ](comic_walker.js) | 打开作品后选免费章节，带锁章节受站点权限限制。 |
| [CCC追漫台](ccc.js) | 未登录可从「首页作品 · 免费章节」进入，账号功能使用网页登录。 |
| [GoDa漫画](goda.js) | 从近期更新进入。列表与图片使用不同域名，图片异常时检查「图片域名」。 |
| [18漫画](mh18.js) | 从近期更新或标签进入。遇到人机验证时在应用内完成，再重试。 |
| [漫小肆](mxs.js) | 先点「检测当前域名」，失败时在「选择域名」中切换后复测。 |
| [漫画人](manhuaren.js) | 从热门推荐找作品，也可以按类型筛选。 |
| [H-Comic](hcomic.js) | 从随机漫画或热门标签进入。 |
| [jcomic.net](jcomic.js) | 打开「分類」选择作品类型。 |
| [热辣漫画](hot_manga.js) | 先看每周免费漫画排行或免费更新。 |
| [Kavita](kavita.js) | 设置服务器地址并登录，再按书库、作者或题材查找。 |
| [MYCOMIC](mycomic.js) | 若遇验证拦截，在源设置点「登录」，用内置浏览器完成验证。 |
| [Pixiv](pixiv_token.js) | 从源设置底部「登录」导入凭据。请勿填写 Pixiv 密码。详见下方。 |
| [Hanime1.me](hanime1.js) | 视频源，需 Venera-V 2.0.0 或以上，从最新或分类选择视频。 |
| [Hanime1 H漫画](hanime1_comics.js) | 漫画源，单独安装后从「H漫画」进入。 |

<details>
<summary>Pixiv 首次登录与换号</summary>

1. 在源设置底部点「登录」。账号栏可填用户名、UID 或 `1`，实际账号由令牌决定。
2. 密码栏粘贴完整的 `refresh_token` 或 gppt 导出的令牌 JSON。获取方式可参考 [PixivPy](https://github.com/upbit/pixivpy)。
3. 在「账号与凭据」确认状态。已有本地凭据时两栏都可填 `1`，换号前先退出。请勿分享令牌或 JSON。

</details>

<details>
<summary>拷贝漫画多账号版如何合并收藏</summary>

主账号从应用的「登录」入口登录，用于阅读和评论。在源设置中按提示填写附属账号，点「登录所有附属账号」，检查成功数量后再打开收藏。**附属账号密码会明文保存在设置中**，请勿分享设置截图或备份。只用一个账号时选普通版即可。

</details>

<details>
<summary>哔咔榜单为什么稍后才显示喜欢数？</summary>

PicACG 1.0.13 会直接显示列表返回的喜欢数，包括 0。遇到缺失的喜欢数，Venera-V 3.7.5 及以上会先显示列表，滚动停止后再查询可见作品。`…` 表示等待查询，`—` 表示暂时查不到。旧版应用将日、周、月榜按每页 12 部加载，逐页补查喜欢数。未查到的数量留空。

</details>

<details>
<summary>自建书库如何连接？</summary>

先用阅读设备的浏览器确认能打开自己的服务器。填写含 `https://` 和必要端口的服务地址，例如 `https://books.example.org`。手机上的 `localhost` 指手机本身。

- **Komga、Kavita** 在「服务器地址」保存服务地址，再用该服务器账号登录。列表为空时检查账号的书库权限。
- **Lanraragi** 先把「API」改为自己的服务器根地址，保存并核对后再填「APIKEY」。脚本会自动拼接 `/api`，不要把密钥发给默认示例服务器。

</details>

完整列表见 [index.json](index.json)。遇到人机验证时，点「验证」并在应用内完成操作。若仍无法使用，请在[本仓库](https://github.com/gallhall/venerav-configs/issues)反馈源名称、源版本、应用版本、平台及复现步骤。截图和日志中请隐去账号、Cookie 和令牌。

## 同步与维护

本仓库基于 [venera-app/venera-configs](https://github.com/venera-app/venera-configs)。[同步任务](.github/workflows/sync-upstream.yml)计划每天北京时间 04:00 运行，只导入上游索引中列出的脚本。

- [index_extra.json](index_extra.json) 中的自有源优先保留。[同步配置](scripts/upstream.json) 中的 `pinned` 列出独立维护的源，`excluded` 列出不再导入的源。
- 与上次上游版本不同的本地脚本会保留。上游修改或删除这些源时，请查看同步警告并通过 PR 审核变更。
- 要恢复自动同步，先通过 PR 将脚本与 `revision` 指向的上游版本对齐，确认版本号不会回退，再移除对应的 `pinned` 项。

编写新源时，将 [模板](_template_.js) 和 [类型提示文件](_venera_.js) 放在同一目录，重命名模板并按注释填写。参阅 [漫画源文档](https://github.com/gallhall/venera-v/blob/master/doc/comic_source.md) 和 [视频源文档](https://github.com/gallhall/venera-v/blob/master/doc/video_source.md)。
