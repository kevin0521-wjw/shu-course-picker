# 上海大学选课助手（SHU Course Picker）

针对**上海大学本科教学管理信息服务平台**（正方 v9.0，`jwxt.shu.edu.cn`，模块号 `N253512`）的自动轮询 / 抢课脚本。

协议细节全部来自 **2026-12-01 的真实抓包实测**，不是照搬网上通用文档——本校版本和公开文档的差异挺大，见下方「实测协议要点」。

---

## 两种用法

### 方式 A：油猴脚本（推荐，装一次长期有效）

1. 先装扩展：[Tampermonkey](https://microsoftedge.microsoft.com/addons/search?q=tampermonkey)（Edge）或 [Chrome 版](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo)
2. 点这个链接安装脚本：
   `https://raw.githubusercontent.com/kevin0521-wjw/shu-course-picker/main/shu-course-picker.user.js`
   （Tampermonkey 会拦截 `*.user.js` 自动弹出安装页）
3. 打开选课页，右上角出现面板

### 方式 B：控制台版（不想装扩展时用）

1. 登录并打开选课页
2. `F12` → `Console`
3. 把 [`shu-course-picker.console.js`](shu-course-picker.console.js) 全文粘进去，回车
4. 右上角出现面板（**刷新页面后要重新粘贴一次**）

---

## 怎么用

1. 打开选课页 →
   `https://jwxt.shu.edu.cn/jwglxt/xsxk/zzxkyzb_cxZzxkYzbIndex.html?gnmkdm=N253512&layout=default`
2. 面板里会显示解析到的开课类别、`iskxk`、每页条数
3. **先点「诊断」**：确认目标类别能查到课（返回 0 门多半是参数或选课时间问题）
4. 在文本框里填目标课程，每行一个，格式：
   ```
   # 课程号,课程名关键字
   RBK0400049,毛泽东诗词人生
   # 只按课程名匹配
   ,高等数学
   ```
5. 点「开始」，脚本按 `CHECK_INTERVAL`（默认 2.5s + 随机抖动）轮询，发现有余量立即提交
6. 选上会响铃 + 系统通知

---

## 实测协议要点（2026-12-01）

登录后从页面真实请求逐字段抄下来的，和网上通用的正方 v9 文档有 4 处不同：

| 项 | 网上文档 | 上大实测 |
|---|---|---|
| `rwlx` / `xkly` | `2` / `0` | **`1` / `1`** |
| `xkkz_xh`（加密串） | 必须回传 256 HEX | **本校已废弃，传空** |
| 分页 | `kspage` 从 1 起 | 一致，`kspage=1&jspage=10` |
| 容量 `jxbrl` | 列表里就有 | **列表里没有**，必须展开教学班才拿到 |
| `do_jxb_id` | 需当场展开、每次不同 | **与 `jxb_id` 完全相同**，可直接用 |

其它踩过的坑：

- 新版首页**不再用 `queryCourse(...)` 生成标签页**，改用隐藏域 `firstKklxdm` / `firstXkkzId` / `firstNjdmId` / `firstZyhId`。按老正则抓标签页会得到 0 个。
- 通识课也在 `kklxdm=01` 下（`kzmc=新生通识选修`），不需要像老结构那样按 05/10 分类分别查。
- `jspage` 开大（1000）想一次拉全，但服务端可能只给 10 条且**不报错**。脚本内置截断检测：返回 ≤10 条就自动退化成逐页翻页 + 按 `jxb_id` 去重。
- 接口端点：

| 端点 | 作用 |
|---|---|
| `POST /jwglxt/xsxk/zzxkyzb_cxZzxkYzbPartDisplay.html` | 课程列表 |
| `POST /jwglxt/xsxk/zzxkyzbjk_cxJxbWithKchZzxkYzb.html` | 展开教学班（拿 `jxbrl`/`yxzrs`/`do_jxb_id`） |
| `POST /jwglxt/xsxk/zzxkyzb[x]kBcZyZzxkYzb.html` | 提交选课 |

---

## 提交参数：多策略自动试探

提交接口的**真实参数没能抓到**（见下），所以脚本不赌单一路径，而是把所有合理组合挨个试，命中就记住：

- **参数 3 套**
  - A `展开字段集`：直接复用展开教学班那套**已与真实抓包 100% 逐字段一致**的 49 个字段，再补 `jxb_ids`/`kch_id`/`kcmc`/`sxbj`/`xxkbj`/`qz`/`jcxx_id`
  - B `抓包模板`：如果之前用「抓包学习」学到过真实提交请求，就用真的
  - C `最小必需集`：`jxb_ids`/`kch_id`/`kcmc`/`xkkz_id`/`kklxdm`/`njdm_id`/`zyh_id`/`xkxnm`/`xkxqm` + 常量
- **端点 2 个**：`zzxkyzb_xkBcZyZzxkYzb.html` 与 `zzxkyzbjk_xkBcZyZzxkYzb.html`
- **判定**：`已满 / 上限 / 冲突 / 重复 / 门数 / 学分` 是业务拒绝 → 立刻停，不做无谓重试；`非法操作 / 校验不通过` 才是参数问题 → 换下一套
- 失败时面板会逐条打印 `端点 / 策略 → 服务端原话`，一眼看出哪套参数被接受

### 「抓包学习」：系统改版后自己适配

脚本 `@run-at document-start` 就挂了 XHR/fetch 钩子。**你手动查一次课 → 展开教学班 → 选一门课（选完可退）**，再点面板的「抓包学习」，它会把真实请求的接口路径、全套提交常量、`kcmc` 拼接风格都抄下来。之后抢课只替换 `jxb_ids`/`kch_id`/`kcmc` 三个一次性值。

这样学校改版你点一下就能重新适配，不用等代码更新。

---

## 已知限制

- **提交参数未经真实提交验证**。想程序化验证得登录，而登录这条路走不通：
  - `jwxt` 未登录会落到它自己的 `/jwglxt/xtgl/login_slogin.html`（正方本地账号表单，`yhm`/`mm`）；
  - 该本地账号**不认统一身份认证密码**，明文和 RSA 两种提交都返回「用户名或密码不正确」，且不下发 `JSESSIONID`——上大本科生身份只在 SSO 里；
  - `newsso.shu.edu.cn` 是 umi/Ant Design Pro SPA，二维码登录为主，`/api/login/*` 直接 POST 一律 nginx 405。
  
  → 所以「抓包学习」和「多策略试探」是这个前提下的最优解。
- 只做了 `kklxdm=01`。如果体育课在独立开课类别下抢不到，改 `EXTRA_TABS` 补上即可。
- 轮询间隔别调太猛，`2.5s` 已经够快；高频刷接口对教务处不友好，也有被风控的风险。

---

## 免责声明

仅供个人选课辅助使用。请遵守学校教务管理规定，不要用于刷课、占用他人名额或任何破坏公平的行为。使用风险自负。

---

## 更新日志

- **v2.3.0** — 提交改多策略 × 多端点自动试探；失败打印完整尝试轨迹
- **v2.2.0** — 按 2026-12-01 真实抓包重写：列表/展开字段集与顺序 100% 对齐；改成「先展开再判断余量」；加截断检测与逐页兜底；识别 `firstKklxdm` 等新版隐藏域
- **v2.1.0** — 按公开正方 v9 协议首次适配（`kspage/jspage`、数组返回、`kcmc` 带学分、提交常量），加抓包学习与诊断
