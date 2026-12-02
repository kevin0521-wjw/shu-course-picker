// 真实抓包数据（来自 2026-12-01 用户浏览器实测），原样保存，不用造数
// 1) 选课首页的隐藏域（脚本 parseIndex 的唯一数据源）
const HIDDEN = {
  bdzcbj: '0', bh_id: '202620131201020H0001', ccdm: '3', cdTsxx: '-zfsplit-',
  csrftoken: '03d4125d-9d86-4faf-b715-5f4a18a426a5,03d4125d9d864fafb7155f4a18a426a5',
  currentsj: '2026-12-01 22:44:52', cxkctskg: '0', dsfrlxskg: '0',
  firstKklxdm: '01', firstKklxmc: '本科生课程', firstNjdmId: '2026',
  firstXkkzId: '618CC28412E5EE37E063F1000A0A9FBE', firstZyhId: '20131201020H00',
  gnmkdmKey: 'N253512', hidxxdm: '10280', isSlct: '0', iskxk: '1',
  jg_id_1: '01150000', jxbzbkg: '1', jxbzhkg: '0', kkxydejmc: '教研室',
  localeKey: 'zh_CN', mzm: '01', njdm_id: '2026', njdm_id_1: '2026', qzz: '100',
  rlmsbsfrlkg: '0', sessionUserKey: '26125005', sfasyglxs: '0', sfaxbgljg: '0',
  sfsygdgdt: '0', sfxskssj: '0', sfxsxkbz: '1', xbm: '1', xh: '26125005',
  xh_id: '26125005', xkbzsyljkg: '0', xkczbj: '1', xkgwckg: '0',
  xkmcjzxskcs: '10', xkxnm: '2026', xkxnmc: '2026-2027', xkxqm: '16',
  xkxqmc: '春', xkzgmc: '99', xkzgxf: '35', xm: '吴佳文', xqh_id: 'J1',
  xsbj: '0', xslbdm: '01', xszxzt: '1', xxdm: '10280', xz: '4', zkcs: '6',
  zxfs: '22.0', zyfx_id: 'wfx', zyh_id: '20131201020H00', zyh_id_1: '20131201020H00',
  zzxkgjcxkg_jxms: '1', zzxkgjcxkg_kkxy: '1', zzxkgjcxkg_nj: '1',
  zzxkgjcxkg_skjc: '1', zzxkgjcxkg_sksjct: '1', zzxkgjcxkg_skxq: '1',
  zzxkgjcxkg_xf: '1', zzxkgjcxkg_xqu: '1', zzxkgjcxkg_xy: '1',
  zzxkgjcxkg_ywyl: '1', zzxkgjcxkg_zy: '1', zzxkxsxkrsmxkg: '1',
};

// 2) 「查询课程」真实请求体（一字不改，用来做字符串级比对）
const REAL_LIST_BODY = 'rwlx=1&xklc=1&xkly=1&bklx_id=0&sfkkjyxdxnxq=0&kzkcgs=0&xqh_id=J1&jg_id=01150000&njdm_id_1=2026&zyh_id_1=20131201020H00&gnjkxdnj=0&zyh_id=20131201020H00&zyfx_id=wfx&njdm_id=2026&bh_id=202620131201020H0001&bjgkczxbbjwcx=0&xbm=1&xslbdm=01&mzm=01&xz=4&ccdm=3&xsbj=0&sfkknj=1&sfkkzy=1&kzybkxy=0&sfznkx=0&zdkxms=0&sfkxq=1&bhbcyxkjxb=0&sfkcfx=1&kkbk=0&adzxk=0&kxqxsbj=0&kkbkdj=0&bklbkcj=0&sfkgbcx=1&sfrxtgkcxd=1&xkkz_xh=&tykczgxdcs=99&xkxnm=2026&xkxqm=16&kklxdm=01&bbhzxjxb=0&zxgbxkkg=0&xkkz_id=618CC28412E5EE37E063F1000A0A9FBE&rlkz=0&xkzgbj=0&kspage=1&jspage=10&jxbzb=';

// 3) 「展开教学班」真实请求体
const REAL_JXB_BODY = 'rwlx=1&xkly=1&bklx_id=0&sfkkjyxdxnxq=0&kzkcgs=0&xqh_id=J1&jg_id=01150000&zyh_id=20131201020H00&zyfx_id=wfx&txbsfrl=0&njdm_id=2026&bh_id=202620131201020H0001&xbm=1&xslbdm=01&mzm=01&xz=4&xkkz_xh=&ccdm=3&xsbj=0&sfkknj=1&gnjkxdnj=0&sfkkzy=1&kzybkxy=0&sfznkx=0&zdkxms=0&sfkxq=1&bhbcyxkjxb=0&sfkcfx=1&bbhzxjxb=0&kkbk=0&kkbkdj=0&bklbkcj=0&xkxnm=2026&xkxqm=16&xkxskcgskg=0&rlkz=0&cdrlkz=0&cxcykclxxskg=0&rlzlkz=0&kklxdm=01&kch_id=572CA93D0D5C6AA9E063F0000A0A24B9&jxbzcxskg=0&zxgbxkkg=0&xklc=1&xkkz_id=618CC28412E5EE37E063F1000A0A9FBE&cxbj=0&fxbj=0&dzm=&adzxk=0&kxqxsbj=0';

// 4) 列表返回（真实字段，两门教学班）
const LIST_ITEM = (over) => Object.assign({
  blyxrs: '0', blzyl: '0', cxbj: '0', fxbj: '0', jgpxzd: '1',
  jxb_id: '5DAF9C56E9BC2EDFE063F0000A0A8C7A', jxbmc: '毛泽东诗词人生-0001',
  jxbxf: '2.0', jxbzls: '1', kch: 'RBK0400049', kch_id: '572CA93D0D5C6AA9E063F0000A0A24B9',
  kcmc: '毛泽东诗词人生', kcrow: '1', kklxdm: '01', kzmc: '新生通识选修',
  rwzxs: '32', xf: '2.0', xxkbj: '0', year: '2026', yxzrs: '0', zcongbj: '0',
}, over || {});

const REAL_LIST_RESP = {
  flag: '1',
  tmpList: [
    LIST_ITEM(),
    LIST_ITEM({ jxb_id: '5DAFBE59E316862FE063F1000A0A7754', jxbmc: '毛泽东诗词人生-0002' }),
  ],
};

// 5) 展开教学班返回（数组，jxbrl 是容量，yxzrs 是已选）
const JXB_ITEM = (over) => Object.assign({
  bxbj: '0', dsfrl: '0', fxbj: '0', jgpxzd: '1',
  do_jxb_id: '5DAF9C56E9BC2EDFE063F0000A0A8C7A',
  jsxx: '10003212/陈德军/副教授',
  jxb_id: '5DAF9C56E9BC2EDFE063F0000A0A8C7A',
  jxbrl: '70', jxdd: '--', jxms: '--',
  kclbmc: '人文类通选课', kcxzmc: '通识课', kkxymc: '文学院',
  sjsfsj: '0', sksj: '星期三第3-4节{1-8周}', xf: '2.0',
  xqh_id: 'B1', xqumc: '宝山主区', yqmc: '--', yxzrs: '0',
}, over || {});

const REAL_JXB_RESP = [
  JXB_ITEM(),
  JXB_ITEM({ do_jxb_id: '5DAFBE59E316862FE063F1000A0A7754', jxb_id: '5DAFBE59E316862FE063F1000A0A7754', jxdd: '1-213' }),
];

// 6) 首页整页 HTML（脚本只用其中的 input 隐藏域）
const INDEX_HTML = '<!doctype html><html><head><title>学生选课</title></head><body><form id="subForm">'
  + Object.keys(HIDDEN).map(k => '<input type="hidden" id="' + k + '" name="' + k + '" value="' + HIDDEN[k] + '">').join('')
  + '</form></body></html>';

module.exports = { HIDDEN, INDEX_HTML, REAL_LIST_BODY, REAL_JXB_BODY, REAL_LIST_RESP, REAL_JXB_RESP, LIST_ITEM, JXB_ITEM };
