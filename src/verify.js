import { unpack, pack, output, png } from './files';
import { host } from './host';
import { roles, scope, prompt, validate, apply } from './agent';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export async function verify(e, right) {
  const g = e.graph,
    p = e.state.currentPageId,
    roots = g.getChildren(p),
    n = g.getChildren(roots[0].id).find((n) => n.type === 'TEXT');
  const check = (ok, t) => {
    if (!ok) throw Error(t);
    report('通过 ' + t);
  };
  await host('shot', { name: 'overview' });
  const before = n.text;
  e.select([n.id]);
  e.updateNodeWithUndo(n.id, { text: '测试编辑' });
  check(g.getNode(n.id).text === '测试编辑', '文本改写');
  e.undoAction();
  check(g.getNode(n.id).text === before, '撤销');
  e.redoAction();
  check(g.getNode(n.id).text === '测试编辑', '重做');
  e.undoAction();
  e.clearSelection();
  const data = await pack(e);
  await host('draft', { file: data, name: '样例' });
  const fresh = await unpack((await host('restore')).file);
  const list = fresh.getChildren(fresh.getPages()[0].id);
  const count = (graph, r) => 1 + graph.getChildren(r.id).reduce((sum, v) => sum + count(graph, v), 0);
  check(
    list.length === 3 && count(fresh, fresh.getPages()[0]) === count(g, g.getPages()[0]),
    '重开 ' + count(g, g.getPages()[0]) + ' 个节点'
  );
  check(
    fresh.getChildren(list[0].id).some((c) => c.text === '另一种形态'),
    '中文保留'
  );
  for (const frame of roots) {
    const data = png(e, [frame.id]);
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    check(
      view.getUint32(16) === frame.width && view.getUint32(20) === frame.height,
      '画板像素尺寸 ' + frame.width + ' × ' + frame.height
    );
  }
  await output(e, [], '形场 · 设计开放日', 'fig');
  for (let i = 0; i < 3; i++) await output(e, [roots[i].id], ['活动首页', '开场页', '主视觉'][i], 'png');
  await output(e, [roots[1].id], '开场页', 'pptx');
  await output(e, [roots[2].id], '主视觉', 'svg');
  e.replaceGraph(fresh);
  e.zoomToFit();
  const selected = e.getChildren(list[0].id).find((n) => n.text === '设计的');
  e.select([selected.id]);
  await wait(350);
  await host('shot', { name: 'selected' });
  const target = scope(e);
  let rejected = false;
  try {
    validate({ changes: [{ id: 'forbidden', key: 'text', value: '测试' }], layers: [] }, target);
  } catch {
    rejected = true;
  }
  check(rejected, '拒绝越界写入');
  right.value = '数字员工';
  await wait(500);
  await host('shot', { name: 'assistant' });
  if (location.search === '?agent') {
    const response = await host('agent', {
      prompt: prompt(
        roles[0],
        target,
        '只把这一个文本图层的内容精确改为「设计开放周」，不要带引号，不修改其他属性。'
      )
    });
    const plan = validate(JSON.parse(response), target);
    apply(e, plan, roles[0]);
    check(e.getNode(selected.id).text === '设计开放周', '本机智能体返回并应用真实提案');
    e.undoAction();
    check(e.getNode(selected.id).text === '设计的', '智能体修改撤销');
  }
  right.value = '设计';
  e.clearSelection();
  const candidate = validate(
    {
      summary: '测试',
      changes: [],
      layers: [
        {
          type: 'TEXT',
          name: '标题',
          text: '标题',
          x: 30,
          y: 50,
          width: 500,
          height: 100,
          color: '#000000',
          size: 32,
          radius: 0
        }
      ]
    },
    []
  );
  apply(e, candidate, roles[0]);
  check(e.getChildren(e.state.currentPageId).length === 4, '新增提案画板');
  e.undoAction();
  check(e.getChildren(e.state.currentPageId).length === 3, '整批撤销');
  e.select([selected.id]);
  e.duplicateSelected();
  check(e.getSelectedNodes()[0].id !== selected.id, '复制');
  e.undoAction();
  e.clearSelection();
  const shape = e.createShape('RECTANGLE', 10, 20, 60, 80, undefined, '新建测试');
  e.select([shape]);
  e.nudgeSelected(7, 2);
  check(e.getNode(shape).x === 17, '图层位移');
  e.updateNodeWithUndo(shape, { width: 135 });
  check(e.getNode(shape).width === 135, '尺寸改写');
  e.deleteSelected();
  check(!e.getNode(shape), '图层删除');
  const board = e.getChildren(e.state.currentPageId)[1];
  await output(e, [board.id], '重开后演示页', 'pptx');
  e.clearSelection();
  await wait(400);
  e.zoomToFit();
  setTimeout(() => host('done'), 1000);
}
