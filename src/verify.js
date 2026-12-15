import { renderCovers } from './templates';
import { unpack, pack, output, png } from './files';
import { host } from './host';
import { roles, scope, validate, apply } from './agent';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export async function verify(e, right, lib) {
  await host('shot', { name: 'home' });
  const hub = lib.hub.value;
  const shot = async (name) => {
    await wait(380);
    await host('shot', { name });
  };
  hub.choose(2);
  await shot('posters');
  hub.choose(2);
  hub.go('数字员工');
  await shot('staff');
  hub.go('模板库');
  await shot('library');
  hub.go('最近');
  hub.show('新建文件');
  await shot('new');
  hub.escape();
  const first = lib.index.projects.find((f) => f.source === 16).id;
  await lib.open({ id: first });
  await wait(400);
  const g = e.graph,
    p = e.state.currentPageId,
    roots = g.getChildren(p),
    n = g.getChildren(roots[0].id).find((n) => n.type === 'TEXT');
  const check = (ok, t) => {
    if (!ok) throw Error(t);
    report('通过 ' + t);
  };

  await host('shot', { name: 'overview' });
  await renderCovers(e);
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
  const legacy = await host('restore');
  await lib.migrate(legacy);
  await lib.migrate(legacy);
  const migrated = await lib.readGraph(lib.get('legacy'));
  check(
    count(migrated, migrated.getPages()[0]) === count(g, g.getPages()[0]) &&
      lib.index.projects.filter((p) => p.id === 'legacy').length === 1 &&
      (await host('restore')).file === data,
    '旧稿无损迁移且不重复'
  );
  for (const frame of roots) {
    const data = png(e, [frame.id]);
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    check(
      view.getUint32(16) === frame.width && view.getUint32(20) === frame.height,
      '画板像素尺寸 ' + frame.width + ' × ' + frame.height
    );
  }
  for (const type of ['zip', 'pdf'])
    await output(
      e,
      roots.map((n) => n.id),
      '形场三张',
      type
    );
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
  const chat = lib.chat.value;
  await chat.ask(0);
  check(
    chat.messages.length === 2 && chat.plan?.state === '答复',
    '对话框架与离线评审 ' + (chat.feedback || '')
  );
  await chat.ask(2);
  check(chat.plan?.state === '待确认', '品牌色提案');
  await shot('proposal');
  e.clearSelection();
  await wait(20);
  check(chat.stale, '目标变化拦截');
  e.select([selected.id]);
  await wait(20);
  chat.accept();
  check(chat.plan.state === '已应用', '应用品牌色');
  e.undoAction();
  await chat.switchThread();
  if (location.search === '?agent') {
    chat.q = '只把这个文字层的文案精确改成「设计开放周」，不要带引号。不要修改其他属性。';
    await chat.ask();
    report('智能体 ' + (chat.feedback || chat.plan?.state));
    await shot('live');
    chat.accept();
    check(e.getNode(selected.id).text === '设计开放周', '本机智能体返回并应用真实提案');
    chat.q = '延续上一个要求，只把刚才的新文案最后一个字改成「月」，其他字不变。';
    await chat.ask();
    report('第二轮 ' + (chat.feedback || chat.plan?.state));
    await shot('live2');
    chat.accept();
    check(e.getNode(selected.id).text === '设计开放月', '第二轮提案');
    e.undoAction();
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
  await lib.snapshot('初稿');
  const f = await lib.open({ template: 0 });
  check(e.getChildren(e.state.currentPageId).length === 3, '三页演示文稿');
  await output(
    e,
    e.getChildren(e.state.currentPageId).map((n) => n.id),
    '品牌发布三页',
    'pptx'
  );
  await shot('deck');
  const heading = e
    .getChildren(e.getChildren(e.state.currentPageId)[0].id)
    .find((n) => n.text === 'AURA');
  e.updateNodeWithUndo(heading.id, { text: '品牌' });
  await lib.toHome();
  await lib.patch(f.id, { pin: true, folder: '发布会', name: '春季发布会', shared: true });
  await lib.open({ id: first });
  check(
    lib.chat.value.threads.some((t) => t.messages.length >= 4),
    '项目对话重开'
  );
  await lib.open({ id: f.id });
  check(
    e.getChildren(e.getChildren(e.state.currentPageId)[0].id).some((n) => n.text === '品牌'),
    '自动保存及跨项目切换'
  );
  await lib.toHome();
  await lib.patch(f.id, { trash: true });
  check(!lib.tabs.value.includes(f.id) && lib.get(f.id).trash, '回收站与关闭标签');
  await lib.patch(f.id, { trash: false });
  await lib.open({ copy: f.id });
  check(lib.current.value !== f.id && e.getChildren(e.state.currentPageId).length === 3, '模板副本');
  await lib.restoreVersion(lib.get(first).versions[0]);
  check(
    lib.current.value !== first && e.getChildren(e.state.currentPageId).length === 3,
    '版本恢复不覆盖原文件'
  );
  await lib.toHome();
  hub.go('模板库');
  hub.show(
    '快速套版',
    hub.results.find((t) => t.id === 2)
  );
  await wait(100);
  await hub.remix.ready;
  hub.remix.current.fields.find((v) => v.initial === '新春').text = '上新季';
  hub.remix.render();
  await shot('remix');
  await hub.remix.submit();
  check(
    e.getChildren(e.getChildren(e.state.currentPageId)[0].id).some((n) => n.text === '上新季'),
    '离线套版并生成副本'
  );
  await lib.toHome();
  hub.go('最近');
  await lib.open({ id: first });
  await wait(400);
  if (location.search === '?agent') {
    await lib.toHome();
    hub.go('最近');
    hub.choose(1);
    hub.q =
      '直接生成两页设计开放日演示文稿。第一页标题是创意开放日，第二页是议程（共创、分享、交流）。每页严格 5 个简洁图层，深蓝和白色，不用编造数据，不要只给建议。';
    await hub.start(1, true);
    await wait(800);
    const flow = lib.chat.value;
    await shot('generating');
    for (let i = 0; i < 310 && flow.busy; i++) await wait(500);
    report('首页生成 ' + (flow.feedback || flow.plan?.state) + ' ' + flow.preview?.length);
    await shot('generated');
    check(flow.preview.length === 2, '首页生成双页预览');
    flow.accept();
    check(e.getChildren(e.state.currentPageId).length === 2, '首页应用两页提案');
    await shot('accepted');
    e.undoAction();
    check(!e.getChildren(e.state.currentPageId).length, '两页整批撤销');
  }
  await lib.toHome();
  await host('resize', { small: true });
  await shot('compact');
  await lib.open({ id: first });
  right.value = '数字员工';
  await shot('compact-editor');
  await host('resize', { small: false });
  right.value = '设计';
  await lib.toHome();
  hub.go('数字员工');
  hub.show('岗位详情', 0);
  await shot('role');
  hub.escape();
  hub.go('最近');
  hub.show('连接 Agent');
  await shot('connect');
  hub.escape();
  hub.show('空间设置');
  await shot('brand');
  hub.escape();
  const buttons = [...document.querySelectorAll('.actions button')];
  buttons.at(-1).click();
  await wait(30);
  const create = document.querySelector('.home .choices');
  check(create, '点击新建文件打开尺寸列表');
  create.children[1].click();
  create.parentElement.querySelector('button.primary').click();
  for (let n = 0; n < 100 && lib.home.value; n++) await wait(25);
  await wait(180);
  const frame = e.getChildren(e.state.currentPageId)[0];
  check(frame?.width === 1440 && frame.height === 900, '从首页点击新建网页画板');
  await lib.toHome();
  await lib.open({ id: first });
  await wait(500);
  await host('done');
}
