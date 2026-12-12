/* Kemono：创作者付费内容的公开镜像，用官方 JSON API 取列表与附件，不登录、不下载付费凭据。 */
Park.register({
  i18n: {
    'zh-Hant': {'创作者公开镜像，按作者浏览作品与图集': '創作者公開鏡像，依作者瀏覽作品與圖集'},
    'ja': {'创作者公开镜像，按作者浏览作品与图集': 'クリエイターの公開ミラー。作者別に作品とギャラリーを閲覧'},
    'ko': {'创作者公开镜像，按作者浏览作品与图集': '크리에이터 공개 미러; 작성자별 작품과 갤러리 열람'},
    'en': {'创作者公开镜像，按作者浏览作品与图集': 'Public creator mirror; browse works and galleries by author'},
    'es': {'创作者公开镜像，按作者浏览作品与图集': 'Espejo público de creadores; explora obras y galerías por autor'},
    'ru': {'创作者公开镜像，按作者浏览作品与图集': 'Публичное зеркало авторов: работы и галереи по автору'},
    'ar': {'创作者公开镜像，按作者浏览作品与图集': 'مرآة عامة للمبدعين؛ تصفح الأعمال والمعارض حسب المؤلف'},
  },
  key: 'kemono', name: 'Kemono', version: '0.1.0', minAppVersion: '0.15.6',
  type: 'comic', category: 'other', language: 'en', color: '#6D4C41',
  homepage: 'https://kemono.cr',
  description: '创作者公开镜像，按作者浏览作品与图集',
  domains: ['kemono.cr', 'img.kemono.cr'],
  network: {mode: 'native', vpnHint: true},
  imageHeaders: {Referer: 'https://kemono.cr/'},
  defaultFeed: 'recent',
  feeds: [{key: 'recent', label: '最新'}],
  linkPatterns: ['kemono\\.cr/([a-z]+)/user/(\\d+)/post/(\\d+)'],
  idPattern: '^[a-z]{2,20}/[A-Za-z0-9_-]{1,64}/\\d{1,20}$',
  // 附件由 n1–n4 分片主机提供，条目自带 server 时以它为准；缺省用已知主机。
  BASE: 'https://kemono.cr', DEFAULT_SERVER: 'https://img.kemono.cr', _server: '',

  idValue(value) {
    const raw = String(value).trim().replace(/^\/+|\/+$/g, '');
    const m = /^([a-z]{2,20})\/user\/([A-Za-z0-9_-]{1,64})\/post\/(\d{1,20})$/.exec(raw)
      || /^([a-z]{2,20})\/([A-Za-z0-9_-]{1,64})\/(\d{1,20})$/.exec(raw);
    if (!m) throw Park.error('NOT_FOUND', '作品编号无效');
    return m[1] + '/' + m[2] + '/' + m[3];
  },
  siteUrl(value) { return Park.url.site(this, value); },
  mediaUrl(value) {
    try {
      const u = new URL(String(value).trim(), this.BASE);
      return Park.url.parse(u.href, this.BASE, [u.hostname])?.href || '';
    } catch (_) { return ''; }
  },
  coverUrl(value) { return this.mediaUrl(value); },
  serverOf(entry) {
    const server = entry && typeof entry.server === 'string' ? entry.server : (this._server || this.DEFAULT_SERVER);
    return String(server).replace(/\/+$/, '');
  },
  fileUrl(entry) { return entry?.path ? this.mediaUrl(this.serverOf(entry) + '/data' + entry.path) : ''; },
  thumbUrl(entry) { return entry?.path ? this.mediaUrl(this.serverOf(entry) + '/thumbnail/data' + entry.path) : ''; },
  workUrl(value) {
    const [service, user, id] = this.idValue(value).split('/');
    return this.BASE + '/' + service + '/user/' + user + '/post/' + id;
  },

  imageName(entry) { return String(entry?.name || ''); },
  isImage(entry) { return /\.(?:jpe?g|png|gif|webp|avif|bmp)$/i.test(this.imageName(entry)); },

  async api(path) {
    const url = this.BASE + path;
    if (!this.siteUrl(url)) throw Park.error('CONFIG', '接口地址无效');
    const res = await this.http.request({url, headers: {Accept: 'text/css'}});
    if (!res.ok) throw Park.error('HTTP', '站点返回 HTTP {status}', {params: {status: res.status}, status: res.status});
    try { return JSON.parse(res.body); } catch (_) { throw Park.error('PARSE', '接口返回内容无效'); }
  },

  toItem(post) {
    const id = post.service + '/' + post.user + '/' + post.id;
    const first = (post.attachments || []).find(a => this.isImage(a)) || (this.isImage(post.file) ? post.file : null);
    const cover = first ? this.thumbUrl(first) : '';
    return {
      id, title: String(post.title || '').trim() || ('#' + post.id),
      cover, coverAspect: 1, mediaKind: 'mixed', language: 'en',
      url: this.BASE + '/' + post.service + '/user/' + post.user + '/post/' + post.id,
      subtitle: String(post.substring || '').trim().slice(0, 200) || undefined,
      uploaded: post.published ? String(post.published).slice(0, 10) : undefined,
    };
  },

  async listing(offset, keyword) {
    const query = '/api/v1/posts?limit=50&o=' + offset + (keyword ? '&q=' + encodeURIComponent(keyword) : '');
    const data = await this.api(query);
    const posts = Array.isArray(data?.posts) ? data.posts : [];
    const items = posts.filter(p => p && p.id && p.service && p.user).map(p => this.toItem(p)).filter(x => !!x.cover);
    return {items, page: Math.floor(offset / 50) + 1, hasNext: posts.length >= 50, cursor: String(offset + posts.length)};
  },

  async feed(key, req) {
    if (key !== 'recent') throw Park.error('CONFIG', '未知列表');
    const offset = Math.max(0, Math.floor(Number(req.cursor ?? 0) || 0));
    return this.listing(offset);
  },

  async search(req) {
    const keyword = String(req.keyword || '').trim();
    if (!keyword) return {items: [], page: 1, hasNext: false};
    const offset = Math.max(0, Math.floor(Number(req.cursor ?? 0) || 0));
    return this.listing(offset, keyword);
  },

  async post(value) {
    const [service, user, id] = this.idValue(value).split('/');
    const data = await this.api('/api/v1/' + service + '/user/' + user + '/post/' + id);
    const post = data?.post;
    if (!post || String(post.id) !== id) throw Park.error('NOT_FOUND', '作品不存在');
    const attachments = Array.isArray(data.attachments) ? data.attachments : [];
    const previews = Array.isArray(data.previews) ? data.previews : [];
    const known = [...attachments, ...previews, post.file].find(x => x && typeof x.server === 'string' && x.server);
    if (known) {
      this._server = String(known.server).replace(/\/+$/, '');
      try { await this.store.set('dataServer', this._server); } catch (_) {}
    } else {
      const saved = await this.store.get('dataServer', '');
      if (saved) this._server = String(saved);
    }
    return {post, attachments, previews};
  },

  async detail(value) {
    const id = this.idValue(value), url = this.workUrl(id), {post, attachments, previews} = await this.post(id);
    const images = attachments.filter(a => this.isImage(a));
    const cover = images[0] ? this.coverUrl(images[0])
      : (this.isImage(post.file) ? this.coverUrl(post.file) : (previews[0] ? this.thumbUrl(previews[0]) : ''));
    const tags = [];
    for (const tag of Array.isArray(post.tags) ? post.tags : []) {
      const name = String(tag || '').trim();
      if (name && name.length <= 64) tags.push({name, keyword: name});
    }
    return {
      id, title: String(post.title || '').trim() || ('#' + post.id), cover, coverAspect: 1,
      url, mediaKind: 'comic', language: 'en', authors: [],
      description: String(post.content || '').replace(/<[^>]{0,400}>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 4000) || undefined,
      tags: tags.length ? [{namespace: 'tag', label: '标签', tags}] : [],
      chapters: null, singleChapterId: '_',
      uploaded: post.published ? String(post.published).slice(0, 10) : undefined,
    };
  },

  async chapter(value) {
    const {attachments, previews} = await this.post(value);
    const pages = [];
    for (const a of attachments) {
      if (!this.isImage(a)) continue;
      const url = this.fileUrl(a);
      if (url) pages.push({url});
    }
    if (!pages.length) for (const p of previews) {
      const url = this.fileUrl(p);
      if (url) pages.push({url});
    }
    if (!pages.length) throw Park.error('UNSUPPORTED', '该作品没有可浏览的图片');
    return {pages};
  },
});
