import { ref, reactive, computed, nextTick } from 'vue';
import { host } from './host';
import { pack, unpack } from './files';
import { buildTemplate, templates, blank, cover } from './templates';
export const uid = () =>
  Date.now().toString(36) +
  '-' +
  Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join('');
export const read = (key) => host('read', { key });
export const write = (key, value) => host('write', { key, value: JSON.parse(JSON.stringify(value)) });
export function library(e, bind, name, right, toast, fail) {
  const index = reactive({
    projects: [],
    folders: [],
    team: '我的设计空间',
    user: '设计师',
    brand: ['#2255ee', '#101117', '#f7f6ef', '#ff6434'],
    skills: [],
    staff: {},
    guide: '',
    list: false
  });
  const home = ref(true),
    tabs = ref([]),
    current = ref(''),
    switching = ref(false),
    chat = ref(null),
    hub = ref(null),
    available = ref(false),
    usable = ref(false);
  const get = (id) => index.projects.find((f) => f.id === id);
  const active = computed(() => get(current.value));
  const persist = () => write('index', index);
  const stamp = () => Date.now();
  const newEntry = (name, extra = {}) => ({
    id: uid(),
    name,
    created: stamp(),
    updated: stamp(),
    opened: stamp(),
    folder: '',
    versions: [],
    ...extra
  });
  async function migrate(legacy) {
    if (!legacy?.file || get('legacy')) return;
    const item = newEntry(legacy.name || '上次的设计', { id: 'legacy' });
    await write('file-legacy', { file: legacy.file });
    try {
      item.thumb = cover(e, await unpack(legacy.file));
    } catch {
      toast('上次的稿件无法预览，原稿已保留');
    }
    index.projects.push(item);
  }
  async function init() {
    const saved = await read('index');
    if (saved) Object.assign(index, saved);
    else {
      const legacy = location.search ? null : await host('restore');
      await migrate(legacy);
      for (const n of [16, 3, 0, 4]) {
        const t = templates[n];
        if (legacy?.name === t.name) continue;
        index.projects.push(
          newEntry(t.name, { source: n, thumb: t.thumb, kind: t.kind, opened: 0, sample: true })
        );
      }
      await persist();
    }
    usable.value = true;
  }
  async function saveProject(id, file) {
    const f = get(id);
    if (!f) return;
    await write('file-' + id, { file });
    f.name = name.value.trim() || '未命名项目';
    delete f.source;
    f.updated = stamp();
    f.sample = false;
    try {
      f.thumb = cover(e);
    } catch {
      f.thumb = '';
    }
    await persist();
  }
  const readGraph = async (f) =>
    f.source != null ? buildTemplate(f.source) : unpack((await read('file-' + f.id)).file);
  async function leave() {
    if (chat.value?.busy) throw Error('请等待当前任务完成，或在数字员工面板停止生成');
    await window.flushDraft();
  }
  async function open(spec = {}) {
    if (switching.value || !usable.value) return;
    if (spec.id === current.value && spec.id) {
      home.value = false;
      active.value.opened = stamp();
      await persist();
      return active.value;
    }
    switching.value = true;
    try {
      await leave();
      let f = get(spec.id);
      if (spec.id && (!f || f.trash)) throw Error('文件不可用');
      if (!f || f.id !== current.value) {
        let g;
        if (f) g = await readGraph(f);
        else {
          const t = templates[spec.template],
            copy = get(spec.copy);
          g = spec.graph
            ? spec.graph
            : copy
              ? await readGraph(copy)
              : spec.file
                ? await unpack(spec.file)
                : t
                  ? buildTemplate(t.id)
                  : blank(spec.preset);
          const label =
            spec.name || t?.name || (copy ? copy.name + ' 副本' : spec.preset?.[0] || '未命名项目');
          let unique = label,
            num = 1;
          while (index.projects.some((item) => item.name === unique && !item.trash))
            unique = label + ' ' + ++num;
          f = newEntry(unique, {
            folder: spec.folder ?? copy?.folder ?? '',
            kind: spec.kind ?? t?.kind ?? copy?.kind ?? -1
          });
          if (!g.getPages().length) throw Error('文件中没有页面');
          await write('file-' + f.id, { file: await pack({ graph: g }) });
          try {
            f.thumb = cover(e, g);
          } catch {}
          index.projects.unshift(f);
        }
        if (!g.getPages().length) throw Error('无法读取项目');
        bind(g, f.name);
        current.value = f.id;
        right.value = spec.assistant ? '数字员工' : '设计';
      } else if (spec.assistant) right.value = '数字员工';
      f.opened = stamp();
      if (!tabs.value.includes(f.id)) tabs.value.push(f.id);
      home.value = false;
      await nextTick();
      await persist();
      await chat.value?.ready;
      if (spec.assistant) chat.value?.start(spec.assistant);
      await nextTick();
      requestAnimationFrame(() => {
        if (!e.state.selectedIds.size) e.zoomToFit();
      });
      return f;
    } catch (err) {
      fail(err);
    } finally {
      switching.value = false;
    }
  }
  async function toHome() {
    if (switching.value || home.value) return;
    try {
      await window.flushDraft();
      home.value = true;
    } catch (err) {
      fail(err);
    }
  }
  async function dismiss(id) {
    if (switching.value) return;
    const rest = tabs.value.filter((t) => t !== id);
    if (current.value === id) {
      if (chat.value?.busy) return toast('请先停止当前任务');
      if (!home.value && rest.length) {
        if (!(await open({ id: rest.at(-1) }))) return;
      } else {
        await toHome();
        if (!home.value) return;
        current.value = '';
      }
    }
    tabs.value = rest;
  }
  async function patch(id, delta) {
    const f = get(id);
    if (delta.trash) {
      await dismiss(id);
      if (tabs.value.includes(id)) return;
    }
    if (id === current.value && delta.name) name.value = delta.name;
    Object.assign(f, delta);
    await persist();
  }
  async function snapshot(label) {
    await window.flushDraft();
    const f = active.value;
    const item = { id: uid(), name: label || f.name, when: stamp() };
    await write('version-' + item.id, { file: await pack(e) });
    f.versions.unshift(item);
    await persist();
    toast('已保留当前版本');
  }
  async function restoreVersion(v) {
    const data = await read('version-' + v.id);
    await open({
      file: data.file,
      name: v.name + ' · 恢复版',
      folder: active.value.folder,
      kind: active.value.kind
    });
  }
  return {
    migrate,
    readGraph,
    preview: (g, id) => cover(e, g, id),
    index,
    get,
    open,
    patch,
    init,
    saveProject,
    toHome,
    dismiss,
    snapshot,
    restoreVersion,
    persist,
    active,
    home,
    tabs,
    current,
    switching,
    available,
    usable,
    chat,
    hub
  };
}
