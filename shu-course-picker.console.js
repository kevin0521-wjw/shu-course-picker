/* ============================================================
 *  上海大学选课助手 —— 控制台版（无需 Tampermonkey）
 *
 *  用法：
 *   1. 登录并打开选课页：
 *      https://jwxt.shu.edu.cn/jwglxt/xsxk/zzxkyzb_cxZzxkYzbIndex.html?gnmkdm=N253512&layout=default
 *   2. 按 F12 → Console，把本文件全部内容粘进去，回车
 *   3. 右上角出现面板，填目标课程 → 点「诊断」→ 点「开始」
 *
 *  注意：
 *   - 必须在 jwxt.shu.edu.cn 页面里跑（同源才能带会话）
 *   - 刷新页面后需要重新粘贴一次
 *   - 本文件由 build.js 自动生成，请改 .user.js 后重新构建
 * ============================================================ */

(function () {
  'use strict';

  if (!/^https?:\/\/jwxt\.shu\.edu\.cn/.test(location.href)) {
    console.error('[选课助手] 请在 jwxt.shu.edu.cn 的页面里运行这段代码');
    return;
  }
  if (window.__SHU_PICKER_CONSOLE__) {
    console.warn('[选课助手] 已经加载过，无需重复粘贴（如需重载请刷新页面）');
    return;
  }
  window.__SHU_PICKER_CONSOLE__ = true;
  console.log('%c[选课助手] 控制台版已加载', 'color:#1e3d8f;font-weight:bold;font-size:13px');
  console.log('%c若右上角没有出现面板，请翻到页面顶部（面板固定在右上）', 'color:#b45309');

(function () {
  'use strict';

  if (!/^https?:\/\/jwxt\.shu\.edu\.cn/.test(location.href)) return;

  // ==================================================================
  //  一、配置
  // ==================================================================

  const GNMKDM = 'N253512';            // 实测确认

  const CHECK_INTERVAL = 2500;         // 轮询间隔(ms)
  const JITTER = 800;                  // 随机抖动(ms)

  const LIST_PAGE_SIZE = 1000;         // 一次拉多少条（jspage）
  const PAGE_FALLBACK = true;          // 拉全失败时退化为每页 10 条
  const PAGE_STEP = 10;                // 实测 xkmcjzxskcs=10
  const MAX_PAGES = 40;

  const STOP_WHEN_ALL_DONE = true;
  const PLAY_SOUND = true;
  const NOTIFY = true;

  // 学期限定（留空 = 用页面隐藏域里的值）
  const FORCE_XKXNM = '';
  const FORCE_XKQM = '';

  // 若要额外查询其它开课类别，在这里补 {kklxdm, xkkz_id}
  // （实测 kklxdm=01 已包含本科必修 + 新生通识选修，通常不需要）
  const EXTRA_TABS = [];

  // 推断提交模板时用的常量。抓到真实提交请求后会自动被覆盖
  const SUBMIT_CONSTANTS = {
    rlkz: '0', cdrlkz: '0', rlzlkz: '0',
    sxbj: '0', xxkbj: '0', qz: '0', cxbj: '0', fxbj: '0',
    jcxx_id: '', xkxskcgskg: '0',
  };

  const DEFAULT_TARGETS = [
    '# 每行一个目标：课程号,课程名关键字',
    '# 例：RBK0400049,毛泽东诗词人生',
    '# 只按课程名：,高等数学',
  ].join('\n');

  // ==================================================================
  //  二、接口（实测路径）
  // ==================================================================
  const EP = {
    INDEX: '/jwglxt/xsxk/zzxkyzb_cxZzxkYzbIndex.html',
    LIST: '/jwglxt/xsxk/zzxkyzb_cxZzxkYzbPartDisplay.html',
    JXB: '/jwglxt/xsxk/zzxkyzbjk_cxJxbWithKchZzxkYzb.html',
    SUBMIT: '/jwglxt/xsxk/zzxkyzb_xkBcZyZzxkYzb.html',
  };

  // 提交端点在不同版本里带不带 jk 前缀都有，逐个试，命中的自动记住
  const SUBMIT_ALTS = [
    '/jwglxt/xsxk/zzxkyzb_xkBcZyZzxkYzb.html',
    '/jwglxt/xsxk/zzxkyzbjk_xkBcZyZzxkYzb.html',
  ];

  // ---- 列表请求的字段集（照抄 2026-12-01 真实请求）----
  // 值优先取页面隐藏域，取不到才用默认值
  const LIST_KEYS = [
    'rwlx', 'xklc', 'xkly', 'bklx_id', 'sfkkjyxdxnxq', 'kzkcgs',
    'xqh_id', 'jg_id', 'njdm_id_1', 'zyh_id_1', 'gnjkxdnj',
    'zyh_id', 'zyfx_id', 'njdm_id', 'bh_id', 'bjgkczxbbjwcx',
    'xbm', 'xslbdm', 'mzm', 'xz', 'ccdm', 'xsbj',
    'sfkknj', 'sfkkzy', 'kzybkxy', 'sfznkx', 'zdkxms', 'sfkxq',
    'bhbcyxkjxb', 'sfkcfx', 'kkbk', 'adzxk', 'kxqxsbj', 'kkbkdj', 'bklbkcj',
    'sfkgbcx', 'sfrxtgkcxd', 'xkkz_xh', 'tykczgxdcs',
    'xkxnm', 'xkxqm', 'kklxdm', 'bbhzxjxb', 'zxgbxkkg', 'xkkz_id',
    'rlkz', 'xkzgbj', 'kspage', 'jspage', 'jxbzb',
  ];

  const LIST_DEFAULTS = {
    rwlx: '1', xklc: '1', xkly: '1', bklx_id: '0', sfkkjyxdxnxq: '0', kzkcgs: '0',
    gnjkxdnj: '0', zyfx_id: 'wfx', bjgkczxbbjwcx: '0',
    xbm: '1', xslbdm: '01', mzm: '01', xz: '4', ccdm: '3', xsbj: '0',
    sfkknj: '1', sfkkzy: '1', kzybkxy: '0', sfznkx: '0', zdkxms: '0', sfkxq: '1',
    bhbcyxkjxb: '0', sfkcfx: '1', kkbk: '0', adzxk: '0', kxqxsbj: '0',
    kkbkdj: '0', bklbkcj: '0', sfkgbcx: '1', sfrxtgkcxd: '1',
    xkkz_xh: '', tykczgxdcs: '99', bbhzxjxb: '0', zxgbxkkg: '0',
    rlkz: '0', xkzgbj: '0', jxbzb: '',
  };

  // 展开教学班：比列表多这几项、少那几项（cxbj/fxbj 实测有，别漏）
  const JXB_EXTRA = { txbsfrl: '0', xkxskcgskg: '0', cdrlkz: '0', cxcykclxxskg: '0', rlzlkz: '0', jxbzcxskg: '0', dzm: '', cxbj: '0', fxbj: '0' };
  const JXB_DROP = ['sfkgbcx', 'sfrxtgkcxd', 'tykczgxdcs', 'njdm_id_1', 'zyh_id_1', 'bjgkczxbbjwcx', 'kspage', 'jspage', 'jxbzb', 'xkzgbj'];

  // ==================================================================
  //  三、抓包钩子（document-start 安装）
  // ==================================================================
  function capBucket() {
    try {
      if (window.top && window.top !== window.self && window.top.__SHU_CAP) return window.top.__SHU_CAP;
    } catch (e) {}
    if (!window.__SHU_CAP) window.__SHU_CAP = { reqs: [] };
    return window.__SHU_CAP;
  }

  function bodyToString(b) {
    try {
      if (b === undefined || b === null) return '';
      if (typeof b === 'string') return b;
      if (b instanceof URLSearchParams) return b.toString();
      if (typeof FormData !== 'undefined' && b instanceof FormData) {
        const a = []; b.forEach((v, k) => a.push(encodeURIComponent(k) + '=' + encodeURIComponent(v)));
        return a.join('&');
      }
      return String(b);
    } catch (e) { return ''; }
  }

  function capRecord(rec) {
    try {
      const url = String(rec.url || '');
      if (url.indexOf('jwglxt') < 0 && url.indexOf('xsxk') < 0) return;
      rec.body = bodyToString(rec.body);
      rec.t = Date.now();
      const bk = capBucket();
      bk.reqs.push(rec);
      if (bk.reqs.length > 300) bk.reqs.splice(0, bk.reqs.length - 300);
    } catch (e) {}
  }

  (function installHooks() {
    try {
      const XO = XMLHttpRequest.prototype.open;
      const XS = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function (m, u) {
        try { this.__shu_url = u; this.__shu_m = m; } catch (e) {}
        return XO.apply(this, arguments);
      };
      XMLHttpRequest.prototype.send = function (body) {
        try {
          if (this.__shu_url) {
            const rec = { kind: 'xhr', method: this.__shu_m, url: this.__shu_url, body: body, resp: '' };
            const self = this;
            self.addEventListener('load', function () {
              try { rec.resp = String(self.responseText || '').slice(0, 6000); } catch (e) {}
            });
            capRecord(rec);
          }
        } catch (e) {}
        return XS.apply(this, arguments);
      };
    } catch (e) {}

    try {
      const OF = window.fetch;
      if (OF) {
        window.fetch = function (input, init) {
          const p = OF.apply(this, arguments);
          try {
            const url = (typeof input === 'string') ? input : (input && input.url) || '';
            const rec = { kind: 'fetch', method: (init && init.method) || (input && input.method) || 'GET', url: url, body: (init && init.body) || '', resp: '' };
            p.then(function (res) {
              try { res.clone().text().then(function (t) { rec.resp = String(t || '').slice(0, 6000); }).catch(function () {}); } catch (e) {}
            }).catch(function () {});
            capRecord(rec);
          } catch (e) {}
          return p;
        };
      }
    } catch (e) {}
  })();

  // ==================================================================
  //  四、状态与工具
  // ==================================================================
  const $ = (sel, root) => (root || document).querySelector(sel);

  const S = {
    running: false, stop: false,
    attempts: 0, success: 0, fail: 0,
    timer: null,
    ctx: null,
    learned: null,
    kcmcStyle: 'dash',
    needReload: false,
    capHint: {},           // jxb_id -> jxbrl，按教学班缓存容量（同一课程各教学班不同）
    fullJxb: new Set(),    // 服务端回过「已满」的教学班，本轮不再试
    paramBad: false,       // 本轮提交参数被判非法
    paramBadTicks: 0,      // 连续几轮参数非法（用于自动止损）
    done: new Set(),
  };

  const store = {
    get(k, d) {
      try { if (typeof GM_getValue === 'function') { const v = GM_getValue(k); return v === undefined ? d : v; } } catch (e) {}
      try { const v = localStorage.getItem('shu_' + k); return v === null ? d : v; } catch (e) { return d; }
    },
    set(k, v) {
      try { if (typeof GM_setValue === 'function') return GM_setValue(k, v); } catch (e) {}
      try { localStorage.setItem('shu_' + k, v); } catch (e) {}
    },
  };

  const pad2 = n => String(n).padStart(2, '0');
  function nowStr() { const d = new Date(); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()); }

  function log(msg, color) {
    const box = $('#shu-log');
    if (!box) return;
    const line = document.createElement('div');
    line.textContent = '[' + nowStr() + '] ' + msg;
    if (color) line.style.color = color;
    box.appendChild(line);
    while (box.childNodes.length > 400) box.removeChild(box.firstChild);
    box.scrollTop = box.scrollHeight;
  }

  function beep() {
    if (!PLAY_SOUND) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination);
      o.type = 'sine'; o.frequency.value = 880; g.gain.value = 0.15;
      o.start(); o.stop(ctx.currentTime + 0.45);
      setTimeout(() => { try { ctx.close(); } catch (e) {} }, 900);
    } catch (e) {}
  }

  function notify(title, text) {
    if (!NOTIFY) return;
    try { if (typeof GM_notification === 'function') { GM_notification({ title: title, text: text, timeout: 10000 }); return; } } catch (e) {}
    try { if (window.Notification && Notification.permission === 'granted') new Notification(title, { body: text }); } catch (e) {}
  }

  function safeJSON(txt) {
    if (!txt) return null;
    const s = String(txt).trim();
    if (!s) return null;
    try { return JSON.parse(s); } catch (e) {}
    try {
      const a = s.indexOf('{'), b = s.lastIndexOf('}');
      const c = s.indexOf('['), d = s.lastIndexOf(']');
      if (c >= 0 && d > c && (a < 0 || c < a)) return JSON.parse(s.slice(c, d + 1));
      if (a >= 0 && b > a) return JSON.parse(s.slice(a, b + 1));
    } catch (e) {}
    return null;
  }

  const isOk = j => !!j && (j.flag === '1' || j.flag === 1);

  function qsToObj(str) {
    const o = {};
    String(str || '').split('&').forEach(p => {
      if (!p) return;
      const i = p.indexOf('=');
      const k = decodeURIComponent((i < 0 ? p : p.slice(0, i)).replace(/\+/g, ' '));
      const v = i < 0 ? '' : decodeURIComponent(p.slice(i + 1).replace(/\+/g, ' '));
      o[k] = v;
    });
    return o;
  }

  // 隐藏域里要收的键
  const PARAM_IDS = [
    'xkkz_id', 'xkkz_xh', 'rwlx', 'xkly', 'bklx_id', 'sfkxq', 'sfkcfx',
    'njdm_id', 'njdm_id_1', 'zyh_id', 'zyh_id_1', 'jg_id', 'jg_id_1',
    'bh_id', 'xqh_id', 'xbm', 'xslbdm', 'mzm', 'xz', 'ccdm', 'xsbj',
    'xkxnm', 'xkxqm', 'xklc', 'kklxdm', 'iskxk', 'kch_id', 'zyfx_id',
    'jxbzb', 'jxbzbkg', 'jxbzhkg', 'zh', 'xkxskcgskg',
    'firstKklxdm', 'firstKklxmc', 'firstXkkzId', 'firstNjdmId', 'firstZyhId',
    'csrftoken', 'gnmkdmKey', 'xkmcjzxskcs', 'isSlct', 'xkzgxf', 'zxfs', 'zkcs',
  ];

  // ==================================================================
  //  五、首页解析
  // ==================================================================
  async function loadIndex() {
    const url = EP.INDEX + '?doType=details&gnmkdm=' + GNMKDM + '&layout=default';
    const res = await fetch(url, {
      method: 'GET', credentials: 'include',
      referrer: location.origin + EP.INDEX, cache: 'no-store',
    });
    const html = await res.text();
    const ctx = parseIndex(html);
    if (!ctx.hiddenCount) {
      const plain = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (/统一身份认证|newsso|登录超时|请先登录/.test(html)) throw new Error('会话已失效，请重新登录教务系统');
      throw new Error('首页解析失败：' + (plain.slice(0, 110) || '空响应'));
    }
    ctx.loadedAt = Date.now();
    return ctx;
  }

  function parseIndex(html) {
    const norm = html.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');

    const hidden = {};
    let hiddenCount = 0;
    try {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      doc.querySelectorAll('input').forEach(el => {
        const type = (el.getAttribute('type') || 'text').toLowerCase();
        const id = (el.id || '').trim();
        const name = (el.name || '').trim();
        const key = id || name;
        if (!key) return;
        if (type !== 'hidden' && PARAM_IDS.indexOf(key) < 0 && PARAM_IDS.indexOf(name) < 0) return;
        const val = (el.value || '').trim();
        if (id) hidden[id] = val;
        if (name && name !== id) hidden[name] = val;
        if (val) hiddenCount++;
      });
    } catch (e) {}

    // 标签页：实测新版没有 queryCourse(...)，靠 first* 字段
    const tabs = [];
    if (hidden.firstXkkzId) {
      tabs.push({
        kklxdm: hidden.firstKklxdm || '01',
        kklxmc: hidden.firstKklxmc || '本科生课程',
        xkkz_id: hidden.firstXkkzId,
        njdm_id: hidden.firstNjdmId || hidden.njdm_id || '',
        zyh_id: hidden.firstZyhId || hidden.zyh_id || '',
      });
    }
    // 老版兜底
    if (!tabs.length) {
      const re = /queryCourse\s*\(([\s\S]{0,800}?)\)/g;
      let m;
      while ((m = re.exec(norm))) {
        const v = (m[1].match(/'[^']*'|"[^"]*"/g) || []).map(s => s.slice(1, -1).trim());
        if (v.length < 5 || !v[0]) continue;
        tabs.push({ kklxdm: v[0], xkkz_id: v[1], njdm_id: v[2], zyh_id: v[3], xkkz_xh: v[4] });
      }
    }
    if (!tabs.length && hidden.xkkz_id) {
      tabs.push({ kklxdm: hidden.kklxdm || '', xkkz_id: hidden.xkkz_id, njdm_id: hidden.njdm_id || '', zyh_id: hidden.zyh_id || '' });
    }
    EXTRA_TABS.forEach(t => { if (t && t.kklxdm && t.xkkz_id) tabs.push(t); });

    return { hidden, tabs, iskxk: hidden.iskxk || '', hiddenCount, html: norm };
  }

  function fallbackTab(ctx) {
    const h = (ctx && ctx.hidden) || {};
    return {
      kklxdm: h.firstKklxdm || h.kklxdm || '01',
      xkkz_id: h.firstXkkzId || h.xkkz_id || '',
      njdm_id: h.firstNjdmId || h.njdm_id || '',
      zyh_id: h.firstZyhId || h.zyh_id || '',
    };
  }

  // ==================================================================
  //  六、网络
  // ==================================================================
  async function post(path, body) {
    const url = location.origin + path + '?gnmkdm=' + GNMKDM;
    const form = new URLSearchParams();
    Object.keys(body || {}).forEach(k => {
      const v = body[k];
      if (v === undefined || v === null) return;
      form.append(k, String(v));
    });
    const res = await fetch(url, {
      method: 'POST', credentials: 'include',
      referrer: location.origin + EP.INDEX,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: form.toString(),
    });
    return res.text();
  }

  // ==================================================================
  //  七、参数组装
  // ==================================================================
  function pick(h, k, d) {
    const v = h[k];
    return (v !== undefined && v !== null && v !== '') ? v : (d !== undefined ? d : '');
  }

  function buildListBody(ctx, tab, page) {
    const h = (ctx && ctx.hidden) || {};
    const t = tab || fallbackTab(ctx);
    const b = {};

    LIST_KEYS.forEach(k => {
      let v;
      if (k === 'jg_id') v = pick(h, 'jg_id', pick(h, 'jg_id_1', LIST_DEFAULTS[k]));
      else if (k === 'xkkz_id') v = t.xkkz_id || pick(h, 'firstXkkzId', LIST_DEFAULTS[k] || '');
      else if (k === 'kklxdm') v = t.kklxdm || pick(h, 'firstKklxdm', '01');
      else if (k === 'kspage') v = String(page.ks);
      else if (k === 'jspage') v = String(page.js);
      else if (k === 'xkxnm') v = FORCE_XKXNM || pick(h, 'xkxnm', '');
      else if (k === 'xkxqm') v = FORCE_XKQM || pick(h, 'xkxqm', '');
      else v = pick(h, k, LIST_DEFAULTS[k]);
      b[k] = v;
    });
    return b;
  }

  function buildJxbBody(ctx, tab, course) {
    const b = buildListBody(ctx, tab, { ks: 1, js: PAGE_STEP });
    JXB_DROP.forEach(k => delete b[k]);
    Object.keys(JXB_EXTRA).forEach(k => { b[k] = JXB_EXTRA[k]; });
    b.kch_id = course.kch_id || '';
    return b;
  }

  // ==================================================================
  //  八、业务
  // ==================================================================
  async function fetchList(ctx, tab) {
    const body = buildListBody(ctx, tab, { ks: 1, js: LIST_PAGE_SIZE });
    const txt = await post(EP.LIST, body);
    const j = safeJSON(txt);

    if (!j) return { err: '返回非 JSON：' + String(txt).slice(0, 110).replace(/\s+/g, ' ') };
    if (!isOk(j)) return { err: j.msg || JSON.stringify(j).slice(0, 130), reload: /刷新|加密串/.test(j.msg || '') };

    let items = j.tmpList || j.list || [];
    if (!Array.isArray(items)) items = [];

    // 截断检测：请求 1000 条却正好只回来 10 条（= 实测的默认页大小 xkmcjzxskcs=10），
    // 这是「服务端不认 jspage、按自己的页大小截断」的特征，退化为每页 10 条逐页翻并去重合并。
    // 注意只在「正好等于 PAGE_STEP」时触发：少于 10 条说明该类别本来就没那么多课，
    // 再用 ≤ 判断会导致每轮多打一次无意义的翻页请求（实测过）。
    const suspicious = items.length === PAGE_STEP && LIST_PAGE_SIZE > PAGE_STEP;
    if (PAGE_FALLBACK && suspicious) {
      const acc = items.slice();
      const seen = {};
      acc.forEach(it => { if (it && it.jxb_id) seen[it.jxb_id] = 1; });
      let anyOk = false;
      for (let n = 0; n < MAX_PAGES; n++) {
        const b2 = buildListBody(ctx, tab, { ks: n * PAGE_STEP + 1, js: (n + 1) * PAGE_STEP });
        const j2 = safeJSON(await post(EP.LIST, b2));
        if (!isOk(j2)) break;
        const l2 = j2.tmpList || j2.list || [];
        if (!Array.isArray(l2) || !l2.length) break;
        anyOk = true;
        l2.forEach(it => {
          const id = it && it.jxb_id;
          if (id && seen[id]) return;
          if (id) seen[id] = 1;
          acc.push(it);
        });
        if (l2.length < PAGE_STEP) break;
      }
      if (anyOk || acc.length) items = acc;
    }
    return { items: items };
  }

  async function expandJxb(ctx, tab, course) {
    const body = buildJxbBody(ctx, tab, course);
    const txt = await post(EP.JXB, body);
    const j = safeJSON(txt);

    if (!j) return { err: '返回非 JSON：' + String(txt).slice(0, 110).replace(/\s+/g, ' ') };
    let arr = null;
    if (Array.isArray(j)) arr = j;
    else if (Array.isArray(j.tmpList)) arr = j.tmpList;
    else if (j.do_jxb_id) arr = [j];

    if (!arr) return { err: (j && j.msg) || JSON.stringify(j).slice(0, 140) };
    if (!arr.length) return { err: '教学班列表为空' };
    return { items: arr };
  }

  // 教学班余量（负数/未知一律当 0）
  function jxbRoom(it) {
    const cap = parseInt(it.jxbrl, 10), cur = parseInt(it.yxzrs, 10);
    if (isNaN(cap) || isNaN(cur)) return 0;
    return cap - cur;
  }

  // 从教学班列表里挑出「还能进」的，余量大的排前面
  // 容量未知的排在后面（值得试，但不如确定有余量的优先）
  function pickJxbToTry(items) {
    const alive = items.filter(it => {
      const jid = String(it.jxb_id || '');
      if (jid && S.fullJxb.has(jid)) return false;
      const cap = parseInt(it.jxbrl, 10), cur = parseInt(it.yxzrs, 10);
      if (isNaN(cap) || isNaN(cur)) return true;
      return cur < cap;
    });
    alive.sort((a, b) => jxbRoom(b) - jxbRoom(a));
    return alive;
  }

  // kcmc 的格式各版本不一致：课程号可能用 kch_id(哈希) 也可能用 kch(人读码)，
  // 学分后缀时有时无。按 style 分别拼，不同候选换风格，覆盖面更广。
  //   dash  : (kch_id)课程名 - 2.0 学分   ← 公开协议文档里实测到的格式
  //   plain : (kch)课程名                 ← 老版本 / 只做存在性校验的版本
  function buildKcmc(c, style) {
    style = style || S.kcmcStyle || 'dash';
    const xfRaw = (c.xf !== undefined && c.xf !== null && String(c.xf).trim() !== '')
      ? String(c.xf).trim() : String(c.jxbxf || '');
    const code = (style === 'plain')
      ? String(c.kch || c.kch_id || '')
      : String(c.kch_id || c.kch || '');
    let s = '(' + code + ')' + String(c.kcmc || '');
    if (style !== 'plain' && xfRaw !== '') s += ' - ' + xfRaw + ' 学分';
    return s;
  }

  // 提交参数做三套候选，逐个试。核心思路：
  // 实测「展开教学班」的 49 个字段与真实抓包 100% 一致，所以它最接近页面自己会发的东西，
  // 作为首选模板；抓包学到的真实提交模板排第二；最小必需集排最后（部分版本后端不做二次校验）。
  function buildSubmitCandidates(ctx, tab, course, doJxbId) {
    const kcmc = buildKcmc(course);
    const kcmcPlain = buildKcmc(course, 'plain');
    const kchId = course.kch_id || '';
    const out = [];

    // A. 展开教学班的字段集 + 提交专用字段
    const a = buildJxbBody(ctx, tab, course);
    a.jxb_ids = doJxbId;
    a.kch_id = kchId;
    a.kcmc = kcmc;
    ['sxbj', 'xxkbj', 'qz', 'jcxx_id'].forEach(k => {
      if (a[k] === undefined) a[k] = (SUBMIT_CONSTANTS[k] !== undefined ? SUBMIT_CONSTANTS[k] : '');
    });
    out.push({ name: '展开字段集', body: a });

    // B. 抓包学到的真实提交模板
    if (S.learned && S.learned.submit && S.learned.submit.params) {
      const b = Object.assign({}, S.learned.submit.params);
      b.jxb_ids = doJxbId;
      b.kch_id = kchId;
      b.kcmc = kcmc;
      out.push({ name: '抓包模板', body: b });
    }

    // C. 最小必需集（kcmc 换 plain 风格，多覆盖一种校验口径）
    out.push({
      name: '最小必需集',
      body: {
        jxb_ids: doJxbId, kch_id: kchId, kcmc: kcmcPlain,
        xkkz_id: tab.xkkz_id || '', kklxdm: tab.kklxdm || '',
        njdm_id: ctx.hidden.njdm_id || '', zyh_id: ctx.hidden.zyh_id || '',
        xkxnm: ctx.hidden.xkxnm || '', xkxqm: ctx.hidden.xkxqm || '',
        rwlx: LIST_DEFAULTS.rwlx, rlkz: '0', cdrlkz: '0', rlzlkz: '0',
        sxbj: '0', xxkbj: '0', qz: '0', cxbj: '0', xklc: '1', jcxx_id: '',
      },
    });

    return out;
  }

  async function submitCourse(ctx, tab, course, doJxbId) {
    const cands = buildSubmitCandidates(ctx, tab, course, doJxbId);
    const eps = [EP.SUBMIT].concat(SUBMIT_ALTS.filter(p => p !== EP.SUBMIT));
    const trace = [];
    let lastMsg = '';

    for (let i = 0; i < eps.length; i++) {
      const ep = eps[i];
      const epName = ep.split('/').pop().replace('.html', '');
      for (let k = 0; k < cands.length; k++) {
        const cd = cands[k];
        const txt = await post(ep, cd.body);
        const j = safeJSON(txt);
        const tag = epName + ' / ' + cd.name;

        if (!j) {
          // 端点可能不对（404/空响应），换下一个端点
          trace.push(tag + ' → 非 JSON：' + String(txt || '').slice(0, 80).replace(/\s+/g, ' '));
          lastMsg = '返回非 JSON';
          continue;
        }
        if (isOk(j)) {
          EP.SUBMIT = ep;                       // 记住能用的端点
          return { ok: true, msg: j.msg || '成功', trace: trace };
        }

        const msg = j.msg || JSON.stringify(j).slice(0, 170);
        lastMsg = msg;
        trace.push(tag + ' → ' + msg);

        // 「已满 / 上限 / 冲突」是业务拒绝，换参数也没用 → 立即返回
        if (/已满|上限|超过|冲突|重复|门数|学分|已选/.test(msg) && !/非法|校验/.test(msg)) {
          return { ok: false, msg: msg, trace: trace, reload: false };
        }
      }
    }
    return {
      ok: false, msg: lastMsg || '全部候选组合均失败', trace: trace,
      reload: /刷新网页/.test(lastMsg),
      paramBad: /非法操作|校验/.test(lastMsg),
    };
  }

  // ---- 目标 ----
  function parseTargets() {
    const el = $('#shu-targets');
    const raw = el ? el.value : '';
    const out = [];
    raw.split('\n').forEach(line => {
      line = line.trim();
      if (!line || line.charAt(0) === '#') return;
      const parts = line.split(/[,，|\t]+/).map(s => s.trim()).filter(s => s !== '');
      if (!parts.length) return;
      let course = '', name = '';
      if (/^[A-Za-z0-9]{4,}$/.test(parts[0]) && /\d/.test(parts[0])) { course = parts[0]; name = parts.slice(1).join(' '); }
      else { name = parts.join(' '); }
      if (!course && !name) return;
      out.push({ course: course, name: name });
    });
    return out;
  }

  // 实测课程同时有 kch(如 RBK0400049) 和 kch_id(32位哈希)，两种都认
  function matchTarget(c, targets) {
    return targets.some(t => {
      if (!t.course) return !!t.name && String(c.kcmc || '').indexOf(t.name) >= 0;
      const codeOk = String(c.kch || '') === t.course || String(c.kch_id || '') === t.course;
      const nameOk = !t.name || String(c.kcmc || '').indexOf(t.name) >= 0;
      return codeOk && nameOk;
    });
  }

  // ---- 单次轮询 ----
  async function oneTick() {
    if (S.stop) return;
    S.attempts++;
    S.paramBad = false;

    try {
      if (!S.ctx || S.needReload) {
        S.ctx = await loadIndex();
        S.needReload = false;
        refreshCtxLine();
      }
    } catch (e) {
      log('❌ 读取选课首页失败：' + e.message, 'red');
      return;
    }

    const targets = parseTargets();
    if (!targets.length) {
      log('⚠️ 还没填目标课程，请在面板里按「课程号,课程名」填写', '#e6a23c');
      return;
    }

    const tabs = S.ctx.tabs.length ? S.ctx.tabs : [fallbackTab(S.ctx)];
    let totalLoaded = 0, matched = 0, fullCnt = 0;

    for (const tab of tabs) {
      if (S.stop) return;

      const r = await fetchList(S.ctx, tab);
      if (r.err) {
        log('列表查询失败 [' + (tab.kklxdm || '?') + ']：' + r.err, 'red');
        if (r.reload) S.needReload = true;
        continue;
      }
      totalLoaded += r.items.length;

      const hits = r.items.filter(c => matchTarget(c, targets));
      if (!hits.length) continue;

      // ---- 按课程分组：同一门课的多个教学班只展开一次 ----
      // （实测列表里同一 kch_id 会有多个教学班行，逐行处理会把提交请求打多遍）
      const groups = [], byKey = {};
      hits.forEach(c => {
        const gk = String(c.kch_id || c.kch || c.kcmc || '');
        if (!byKey[gk]) { byKey[gk] = { key: gk, first: c, rows: [] }; groups.push(byKey[gk]); }
        byKey[gk].rows.push(c);
      });

      for (const g of groups) {
        if (S.stop) return;
        matched++;
        const doneKey = g.key + '|' + (tab.kklxdm || '');
        if (S.done.has(doneKey)) continue;

        // 省请求：这门课在列表里能看到的每个教学班都已满 → 不展开
        const knownFull = g.rows.every(c => {
          const jid = String(c.jxb_id || '');
          if (jid && S.fullJxb.has(jid)) return true;
          const cap = S.capHint[jid] || 0;
          const cur = parseInt(c.yxzrs, 10);
          return cap > 0 && !isNaN(cur) && cur >= cap;
        });
        if (knownFull) { fullCnt++; continue; }

        // 列表里没有 jxbrl，容量只能从「展开教学班」拿（一次拿到该课全部教学班）
        const ex = await expandJxb(S.ctx, tab, g.first);
        if (ex.err) { log('⚠️ 展开教学班失败：' + g.first.kcmc + ' → ' + ex.err, 'red'); continue; }

        // 容量按教学班缓存（同一门课各教学班容量不同，不能按 kch_id 存）
        ex.items.forEach(it => {
          const cap = parseInt(it.jxbrl, 10);
          if (!isNaN(cap)) S.capHint[String(it.jxb_id || '')] = cap;
        });

        const pool = pickJxbToTry(ex.items);
        if (!pool.length) {
          fullCnt++;
          const it0 = ex.items[0];
          log('⏳ ' + g.first.kcmc + ' 教学班全满（' + it0.yxzrs + '/' + it0.jxbrl + '），继续盯', '#e6a23c');
          continue;
        }

        // 同一轮内最多试 3 个教学班，避免对服务端连打
        let tried = 0;
        for (const it of pool) {
          if (S.stop || tried >= 3) break;
          tried++;
          const doJxbId = it.do_jxb_id || it.jxb_id;
          const cap = parseInt(it.jxbrl, 10), cur = parseInt(it.yxzrs, 10);
          const roomTxt = (isNaN(cap) || isNaN(cur)) ? '余量未知' : (cur + '/' + cap);
          const teacher = it.jsxx ? String(it.jsxx).split('/').slice(1).join(' ') : '';
          log('🎯 有余量：' + g.first.kcmc + '（' + roomTxt + '）' + (teacher ? ' ' + teacher : '') + '，抢！', 'green');

          const res = await submitCourse(S.ctx, tab, g.first, doJxbId);
          if (res.ok) {
            S.success++;
            S.paramBadTicks = 0;
            S.done.add(doneKey);
            log('✅ 选课成功：' + g.first.kcmc, 'green');
            beep();
            notify('选课成功', g.first.kcmc + ' 已选上！');
            break;
          }

          S.fail++;
          log('❌ 选课失败：' + g.first.kcmc + (it.jxbmc ? '（' + it.jxbmc + '）' : '') + ' → ' + res.msg, 'red');
          // 服务端说满了 → 这个教学班别再试，换下一个
          if (/已满|上限|超过/.test(res.msg)) S.fullJxb.add(String(it.jxb_id || ''));
          if (res.trace && res.trace.length > 1) {
            log('   ↳ 试过的组合：', '#e6a23c');
            res.trace.forEach(t => log('      · ' + t, '#8a8a8a'));
          }
          if (/非法操作|校验|刷新/.test(res.msg)) {
            log('   ↳ 参数校验没过：去手动选一门课（选完可退），再点「抓包学习」照抄真实参数', '#e6a23c');
          }
          if (res.reload) S.needReload = true;
          // 参数被判非法 → 换教学班、换课程都没用（错的是参数本身），立即跳出
          if (res.paramBad) { S.paramBad = true; break; }
        }

        if (S.paramBad) {
          S.paramBadTicks++;
          log('🛑 提交参数被服务端判为非法，本轮不再尝试其它课程', 'red');
          if (S.paramBadTicks >= 3) {
            log('🛑 连续 3 轮被判非法 → 已自动停止。请手动选一门课（选完可退）再点「抓包学习」', 'red');
            stop();
          }
          return;
        }
      }
    }

    if (matched === 0) {
      if (totalLoaded === 0) log('列表 0 门课：可能不在选课时间（iskxk=' + (S.ctx.iskxk || '空') + '）或参数不对，点「诊断」', '#e6a23c');
      else log('未匹配到目标（共 ' + totalLoaded + ' 门课）', '#999');
    } else if (fullCnt === matched) {
      log('目标都满了，继续盯（共 ' + totalLoaded + ' 门）', '#e6a23c');
    }

    if (STOP_WHEN_ALL_DONE && S.done.size > 0) {
      const tg = parseTargets();
      const all = tg.length > 0 && tg.every(t => t.course && Array.from(S.done).length >= tg.length);
      if (all) { log('🎉 全部目标已选上，自动停止', 'green'); stop(); }
    }
  }

  function loop() {
    if (!S.running) return;
    oneTick().catch(e => log('轮询异常：' + (e && e.message), 'red')).finally(() => {
      if (!S.running) return;
      S.timer = setTimeout(loop, CHECK_INTERVAL + Math.floor(Math.random() * JITTER));
    });
  }

  function start() {
    if (S.running) return;
    if (!parseTargets().length) { log('⚠️ 目标课程为空', '#e6a23c'); return; }
    S.running = true; S.stop = false;
    const btn = $('#shu-start');
    if (btn) { btn.textContent = '停止'; btn.style.background = '#c0392b'; }
    setStatus('运行中', '#27ae60');
    log('▶ 开始轮询（' + (CHECK_INTERVAL / 1000).toFixed(1) + 's）' + (S.learned && S.learned.submit ? '，提交参数来自抓包' : '，提交参数为推断值'));
    loop();
  }

  function stop() {
    S.running = false; S.stop = true;
    if (S.timer) clearTimeout(S.timer);
    S.timer = null;
    const btn = $('#shu-start');
    if (btn) { btn.textContent = '开始'; btn.style.background = '#1e3d8f'; }
    setStatus('已停止', '#c0392b');
    log('⏹ 已停止');
  }

  function toggle() { if (S.running) stop(); else start(); }

  function setStatus(t, c) { const el = $('#shu-status'); if (el) { el.textContent = t; el.style.color = c; } }

  function schedule() {
    const el = $('#shu-time');
    const v = (el ? el.value : '').trim();
    if (!/^\d{1,2}:\d{2}(:\d{2})?$/.test(v)) { log('时间格式 HH:MM:SS', 'red'); return; }
    const full = v.split(':').length === 2 ? v + ':00' : v;
    const p = full.split(':').map(n => parseInt(n, 10));
    const tgt = p[0] * 3600 + p[1] * 60 + p[2];
    log('⏰ 已设置定时开抢：' + full);
    const check = () => {
      if (!S.running) {
        const d = new Date();
        if (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() >= tgt) { start(); return; }
      }
      setTimeout(check, 300);
    };
    check();
  }

  function refreshCtxLine() {
    const el = $('#shu-ctx');
    if (!el) return;
    const parts = [];
    if (S.ctx) {
      parts.push('类别 ' + (S.ctx.tabs.map(t => t.kklxdm).join('/') || '无'));
      parts.push('iskxk=' + (S.ctx.iskxk || '空'));
      if (S.ctx.hidden.xkxnm) parts.push(S.ctx.hidden.xkxnm + '-' + S.ctx.hidden.xkxqm);
    }
    parts.push('抓包 ' + (capBucket().reqs || []).length);
    parts.push(S.learned && S.learned.submit ? '提交模板✔' : '提交模板✘');
    el.textContent = parts.join(' · ');
  }

  // ==================================================================
  //  九、抓包学习
  // ==================================================================
  function analyzeCapture() {
    const reqs = (capBucket().reqs || []);
    const found = { list: null, jxb: null, submit: null, scanned: reqs.length };
    const pickPath = u => {
      try { const o = new URL(u, location.origin); return { path: o.pathname, gnmkdm: qsToObj(o.search.replace(/^\?/, '')).gnmkdm || GNMKDM }; }
      catch (e) { return { path: String(u || '').split('?')[0], gnmkdm: GNMKDM }; }
    };

    for (let i = reqs.length - 1; i >= 0; i--) {
      const r = reqs[i];
      const u = String(r.url || '');
      const body = r.body || '';
      if (!body) continue;

      if (!found.submit && (u.indexOf('xBcZyZzxkYzb') >= 0 || body.indexOf('jxb_ids=') >= 0)) {
        const o = pickPath(u);
        found.submit = { path: o.path, params: qsToObj(body), gnmkdm: o.gnmkdm };
        continue;
      }
      if (!found.jxb && (u.indexOf('cxJxbWithKch') >= 0 || (body.indexOf('kch_id=') >= 0 && body.indexOf('jxb_ids=') < 0 && body.indexOf('jxb_id=') < 0))) {
        const o = pickPath(u);
        found.jxb = { path: o.path, params: qsToObj(body), gnmkdm: o.gnmkdm };
        continue;
      }
      if (!found.list && (u.indexOf('PartDisplay') >= 0 || (body.indexOf('kspage=') >= 0 && body.indexOf('kklxdm=') >= 0))) {
        const o = pickPath(u);
        found.list = { path: o.path, params: qsToObj(body), gnmkdm: o.gnmkdm };
      }
    }
    return found;
  }

  function learnFromCapture(verbose) {
    const f = analyzeCapture();
    const got = [];
    if (f.list) { EP.LIST = f.list.path; got.push('列表'); }
    if (f.jxb) { EP.JXB = f.jxb.path; got.push('展开教学班'); }
    if (f.submit) {
      EP.SUBMIT = f.submit.path;
      got.push('提交');
      const kc = f.submit.params.kcmc || '';
      S.kcmcStyle = / - /.test(kc) ? 'dash' : 'plain';
      if (verbose) log('学到 kcmc 样本：' + kc, '#1e3d8f');
    }

    // 只在抓到新的时候更新对应项，避免互相覆盖
    const prev = S.learned || {};
    S.learned = {
      list: f.list || prev.list || null,
      jxb: f.jxb || prev.jxb || null,
      submit: f.submit || prev.submit || null,
    };
    try {
      store.set('learned2', JSON.stringify(S.learned));
      store.set('kcmcStyle', S.kcmcStyle);
    } catch (e) {}

    if (!got.length) {
      if (verbose) log('✘ 没抓到新请求。请先手动「查询 → 展开教学班 → 真正选一门课」', '#e6a23c');
      return false;
    }
    if (verbose) {
      got.forEach(g => log('✔ 学到 ' + g, '#27ae60'));
      if (!S.learned.submit) log('⚠️ 还差「提交」模板 —— 手动选一门课再学一次', '#e6a23c');
    }
    return true;
  }

  function restoreLearned() {
    try {
      const raw = store.get('learned2', '');
      if (!raw) return;
      const f = JSON.parse(raw);
      S.learned = f;
      S.kcmcStyle = store.get('kcmcStyle', 'dash') || 'dash';
      if (f.list && f.list.path) EP.LIST = f.list.path;
      if (f.jxb && f.jxb.path) EP.JXB = f.jxb.path;
      if (f.submit && f.submit.path) EP.SUBMIT = f.submit.path;
    } catch (e) {}
  }

  // ==================================================================
  //  十、诊断
  // ==================================================================
  async function diagnose() {
    const btn = $('#shu-diag');
    if (btn) { btn.disabled = true; btn.textContent = '诊断中…'; }
    log('—— 诊断 ——');
    const report = { time: new Date().toString(), href: location.href };

    try {
      const ctx = await loadIndex();
      S.ctx = ctx; S.needReload = false;
      refreshCtxLine();

      report.index = {
        hiddenCount: ctx.hiddenCount, iskxk: ctx.iskxk,
        xkxnm: ctx.hidden.xkxnm, xkxqm: ctx.hidden.xkxqm,
        firstKklxdm: ctx.hidden.firstKklxdm, firstXkkzId: ctx.hidden.firstXkkzId,
        tabCount: ctx.tabs.length,
      };
      log('✔ 首页：隐藏域 ' + ctx.hiddenCount + ' 项，iskxk=' + (ctx.iskxk || '空') + '，学期 ' + ctx.hidden.xkxnm + '-' + ctx.hidden.xkxqm);

      const tab = ctx.tabs[0] || fallbackTab(ctx);
      const r = await fetchList(ctx, tab);
      report.list = { tab: tab.kklxdm, err: r.err || null, count: r.items ? r.items.length : 0 };
      if (r.items && r.items.length) {
        report.list.fields = Object.keys(r.items[0]);
        report.list.hasJxbrl = report.list.fields.indexOf('jxbrl') >= 0;
        report.list.sample = r.items[0];
        log('✔ 列表 [' + tab.kklxdm + ']：' + r.items.length + ' 门课（jxbrl ' + (report.list.hasJxbrl ? '有' : '无，正常') + '）');
      } else {
        log('✘ 列表 [' + tab.kklxdm + ']：' + (r.err || '0 门课'), 'red');
      }

      if (r.items && r.items.length) {
        const c = r.items[0];
        const ex = await expandJxb(ctx, tab, c);
        if (ex.err) log('✘ 展开教学班失败：' + ex.err, 'red');
        else {
          const it = ex.items[0];
          report.expand = { count: ex.items.length, fields: Object.keys(it), jxbrl: it.jxbrl, yxzrs: it.yxzrs, sameId: String(it.do_jxb_id) === String(it.jxb_id) };
          log('✔ 展开「' + c.kcmc + '」：' + ex.items.length + ' 个教学班，容量 ' + it.jxbrl + '，已选 ' + it.yxzrs, '#27ae60');
        }
      }

      report.capture = { total: (capBucket().reqs || []).length, learnedSubmit: !!(S.learned && S.learned.submit) };
      log('抓包 ' + report.capture.total + ' 条，提交模板 ' + (report.capture.learnedSubmit ? '已学到 ✔' : '未学到 ✘'), report.capture.learnedSubmit ? '#27ae60' : '#e6a23c');
    } catch (e) {
      report.error = e.message;
      log('✘ 诊断失败：' + e.message, 'red');
    }

    window.__SHU_DIAG = report;
    try { await navigator.clipboard.writeText(JSON.stringify(report, null, 2)); log('📋 已复制到剪贴板', '#1e3d8f'); } catch (e) {}
    console.log('[SHU诊断]', report);
    if (btn) { btn.disabled = false; btn.textContent = '诊断'; }
    log('—— 诊断结束 ——');
  }

  // ==================================================================
  //  十一、UI
  // ==================================================================
  function buildUI() {
    if ($('#shu-helper-panel')) return;

    const panel = document.createElement('div');
    panel.id = 'shu-helper-panel';
    panel.innerHTML = `
      <style>
        #shu-helper-panel{position:fixed;right:16px;top:70px;z-index:2147483647;width:340px;
          background:#fff;border:1px solid #d8dde6;border-radius:10px;
          box-shadow:0 8px 28px rgba(15,35,80,.22);
          font:13px/1.55 -apple-system,"Microsoft YaHei",system-ui,sans-serif;color:#26303d;}
        #shu-helper-panel .hd{background:linear-gradient(135deg,#1e3d8f,#2d5bc4);color:#fff;
          padding:9px 12px;border-radius:10px 10px 0 0;font-weight:600;cursor:move;user-select:none;}
        #shu-helper-panel .hd .ver{float:right;font-weight:400;font-size:11px;opacity:.85;}
        #shu-helper-panel .bd{padding:10px 12px 12px;}
        #shu-helper-panel .row{margin:7px 0;}
        #shu-helper-panel .lbl{color:#6b7684;font-size:12px;margin-bottom:3px;display:block;}
        #shu-helper-panel button{border:0;border-radius:6px;padding:6px 12px;cursor:pointer;
          font-size:13px;background:#eef1f6;color:#333;transition:.15s;}
        #shu-helper-panel button:hover{filter:brightness(.96);}
        #shu-helper-panel button:disabled{opacity:.55;cursor:default;}
        #shu-start{background:#1e3d8f;color:#fff;min-width:66px;}
        #shu-learn{background:#fff4e6;color:#b45309;font-weight:600;}
        #shu-diag{background:#f0f4ff;color:#1e3d8f;}
        #shu-helper-panel input,#shu-helper-panel textarea{
          width:100%;box-sizing:border-box;padding:5px 7px;border:1px solid #cfd6e0;
          border-radius:6px;font:12px/1.5 "Consolas","Microsoft YaHei",monospace;color:#26303d;}
        #shu-targets{height:70px;resize:vertical;}
        #shu-log{height:170px;overflow:auto;background:#f8f9fb;border:1px solid #e6eaf0;
          border-radius:6px;padding:6px 7px;margin-top:8px;font-size:11.5px;
          font-family:"Consolas","Microsoft YaHei",monospace;line-height:1.5;}
        #shu-ctx{font-size:11px;color:#7a8494;margin-top:4px;word-break:break-all;}
        .shu-stats{display:flex;gap:10px;font-size:12px;color:#4a5568;}
        .shu-stats b{color:#1e3d8f;}
        #shu-mini{float:right;cursor:pointer;font-weight:400;margin-right:8px;font-size:11px;opacity:.85;}
        #shu-tip{font-size:11px;color:#b45309;background:#fffaf0;border:1px solid #fde3b0;
          border-radius:6px;padding:5px 7px;margin-top:6px;line-height:1.5;}
      </style>
      <div class="hd">🎓 SHU 选课助手<span class="ver">v2.4.0 · 正方 v9</span><span id="shu-mini">收起</span></div>
      <div class="bd" id="shu-body">
        <div class="row"><span class="lbl">状态</span><span id="shu-status" style="font-weight:600;color:#c0392b">未运行</span></div>
        <div class="row shu-stats">尝试 <b id="shu-attempts">0</b> · 成功 <b id="shu-success">0</b> · 失败 <b id="shu-fail">0</b></div>
        <div class="row">
          <button id="shu-start">开始</button>
          <input id="shu-time" placeholder="HH:MM:SS" style="width:100px;display:inline-block;margin-left:6px" />
          <button id="shu-schedule" style="margin-left:4px">定时</button>
        </div>
        <div class="row">
          <span class="lbl">目标课程（每行一个：课程号,课程名关键字）</span>
          <textarea id="shu-targets" spellcheck="false"></textarea>
        </div>
        <div class="row">
          <button id="shu-learn">抓包学习</button>
          <button id="shu-diag" style="margin-left:4px">诊断</button>
          <button id="shu-reload" style="margin-left:4px">刷新参数</button>
          <button id="shu-clear" style="margin-left:4px">清日志</button>
        </div>
        <div id="shu-tip">首次使用务必点「抓包学习」：先手动选一门课（选完可退），让脚本学到真实提交参数。</div>
        <div id="shu-ctx">上下文未加载</div>
        <div id="shu-log"></div>
      </div>`;
    document.body.appendChild(panel);

    $('#shu-targets').value = store.get('targets', '') || DEFAULT_TARGETS;

    $('#shu-start').addEventListener('click', toggle);
    $('#shu-schedule').addEventListener('click', schedule);
    $('#shu-clear').addEventListener('click', () => { $('#shu-log').innerHTML = ''; });
    $('#shu-diag').addEventListener('click', diagnose);

    $('#shu-learn').addEventListener('click', () => {
      log('—— 抓包学习 ——');
      if (learnFromCapture(true)) refreshCtxLine();
      const tip = $('#shu-tip');
      if (tip && S.learned && S.learned.submit) {
        tip.textContent = '✔ 已学到真实提交参数（接口路径 + 全部字段 + kcmc 格式）。可以直接开始。';
      }
    });

    $('#shu-reload').addEventListener('click', async () => {
      S.needReload = true;
      log('↻ 刷新参数…');
      try { S.ctx = await loadIndex(); S.needReload = false; refreshCtxLine(); log('✔ 已刷新'); }
      catch (e) { log('✘ ' + e.message, 'red'); }
    });

    let saveTimer = null;
    $('#shu-targets').addEventListener('input', () => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => store.set('targets', $('#shu-targets').value), 500);
    });

    let collapsed = false;
    $('#shu-mini').addEventListener('click', () => {
      collapsed = !collapsed;
      $('#shu-body').style.display = collapsed ? 'none' : 'block';
      $('#shu-mini').textContent = collapsed ? '展开' : '收起';
    });

    setInterval(() => {
      const a = $('#shu-attempts'), s = $('#shu-success'), f = $('#shu-fail');
      if (a) a.textContent = S.attempts;
      if (s) s.textContent = S.success;
      if (f) f.textContent = S.fail;
    }, 500);
    setInterval(refreshCtxLine, 1500);

    const hd = $('.hd', panel);
    let dragging = false, ox = 0, oy = 0;
    hd.addEventListener('mousedown', e => {
      if (e.target.id === 'shu-mini') return;
      dragging = true;
      ox = e.clientX - panel.offsetLeft;
      oy = e.clientY - panel.offsetTop;
    });
    document.addEventListener('mousemove', e => {
      if (!dragging) return;
      panel.style.left = (e.clientX - ox) + 'px';
      panel.style.top = (e.clientY - oy) + 'px';
      panel.style.right = 'auto';
    });
    document.addEventListener('mouseup', () => { dragging = false; });
  }

  function pickFrame() {
    try {
      if (window.top === window.self) return true;
      const topHref = window.top.location.href;
      return topHref.indexOf('jwxt.shu.edu.cn') < 0;
    } catch (e) { return true; }
  }

  // ==================================================================
  //  十二、入口
  // ==================================================================
  function main() {
    if (!pickFrame()) return;
    buildUI();
    restoreLearned();

    log('v2.4.0 已加载（按 2026-12-01 真实抓包对齐）');
    if (!(S.learned && S.learned.submit)) {
      log('⚠️ 还没有提交模板：请手动选一门课（可退），再点「抓包学习」', '#e6a23c');
    }

    loadIndex().then(ctx => {
      S.ctx = ctx;
      refreshCtxLine();
      log('✔ 参数已读取：' + ctx.tabs.length + ' 个类别，iskxk=' + (ctx.iskxk || '空') + '，学期 ' + ctx.hidden.xkxnm + '-' + ctx.hidden.xkxqm);
      if (ctx.iskxk && ctx.iskxk !== '1') log('⚠️ iskxk=' + ctx.iskxk + '，可能不在选课时间内', '#e6a23c');
    }).catch(e => log('✘ 读取失败：' + e.message, 'red'));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', main);
  } else {
    main();
  }
})();

})();
