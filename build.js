// 构建：把 userscript 转成「直接粘进浏览器控制台」的版本
// 用法：node build.js
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, 'shu-course-picker.user.js');
const OUT = path.join(__dirname, 'shu-course-picker.console.js');

const src = fs.readFileSync(SRC, 'utf8');

// 去掉 UserScript 头（第 1 行到 ==/UserScript== 那一行）
const lines = src.split(/\r?\n/);
const endIdx = lines.findIndex(l => l.indexOf('==/UserScript==') >= 0);
if (endIdx < 0) throw new Error('找不到 ==/UserScript== 结束标记');
const body = lines.slice(endIdx + 1).join('\n').replace(/^\s*\n/, '');

const header = `/* ============================================================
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

  if (!/^https?:\\/\\/jwxt\\.shu\\.edu\\.cn/.test(location.href)) {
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

`;

const footer = `
})();
`;

fs.writeFileSync(OUT, header + body + footer, 'utf8');

const kb = (fs.statSync(OUT).size / 1024).toFixed(1);
console.log(`已生成 ${path.basename(OUT)}  (${kb} KB)`);
