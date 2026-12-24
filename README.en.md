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

## Source guide

Listed in app order. Names link to scripts. Install through the app. Availability and access depend on each site.

| Source | Getting started and troubleshooting |
|---|---|
| [拷贝漫画](copy_manga.js) | Search by title. Sign in through source settings for site favorites. |
| [拷贝漫画(多账号)](copy_manga_multi_accounts.js) | Sign in with the primary account. Extra accounts only merge favorites. See below. |
| [Komiic](komiic.js) | Pick a category and sign in for site favorites. |
| [包子漫画](baozi.js) | Choose simplified or traditional Chinese. If only images fail, check the image host. |
| [Picacg](picacg.js) | Sign in and open Latest or a daily, weekly or monthly chart. See counts below. |
| [nhentai](nhentai.js) | Open Popular Now or New Uploads. Web sign-in is available. The API key is optional. |
| [紳士漫畫](wnacg.js) | Browse recent releases or categories. Sign in for account features. |
| [ehentai](ehentai.js) | Browse Latest or Popular. Sign in through the web view for Watched. |
| [禁漫天堂](jm.js) | Open the weekly picks. Refresh the domain list in settings if the connection fails. |
| [MangaDex](manga_dex.js) | Browse by tag and choose image quality in settings. Use web sign-in for account features. |
| [爱看漫](ikmmh.js) | Check the official site in your browser before setting its URL. Regional restrictions apply. |
| [少年ジャンプ＋](shonen_jump_plus.js) | Choose a public series. Only episodes open to the public are readable. |
| [hitomi.la](hitomi.js) | Filter by language first, then by category. |
| [comick](comick.js) | Choose a homepage feed and filter by type. |
| [优酷漫画](ykmh.js) | Open recommendations or updates. If the site returns HTTP 520, retry later. |
| [再漫画](zaimanhua.js) | Browse updates or rankings. Sign in before checking in or using account favorites. |
| [漫画柜](manhuagui.js) | Browse recent updates to popular titles or filter by genre. |
| [漫蛙吧](manwaba.js) | If loading is slow or images fail, use the combined route and image host test in settings. |
| [Lanraragi](lanraragi.js) | Set your own API URL and APIKEY before opening ALL. See below. |
| [Komga](komga.js) | Set the server address and sign in, then open a library or collection. |
| [カドコミ](comic_walker.js) | Select a free episode. Locked episodes require site access. |
| [CCC追漫台](ccc.js) | Open the free homepage chapters as a guest. Use web sign-in for account features. |
| [GoDa漫画](goda.js) | Open recent updates. If pages fail but lists load, check the image domain. |
| [18漫画](mh18.js) | Browse recent updates or tags. Complete any verification in the app and retry. |
| [漫小肆](mxs.js) | Test the current domain. If it fails, select another listed domain and retest. |
| [漫画人](manhuaren.js) | Browse popular picks or filter by genre. |
| [H-Comic](hcomic.js) | Browse random titles or popular tags. |
| [jcomic.net](jcomic.js) | Open categories to pick a genre. |
| [热辣漫画](hot_manga.js) | Start with the weekly free chart or free updates. |
| [Kavita](kavita.js) | Set the server address and sign in, then browse libraries, authors or genres. |
| [MYCOMIC](mycomic.js) | If challenged, choose Sign in in source settings and complete verification in the web view. |
| [Pixiv](pixiv_token.js) | Import credentials through Sign in at the bottom of settings. Do not enter your Pixiv password. See below. |
| [Hanime1.me](hanime1.js) | Video source for Venera-V 2.0.0 or later. Browse recent videos or categories. |
| [Hanime1 H漫画](hanime1_comics.js) | Install this comic source separately and open H漫画. |

<details>
<summary>Pixiv sign-in and account switching</summary>

1. Choose **Sign in** at the bottom of source settings. Enter a username, UID or `1`. The token determines the account.
2. Paste the complete `refresh_token` or gppt token JSON in the password field. See [PixivPy](https://github.com/upbit/pixivpy).
3. Check the account status in the credentials manager. With saved credentials, enter `1` in both fields. Sign out before switching accounts. Keep tokens and JSON private.

</details>

<details>
<summary>Merging favorites in the multi-account CopyManga source</summary>

Use the regular sign-in for your primary reading and commenting account. Enter additional accounts in source settings, choose the button to sign them all in, then check the success count before opening favorites. **Additional account passwords are stored in plain text in settings.** Keep screenshots and backups private. For one account, use the standard source.

</details>

<details>
<summary>Why do PicACG chart counts appear later?</summary>

PicACG 1.0.13 displays reported counts, including zero. Venera-V 3.7.5 and later show the list first and fetch missing counts for visible cards after scrolling stops. `…` means pending and `—` means unavailable. Older versions load daily, weekly and monthly charts in pages of 12, fetching missing counts before showing each page. Unavailable counts stay blank.

</details>

<details>
<summary>Connecting a self-hosted library</summary>

Check that the server opens in a browser on the reading device. Include the protocol and any required port, for example `https://books.example.org`. On a phone, `localhost` points to the phone itself.

- **Komga and Kavita** Save the server URL, then sign in with a server account. Check library permissions if the list is empty.
- **Lanraragi** Replace **API** with your own server root and verify it before entering **APIKEY**. The script adds `/api`. Never send your key to the default example server.

</details>

See [index.json](index.json) for the full list. If a site requests verification, choose **Verify** and complete the prompt in the app. For persistent problems, [open an issue here](https://github.com/gallhall/venerav-configs/issues) with the source name and version, app version, platform and steps to reproduce. Redact account details, cookies and tokens from screenshots and logs.

## Maintenance

This fork of [venera-app/venera-configs](https://github.com/venera-app/venera-configs) runs a [daily sync](.github/workflows/sync-upstream.yml) scheduled for 20:00 UTC. Only indexed upstream scripts are imported.

- Entries in [index_extra.json](index_extra.json) take precedence. The [sync configuration](scripts/upstream.json) lists independently maintained sources under `pinned` and retired sources under `excluded`.
- Local edits relative to the previous upstream revision are preserved. Review warnings for upstream changes or deletions and reconcile them through a PR.
- To resume automatic updates, align the script with the upstream `revision` in a PR, check for version regressions and remove the corresponding pin.

To create a source, save the [template](_template_.js) and [editor definitions](_venera_.js) in one directory, rename the template and follow its comments. See the [comic source guide](https://github.com/gallhall/venera-v/blob/master/doc/comic_source.md) and [video source guide](https://github.com/gallhall/venera-v/blob/master/doc/video_source.md).
