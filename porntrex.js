/* Porntrex：KVS 模板站点，原样取 flashvars 中的 get_file 直链。 */
Park.register({
  i18n: {
    'zh-Hant': {'综合成人视频，支持最新、热门与搜索': '綜合成人影片，支援最新、熱門與搜尋'},
    'ja': {'综合成人视频，支持最新、热门与搜索': '総合成人動画。最新・人気・検索に対応'},
    'ko': {'综合成人视频，支持最新、热门与搜索': '종합 성인 동영상; 최신, 인기 및 검색 지원'},
    'en': {'综合成人视频，支持最新、热门与搜索': 'General adult videos with latest, popular and search'},
    'es': {'综合成人视频，支持最新、热门与搜索': 'Vídeos para adultos con novedades, populares y búsqueda'},
    'ru': {'综合成人视频，支持最新、热门与搜索': 'Видео для взрослых: новое, популярное и поиск'},
    'ar': {'综合成人视频，支持最新、热门与搜索': 'فيديوهات للبالغين مع الأحدث والشائع والبحث'},
  },
  key: 'porntrex', name: 'Porntrex', version: '0.1.0', minAppVersion: '0.16.0',
  type: 'video', category: 'adult', language: 'en', color: '#1E88E5',
  homepage: 'https://www.porntrex.com',
  description: '综合成人视频，支持最新、热门与搜索',
  domains: ['porntrex.com'],
  network: {mode: 'native', vpnHint: true},
  media: {mode: 'native', origin: 'https://www.porntrex.com', scope: 'session'},
  imageHeaders: {Referer: 'https://www.porntrex.com/'},
  defaultFeed: 'latest',
  feeds: [{key: 'latest', label: '最新'}, {key: 'popular', label: '热门'}, {key: 'top', label: '最高评分'}],
  linkPatterns: ['porntrex\\.com/video/(\\d{1,9})/([^/?#]+)'],
  idPattern: '^\\d{1,9}/[A-Za-z0-9_-]{1,240}$',
  BASE: 'https://www.porntrex.com',

  idValue(value) {
    const raw = String(value).replace(/^\/+|\/+$/g, '');
    const m = /^(\d{1,9})(?:\/([A-Za-z0-9_-]{1,240}))?$/.exec(raw);
    if (!m) throw Park.error('NOT_FOUND', '影片编号无效');
    if (!m[2]) throw Park.error('NOT_FOUND', '影片编号无效');
    return m[1] + '/' + m[2];
  },
  siteUrl(value) { return Park.url.site(this, value); },
  mediaUrl(value) {
    try {
      const u = new URL(String(value).trim(), this.BASE);
      return Park.url.parse(u.href, this.BASE, [u.hostname])?.href || '';
    } catch (_) { return ''; }
  },
  coverUrl(value) { return this.mediaUrl(value); },
  workUrl(value) { return this.BASE + '/video/' + this.idValue(value); },

  async page(url) {
    if (!this.siteUrl(url)) throw Park.error('CONFIG', '页面地址无效');
    const res = await this.http.get(url);
    if (!res.ok) {
      if (res.status === 404) throw Park.error('NOT_FOUND', '内容不存在');
      throw Park.error('HTTP', '站点返回 HTTP {status}', {params: {status: res.status}, status: res.status});
    }
    Park.url.response(this, res, url);
    return {html: res.body, doc: Park.html.parse(res.body)};
  },

  cards(doc) {
    const items = [], seen = new Set();
    for (const a of doc.querySelectorAll('a[href*="/video/"]')) {
      const u = this.siteUrl(a.getAttribute('href'));
      const m = u && /^\/video\/(\d{1,9})\/([A-Za-z0-9_-]{1,240})\/?$/.exec(u.pathname);
      if (!m || seen.has(m[1])) continue;
      const img = a.querySelector('img');
      const title = this.plain(img?.getAttribute('alt') || a.getAttribute('title') || Park.html.text(a));
      const cover = this.coverUrl(String(img?.getAttribute('data-original') || img?.getAttribute('data-src') || img?.getAttribute('src') || '').replace(/^\/\//, 'https://'));
      if (!title || !cover) continue;
      seen.add(m[1]);
      items.push({
        id: m[1] + '/' + m[2], title, cover, coverAspect: 16 / 9,
        url: this.BASE + '/video/' + m[1] + '/' + m[2] + '/',
      });
    }
    return items;
  },

  async listing(req, path) {
    const page = Math.max(1, Math.floor(Number(req.page) || 1));
    const url = this.BASE + path + (page > 1 ? page + '/' : '');
    const {doc} = await this.page(url);
    const items = this.cards(doc);
    return {items, page, hasNext: items.length > 0};
  },

  async feed(key, req) {
    if (key === 'latest') return this.listing(req, '/latest-updates/');
    if (key === 'popular') return this.listing(req, '/most-popular/');
    if (key === 'top') return this.listing(req, '/top-rated/');
    throw Park.error('CONFIG', '未知列表');
  },

  async search(req) {
    const keyword = String(req.keyword || '').trim();
    if (!keyword) return {items: [], page: 1, hasNext: false};
    const page = Math.max(1, Math.floor(Number(req.page) || 1));
    const url = this.BASE + '/search/' + encodeURIComponent(keyword) + '/' + (page > 1 ? page + '/' : '');
    const {doc} = await this.page(url);
    const items = this.cards(doc);
    return {items, page, hasNext: items.length > 0};
  },

  // 原站把标题写成 Unicode 小型大写字母做防抓取，这里还原成普通字母。
  plain(text) {
    const map = {'ᴀ': 'A', 'ʙ': 'B', 'ᴄ': 'C', 'ᴅ': 'D', 'ᴇ': 'E', 'ꜰ': 'F', 'ɢ': 'G', 'ʜ': 'H', 'ɪ': 'I',
      'ᴊ': 'J', 'ᴋ': 'K', 'ʟ': 'L', 'ᴍ': 'M', 'ɴ': 'N', 'ᴏ': 'O', 'ᴘ': 'P', 'ǫ': 'Q', 'ʀ': 'R', 'ꜱ': 'S',
      'ᴛ': 'T', 'ᴜ': 'U', 'ᴠ': 'V', 'ᴡ': 'W', 'ʏ': 'Y', 'ᴢ': 'Z'};
    return String(text || '').replace(/[ᴀ-ᴢ]/g, c => map[c] || c).replace(/\s+/g, ' ').trim();
  },
  async detail(value) {
    const id = this.idValue(value), url = this.workUrl(id), {doc} = await this.page(url);
    const title = this.plain(Park.html.text(doc.querySelector('h1')).trim()
      || doc.querySelector('meta[property="og:title"]')?.getAttribute('content')
      || doc.querySelector('meta[name="twitter:title"]')?.getAttribute('content'));
    if (!title) throw Park.error('NOT_FOUND', '影片不存在');
    const rawCover = doc.querySelector('meta[property="og:image"]')?.getAttribute('content')
      || doc.querySelector('img[src*="/contents/"]')?.getAttribute('src');
    const cover = String(rawCover || '').replace(/^\/\//, 'https://');
    const tags = [];
    for (const a of doc.querySelectorAll('.video-tags a, .tags a, a[href*="/tags/"]')) {
      const name = Park.html.text(a).trim();
      if (name && name.length <= 64 && !tags.some(t => t.name === name)) tags.push({name, keyword: name});
    }
    const authors = [];
    for (const a of doc.querySelectorAll('.video-models a, a[href*="/models/"]')) {
      const name = Park.html.text(a).trim();
      if (name && name.length <= 64 && !authors.includes(name)) authors.push(name);
    }
    return {
      id, title, cover: this.coverUrl(cover), coverAspect: 16 / 9, url,
      authors, tags: tags.length ? [{namespace: 'tag', label: '标签', tags}] : [],
      chapters: null, related: this.cards(doc).filter(x => x.id !== id).slice(0, 12),
    };
  },

  // KVS 播放配置：video_url / video_alt_url / video_alt_url2 三档，标签在 *_text。
  parseVideos(html, referer) {
    const start = html.indexOf('var flashvars');
    if (start < 0 || start > 2 * 1024 * 1024) return [];
    const block = html.slice(start, start + 64 * 1024);
    const field = name => (new RegExp(name + "\\s*:\\s*'((?:[^'\\\\]|\\\\.)*)'").exec(block) || [])[1];
    const out = [], seen = new Set();
    for (const slot of ['', '_alt', '_alt2']) {
      const raw = field('video_url' + slot), label = field('video_url' + slot + '_text');
      if (!raw) continue;
      const url = this.mediaUrl(Park.html.unescape(raw));
      if (!url || seen.has(url)) continue;
      seen.add(url);
      const quality = Number((/(\d{3,4})p/.exec(label || '') || [])[1]) || 0;
      out.push({quality, label: label || (quality ? quality + 'P' : '原画'), format: 'mp4', url, headers: {Referer: referer}});
    }
    out.sort((a, b) => b.quality - a.quality);
    if (out[0]) out[0].preferred = true;
    return out;
  },

  async videos(value) {
    const referer = this.workUrl(value), {html} = await this.page(referer);
    const out = this.parseVideos(html, referer);
    if (!out.length) throw Park.error('UNSUPPORTED', '此影片没有可用的 MP4 清晰度');
    return out;
  },
});
