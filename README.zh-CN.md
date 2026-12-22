# venerav-configs

[English](README.md) | 简体中文

[venera-v](https://github.com/gallhall/venera-v) 的漫画源列表。

本仓库 fork 自 [venera-configs](https://github.com/venera-app/venera-configs)，每天自动同步未在本仓库修改的源，排除已下架的嗨皮漫画和漫画1234，另外加上下面这些 venera-v 的源。

## 使用

venera-v 默认使用这个列表。在其他应用里，把漫画源列表地址设为：

```
https://cdn.jsdelivr.net/gh/gallhall/venerav-configs@main/index.json
```

## venera-v 的源

| 源 | 文件 | 说明 |
|---|---|---|
| Pixiv | `pixiv_token.js` | 在源设置的「账号与凭据」中配置 Pixiv。Python 客户端和获取刷新令牌的方法见 [PixivPy（PixivPy3）](https://github.com/upbit/pixivpy)。 |
| Hanime1.me | `hanime1.js` | 视频源，需要 venera-v 2.0.0 及以上 |
| Hanime1 H漫画 | `hanime1_comics.js` | |

## 上游同步

每天只导入上游索引列出的脚本。同步任务保留本仓库的工作流、工具、说明、BT 订阅和 `index_extra.json` 中的自有源。

- `scripts/upstream.json` 的 `pinned` 列出本仓库独立维护的源。上游更新这些源时，任务会记录警告，需人工对照后通过 PR 合并。
- 其他源若与上次同步的上游文件不同，也会自动保留。上游移除的源需人工确认后再删除。
- 恢复自动同步时，通过 PR 将脚本对齐到 `revision` 对应的上游文件，核对版本不会回退，再移除相应的 `pinned` 项。不能直接降低已发布的版本号。

## 编写新的源

1. 下载 `_template_.js` 和 `_venera_.js`，放在同一个目录
2. 把 `_template_.js` 改名为 `your_config_name.js`
3. 按需要编辑 `your_config_name.js`。
   - `_template_.js` 里有注释说明怎么写。
   - `_venera_.js` 用于在 IDE 里代码补全。

视频源见 venera-v 的 [Video Source](https://github.com/gallhall/venera-v/blob/master/doc/video_source.md)。
