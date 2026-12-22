class ComicWalker extends ComicSource {
  name = "カドコミ";
  key = "comic_walker";
  version = "1.0.2";
  minAppVersion = "1.6.0";
  url =
    "https://cdn.jsdelivr.net/gh/gallhall/venerav-configs@main/comic_walker.js";

  api_key = "ytBrdQ2ZYdRQguqEusVLxQVUgakNnVht";

  latestVersion = "1.4.13";

  api_base = "https://mobileapp.comic-walker.com";

  get headers() {
    const headers = {
      "X-API-Environment-Key": this.api_key,
      "User-Agent": `BookWalkerApp/${this.latestVersion} (Android 13)`,
      "Host": "mobileapp.comic-walker.com",
      "Content-Type": "application/json"
    };
    const token = this.loadData("token");
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
    return headers;
  }

  async refreshToken() {
    if (!this.refreshing) {
      this.refreshing = (async () => {
        const headers = this.headers;
        delete headers.Authorization;
        const res = await this.request(
          this.api_base + "/v1/users", headers, "POST", undefined, false,
        );
        const token = res?.resources?.access_token;
        if (!token) throw new Error("カドコミ未返回匿名凭据");
        this.saveData("token", token);
        return token;
      })().finally(() => { this.refreshing = null; });
    }
    return this.refreshing;
  }

  async request(url, headers, method = "GET", data, allowRefresh = true) {
    if (method !== "GET" && method !== "POST") throw new Error("Unsupported method");
    const response = method === "GET"
      ? await Network.get(url, headers)
      : await Network.post(url, headers, data);
    if (response.status === 204) return response;
    let body;
    try { body = JSON.parse(response.body); } catch (_) {
      throw new Error("カドコミ返回非 JSON 响应，HTTP " + response.status);
    }
    if (allowRefresh && (response.status === 401 || body.code === "unauthorized")) {
      await this.refreshToken();
      return this.request(url, this.headers, method, data, false);
    }
    if (response.status >= 400 || ["invalid_request_parameter", "free_daily_reward_quota_exceeded", "unauthorized"].includes(body.code)) {
      throw new Error("カドコミ HTTP " + response.status + " " + (body.code || ""));
    }
    return body;
  }

  async init() {
    const itunes_api = "https://itunes.apple.com/lookup?bundleId=jp.co.bookwalker.cwapp.ios&country=jp";

    const resp = await Network.get(itunes_api);

    if (resp.status == 200) {
      const response = JSON.parse(resp.body);
      this.latestVersion = response.results?.[0]?.version || this.latestVersion;
    }

    try {
      await this.refreshToken();
    } catch (_) {
      // The anonymous token service may be temporarily unavailable.
      // Defer the failure until a request actually needs authentication.
    }
  }

  webRoot = "https://comic-walker.com";

  async webDocument(path) {
    const res = await Network.get(this.webRoot + path);
    if (res.status !== 200) throw new Error("官网访问失败，HTTP " + res.status);
    return new HtmlDocument(res.body);
  }

  async webCatalog(keyword = "") {
    const doc = await this.webDocument("");
    const items = new Map();
    for (const link of doc.querySelectorAll('a[href*="/detail/"]')) {
      const id = link.attributes.href.match(/\/detail\/(KC_\d+_S)(?:\/episodes\/|\/?(?:[?#]|$))/)?.[1];
      if (!id || items.has(id)) continue;
      const img = link.querySelector("img")?.attributes;
      const title = img?.alt?.trim() || link.attributes["aria-label"]?.match(/《(.+?)》/)?.[1];
      const cover = img?.src || img?.["data-src"];
      if (!title || !cover) continue;
      items.set(id, new Comic({id: "web_" + id, title, cover,
        subtitle: "仅官网首页 · 浏览器阅读", tags: []}));
    }
    if (!items.size) throw new Error("官网没有可识别的作品");
    const query = keyword.trim().toLowerCase();
    return [...items.values()].filter(item => item.title.toLowerCase().includes(query));
  }

  webPath(id) {
    if (!/^KC_\d+_S$/.test(id)) throw new Error("作品编号无效");
    return "/detail/" + id;
  }

  async webDetails(id) {
    const path = this.webPath(id);
    const doc = await this.webDocument(path);
    const meta = key => doc.querySelector('meta[property="og:' + key + '"]')?.attributes.content || "";
    const title = meta("title");
    if (!title) throw new Error("官网没有返回作品详情");
    const chapters = new Map();
    for (const link of doc.querySelectorAll('a[href*="/episodes/"]')) {
      const href = link.attributes.href || "";
      if (!href.startsWith("/detail/" + id + "/episodes/")) continue;
      const ep = href.match(/\/episodes\/(KC_\d+_E)(?:[?#]|$)/)?.[1];
      if (ep) chapters.set("web_" + ep, link.text.trim().slice(0, 80) || "官网阅读");
    }
    if (!chapters.size) chapters.set("web_home", "在官网查看章节");
    return new ComicDetails({title, cover: meta("image"), tags: {}, chapters,
      description: "接口暂不可用，当前仅支持浏览器阅读。\n" + meta("description"),
      url: this.webRoot + path});
  }

  openWebChapter(id, ep) {
    let url = this.webRoot + this.webPath(id);
    if (ep !== "web_home") {
      if (!/^web_KC_\d+_E$/.test(ep)) throw new Error("章节编号无效");
      url += "/episodes/" + ep.slice(4);
    }
    UI.showDialog("官网阅读", "当前章节需要在浏览器中阅读，是否打开官网？", [
      {text: "取消", callback: () => {}},
      {text: "打开官网", callback: () => UI.launchUrl(url)},
    ]);
    return {images: []};
  }

  explore = [
    {
      title: "カドコミ",
      type: "singlePageWithMultiPart",
      load: async () => {
        let res;
        try {
          res = await this.request(
            this.api_base + "/v2/screens/home", this.headers,
          );
        } catch (error) {
          if (!/HTTP (400|403|5\d\d)/.test(String(error))) throw error;
          return {"官网首页 · 浏览器阅读": await this.webCatalog()};
        }

        const result = {};

        const newArrivals = res.resources.new_arrival_comics.map((item) =>
          new Comic({
            id: item.id,
            title: item.title,
            cover: item.thumbnail_1x1 || "",
            tags: item.comic_labels?.map((l) => l.name) || [],
          }),
        );
        result["今日の更新"] = newArrivals;

        const attention = res.resources.attention_comics.map((item) =>
          new Comic({
            id: item.comic_id,
            title: item.title,
            cover: item.image_url || "",
            tags: item.comic_labels?.map((l) => l.name) || [],
          }),
        );
        result["注目作品"] = attention;

        for (const pickup of res.resources.pickup_comics) {
            const comics = pickup.comics.map((item) =>
                new Comic({
                    id: item.id,
                    title: item.title,
                    cover: item.thumbnail_1x1 || "",
                    tags: item.comic_labels?.map((l) => l.name) || [],
                }),
            );
            result[pickup.name] = comics;
        }

        const newSerialization = res.resources.new_serialization_comics.map((item) =>
            new Comic({
                id: item.id,
                title: item.title,
                cover: item.thumbnail_1x1 || "",
                tags: item.comic_labels?.map((l) => l.name) || [],
            }),
        );
        result["新連載"] = newSerialization;


        return result;
      },
    },
  ];

  search = {
    load: async (keyword, _, page) => {
      try {
        const res = await this.request(
          `${this.api_base}/v1/search/comics?keyword=${keyword}&limit=20&offset=${
            (page - 1) * 20
          }`,
          this.headers,
        );

        const comics = res.resources.map((item) =>
          new Comic({
            id: item.id,
            title: item.title,
            cover: item.thumbnail_1x1 || "",
            tags: [
              ...(item.authors?.map((a) => a.name) || []),
              ...(item.comic_labels?.map((l) => l.name) || []),
            ],
          })
        );
        const pageInfo = {
          hasNextPage: res.resources.length === 20,
          endCursor: null,
        };

        return {
          comics,
          maxPage: pageInfo.hasNextPage ? (page || 1) + 1 : (page || 1),
          endCursor: pageInfo.endCursor,
        };
      } catch (error) {
        if (!/HTTP (400|403|5\d\d)/.test(String(error))) throw error;
        return {comics: page > 1 ? [] : await this.webCatalog(keyword), maxPage: 1};
      }
    },
  };

  comic = {
    loadInfo: async (id) => {
      if (id.startsWith("web_")) return this.webDetails(id.slice(4));
      const res = await this.request(
        `${this.api_base}/v2/screens/comics/${id}`,
        this.headers,
      );
      const detail = res.resources.detail;

      const totalCount = res.resources.episode_total_count || 0;
      let episodes = { resources: [] };
      for (let offset = 0; offset < totalCount; offset += 100) {
        const chunk = await this.request(
          `${this.api_base}/v1/comics/${id}/episodes?offset=${offset}&limit=100&sort=asc`,
          this.headers,
        );
        episodes.resources.push(...(chunk.resources || []));
      }

      const tags = new Map();

      if (detail.authors) {
        detail.authors.forEach((a) => {
          if (!tags.has(a.role)) tags.set(a.role, []);
          tags.get(a.role).push(a.name);
        });
      }

      if (detail.comic_labels) {
        detail.comic_labels.forEach((l) => {
          if (!tags.has("Labels")) tags.set("Labels", []);
          tags.get("Labels").push(l.name);
        });
      }

      if (detail.tags) {
        detail.tags.forEach((t) => {
          if (!tags.has(t.type)) tags.set(t.type, []);
          tags.get(t.type).push(t.name);
        });
      }

      const chapters = new Map();
      for (const ep of episodes.resources) {
        let canRent = false;
        const plans = (ep.plans || []).filter((plan) =>
      plan.type !== "paid"
        );
        if (Array.isArray(plans) && plans.length > 0) {
      canRent = true;
        }
        const title = canRent ? ep.title : `❌ ${ep.title}`;
        chapters.set(ep.id, title);
      }

      return new ComicDetails({
        title: detail.title,
        subtitle: detail.authors?.map((a) => a.name).join("・") || "",
        cover: detail.thumbnail_1x1 || "",
        description: detail.story?.replace(/<br\s*\/?>/gi, "\n") || "",
        tags,
        chapters,
        updateTime: detail.next_update_at,
        url: detail.share_url,
        maxPage: totalCount,
      });
    },

    loadEp: async (comicId, epId) => {
      if (comicId.startsWith("web_")) return this.openWebChapter(comicId.slice(4), epId);
      let detail = await this.request(
        `${this.api_base}/v1/episodes/${epId}`,
        this.headers,
      );
      const plans = (detail.plans || []).filter((plan) =>
        // plan.type !== "daily_video_free" &&
        plan.type !== "paid"
      );
      if (
        !Array.isArray(plans) ||
        plans.length === 0
      ) {
        throw new Error("No available rental plans after filtering");
      }
      console.log(plans);
      const freePlan = plans.find((plan) => plan.type === "free");
      if (!freePlan) {
        const plan = plans[randomInt(0, plans.length - 1)];
        await this.request(
          `${this.api_base}/v1/users/me/rental_episodes`,
          this.headers,
          "POST",
          { episode_id: epId, reading_method: plan.type },
        );
      }
      let res = await this.request(
        `${this.api_base}/v1/screens/comics/${comicId}/episodes/${epId}/viewer`,
        this.headers,
      );
      const manuscripts = res.resources.manuscripts || [];
      return {
        images: manuscripts.map((m) =>
          `${m.drm_image_url}&drm_hash=${m.drm_hash}`
        ),
      };
    },

    onImageLoad: (url) => {
      let drm_hash = null;
      let cleanUrl = url;
      const drmHashMatch = url.match(/[?&]drm_hash=([^&]+)/);
      if (drmHashMatch) {
        drm_hash = decodeURIComponent(drmHashMatch[1]);
        cleanUrl = url.replace(/([?&])drm_hash=[^&]+(&)?/, (match, p1, p2) => {
          if (p2) return p1;
          return "";
        }).replace(/[?&]$/, "");
      }
      cleanUrl = cleanUrl.replace(/([?&])weight=[^&]+(&)?/, (match, p1, p2) => {
        if (p2) return p1;
        return "";
      }).replace(/[?&]$/, "");

      cleanUrl = cleanUrl.replace(/([?&])height=[^&]+(&)?/, (match, p1, p2) => {
        if (p2) return p1;
        return "";
      }).replace(/[?&]$/, "");

      if (drm_hash.length < 2) {
        throw new Error(
          "drm_hash must be at least 2 characters long",
        );
      }
      var version = drm_hash.slice(0, 2);
      if (version !== "01") {
        throw new Error("Unsupported version: " + version);
      }
      var key_part = drm_hash.slice(2);
      if (key_part.length < 16) {
        throw new Error(
          "Key part must be 16 characters long (8 hex numbers)",
        );
      }
      var key = [];
      for (var i = 0; i < 8; i++) {
        key.push(parseInt(key_part.slice(i * 2, i * 2 + 2), 16));
      }

      const keyArray = key;
      const onResponseScript = `
        function onResponse(buffer) {
          var key = [${keyArray.join(',')}];
          var view = new Uint8Array(buffer);
          for (var i = 0; i < view.length; i++) {
        view[i] ^= key[i % key.length];
          }
          return buffer;
        }
        onResponse;
      `;
      return {
        url: cleanUrl,
        headers: this.headers,
        onResponse: async (buffer)  => {
          return await compute(onResponseScript, buffer);
        }
      };
    },

    onClickTag: (namespace, tag) => {
      if (
        namespace === "漫画" || namespace === "原作" ||
        namespace === "キャラクター原案" || namespace === "著者"
      ) {
        return {
          action: "search",
          keyword: tag,
          param: null,
        };
      }
      throw "未支持此类Tag检索";
    },
  };
}
