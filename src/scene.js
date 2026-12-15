import { SceneGraph } from '@open-pencil/scene-graph';

export function color(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return { r: (n >> 16) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255, a: 1 };
}
export function hex(c) {
  return c
    ? '#' +
        [c.r, c.g, c.b]
          .map((x) =>
            Math.round(255 * Math.max(0, Math.min(1, x)))
              .toString(16)
              .padStart(2, '0')
          )
          .join('')
    : '#ffffff';
}
export const fill = (h) => ({ type: 'SOLID', color: color(h), opacity: 1, visible: true });
export const stroke = (h, weight) => ({ ...fill(h), weight, align: 'CENTER' });
export const title = '形场 · 设计开放日';
export const presets = [
  ['网页界面', 1440, 900],
  ['演示文稿', 1280, 720],
  ['运营海报', 1080, 1440],
  ['手机界面', 390, 844],
  ['横幅', 1200, 480]
];
export function example(blank = false) {
  const g = new SceneGraph(),
    page = g.getPages()[0];
  g.updateNode(page.id, { name: blank ? '页面 1' : '设计开放日', backgrounds: [fill('#f4f4f5')] });
  if (blank) return g;
  const blue = '#2439f5',
    ink = '#101117',
    paper = '#faf9f2',
    lime = '#dcff46',
    white = '#ffffff';
  function layer(p, type, name, x, y, width, height, h, props = {}) {
    return g.createNode(type, p.id, { name, x, y, width, height, fills: h ? [fill(h)] : [], ...props });
  }
  const rect = (p, n, x, y, w, h, c, r = 0) =>
    layer(p, 'RECTANGLE', n, x, y, w, h, c, { cornerRadius: r });
  const board = (n, x, y, w, h, c) => layer(page, 'FRAME', n, x, y, w, h, c, { clipsContent: true });
  function txt(p, t, x, y, size, h, weight = 500, width = p.width - x, extra = {}) {
    // 文本框只覆盖自身文案，避免整行遮住旁边的图形。
    const ems = Array.from(t).reduce(
      (n, c) => n + (c === ' ' ? 0.31 : c.charCodeAt(0) > 255 ? 1.03 : /[A-Z0-9]/.test(c) ? 0.77 : 0.63),
      0
    );
    return layer(
      p,
      'TEXT',
      t.slice(0, 18),
      x,
      y,
      Math.min(width, Math.ceil(size * (ems + 0.38))),
      Math.ceil(size * 1.42),
      h,
      {
        text: t,
        fontSize: size,
        fontWeight: weight >= 600 ? 700 : 400,
        fontFamily: /[\u3000-\u9fff]/.test(t) ? 'Noto Sans SC' : 'Inter',
        textAutoResize: 'NONE',
        ...extra
      }
    );
  }
  function motif(p, cx, cy, r, foreground, bg, count = 32, turn = 1) {
    const box = layer(p, 'FRAME', '形场 · 轨道装置', cx - r, cy - r, r * 2, r * 2, null, {
      clipsContent: false
    });
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1),
        a = (t * 1.62 - 0.88) * Math.PI;
      const w = r * (1.36 - 0.23 * Math.sin(a)),
        h = r * (0.37 + 0.27 * Math.cos(a));
      layer(
        box,
        'ELLIPSE',
        '轨道 ' + (i + 1),
        r + r * 0.33 * Math.sin(a) - w / 2,
        r + r * 0.32 * Math.cos(a) - h / 2,
        w,
        h,
        foreground,
        { rotation: turn * (t * 168 - 45), strokes: [stroke(bg, r * 0.009)] }
      );
    }
  }
  const web = board('01   /   网页 · 活动首页', 0, 0, 1280, 760, paper);
  txt(web, 'FORM®', 54, 35, 35, ink, 850);
  txt(web, '活动概览           嘉宾阵容           日程安排', 625, 49, 18, ink, 550);
  rect(web, '报名入口', 1070, 32, 152, 54, ink, 27);
  txt(web, '预约席位   ↗', 1097, 44, 18, white, 600);
  rect(web, '导航分割线', 54, 110, 1168, 2, ink);
  txt(web, '2026    /    DESIGN OPEN DAY', 54, 190, 20, blue, 750);
  txt(web, '设计的', 48, 232, 92, ink, 800);
  txt(web, '另一种形态', 48, 339, 92, ink, 800);
  txt(web, '形场设计开放日  ·  杭州，良渚', 57, 509, 24, ink, 450);
  rect(web, '主按钮', 56, 606, 224, 74, blue, 37);
  txt(web, '探索日程     ↗', 90, 622, 25, white, 650);
  motif(web, 931, 421, 290, blue, paper);
  const slide = board('02   /   演示 · 开场页', 0, 856, 1280, 720, blue);
  g.updateNode(slide.id, { clipsContent: false });
  txt(slide, 'FORM®    /    2026', 55, 39, 25, white, 700);
  txt(slide, 'DESIGN  OPEN  DAY                 01 — 12', 827, 42, 20, white, 550);
  rect(slide, '分隔线', 55, 100, 1170, 2, white);
  motif(slide, 947, 415, 297, lime, blue, 27, -1);
  txt(slide, 'New', 45, 142, 157, white, 750);
  txt(slide, 'Forms.', 45, 287, 157, white, 750);
  txt(slide, '形场设计开放日', 56, 530, 40, white, 650);
  txt(slide, '从一张画布开始，重构我们的创作方式。', 57, 619, 23, white, 400);
  const poster = board('03   /   运营 · 主视觉', 1376, 0, 1000, 1576, lime);
  txt(poster, 'FORM®', 58, 31, 168, ink, 900);
  txt(poster, '形场设计开放日', 66, 244, 51, ink, 800);
  txt(poster, 'HANGZHOU', 721, 268, 29, ink, 700);
  rect(poster, '分隔线', 64, 348, 872, 4, ink);
  motif(poster, 542, 817, 383, ink, lime, 40, 1);
  rect(poster, '分隔线', 64, 1284, 872, 4, ink);
  txt(poster, '12.18', 53, 1305, 142, ink, 850);
  txt(poster, '10:00 — 18:00', 645, 1363, 36, ink, 750);
  txt(poster, '杭州  /  良渚文化村', 646, 1424, 30, ink, 550);
  return g;
}
