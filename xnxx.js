/* XNXX：原生 HTTP 取公开页面，静态提取多清晰度 MP4 与 HLS；不执行播放器脚本。 */
Park.register({
  i18n: {
    'zh-Hant': {'综合成人视频，支持月度排行、热门与搜索': '綜合成人影片，支援月度排行、熱門與搜尋'},
    'ja': {'综合成人视频，支持月度排行、热门与搜索': '総合成人動画。月間ランキング・人気・検索に対応'},
    'ko': {'综合成人视频，支持月度排行、热门与搜索': '종합 성인 동영상; 월간 순위, 인기 및 검색 지원'},
    'en': {'综合成人视频，支持月度排行、热门与搜索': 'General adult videos with monthly ranking, popular and search'},
    'es': {'综合成人视频，支持月度排行、热门与搜索': 'Vídeos para adultos con ranking mensual, populares y búsqueda'},
    'ru': {'综合成人视频，支持月度排行、热门与搜索': 'Видео для взрослых: месячный рейтинг, популярное и поиск'},
    'ar': {'综合成人视频，支持月度排行、热门与搜索': 'فيديوهات للبالغين مع تصنيف شهري وشائع وبحث'},
  },
  key: 'xnxx', name: 'XNXX', version: '0.1.0', minAppVersion: '0.16.0',
  type: 'video', category: 'adult', language: 'en', color: '#F7941D',
  homepage: 'https://www.xnxx.com',
  description: '综合成人视频，支持月度排行、热门与搜索',
  domains: ['xnxx.com', 'www.xnxx.com', 'xnxx-cdn.com', 'cdn77.xnxx-cdn.com', 'thumb-cdn77.xnxx-cdn.com',
    'thumbs-gcore.xnxx-cdn.com', 'assets-cdn77.xnxx-cdn.com', 'mp4-cdn77.xnxx-cdn.com', 'hls-cdn77.xnxx-cdn.com'],
  network: {mode: 'native', vpnHint: true},
  media: {mode: 'native', origin: 'https://www.xnxx.com', scope: 'session'},
  imageHeaders: {Referer: 'https://www.xnxx.com/'},
  defaultFeed: 'best',
  feeds: [{key: 'best', label: '月度最佳'}, {key: 'hits', label: '最多观看'}],
  linkPatterns: ['xnxx\\.com/video-([a-z0-9]{6,12})/([^/?#]+)'],
  idPattern: '^[a-z0-9]{6,12}(?:/[A-Za-z0-9_-]{1,200})?$',
  BASE: 'https://www.xnxx.com',

  // 详情页要求 URL 带 slug，缺省时用占位 slug（原站接受任意 slug）。
  idValue(value) {
    const id = String(value).trim().replace(/^\/video-?/, '').replace(/^\/+|\/+$/g, '');
    const m = /^([a-z0-9]{6,12})(?:\/([A-Za-z0-9_-]{1,200}))?$/.exec(id);
    if (!m) throw Park.error('NOT_FOUND', '影片编号无效');
    return m[1] + '/' + (m[2] || 'x');
  },
  workCode(value) { return this.idValue(value).split('/')[0]; },
  fromSlug(slug) {
    const text = String(slug || '').replace(/-?\d{3,4}p$/i, '').replace(/[-_]+/g, ' ').trim();
    return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
  },
  siteUrl(value) { return Park.url.site(this, value); },
  // 封面与播放主机随时更换，只要求公网 HTTPS；播放按会话授权。
  mediaUrl(value) {
    try {
      const u = new URL(String(value).trim(), this.BASE);
      return Park.url.parse(u.href, this.BASE, [u.hostname])?.href || '';
    } catch (_) { return ''; }
  },
  coverUrl(value) { return this.mediaUrl(value); },
  workUrl(value) {
    const [code, slug] = this.idValue(value).split('/');
    return this.BASE + '/video-' + code + '/' + slug;
  },

  async page(url) {
    if (!this.siteUrl(url)) throw Park.error('CONFIG', '页面地址无效');
    const res = await this.http.get(url);
    if (!res.ok) {
      if (res.status === 404) throw Park.error('NOT_FOUND', '内容不存在');
      throw Park.error('HTTP', '站点返回 HTTP {status}', {params: {status: res.status}, status: res.status});
    }
    const finalUrl = Park.url.response(this, res, url);
    return {html: res.body, doc: Park.html.parse(res.body), url: finalUrl.href};
  },

  cards(doc) {
    const items = [], seen = new Set();
    // 列表页卡片是 div.thumb-block[id="video-thumb-…"]，搜索结果页是 div[id="video_…"]，统一从链接取编号。
    for (const box of doc.querySelectorAll('div.thumb-block, div[id^="video_"]')) {
      const a = box.querySelector('a.thumb-link[href^="/video-"], a[href^="/video-"]');
      const href = String(a?.getAttribute('href') || '');
      const code = (/^\/video-([a-z0-9]{6,12})\//.exec(href) || [])[1];
      const id = code || String(box.getAttribute('data-eid') || box.getAttribute('id') || '')
        .replace('video-thumb-', '').replace(/^video_/, '');
      if (!/^[a-z0-9]{6,12}$/.test(id) || seen.has(id)) continue;
      const img = box.querySelector('img[data-src], img[data-mzl], img[src]');
      const titleEl = box.querySelector('a.title, .title a') || a;
      const title = (titleEl?.getAttribute('title') || Park.html.text(titleEl) || img?.getAttribute('alt') || '').replace(/\s+/g, ' ').trim()
      const slug0 = (/^\/video-[a-z0-9]{6,12}\/([^/?#]+)/.exec(href) || [])[1];
      const rawCover = String(img?.getAttribute('data-src') || img?.getAttribute('data-mzl') || img?.getAttribute('src') || '');
      const cover = /blank\.gif|lightbox-blank/i.test(rawCover) ? '' : this.coverUrl(rawCover);
      const label = title || (slug0 ? this.fromSlug(slug0) : '');
      if (!label || !cover) continue;
      seen.add(id);
      const meta = Park.html.text(box.querySelector('.metadata .left')).replace(/\s+/g, ' ').trim();
      const duration = (/(\d+)\s*min/.exec(meta) || [])[1];
      const slug = (/^\/video-[a-z0-9]{6,12}\/([^/?#]+)/.exec(href) || [])[1];
      const item = {
        id: id + '/' + (slug || 'x'), title: label, cover, coverAspect: 16 / 9,
        url: this.BASE + '/video-' + id + '/' + (slug || 'x'),
        uploader: Park.html.text(box.querySelector('.uploader a.name')).trim() || undefined,
      };
      if (duration) item.duration = Number(duration) * 60;
      items.push(item);
    }
    return items;
  },

  async listing(req, path) {
    const page = Math.max(1, Math.floor(Number(req.page) || 1));
    const url = page > 1 ? this.BASE + path + '/' + page : this.BASE + path;
    const {doc} = await this.page(url);
    const items = this.cards(doc);
    return {items, page, hasNext: items.length > 0};
  },

  async feed(key, req) {
    if (key === 'best') {
      const now = new Date(), month = now.getUTCFullYear() + '-' + String(now.getUTCMonth() + 1).padStart(2, '0');
      return this.listing(req, '/best/' + month);
    }
    if (key === 'hits') return this.listing(req, '/hits');
    throw Park.error('CONFIG', '未知列表');
  },

  async search(req) {
    const keyword = String(req.keyword || '').trim();
    if (!keyword) return {items: [], page: 1, hasNext: false};
    return this.listing(req, '/search/' + encodeURIComponent(keyword));
  },

  async detail(value) {
    const id = this.idValue(value), url = this.workUrl(id), {html, doc} = await this.page(url);
    const title = (/setVideoTitle\('((?:[^'\\]|\\.)*)'\)/.exec(html) || [])[1]
      || doc.querySelector('meta[property="og:title"]')?.getAttribute('content') || '';
    const cover = doc.querySelector('meta[property="og:image"]')?.getAttribute('content')
      || doc.querySelector('img[src*="thumb-cdn"]')?.getAttribute('src');
    if (!title) throw Park.error('NOT_FOUND', '影片不存在');
    const tags = [];
    for (const a of doc.querySelectorAll('.tags a, .video-tags a')) {
      const name = Park.html.text(a).trim();
      if (name && name.length <= 64) tags.push({name, keyword: name});
    }
    const uploader = Park.html.text(doc.querySelector('a.name[href*="/porn-maker/"]')).trim();
    return {
      id, title: title.trim(), cover: this.coverUrl(cover), coverAspect: 16 / 9, url: this.workUrl(id),
      authors: uploader ? [uploader] : [], uploader: uploader || undefined,
      tags: tags.length ? [{namespace: 'tag', label: '标签', tags}] : [],
      chapters: null, related: this.cards(doc).filter(x => x.id !== id).slice(0, 12),
    };
  },

  parseVideos(html, referer) {
    const out = [], seen = new Set();
    const add = (raw, quality, label) => {
      const url = this.mediaUrl(String(raw).replace(/\\\//g, '/'));
      if (!url || seen.has(url)) return;
      seen.add(url);
      out.push({quality, label, format: 'mp4', url, headers: {Referer: referer}});
    };
    const high = (/setVideoUrlHigh\('([^']+)'\)/.exec(html) || [])[1];
    const low = (/setVideoUrlLow\('([^']+)'\)/.exec(html) || [])[1];
    const hd = /video-hd|1080p/.test(html) ? 1080 : 720;
    if (high) add(high, hd, hd + 'P');
    if (low && low !== high) add(low, 480, '480P');
    const hls = (/setVideoHLS\('([^']+)'\)/.exec(html) || [])[1];
    if (hls) {
      const url = this.mediaUrl(hls);
      if (url && !seen.has(url)) out.push({quality: hd, label: 'HLS', format: 'hls', url, headers: {Referer: referer}});
    }
    out.sort((a, b) => (a.format === 'hls' ? -1 : 0) - (b.format === 'hls' ? -1 : 0) || b.quality - a.quality);
    const best = out.find(x => x.format === 'mp4');
    if (best) best.preferred = true;
    return out;
  },

  async videos(value) {
    const referer = this.workUrl(value), {html} = await this.page(referer);
    const out = this.parseVideos(html, referer);
    if (!out.length) throw Park.error('UNSUPPORTED', '此影片没有可用的播放地址');
    return out;
  },
});
