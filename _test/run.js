// 离线端到端测试台：jsdom + 真实抓包回放，直接执行 SHU选课助手-v2.user.js 本体
// 不做任何桩替换脚本内部逻辑 —— 跑的就是要交付的那份文件。
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { JSDOM } = require('jsdom');
const F = require('./fixtures');

const SCRIPT_PATH = process.env.SCP_SCRIPT ? path.resolve(process.env.SCP_SCRIPT) : path.resolve(__dirname, '..', 'SHU选课助手-v2.user.js');
const SRC = fs.readFileSync(SCRIPT_PATH, 'utf8');
const ORIGIN = 'https://jwxt.shu.edu.cn';
const URL_INDEX = ORIGIN + '/jwglxt/xsxk/zzxkyzb_cxZzxkYzbIndex.html?gnmkdm=N253512&layout=default';

const sleep = ms => new Promise(r => setTimeout(r, ms));
let PASS = 0, FAIL = 0;
const fails = [];
function check(name, cond, extra) {
  if (cond) { PASS++; console.log('  ✔ ' + name); }
  else { FAIL++; fails.push(name + (extra ? ' :: ' + extra : '')); console.log('  ✘ ' + name + (extra ? ' :: ' + extra : '')); }
}

const mkRes = body => ({
  ok: true, status: 200,
  text: async () => body,
  clone() { return mkRes(body); },
});

async function run(opts) {
  opts = opts || {};
  const dom = new JSDOM(F.INDEX_HTML, { url: URL_INDEX, runScripts: 'outside-only', pretendToBeVisual: true });
  const win = dom.window;
  const reqs = [];

  win.fetch = async function (input, init) {
    const url = String(typeof input === 'string' ? input : (input && input.url) || '');
    const method = (init && init.method) || 'GET';
    const body = String((init && init.body) || '');
    const p = url.split('?')[0].replace(ORIGIN, '');
    reqs.push({ method, path: p, body });

    if (p.indexOf('zzxkyzb_cxZzxkYzbIndex') >= 0) return mkRes(F.INDEX_HTML);
    if (p.indexOf('zzxkyzb_cxZzxkYzbPartDisplay') >= 0) {
      const q = new URLSearchParams(body);
      const ks = parseInt(q.get('kspage') || '1', 10);
      const js = parseInt(q.get('jspage') || '10', 10);
      return mkRes(JSON.stringify(opts.list ? opts.list(q, ks, js) : defaultList(ks, js)));
    }
    if (p.indexOf('cxJxbWithKch') >= 0) {
      return mkRes(JSON.stringify(opts.jxb ? opts.jxb(String(body)) : F.REAL_JXB_RESP));
    }
    if (p.indexOf('BcZy') >= 0) {
      const r = opts.submit ? opts.submit(p, String(body), reqs) : { flag: '1', msg: '选课成功' };
      return mkRes(typeof r === 'string' ? r : JSON.stringify(r));
    }
    return mkRes('{}');
  };

  const ctx = dom.getInternalVMContext ? dom.getInternalVMContext() : win;
  vm.runInContext(SRC, ctx, { filename: 'SHU选课助手-v2.user.js' });
  await sleep(60);

  const $ = s => win.document.querySelector(s);
  const targets = opts.targets !== undefined ? opts.targets : 'RBK0400049,毛泽东诗词人生';
  if ($('#shu-targets')) $('#shu-targets').value = targets;
  if ($('#shu-start')) $('#shu-start').click();

  await sleep(opts.wait || 700);
  if ($('#shu-start') && $('#shu-start').textContent === '停止') $('#shu-start').click();  // 仅在还在跑时停
  await sleep(30);

  const logs = Array.from(win.document.querySelectorAll('#shu-log div')).map(d => d.textContent);
  const out = { win, logs, reqs, dom };
  win.close();
  return out;
}

function defaultList(ks, js) {
  return { flag: '1', tmpList: F.REAL_LIST_RESP.tmpList.slice(ks - 1, js) };
}

const posts = (r, frag) => r.reqs.filter(x => x.method === 'POST' && x.path.indexOf(frag) >= 0);
const hasLog = (r, re) => r.logs.some(l => re.test(l));

(async () => {
  console.log('\n===== 场景 1：列表请求体是否与真实抓包一致 =====');
  {
    const r = await run({});
    const list = posts(r, 'PartDisplay')[0];
    check('发出了列表请求', !!list);
    if (list) {
      // jspage 是我们主动放大的（1000 一次拉全），其余必须逐字节相同
      const got = list.body.replace(/(^|&)jspage=\d+/, '$1jspage=10');
      check('列表请求体与真实抓包逐字节相同（除 jspage）', got === F.REAL_LIST_BODY, firstDiff(got, F.REAL_LIST_BODY));
      check('jspage 按设计放大到 1000', /jspage=1000/.test(list.body));
      check('列表请求只发 1 次（不误触发翻页）', posts(r, 'PartDisplay').length === 1,
        '次数=' + posts(r, 'PartDisplay').length);
    }
    check('首页参数解析成功（iskxk=1）', hasLog(r, /iskxk=1/));
    check('识别学期 2026-16', hasLog(r, /2026-16/));
  }

  console.log('\n===== 场景 2：完整抢课链路（列表→展开→提交→停止）=====');
  {
    const r = await run({});
    check('展开教学班只发 1 次', posts(r, 'cxJxbWithKch').length === 1,
      '次数=' + posts(r, 'cxJxbWithKch').length);
    const jxb = posts(r, 'cxJxbWithKch')[0];
    if (jxb) {
      const real = new Set(F.REAL_JXB_BODY.split('&').map(s => s.split('=')[0]));
      const mine = new Set(jxb.body.split('&').map(s => s.split('=')[0]));
      const miss = [...real].filter(k => !mine.has(k));
      const more = [...mine].filter(k => !real.has(k));
      check('展开字段集与真实抓包完全一致（缺=' + miss.length + ' 多=' + more.length + '）',
        miss.length === 0 && more.length === 0, '缺:' + miss.join(',') + ' 多:' + more.join(','));
      check('展开带上正确 kch_id', /kch_id=572CA93D0D5C6AA9E063F0000A0A24B9/.test(jxb.body));
    }
    check('容量判断正确（0/70 有余量）', hasLog(r, /余量：毛泽东诗词人生（0\/70）/), r.logs.join(' | ').slice(0, 260));
    const sub = posts(r, 'BcZy');
    check('提交只发 1 次', sub.length === 1, '次数=' + sub.length);
    if (sub.length) {
      const b = new URLSearchParams(sub[0].body);
      check('jxb_ids = do_jxb_id', b.get('jxb_ids') === '5DAF9C56E9BC2EDFE063F0000A0A8C7A', b.get('jxb_ids'));
      check('带 kch_id', b.get('kch_id') === '572CA93D0D5C6AA9E063F0000A0A24B9');
      check('kcmc 为 dash 风格', b.get('kcmc') === '(572CA93D0D5C6AA9E063F0000A0A24B9)毛泽东诗词人生 - 2.0 学分', b.get('kcmc'));
      check('带 xkkz_id / kklxdm / 学期', b.get('xkkz_id') === '618CC28412E5EE37E063F1000A0A9FBE'
        && b.get('kklxdm') === '01' && b.get('xkxqm') === '16');
      check('带提交常量 rwlx/xklc/cdrlkz/jcxx_id', b.get('rwlx') === '1' && b.get('xklc') === '1'
        && b.get('cdrlkz') === '0' && b.get('jcxx_id') === '');
    }
    check('成功后自动停止', hasLog(r, /选课成功/) && hasLog(r, /全部目标已选上，自动停止/));
  }

  console.log('\n===== 场景 3：教学班已满 → 不提交 =====');
  {
    const r = await run({ jxb: () => ({ flag: '1', tmpList: [F.JXB_ITEM({ yxzrs: '70' })] }) });
    check('识别满员并跳过', hasLog(r, /教学班全满|都满/), r.logs.slice(-3).join(' | '));
    check('没有提交请求', posts(r, 'BcZy').length === 0, '次数=' + posts(r, 'BcZy').length);
  }

  console.log('\n===== 场景 4：服务端只回 10 条（jspage 被截断）→ 自动翻页 =====');
  {
    const filler = i => F.LIST_ITEM({ jxb_id: 'FILLER' + i, kch: 'X' + i, kch_id: 'FILLERKCH' + i, kcmc: '无关课程' + i });
    const all = [];
    for (let i = 1; i <= 22; i++) all.push(filler(i));
    all.push(F.LIST_ITEM());
    for (let i = 24; i <= 25; i++) all.push(filler(i));
    const r = await run({
      list: (q, ks, js) => {
        const lim = Math.min(js - ks + 1, 10);
        return { flag: '1', tmpList: all.slice(ks - 1, ks - 1 + lim) };
      },
      wait: 1100,
    });
    const pages = posts(r, 'PartDisplay').map(x => {
      const q = new URLSearchParams(x.body);
      return q.get('kspage') + '/' + q.get('jspage');
    });
    check('触发多页查询', pages.length > 1, '页面=' + pages.join(','));
    check('翻页找到第 23 位的目标', posts(r, 'cxJxbWithKch').length >= 1);
    const fallbackPages = posts(r, 'PartDisplay')
      .map(x => new URLSearchParams(x.body))
      .filter(q => q.get('jspage') !== '1000')
      .map(q => q.get('kspage'));
    check('逐页翻的页码从 1 起、步长 10、不重复',
      fallbackPages.join(',') === '1,11,21', '实际=' + fallbackPages.join(','));
  }

  console.log('\n===== 场景 5：服务端回「非法操作」→ 候选全试一遍并留痕 =====');
  {
    const r = await run({ submit: () => ({ flag: '0', msg: '警告：你正在非法操作！' }) });
    const sub = posts(r, 'BcZy');
    const eps = new Set(sub.map(x => x.path));
    const kcmcs = new Set(sub.map(x => new URLSearchParams(x.body).get('kcmc')));
    check('尝试了 2 个提交端点', eps.size === 2, '端点=' + [...eps].map(p => p.split('/').pop()).join(','));
    check('每个端点各试 2 套参数（共 4 次，无抓包模板时仅 A/C 两套）', sub.length === 4, '次数=' + sub.length);
    check('第一门课就被判非法后不再连打', posts(r, 'cxJxbWithKch').length === 1, '展开次数=' + posts(r, 'cxJxbWithKch').length);
    check('kcmc 覆盖了两种风格', kcmcs.size >= 2, [...kcmcs].join(' || ').slice(0, 160));
    check('面板打印每组失败原话', hasLog(r, /试过的组合/));
    check('给出抓包学习提示', hasLog(r, /抓包学习/));
  }

  console.log('\n===== 场景 6：业务拒绝（已满）→ 立即收手 =====');
  {
    const r = await run({
      jxb: () => ({ flag: '1', tmpList: [F.JXB_ITEM()] }),   // 单个教学班
      submit: () => ({ flag: '0', msg: '该教学班人数已满，请选择其他教学班' }),
    });
    check('只提交 1 次就停手', posts(r, 'BcZy').length === 1, '次数=' + posts(r, 'BcZy').length);
    check('如实转述服务端原话', hasLog(r, /人数已满/));
  }

  console.log('\n===== 场景 7：多教学班，第一个满、第二个有空 → 转投第二个 =====');
  {
    let n = 0;
    const r = await run({
      jxb: () => ({ flag: '1', tmpList: [F.JXB_ITEM({ yxzrs: '70' }), F.JXB_ITEM({ jxb_id: 'B2', do_jxb_id: 'B2', jxbrl: '70', yxzrs: '3' })] }),
      submit: (p, body) => {
        n++;
        const q = new URLSearchParams(body);
        return q.get('jxb_ids') === 'B2' ? { flag: '1', msg: '选课成功' } : { flag: '0', msg: '该教学班人数已满' };
      },
    });
    check('展开只发生 1 次（按课程分组）', posts(r, 'cxJxbWithKch').length === 1,
      '次数=' + posts(r, 'cxJxbWithKch').length);
    check('满的教学班不试、直接投有空位的', n === 1, '提交次数=' + n);
    check('最终选课成功', hasLog(r, /选课成功/));
  }

  console.log('\n===== 场景 8：提交端点 404（非 JSON）→ 自动换端点 =====');
  {
    const r = await run({
      submit: p => p.indexOf('zzxkyzb_xkBcZy') >= 0 ? '<html>404 Not Found</html>' : { flag: '1', msg: '选课成功' },
    });
    const paths = [...new Set(posts(r, 'BcZy').map(x => x.path))];
    check('试了两个端点', paths.length === 2, '端点=' + paths.map(p => p.split('/').pop()).join(','));
    check('备选端点命中后判定成功', hasLog(r, /选课成功/));
  }

  console.log('\n===== 场景 9：未填目标课程 → 不空转 =====');
  {
    const r = await run({ targets: '' });
    check('提示需要填目标', hasLog(r, /目标课程为空|还没填目标课程/));
    check('不发任何 POST', r.reqs.filter(x => x.method === 'POST').length === 0);
  }

  console.log('\n===== 场景 10：列表返回登录页 → 报错可见 =====');
  {
    const r = await run({ list: () => '<html>请先登录</html>' });
    check('列表异常可见报错', hasLog(r, /列表查询失败/), r.logs.slice(-3).join(' | '));
    check('没有误报成「不在选课时间」以外的静默失败', !hasLog(r, /选课成功/));
  }

  console.log('\n===== 场景 11：多个目标课程，逐个选上 =====');
  {
    const list = () => ({
      flag: '1',
      tmpList: [
        F.LIST_ITEM(),
        F.LIST_ITEM({ jxb_id: 'A2', kch_id: 'KCH2', kch: 'RBK0400050', kcmc: '大学英语' }),
      ],
    });
    const r = await run({
      targets: 'RBK0400049,毛泽东诗词人生\nRBK0400050,大学英语',
      list,
      jxb: body => ({ flag: '1', tmpList: [F.JXB_ITEM({ jxb_id: 'X1', do_jxb_id: 'X1' })] }),
      wait: 900,
    });
    check('两门课各提交一次', posts(r, 'BcZy').length === 2, '次数=' + posts(r, 'BcZy').length);
    check('两门都判定成功', (r.logs.filter(l => /选课成功/.test(l)).length) >= 2,
      r.logs.filter(l => /选课成功/.test(l)).join(' | '));
  }

  console.log('\n===== 场景 12：诊断按钮（用户上手第一件事）=====');
  {
    const r = await run({ wait: 0, targets: '' });   // 只加载，不启动轮询
    // run() 里空目标不会启动轮询，这里直接点诊断
    const btn = r.win.document.querySelector('#shu-diag');
    check('面板上存在诊断按钮', !!btn);
    if (btn) {
      btn.click();
      await sleep(600);
      const diag = r.win.__SHU_DIAG;
      check('诊断产出报告对象', !!diag, JSON.stringify(diag || {}).slice(0, 120));
      if (diag) {
        check('首页字段解析入报告', diag.index && diag.index.hiddenCount > 50 && diag.index.iskxk === '1',
          JSON.stringify(diag.index || {}).slice(0, 150));
        check('学期字段入报告', diag.index && diag.index.xkxnm === '2026' && diag.index.xkxqm === '16',
          JSON.stringify(diag.index || {}));
        check('列表结果入报告且非空', diag.list && diag.list.count > 0, JSON.stringify(diag.list || {}).slice(0, 120));
        check('展开结果入报告（含容量 jxbrl）', diag.expand && diag.expand.jxbrl === '70',
          JSON.stringify(diag.expand || {}).slice(0, 120));
      }
      const logs = Array.from(r.win.document.querySelectorAll('#shu-log div')).map(d => d.textContent);
      check('诊断结束后按钮恢复可用', !btn.disabled);
      check('日志没有抛异常', !logs.some(l => /诊断失败/.test(l)), logs.filter(l => /诊断/.test(l)).join(' | '));
    }
  }

  console.log('\n---------------------------------------------');
  console.log('通过 ' + PASS + ' 项，失败 ' + FAIL + ' 项');
  if (FAIL) { console.log('失败项：'); fails.forEach(f => console.log('  - ' + f)); }
  process.exit(FAIL ? 1 : 0);
})();

function firstDiff(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] !== b[i]) return '首个差异 @' + i + ' 实际="' + a.slice(Math.max(0, i - 25), i + 45) + '" 期望="' + b.slice(Math.max(0, i - 25), i + 45) + '"';
  }
  return '长度不同';
}
