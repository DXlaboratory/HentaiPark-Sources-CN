(function () {
const CFG = {
  "key": "mhua5com",
  "name": "漫画屋",
  "language": "zh",
  "color": "#E86A17",
  "homepage": "https://mhua5.com",
  "description": "漫画屋 中文漫画（HTML 解析 + 章节图直链）",
  "domains": [
    "mhua5.com",
    "www.mhua5.com"
  ],
  "BASE": "https://mhua5.com",
  "imageHeaders": {},
  "media": {
    "mode": "native",
    "origin": "https://mhua5.com",
    "scope": "session"
  },
  "imageHosts": [
    "oss.mkzcdn.com"
  ],
  "listUrl": "/index.php/custom/update",
  "listPagePattern": null,
  "searchUrl": "/index.php/search",
  "searchParam": "key",
  "searchPathTpl": null,
  "cardSelector": ".update-item",
  "cardLink": "p.comic-name a",
  "cardTitle": "p.comic-name a",
  "cardCover": "img[data-src], img",
  "detailUrlTpl": "/index.php/comic/%s",
  "detailTitle": "h1.comic-name, p.comic-title.j-comic-title",
  "detailCover": ".de-info__cover img, img[data-src*=\"oss.mkzcdn.com/comic/cover\"]",
  "chapterLink": "a.j-chapter-link, .catalog-list li.chapter-item a",
  "chapterSkipRe": null,
  "pagesKind": "html",
  "pageSelector": "ul.comic-list li.comic-page img, .rd-article-wr .rd-article__pic img.lazy-read",
  "pageAttr": "data-original, data-src, src",
  "pageHostFilter": false,
  "referer": false,
  "syntheticTpl": null,
  "syntheticLabel": null
};

// 中文漫画站通用模板：所有选择器 / 域名 / Referer 开关由 CFG 注入。
// 生成器：tools/gen-zh.mjs。CFG 字段见该文件的 CURATED 表。
// pagesKind: html | packed | qtcms | mhg（SMH.reader / SMH.imgData）

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_INDEX = (() => {
  const m = {};
  for (let i = 0; i < B64.length; i++) m[B64[i]] = i;
  return m;
})();

function b64Bytes(input) {
  const s = String(input || '').replace(/[^A-Za-z0-9+/=]/g, '');
  const out = [];
  let buf = 0;
  let bits = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '=') break;
    const v = B64_INDEX[ch];
    if (v === undefined) continue;
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 0xff);
    }
  }
  return out;
}

function bytesToUtf8(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i++];
    if (b < 0x80) {
      s += String.fromCharCode(b);
    } else if (b < 0xe0) {
      s += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i++] & 0x3f));
    } else if (b < 0xf0) {
      const b2 = bytes[i++];
      const b3 = bytes[i++];
      s += String.fromCharCode(((b & 0x0f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f));
    } else {
      const b2 = bytes[i++];
      const b3 = bytes[i++];
      const b4 = bytes[i++];
      let cp = ((b & 0x07) << 18) | ((b2 & 0x3f) << 12) | ((b3 & 0x3f) << 6) | (b4 & 0x3f);
      cp -= 0x10000;
      s += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
    }
  }
  return s;
}

// LZ-string decompressFromBase64 的标准实现（getBaseValue 走 base64 字母表）。
function lzFromBase64(input) {
  const s = String(input || '');
  const valAt = (i) => {
    const v = B64_INDEX[s[i]];
    return v === undefined ? 0 : v;
  };
  const data = {val: valAt(0), position: 32, index: 1};
  const readBits = (n) => {
    let bits = 0;
    let power = 1;
    const maxpower = 1 << n;
    while (power !== maxpower) {
      const resb = data.val & data.position;
      data.position >>= 1;
      if (data.position === 0) {
        data.position = 32;
        data.val = valAt(data.index++);
      }
      bits |= (resb > 0 ? 1 : 0) * power;
      power <<= 1;
    }
    return bits;
  };
  const dict = [];
  let enlargeIn = 4;
  let dictSize = 4;
  let numBits = 3;
  let entry = '';
  let w = '';
  const result = [];
  const type = readBits(2);
  if (type === 0) w = String.fromCharCode(readBits(8));
  else if (type === 1) w = String.fromCharCode(readBits(16));
  else return '';
  dict[3] = w;
  result.push(w);
  for (;;) {
    if (data.index > s.length + 2) return result.join('');
    let c = readBits(numBits);
    if (c === 0) {
      dict[dictSize++] = String.fromCharCode(readBits(8));
      c = dictSize - 1;
      enlargeIn--;
    } else if (c === 1) {
      dict[dictSize++] = String.fromCharCode(readBits(16));
      c = dictSize - 1;
      enlargeIn--;
    } else if (c === 2) {
      return result.join('');
    }
    if (enlargeIn === 0) {
      enlargeIn = 1 << numBits;
      numBits++;
    }
    if (dict[c] !== undefined) entry = dict[c];
    else if (c === dictSize) entry = w + w.charAt(0);
    else return result.join('');
    result.push(entry);
    dict[dictSize++] = w + entry.charAt(0);
    enlargeIn--;
    w = entry;
    if (enlargeIn === 0) {
      enlargeIn = 1 << numBits;
      numBits++;
    }
  }
}

function readJsString(s, i) {
  const q = s[i];
  if (q !== "'" && q !== '"') return null;
  let out = '';
  i++;
  while (i < s.length) {
    const c = s[i];
    if (c === '\\') {
      const n = s[i + 1];
      if (n === 'x') {
        out += String.fromCharCode(parseInt(s.substr(i + 2, 2), 16));
        i += 4;
        continue;
      }
      if (n === 'u') {
        out += String.fromCharCode(parseInt(s.substr(i + 2, 4), 16));
        i += 6;
        continue;
      }
      const map = {n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', '0': '\0'};
      out += map[n] !== undefined ? map[n] : n;
      i += 2;
      continue;
    }
    if (c === q) return {value: out, next: i + 1};
    out += c;
    i++;
  }
  return null;
}

// Dean Edwards packer，纯解析不 eval。词典可能是 '|' 分隔明文，也可能是 base64+LZ。
function unpackPacker(src) {
  const at = String(src || '').indexOf('eval(function(p,a,c,k,e,d)');
  if (at < 0) return null;
  const bodyEnd = src.indexOf('}(', at);
  if (bodyEnd < 0) return null;
  let i = bodyEnd + 2;
  const p = readJsString(src, i);
  if (!p) return null;
  i = p.next;
  const skip = () => {
    while (src[i] === ',' || src[i] === ' ') i++;
  };
  skip();
  let j = i;
  while (/[0-9]/.test(src[j])) j++;
  const a = parseInt(src.slice(i, j), 10);
  i = j;
  skip();
  j = i;
  while (/[0-9]/.test(src[j])) j++;
  const c = parseInt(src.slice(i, j), 10);
  i = j;
  skip();
  const k = readJsString(src, i);
  if (!k) return null;
  let keys = k.value.split('|');
  if (keys.length === 1 && /^[A-Za-z0-9+/=]{16,}$/.test(k.value)) {
    const plain = bytesToUtf8(b64Bytes(k.value));
    if (plain.indexOf('|') >= 0) keys = plain.split('|');
    else {
      const lz = lzFromBase64(k.value);
      if (lz && lz.indexOf('|') >= 0) keys = lz.split('|');
    }
  }
  const e = (n) => (n < a ? '' : e(Math.floor(n / a))) + ((n = n % a) > 35 ? String.fromCharCode(n + 29) : n.toString(36));
  let out = p.value;
  for (let n = c - 1; n >= 0; n--) {
    if (keys[n]) out = out.split(e(n)).join(keys[n]);
  }
  return out;
}

function extractArray(text, name) {
  if (!text) return [];
  const re = new RegExp('(?:var\\s+)?' + name + '\\s*=\\s*\\[([\\s\\S]*?)\\]');
  const m = re.exec(text);
  if (!m) return [];
  const out = [];
  const reStr = /'([^']*)'|"([^"]*)"/g;
  let x;
  while ((x = reStr.exec(m[1]))) out.push(x[1] !== undefined ? x[1] : x[2]);
  return out;
}

function balancedObject(text, openIdx) {
  if (openIdx < 0) return null;
  let depth = 0;
  let q = '';
  for (let i = openIdx; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '\\') i++;
      else if (c === q) q = '';
      continue;
    }
    if (c === '"' || c === "'") {
      q = c;
      continue;
    }
    if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) return text.slice(openIdx, i + 1);
    }
  }
  return null;
}

function splitSelectors(sel) {
  if (!sel) return [];
  return String(sel)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

// 通用缩略图：把站点自己的 CDN 缩略参数去掉（mhua5 的 !cover-400）。
function fullSizeCover(url) {
  return String(url || '').replace(/!cover-\d+$/i, '').replace(/!cover$/i, '');
}

Park.register(
  Object.assign({}, CFG, {
    version: '0.1.0',
    type: 'comic',
    category: 'doujin',
    minAppVersion: '0.15.6',
    network: {mode: 'native', vpnHint: true},
    defaultFeed: 'latest',
    feeds: [{key: 'latest', label: '最新更新'}],
    rankings: [],

    siteUrl(value) {
      return Park.url.site(this, value);
    },

    abs(raw) {
      if (!raw) return '';
      let u = String(raw).trim();
      if (u.startsWith('data:')) return '';
      if (u.startsWith('//')) u = 'https:' + u;
      if (!/^https?:/i.test(u)) {
        try {
          u = new URL(u, this.BASE).href;
        } catch (_) {
          return '';
        }
      }
      const host = (() => {
        try {
          return new URL(u).hostname;
        } catch (_) {
          return '';
        }
      })();
      // 站点图片域常带 http，统一升 https（AS 端明文会被拦）。
      if (/^http:/i.test(u) && this.imageHosts && this.imageHosts.some((h) => host === h || host.endsWith('.' + h))) {
        u = 'https:' + u.slice(5);
      }
      return u;
    },

    textOf(el) {
      if (!el) return '';
      return String(el.textContent || '')
        .replace(/\s+/g, ' ')
        .trim();
    },

    attrOf(el, names) {
      if (!el) return '';
      for (const n of names) {
        const v = el.getAttribute ? el.getAttribute(n) : '';
        if (v && !/^data:image\/(gif|svg)/i.test(v)) return v;
      }
      return '';
    },

    pageHeaders(url) {
      if (!this.referer) return {};
      return {referer: url || this.BASE + '/'};
    },

    async page(url, opts) {
      const href = this.abs(url);
      if (!href || !this.siteUrl(href)) throw Park.error('CONFIG', '域名不在清单内: ' + href);
      const res = await this.http.get(href, Object.assign({headers: this.pageHeaders(href)}, opts || {}));
      if (!res || res.status === 0) throw Park.error('NETWORK', '请求失败: ' + href);
      if (res.status === 404) throw Park.error('NOT_FOUND', '页面不存在: ' + href);
      if (res.status >= 400) throw Park.error('HTTP', 'HTTP ' + res.status + ': ' + href);
      Park.url.response(this, res, href);
      const html = res.body || '';
      return {html, doc: Park.html.parse(html), url: res.url || href};
    },

    listUrlFor(page) {
      const n = Math.max(1, Math.floor(Number(page) || 1));
      if (n === 1 || !this.listPagePattern) return this.listUrl;
      return this.listPagePattern.replace('%d', String(n));
    },

    searchUrlFor(keyword) {
      const kw = String(keyword || '').trim();
      if (!kw) return '';
      if (this.searchPathTpl) return this.searchPathTpl.replace('%s', encodeURIComponent(kw));
      if (!this.searchUrl) return '';
      const sep = this.searchUrl.indexOf('?') >= 0 ? '&' : '?';
      return this.searchUrl + sep + (this.searchParam || 'q') + '=' + encodeURIComponent(kw);
    },

    detailUrlFor(id) {
      const v = String(id || '').trim();
      if (!v) return '';
      if (/^https?:/i.test(v)) return v;
      if (v.startsWith('/')) return this.abs(v);
      return this.abs((this.detailUrlTpl || '/comic/%s').replace('%s', v));
    },

    chapterUrlFor(id) {
      const v = String(id || '').trim();
      if (!v) return '';
      if (/^https?:/i.test(v)) return v;
      if (v.startsWith('/')) return this.abs(v);
      return this.abs((this.chapterUrlTpl || '/m%s/').replace('%s', v));
    },

    idFromHref(href) {
      const raw = String(href || '').split('#')[0].split('?')[0].replace(/\/+$/, '');
      const seg = raw.split('/').filter(Boolean).pop() || '';
      return seg.replace(/\.html?$/i, '');
    },

    coverFromCard(row) {
      const sel = this.cardCover;
      const el = sel ? row.querySelector(sel) : row.querySelector('img');
      const raw = this.attrOf(el, ['data-src', 'data-original', 'src']);
      return fullSizeCover(this.abs(raw));
    },

    cards(doc, limit) {
      const rows = doc.querySelectorAll(this.cardSelector || 'article');
      const out = [];
      const seen = new Set();
      for (const row of rows) {
        const a = this.cardLink
          ? row.querySelector(this.cardLink)
          : row.tagName === 'A'
            ? row
            : row.querySelector('a[href]');
        const href = a && a.getAttribute('href');
        if (!href || href.startsWith('javascript')) continue;
        const id = this.idFromHref(href);
        if (!id || seen.has(id)) continue;
        let title = '';
        if (this.cardTitle) title = this.textOf(row.querySelector(this.cardTitle));
        if (!title) title = (a.getAttribute('title') || '').trim();
        if (!title) {
          const im = row.querySelector('img');
          title = im ? String(im.getAttribute('alt') || '').trim() : '';
        }
        title = title.replace(/\s+/g, ' ').trim();
        const cover = this.coverFromCard(row);
        if (!title || !cover) continue;
        seen.add(id);
        out.push({id, title, cover, url: this.abs(href)});
        if (limit && out.length >= limit) break;
      }
      return out;
    },

    cleanTitle(text) {
      const t = String(text || '').replace(/\s+/g, ' ').trim();
      if (!t) return '';
      // dm5 / 1kkk 的 <title> 形如「海贼王漫画_1201连载中_..._极速漫画」
      const m = /^(.*?)漫画_\d/.exec(t);
      if (m && m[1].trim()) return m[1].trim();
      return t
        .replace(/\s*[-_|｜]\s*(在线漫画|免费漫画|看漫画|动漫屋|极速漫画|包子漫畫|漫画柜).*$/i, '')
        .trim();
    },

    detailTitleOf(doc) {
      for (const sel of splitSelectors(this.detailTitle)) {
        if (sel === 'title') {
          const t = this.cleanTitle(doc.title || '');
          if (t) return t;
          continue;
        }
        const el = doc.querySelector(sel);
        const t = this.textOf(el);
        if (t) return this.cleanTitle(t);
      }
      const og = doc.querySelector("meta[property='og:title']") || doc.querySelector("meta[name='og:title']");
      const ogt = og ? this.cleanTitle(og.getAttribute('content') || '') : '';
      return ogt || this.cleanTitle(doc.title || '');
    },

    detailCoverOf(doc) {
      for (const sel of splitSelectors(this.detailCover)) {
        if (sel === 'og:image') {
          const m = doc.querySelector("meta[property='og:image']") || doc.querySelector("meta[name='og:image']");
          const raw = m ? m.getAttribute('content') : '';
          const u = fullSizeCover(this.abs(raw));
          if (u) return u;
          continue;
        }
        const el = doc.querySelector(sel);
        const raw = this.attrOf(el, ['data-src', 'data-original', 'src']);
        const u = fullSizeCover(this.abs(raw));
        if (u) return u;
      }
      return '';
    },

    syntheticChapter(id) {
      if (!this.syntheticTpl) return null;
      const num = (String(id).match(/(\d+)\s*$/) || [])[1] || '';
      const href = this.syntheticTpl.replace('{id}', String(id)).replace('{num}', num);
      if (!href) return null;
      return {id: href, title: this.syntheticLabel || '第 1 页', url: this.abs(href)};
    },

    chaptersOf(doc, pageUrl, detailId) {
      const out = [];
      const seen = new Set();
      const sel = String(this.chapterLink || 'a[href]').replace(/\{id\}/g, String(detailId || ''));
      for (const a of doc.querySelectorAll(sel)) {
        const href = a.getAttribute('href') || '';
        if (!href || href.startsWith('javascript') || href === '#' || href.startsWith('mailto')) continue;
        const full = this.abs(href);
        if (!full) continue;
        if (this.chapterSkipRe && new RegExp(this.chapterSkipRe).test(full)) continue;
        const id = href;
        if (seen.has(id)) continue;
        let title = this.textOf(a);
        if (!title) title = (a.getAttribute('title') || '').trim();
        title = title.replace(/\s+/g, ' ').slice(0, 80);
        if (!title) title = '第' + (out.length + 1) + '话';
        seen.add(id);
        out.push({id, title, url: full});
      }
      return out;
    },

    async feed(key, req) {
      const page = Math.max(1, Math.floor(Number(req && req.page) || 1));
      const url = this.listUrlFor(page);
      const {doc} = await this.page(url);
      const items = this.cards(doc, 60);
      if (!items.length) throw Park.error('PARSE', '列表页没有解析到条目: ' + url);
      return {items, page, hasNext: Boolean(this.listPagePattern)};
    },

    async search(req) {
      const keyword = String((req && req.keyword) || '').trim();
      const page = Math.max(1, Math.floor(Number((req && req.page) || 1)));
      const url = this.searchUrlFor(keyword);
      if (!url) return {items: [], page, hasNext: false};
      try {
        const {doc} = await this.page(url);
        return {items: this.cards(doc, 40), page, hasNext: false};
      } catch (_) {
        return {items: [], page, hasNext: false};
      }
    },

    async detail(value) {
      const id = String(value || '').trim();
      const url = this.detailUrlFor(id);
      const {doc} = await this.page(url);
      const title = this.detailTitleOf(doc);
      if (!title) throw Park.error('PARSE', '详情页没有标题: ' + url);
      let cover = this.detailCoverOf(doc);
      if (!cover) {
        const first = this.cards(doc, 1)[0];
        cover = first ? first.cover : '';
      }
      const chapters = this.chaptersOf(doc, url, id);
      if (!chapters.length) {
        const synth = this.syntheticChapter(id);
        if (synth) chapters.push(synth);
      }
      const related = this.cards(doc, 12).filter((x) => x.id !== id).slice(0, 10);
      const descEl =
        doc.querySelector("meta[property='og:description']") ||
        doc.querySelector("meta[name='description']");
      const description = descEl ? String(descEl.getAttribute('content') || '').slice(0, 300) : '';
      return {
        id,
        title,
        cover,
        coverAspect: 3 / 4,
        url,
        description,
        chapters,
        pages: chapters.length,
        related,
      };
    },

    htmlImages(doc) {
      const sels = splitSelectors(this.pageSelector || 'img');
      const attrs = splitSelectors(this.pageAttr || 'data-original,data-src,src');
      const out = [];
      const seen = new Set();
      for (const sel of sels) {
        for (const el of doc.querySelectorAll(sel)) {
          const raw = this.attrOf(el, attrs.length ? attrs : ['src']);
          const u = this.abs(raw);
          if (!u || seen.has(u)) continue;
          if (this.pageHostFilter && this.imageHosts && this.imageHosts.length) {
            const host = (() => {
              try {
                return new URL(u).hostname;
              } catch (_) {
                return '';
              }
            })();
            if (!this.imageHosts.some((h) => host === h || host.endsWith('.' + h))) continue;
          }
          seen.add(u);
          out.push(u);
        }
      }
      return out;
    },

    packedImages(html) {
      const un = unpackPacker(html) || '';
      let arr = extractArray(un, 'newImgs');
      if (!arr.length) arr = extractArray(un, 'chapterImages');
      if (!arr.length) arr = extractArray(un, 'images');
      if (!arr.length) arr = extractArray(html, 'newImgs');
      return arr.map((u) => this.abs(u)).filter(Boolean);
    },

    qtcmsImages(html) {
      const m = /qTcms_S_m_murl_e\s*=\s*["']([^"']+)["']/.exec(html);
      if (!m) return [];
      const plain = bytesToUtf8(b64Bytes(m[1]));
      return plain
        .split('$qingtiandy$')
        .map((s) => this.abs(s.trim()))
        .filter(Boolean);
    },

    mhgImages(html) {
      const un = unpackPacker(html) || html;
      const at = un.indexOf('SMH.reader(');
      const at2 = un.indexOf('SMH.imgData(');
      const useReader = at >= 0 && (at2 < 0 || at < at2);
      const idx = useReader ? at : at2;
      if (idx < 0) return [];
      const brace = un.indexOf('{', idx);
      const body = balancedObject(un, brace);
      if (!body) return [];
      let data;
      try {
        data = JSON.parse(body);
      } catch (_) {
        return [];
      }
      const base = 'https://us.hamreus.com';
      const sl = data.sl || {};
      const qs = sl && sl.e !== undefined ? '?e=' + sl.e + '&m=' + encodeURIComponent(String(sl.m || '')) : '';
      if (Array.isArray(data.images) && data.images.length) {
        return data.images.map((p) => base + (String(p).startsWith('/') ? p : '/' + p) + qs);
      }
      if (Array.isArray(data.files) && data.files.length) {
        const dir = String(data.path || '');
        return data.files.map((f) => base + encodeURI(dir.replace(/\/*$/, '/') + f) + qs);
      }
      return [];
    },

    async imagesOf(html, doc) {
      const kind = this.pagesKind || 'html';
      if (kind === 'packed') return this.packedImages(html);
      if (kind === 'qtcms') return this.qtcmsImages(html);
      if (kind === 'mhg') return this.mhgImages(html);
      return this.htmlImages(doc);
    },

    async chapter(value, chapterId) {
      const id = String(value || '').trim();
      let cid = String(chapterId || '').trim();
      let detail = null;
      if (!cid || cid === '_') {
        detail = await this.detail(id);
        if (!detail.chapters || !detail.chapters.length) {
          throw Park.error('NOT_FOUND', '详情页没有章节: ' + id);
        }
        cid = detail.chapters[0].id;
      }
      const url = this.chapterUrlFor(cid);
      const {html, doc} = await this.page(url);
      const urls = await this.imagesOf(html, doc);
      if (!urls.length) throw Park.error('PARSE', '章节页没有解析到图片: ' + url);
      const pages = urls.map((u) => (this.referer ? {url: u, headers: {referer: url}} : {url: u}));
      return {pages};
    },
  })
);
})();
