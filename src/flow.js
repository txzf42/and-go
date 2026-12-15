import { host } from './host';
import { uid } from './library';
import { validate, prompt } from './agent';
import { blank, cover } from './templates';
const luminance = (h) =>
  h
    .slice(1)
    .match(/../g)
    .map((v) => parseInt(v, 16) / 255)
    .reduce(
      (total, v, i) =>
        total + [0.2126, 0.7152, 0.0722][i] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
      0
    );
const contrast = (a, b) =>
  (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
export const localTasks = ['检查选区', '对齐整数像素', '统一强调色', '规范文字间距'];
export function runLocal(task, nodes, brand) {
  const changes = [],
    issues = [];
  let summary;
  const patch = (n, key, value) => changes.push({ id: n.id, key, value: String(value) });
  if (!nodes.length) throw Error('先在画布上选择需要处理的图层');
  if (task === 0) {
    const map = new Map(nodes.map((n) => [n.id, n]));
    for (const n of nodes) {
      const parent = map.get(n.parent);
      if (n.type === 'TEXT') {
        if (n.fontSize < 14) issues.push(n.name + ' · 字号仅 ' + n.fontSize + ' px');
        if (n.height < n.fontSize) issues.push(n.name + ' · 文本框高度小于字号');
        if (
          parent?.paint === 'SOLID' &&
          n.paint === 'SOLID' &&
          contrast(n.color, parent.color) < (n.fontSize >= 24 ? 3 : 4.5)
        )
          issues.push(
            n.name + ' · 与父层底色对比偏低，约 ' + contrast(n.color, parent.color).toFixed(1) + '∶1'
          );
      }
      if (
        parent?.type === 'FRAME' &&
        !n.rotation &&
        (n.x < 0 || n.y < 0 || n.x + n.width > parent.width + 1 || n.y + n.height > parent.height + 1)
      )
        issues.push(n.name + ' · 超出父画板，请确认是否有意出血');
    }
    summary =
      '检查了 ' +
      nodes.length +
      ' 层，' +
      (issues.length
        ? '有 ' + issues.length + ' 处需要确认。\n' + issues.slice(0, 15).join('\n')
        : '未发现明显问题。') +
      '\n根据字号、边界和父层纯色估算，未计算渐变或遮挡。';
  } else if (task === 1) {
    for (const n of nodes)
      for (const key of ['x', 'y']) if (n[key] !== Math.round(n[key])) patch(n, key, Math.round(n[key]));
    summary = changes.length
      ? '将横纵坐标就近对齐到整数像素，保持尺寸不变。'
      : '选区坐标均已对齐到整数像素。';
  } else if (task === 2) {
    for (const n of nodes) {
      if (n.paint !== 'SOLID' || n.color === brand[0]) continue;
      const rgb = n.color
        .slice(1)
        .match(/../g)
        .map((c) => parseInt(c, 16));
      if (nodes.length === 1 || Math.max(...rgb) - Math.min(...rgb) > 65) patch(n, 'color', brand[0]);
    }
    summary = changes.length
      ? '将选中的纯色强调元素替换为品牌主色 ' + brand[0] + '。'
      : '没有需要替换的纯色元素。可单选一个纯色图层再试。';
  } else {
    for (const n of nodes.filter((n) => n.type === 'TEXT')) {
      const v = n.text
        .replace(/([\u4e00-\u9fff])([a-zA-Z0-9])/g, '$1 $2')
        .replace(/([a-zA-Z0-9])([\u4e00-\u9fff])/g, '$1 $2');
      if (n.text.length < 400 && v !== n.text) patch(n, 'text', v);
    }
    summary = changes.length
      ? '在中文与英文、数字之间补空格，保留标点和换行。'
      : '未检测到需要调整的短文本。';
  }
  return { summary, changes, layers: [] };
}
export const body = (m) =>
  m.parts
    .filter((p) => p.type === 'text')
    .map((p) => p.text)
    .join('');
export const proposal = (m) => m.parts.find((p) => p.type === 'data-plan')?.data;
export function visual(e, plan, role) {
  // 在独立场景构造预览，不修改原图或写入历史。
  if (plan.layers.length)
    return plan.pages.map((num) => {
      const g = blank([role.label, ...role.size]),
        f = g.getChildren(g.getPages()[0].id)[0];
      for (const { type, page, ...props } of plan.layers)
        if (page === num) g.createNode(type, f.id, props);
      return cover(e, g);
    });
  const roots = new Set();
  for (const id of plan.patches.keys()) {
    let n = e.getNode(id);
    while (n && n.parentId !== e.state.currentPageId) n = e.getNode(n.parentId);
    if (n) roots.add(n);
  }
  const images = [];
  for (const root of [...roots].slice(0, 3)) {
    if (root.type !== 'FRAME') continue;
    const g = blank();
    let count = 0;
    function clone(n, parent) {
      if (++count > 500 || n.fills.some((f) => f.type === 'IMAGE') || n.type === 'INSTANCE')
        throw Error('复杂内容使用属性对照');
      const { type, id, parentId, childIds, ...props } = n;
      const item = g.createNode(type, parent, { ...props, ...plan.patches.get(id) });
      for (const child of e.graph.getChildren(id)) clone(child, item.id);
    }
    clone(root, g.getPages()[0].id);
    images.push(cover(e, g));
  }
  return images;
}
// 通过原生桥接传递设计请求，消息流只公开执行阶段与经校验的结果。
export function transport(get) {
  return {
    async reconnectToStream() {
      return null;
    },
    async sendMessages({ messages, abortSignal }) {
      const task = get(),
        { role, nodes, skill, local, brand, guide, brief } = task;
      const q = body(messages.at(-1));
      const recent = messages
        .slice(-9, -1)
        .map((m) => [m.role, body(m).slice(0, 650), proposal(m)?.state || '']);
      const context = JSON.stringify({
        岗位要求: task.profile,
        技能: skill.body,
        品牌色: brand,
        品牌规范: guide,
        历史: recent,
        参考资料: brief?.text
      });
      const message = prompt(role, nodes, q, context);
      if (local == null && new TextEncoder().encode(message).length >= 65000)
        throw Error('上下文过长，请缩小选区或缩短附件');
      return new ReadableStream({
        async start(c) {
          try {
            const emit = (data) => c.enqueue(data);
            const stop = () => host('stop');
            abortSignal?.addEventListener('abort', stop, { once: true });
            let result;
            try {
              result =
                local != null
                  ? runLocal(local, nodes, brand)
                  : JSON.parse(await host('agent', { prompt: message }));
            } finally {
              abortSignal?.removeEventListener('abort', stop);
            }
            if (abortSignal?.aborted) throw new DOMException('已停止', 'AbortError');
            const plan = validate(result, nodes);
            const id = uid();
            emit({ type: 'start', messageId: id });
            emit({ type: 'text-start', id });
            emit({ type: 'text-delta', id, delta: plan.summary });
            emit({ type: 'text-end', id });
            const data = {
              by: role.name,
              skill: local != null ? localTasks[local] : skill.name,
              role,
              state: '答复'
            };
            if (plan.layers.length || plan.patches.size) {
              Object.assign(data, {
                result,
                nodes,
                page: task.page,
                state: '待确认',
                session: task.session
              });
            }
            emit({ type: 'data-plan', data });
            emit({ type: 'finish', finishReason: 'stop' });
            c.close();
          } catch (err) {
            c.error(abortSignal?.aborted ? new DOMException('已停止', 'AbortError') : err);
          }
        }
      });
    }
  };
}
