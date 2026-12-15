import { example, fill, color, stroke, title } from './scene';
import { png } from './files';
import { fromUint8Array } from 'js-base64';
import { host } from './host';

export const kinds = ['网页界面', '演示文稿', '运营物料'];
export const templates = [
  [1, '流光 · 品牌发布', 'AURA', '#f9ecd6', '#241c16', '#fa662c', '#ffdb95'],
  [0, '轨迹 · 数字空间', 'Orbit', '#100f19', '#ffffff', '#5034f5', '#74e6ff'],
  [2, '新春游园会', '新春', '#ed3529', '#fff0c7', '#ffa33b', '#ffeaba'],
  [0, '增长分析工作台', 'Vista', '#f4f6fb', '#1f224a', '#5061f8', '#c4c6ff'],
  [2, '声浪音乐节', 'WAVE', '#c3f646', '#151922', '#1d3528', '#4466fb'],
  [1, '年度策略报告', 'Impact', '#2421e7', '#ffffff', '#88f6ed', '#b3abff'],
  [1, '山野 · 旅行提案', '山与海', '#e6f1dd', '#23443d', '#558e68', '#c0e5ac'],
  [1, '智能产品提案', 'NOVA', '#161629', '#fff2eb', '#fc80b2', '#6338fd'],
  [0, '花间 · 花艺商店', 'Flora', '#fbe4ed', '#511e32', '#fd7673', '#ff4d87'],
  [0, '漫游 · 旅行网站', 'Away.', '#fcf5df', '#192b24', '#427968', '#72be9d'],
  [2, '春日花市', '花间集', '#ffbcd7', '#b51c44', '#ff395a', '#fff481'],
  [2, '创意设计招聘', 'JOIN', '#2041ed', '#ffffff', '#26dcfc', '#fdfd96'],
  [2, '海边放映计划', '日落后', '#11254b', '#f6ece4', '#fd6342', '#ffc663'],
  [2, '几何展览周', 'TYPE', '#fff9eb', '#1c1b22', '#18191c', '#ff673d'],
  [2, '青年生活节', 'PLAY', '#5a22c0', '#ebff90', '#ed7ffa', '#ffc260'],
  [2, '夏日特别企划', '夏日祭', '#a6e7ff', '#064ca1', '#2854df', '#e1fbfd'],
  [-1, title]
].map(([kind, name, word, bg, ink, a, b], id) => ({
  kind,
  name,
  word,
  bg,
  ink,
  a,
  b,
  id,
  thumb: '/covers/' + id + '.png'
}));

export function blank(preset) {
  const g = example(true);
  if (preset) {
    const [name, width, height] = preset;
    g.createNode('FRAME', g.getPages()[0].id, {
      name,
      width,
      height,
      x: 0,
      y: 0,
      clipsContent: true,
      fills: [fill('#ffffff')]
    });
  }
  return g;
}
export function buildTemplate(id) {
  if (id === 16) return example();
  const { kind, name, word, bg, ink, a, b } = templates[id],
    g = blank(),
    page = g.getPages()[0];
  g.updateNode(page.id, { name });
  let board;
  const frame = (name, width, height, x = 0, c = bg) =>
    (board = g.createNode('FRAME', page.id, {
      name,
      x,
      y: 0,
      width,
      height,
      fills: [fill(c)],
      clipsContent: true
    }));
  const paint = (c) =>
    Array.isArray(c)
      ? {
          ...fill(c[0]),
          type: 'GRADIENT_LINEAR',
          gradientStops: c.map((v, i) => ({ position: i / (c.length - 1), color: color(v) })),
          gradientTransform: { m00: 0.32, m01: 0.68, m02: 0, m10: -0.68, m11: 0.32, m12: 0.68 }
        }
      : fill(c);
  const shape = (type, name, x, y, width, height, c, props = {}) =>
    g.createNode(type, board.id, { name, x, y, width, height, fills: c ? [paint(c)] : [], ...props });
  const rect = (x, y, w, h, c, r = 0, n = '色块', rotation = 0) =>
    shape('RECTANGLE', n, x, y, w, h, c, { cornerRadius: r, rotation });
  const oval = (x, y, w, h, c, rotation = 0, n = '图形') =>
    shape('ELLIPSE', n, x, y, w, h, c, { rotation });
  const txt = (text, x, y, fontSize, c = ink, fontWeight = 700, width = board.width - x) =>
    shape(
      'TEXT',
      text.slice(0, 18),
      x,
      y,
      Math.min(
        width,
        Math.ceil(
          [...text].reduce(
            (v, ch) => v + (ch.charCodeAt(0) > 255 ? 1.02 : /[A-Z0-9]/.test(ch) ? 0.78 : 0.57),
            0.32
          ) * fontSize
        )
      ),
      fontSize * 1.48,
      c,
      {
        fontFamily: /[\u3000-\u9fff]/.test(text) ? 'Noto Sans SC' : 'Inter',
        fontSize,
        fontWeight,
        text,
        textAutoResize: 'NONE'
      }
    );
  const white = '#ffffff';
  function ribbon(cx, cy, r, variant) {
    for (let j = 0; j < 34; j++) {
      const t = j / 33,
        q = t * Math.PI * 2,
        w = (1 + 0.28 * Math.cos(q)) * r,
        h = r * (0.38 + 0.28 * Math.sin(q));
      oval(
        cx - w / 2 + r * 0.46 * Math.cos(q),
        cy - h / 2 + r * 0.43 * Math.sin(q),
        w,
        h,
        [j % 6 === 0 ? white : b, a, bg, a],
        variant ? 105 * t - 33 : 182 * t + 40,
        '光带 ' + (j + 1)
      );
    }
  }
  function hills(x, y, w, h) {
    rect(x, y, w, h, [b, '#f9ebc8'], 22, '天空');
    oval(x + w * 0.38, y + h * 0.13, w * 0.23, w * 0.23, '#fffad3', 0, '日光');
    for (let j = 0; j < 6; j++) {
      const right = j % 2;
      oval(
        x + w * (right ? 0.13 : -0.25),
        y + h * (0.44 + j * 0.086),
        w * 1.14,
        h * 0.54,
        [j < 2 ? b : a, j < 4 ? a : ink],
        right ? 15 : -15,
        '远山 ' + (j + 1)
      );
    }
  }
  function flower(x, y, r) {
    for (let j = 0; j < 10; j++) {
      let theta = (j * Math.PI) / 5;
      oval(
        x + r * (0.48 * Math.cos(theta) - 0.52),
        y + r * (0.48 * Math.sin(theta) - 0.205),
        r * 1.04,
        r * 0.41,
        [b, a],
        -j * 36,
        '花瓣'
      );
    }
    oval(x - r * 0.21, y - r * 0.21, 0.42 * r, 0.42 * r, ink, 0, '花蕊');
  }
  if (kind === 1) {
    frame('01  /  封面', 1280, 720);
    if (id === 6) hills(0, 0, 1280, 720);
    else if (id === 0) {
      for (let j = 0; j < 18; j++)
        rect(
          660 + j * 27,
          110 + Math.sin(j * 0.26) * 80,
          170,
          710,
          [b, a, '#85360f'],
          85,
          '折页 ' + (j + 1),
          -19
        );
    } else ribbon(916, 360, 337, id === 7);
    txt('STUDIO    /    2026', 58, 45, 22);
    txt(word, 48, 179, id === 6 ? 106 : 142);
    txt(name.split(' · ').at(-1), 59, 381, 44);
    txt('创意设计中心    +    品牌策略组', 60, 624, 22, id === 6 ? white : ink, 400);
    frame('02  /  关键发现', 1280, 720, 1360);
    txt('01     /     INSIGHTS', 54, 40, 24);
    txt('用户更愿意分享真实的使用体验', 54, 119, 62);
    ['触达', '参与', '分享'].forEach((n, j) => {
      const x = 56 + j * 396;
      rect(x, 295, 374, 340, j === 1 ? ink : white, 25, '指标卡片');
      txt(n, x + 30, 333, 32, j === 1 ? bg : '#26252d');
      txt(['68%', '2.4x', '+39%'][j], x + 26, 428, 92, j === 1 ? bg : '#26252d');
    });
    txt('示例数据    /    仅供排版参考', 56, 660, 18, ink, 400);
    frame('03  /  行动计划', 1280, 720, 2720, ink);
    txt('02     /     ROADMAP', 54, 44, 23, bg);
    txt('行动计划', 54, 152, 79, bg);
    ['明确主题与受众', '共创设计与内容', '投放验证与复盘'].forEach((n, j) => {
      const x = 57 + j * 391;
      rect(x, 377, 359, 3, bg);
      txt('0' + (j + 1), x, 402, 30, bg);
      txt(n, x, 488, 39, bg);
    });
  } else if (kind === 0) {
    frame('首页  /  ' + word, 1440, 900);
    if (id === 3) {
      rect(0, 0, 238, 900, white);
      txt(word, 36, 38, 42, a);
      ['工作台', '趋势分析', '内容管理', '团队协作', '设置'].forEach((n, i) => {
        if (!i) rect(16, 147, 206, 58, a, 13);
        txt(n, 54, 157 + 75 * i, 23, i ? ink : white);
      });
      txt('增长概览', 290, 52, 36);
      txt('2026.01   —   2026.12', 1110, 65, 20, ink, 400);
      ['总访问量', '新增用户', '月活跃用户'].forEach((n, j) => {
        const x = 290 + 373 * j;
        rect(x, 157, 348, 179, j ? white : a, 23, '数据卡片');
        txt(n, x + 27, 185, 22, j ? ink : white, 400);
        txt(['128,643', '18,092', '36,821'][j], x + 24, 233, 47, j ? ink : white);
      });
      rect(290, 370, 720, 476, white, 20);
      txt('流量趋势', 325, 403, 27);
      for (let j = 0; j < 5; j++) rect(325, 524 + 61 * j, 640, 2, bg);
      [158, 102, 129, 233, 176, 246, 207, 273, 217, 291, 245, 318].forEach((h, j) => {
        rect(330 + 53 * j, 770 - h, 31, h, [a, b], 6, '月访问量');
        txt(String(j + 1), 334 + 53 * j, 788, 15, ink, 400);
      });
      rect(1034, 370, 350, 476, white, 20);
      txt('渠道分布', 1063, 404, 27);
      oval(1091, 487, 236, 236, [a, b, '#ffb362']);
      oval(1132, 528, 154, 154, white);
      txt('64%', 1167, 573, 37);
      txt('自然流量      付费投放', 1100, 764, 20, ink, 400);
    } else {
      txt(word, 65, 38, 41);
      txt('产品系列          探索灵感          关于我们', 536, 55, 21, ink, 400);
      rect(1208, 38, 172, 58, ink, 31, '导航按钮');
      txt('联系我们', 1247, 50, 22, bg);
      if (id === 1) ribbon(1052, 478, 360, true);
      if (id === 8) {
        flower(1042, 518, 333);
        flower(790, 264, 127);
      }
      if (id === 9) hills(736, 153, 843, 869);
      txt(['', 'Spatial', '', '', '', '', '', '', 'Bloom', 'Wander'][id], 60, 231, 121);
      txt(id === 1 ? 'Flow.' : id === 8 ? 'Season.' : 'Further.', 60, 361, 121);
      txt(
        id === 1
          ? '让灵感在数字空间里自由流动。'
          : id === 8
            ? '这个春天，用花传递你的心意。'
            : '出发，去遇见更远的风景。',
        67,
        570,
        31,
        ink,
        400
      );
      rect(66, 693, 238, 74, ink, 40, '行动按钮');
      txt('即刻探索    ↗', 104, 708, 28, bg);
    }
  } else {
    frame(name, 1080, 1440);
    txt('AND    /    DESIGN FESTIVAL', 57, 45, 25);
    txt('2026', 892, 39, 32);
    rect(57, 112, 966, 3, ink);
    txt(word, 42, 119, word.length === 2 ? 239 : word.length === 3 ? 212 : 194);
    const cx = 540,
      cy = 809;
    if (id === 10 || id === 2) {
      flower(cx, cy, 365);
      flower(918, 535, 114);
      flower(128, 1080, 101);
    } else if (id === 4 || id === 13) {
      for (let j = 0; j < 20; j++)
        rect(
          74 + j * 47,
          545 + 130 * Math.sin(j * 0.36),
          45,
          495,
          j % 4 === 3 ? b : a,
          24,
          '声波 ' + (j + 1),
          -13
        );
    } else if (id === 12 || id === 15) {
      oval(183, 469, 714, 714, [b, a], 0, '日轮');
      for (let j = 0; j < 16; j++)
        rect(80 + (j % 2) * 90, 850 + j * 23, 820, 6 + j * 0.55, bg, 7, '海面');
    } else ribbon(cx, cy, 422, id === 14);
    rect(57, 1240, 966, 3, ink);
    txt(name, 56, 1281, 58);
    txt('05.16', 774, 1271, 76);
  }
  return g;
}
// 缩略图由实际画板渲染，打开模板时重建所有可编辑节点。
export function cover(e, g = e.graph, target) {
  const page = g.getPages()[0].id,
    roots = g.getChildren(page).filter((n) => n.visible);
  const obj = target ? g.getNode(target) : roots.find((n) => n.type === 'FRAME') || roots[0];
  if (!obj) return '';
  const bytes = png(
    { renderer: e.renderer, graph: g, getNode: (id) => g.getNode(id), state: { currentPageId: page } },
    [obj.id],
    Math.min(1, (target ? 1280 : 650) / Math.max(obj.width, obj.height))
  );
  return bytes ? 'data:image/png;base64,' + fromUint8Array(bytes) : '';
}
export async function renderCovers(e) {
  for (const t of templates) {
    const thumb = cover(e, buildTemplate(t.id));
    if (!thumb) throw Error('模板预览生成失败');
    await host('save', { name: 'cover-' + t.id + '.png', file: thumb.split(',')[1] });
  }
}
