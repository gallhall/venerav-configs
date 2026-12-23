# Venera-V sources

[简体中文](README.md) · English · [Download Venera-V](https://github.com/gallhall/venera-v/releases/latest) · [Report a source issue](https://github.com/gallhall/venerav-configs/issues)

This repository maintains comic and video sources for [Venera-V](https://github.com/gallhall/venera-v). **Venera-V includes the repository URL by default.**

## Install and update

1. Open **Comic Source** and choose **Comic Source list** in the section for adding sources.
2. Install the sources you want. Some require an account or a server URL in their settings.
3. Choose **Check updates** to update installed scripts independently of the app.

If you changed **Repo URL**, restore the default or paste this address:

```text
https://sources.ggmorning.top/sources/index.json
```

If the default endpoint fails, Venera-V tries the backup mirror and then GitHub. The [GitHub source index](https://github.com/gallhall/venerav-configs/releases/download/source-index/index.json) is also available for manual configuration. The repository homepage, individual scripts and the [Animeko BT subscription](animeko_bt.json) cannot serve as the comic source index.

## Additional sources

| Source | Type | Setup |
|---|---|---|
| [Pixiv](pixiv_token.js) | Illustrations and comics | Use the account and credentials manager in source settings. See [PixivPy](https://github.com/upbit/pixivpy) for refresh tokens. |
| [Hanime1.me](hanime1.js) | Video | Requires Venera-V 2.0.0 or later. |
| [Hanime1 H漫画](hanime1_comics.js) | Comics | Install separately from the video source. |

See [index.json](index.json) for the full list. If a site requests verification, choose **Verify** and complete the prompt in the app. For persistent problems, [open an issue here](https://github.com/gallhall/venerav-configs/issues) with the source name and version, app version, platform and steps to reproduce. Redact account details, cookies and tokens from screenshots and logs.

## Maintenance

This fork of [venera-app/venera-configs](https://github.com/venera-app/venera-configs) runs a [daily sync](.github/workflows/sync-upstream.yml) scheduled for 20:00 UTC. Only indexed upstream scripts are imported.

- Entries in [index_extra.json](index_extra.json) take precedence. The [sync configuration](scripts/upstream.json) lists independently maintained sources under `pinned` and retired sources under `excluded`.
- Local edits relative to the previous upstream revision are preserved. Review warnings for upstream changes or deletions and reconcile them through a PR.
- To resume automatic updates, align the script with the upstream `revision` in a PR, check for version regressions and remove the corresponding pin.

To create a source, save the [template](_template_.js) and [editor definitions](_venera_.js) in one directory, rename the template and follow its comments. See the [comic source guide](https://github.com/gallhall/venera-v/blob/master/doc/comic_source.md) and [video source guide](https://github.com/gallhall/venera-v/blob/master/doc/video_source.md).
