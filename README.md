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

## 本仓库额外提供的源

| 源 | 类型 | 使用说明 |
|---|---|---|
| [Pixiv](pixiv_token.js) | 插画与漫画 | 在源设置的「账号与凭据」中配置。获取刷新令牌可参考 [PixivPy](https://github.com/upbit/pixivpy)。 |
| [Hanime1.me](hanime1.js) | 视频 | 需要 Venera-V 2.0.0 或更高版本。 |
| [Hanime1 H漫画](hanime1_comics.js) | 漫画 | 与视频源分开安装。 |

完整列表见 [index.json](index.json)。遇到人机验证时，点「验证」并在应用内完成操作。若仍无法使用，请在[本仓库](https://github.com/gallhall/venerav-configs/issues)反馈源名称、源版本、应用版本、平台及复现步骤。截图和日志中请隐去账号、Cookie 和令牌。

## 同步与维护

本仓库基于 [venera-app/venera-configs](https://github.com/venera-app/venera-configs)。[同步任务](.github/workflows/sync-upstream.yml)计划每天北京时间 04:00 运行，只导入上游索引中列出的脚本。

- [index_extra.json](index_extra.json) 中的自有源优先保留。[同步配置](scripts/upstream.json) 中的 `pinned` 列出独立维护的源，`excluded` 列出不再导入的源。
- 与上次上游版本不同的本地脚本会保留。上游修改或删除这些源时，请查看同步警告并通过 PR 审核变更。
- 要恢复自动同步，先通过 PR 将脚本与 `revision` 指向的上游版本对齐，确认版本号不会回退，再移除对应的 `pinned` 项。

编写新源时，将 [模板](_template_.js) 和 [类型提示文件](_venera_.js) 放在同一目录，重命名模板并按注释填写。参阅 [漫画源文档](https://github.com/gallhall/venera-v/blob/master/doc/comic_source.md) 和 [视频源文档](https://github.com/gallhall/venera-v/blob/master/doc/video_source.md)。
