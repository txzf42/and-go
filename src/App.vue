<script setup>
import { reactive, ref, computed, watch, nextTick } from 'vue';
import { createEditor, createDefaultEditorState } from '@open-pencil/core';
import { provideEditor } from '@open-pencil/vue';
import { CanvasRoot, CanvasSurface } from '@open-pencil/vue/canvas';
import {
  House,
  History,
  BookmarkPlus,
  MousePointer2,
  Frame,
  Square,
  Circle,
  PenTool,
  Type,
  Hand,
  Minus,
  ImagePlus,
  Undo2,
  Redo2,
  ChevronDown,
  ChevronRight,
  Plus,
  Search,
  PanelLeft,
  PanelRight,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Layers,
  Component,
  Diamond,
  Group,
  FolderOpen,
  FilePlus,
  Download,
  Save,
  Check,
  Play,
  X,
  ArrowUp,
  ArrowDown,
  Copy,
  Trash2,
  Maximize,
  AlignHorizontalJustifyStart,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  ChevronLeft,
  Focus,
  Scan,
  File,
  SquareDashed,
  Shapes,
  RotateCcw,
  BookOpen,
  Keyboard,
  Sparkles,
  LayoutGrid
} from 'lucide-vue-next';
import { fromUint8Array } from 'js-base64';
import { example, title, fill, stroke, hex, color, presets } from './scene';
import { host } from './host';
import { pack, unpack, output, place, png } from './files';
import { verify } from './verify';
import { shortcuts } from './hotkeys';
import Assistant from './Assistant.vue';
import Persona from './Persona.vue';
import './style.css';
import Home from './Home.vue';
import { library } from './library';

const test = location.search.length > 0;
const graph = example(),
  s = reactive(createDefaultEditorState(graph.getPages()[0].id));
s.theme = 'light';
s.selectionTheme = { color: color('#00b969'), foreground: color('#ffffff') };
s.rulerTheme = { background: color('#ffffff'), tick: color('#c7c8ce'), text: color('#96979b') };
const e = createEditor({ graph, state: s });
provideEditor(e);
const name = ref(title),
  status = ref('正在准备'),
  loaded = ref(false),
  revision = ref(0);
const expanded = reactive(new Set([graph.getChildren(s.currentPageId)[0].id])),
  tab = ref('文件'),
  right = ref('设计'),
  query = ref(''),
  search = ref(false),
  panel = ref(true),
  hide = ref(false);
const menu = ref(''),
  modal = ref(''),
  msg = ref(''),
  renaming = ref(''),
  format = ref('png'),
  scale = ref(1),
  preview = ref(''),
  slideIndex = ref(0),
  busy = ref(false);
const tools = [
  ['SELECT', MousePointer2, 'V', '选择'],
  ['FRAME', Frame, 'F', '画板'],
  ['RECTANGLE', Square, 'R', '矩形'],
  ['ELLIPSE', Circle, 'O', '椭圆'],
  ['LINE', Minus, 'L', '线段'],
  ['PEN', PenTool, 'P', '钢笔'],
  ['TEXT', Type, 'T', '文本'],
  ['HAND', Hand, 'H', '抓手']
];
const icons = {
  FRAME: Frame,
  RECTANGLE: Square,
  ELLIPSE: Circle,
  LINE: Minus,
  TEXT: Type,
  GROUP: Group,
  COMPONENT: Component,
  INSTANCE: Diamond
};
const aligns = [
  AlignHorizontalJustifyStart,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd
];
const palette = computed(() =>
  [...lib.index.brand, '#ffffff', '#2439f5', '#dcff46', '#02b974'].slice(0, 9)
);
const refresh = (fn) =>
  computed(() => {
    void s.sceneVersion;
    void revision.value;
    return fn();
  });
const pages = refresh(() => e.getPages()),
  roots = refresh(() => e.getChildren(s.currentPageId)),
  selected = refresh(() => e.getSelectedNodes()),
  one = computed(() => (selected.value.length === 1 ? selected.value[0] : null));
const targets = computed(() =>
  selected.value.length ? selected.value : roots.value.filter((n) => n.visible)
);
const layers = refresh(() => {
  const list = [];
  function walk(p, depth = 0) {
    for (const n of e.getChildren(p).reverse()) {
      if (!query.value || n.name.toLowerCase().includes(query.value.toLowerCase()))
        list.push({ ...n, depth });
      if (expanded.has(n.id) || query.value) walk(n.id, depth + 1);
    }
  }
  walk(s.currentPageId);
  return list;
});
const components = refresh(() => {
  const list = [];
  function walk(p) {
    for (const n of e.getChildren(p)) {
      if (n.type === 'COMPONENT') list.push(n);
      else if (n.childIds.length) walk(n.id);
    }
  }
  walk(s.currentPageId);
  return list;
});
const fillHex = computed(() => hex(one.value?.fills[0]?.color));
let timer,
  toastTimer,
  queue = Promise.resolve();
function toast(t) {
  msg.value = t;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (msg.value = ''), 3800);
}
function fail(err) {
  report(err + ' ' + err?.stack);
  toast(err.message || String(err));
}
function toggle(key) {
  menu.value = menu.value === key ? '' : key;
}
function close() {
  if (modal.value || menu.value) {
    modal.value = '';
    menu.value = '';
    return true;
  }
  return false;
}
function choose(tool) {
  e.setTool(tool);
  menu.value = '';
}
function fit() {
  e.zoomToFit();
  menu.value = '';
}
let grabbed;
function reorder(n) {
  const id = grabbed;
  grabbed = null;
  if (!id || id === n.id) return;
  const layer = e.getNode(id);
  if (layer?.parentId !== n.parentId) return toast('请在同一父层下调整顺序');
  const index = e.getNode(n.parentId).childIds.indexOf(n.id);
  if (index !== -1) e.reorderChildWithUndo(id, n.parentId, index);
}
function select(n, ev) {
  e.select([n.id], ev?.shiftKey || ev?.metaKey);
}
function focus(n) {
  e.select([n.id]);
  e.zoomToSelection();
}
function change(id, d) {
  if (e.getNode(id)?.locked && !('locked' in d || 'visible' in d)) return toast('请先解锁图层');
  e.updateNodeWithUndo(id, d, '修改属性');
}
function gradient(index, tint) {
  const n = one.value;
  if (!n) return;
  const original = n.fills[0];
  const gradientStops = original?.gradientStops?.map((stop, j) =>
    j === index ? { ...stop, color: color(tint) } : stop
  ) || [
    { color: original?.color || color(lib.index.brand[0]), position: 0 },
    { color: color(lib.index.brand[3]), position: 1 }
  ];
  change(n.id, {
    fills: [
      {
        ...(original || fill('#ffffff')),
        type: original?.gradientStops ? original.type : 'GRADIENT_LINEAR',
        gradientTransform: original?.gradientTransform || {
          m00: 0.35,
          m01: 0.65,
          m02: 0,
          m10: -0.65,
          m11: 0.35,
          m12: 0.65
        },
        gradientStops
      }
    ]
  });
}
function padding(v) {
  const size = Math.max(0, Math.min(2000, +v));
  change(one.value.id, { paddingLeft: size, paddingRight: size, paddingTop: size, paddingBottom: size });
}
function edit(key, value) {
  const n = one.value;
  if (!n) return;
  if (key === 'text') change(n.id, { text: value, styleRuns: [] });
  else if (key === 'fills') change(n.id, { fills: [fill(value)] });
  else if (key === 'strokes') change(n.id, { strokes: [stroke(value, n.strokes[0]?.weight || 1)] });
  else if (key === 'strokeWeight')
    change(n.id, { strokes: [stroke(hex(n.strokes[0]?.color), Math.max(0.1, +value))] });
  else if (key === 'fontFamily' || key === 'textAlignHorizontal') change(n.id, { [key]: value });
  else if (value !== '' && Number.isFinite(+value)) {
    const min = ['width', 'height', 'fontSize'].includes(key) ? 1 : key === 'cornerRadius' ? 0 : -100000;
    change(n.id, {
      [key]:
        key === 'opacity'
          ? Math.max(0, Math.min(1, value / 100))
          : Math.max(min, Math.min(50000, +value))
    });
  }
}
function rename(n, ev, isPage = false) {
  const v = ev.target.value.trim();
  renaming.value = '';
  if (v && v !== n.name) {
    if (isPage) {
      e.renamePage(n.id, v);
      dirty();
    } else e.renameNode(n.id, v);
  }
}
function addFrame([label, w, h]) {
  const x = roots.value.length ? Math.max(...roots.value.map((n) => n.x + n.width)) + 96 : 0;
  const id = e.createShape('FRAME', x, 0, w, h, undefined, label);
  e.select([id]);
  e.zoomToSelection();
  menu.value = '';
}
function center() {
  const { width, height } = e.getViewportSize();
  return e.screenToCanvas(width / 2, height / 2);
}
async function drop(file, pos = center()) {
  try {
    if (file) await place(e, file, pos);
  } catch (err) {
    fail(err);
  }
}
async function insert() {
  menu.value = '';
  await drop(await host('image'));
}
async function dragged(ev) {
  const box = ev.currentTarget.getBoundingClientRect(),
    pos = e.screenToCanvas(ev.clientX - box.x, ev.clientY - box.y);
  for (const f of ev.dataTransfer.files) {
    if (f.size > 80000000) {
      toast('单文件上限为 80 MB');
      return;
    }
    const file = { name: f.name, file: fromUint8Array(new Uint8Array(await f.arrayBuffer())) };
    if (/\.(fig|andgo)$/i.test(f.name)) return replace('open', file);
    await drop(file, pos);
  }
}
const lib = library(e, bind, name, right, toast, fail);
const { home, current, tabs, hub, chat, available, switching, active } = lib;
function dirty() {
  if (!loaded.value || !current.value || switching.value) return;
  revision.value++;
  status.value = '正在保存';
  clearTimeout(timer);
  timer = setTimeout(() => flush().catch(fail), 950);
}
function flush() {
  clearTimeout(timer);
  if (!loaded.value || !current.value || status.value === '已存本机') return queue;
  if (s.editingTextId) {
    timer = setTimeout(() => flush().catch(fail), 1000);
    return;
  }
  const stamp = revision.value,
    id = current.value;
  queue = queue
    .catch(() => {})
    .then(async () => {
      if (stamp !== revision.value) return;
      const file = await pack(e);
      if (stamp !== revision.value) return;
      await lib.saveProject(id, file);
      if (stamp === revision.value) status.value = '已存本机';
    })
    .catch((err) => {
      status.value = '保存失败';
      throw err;
    });
  return queue;
}
window.flushDraft = async () => {
  if (s.editingTextId) {
    e.commitTextEdit();
    status.value = '正在保存';
    revision.value++;
  }
  await nextTick();
  await flush();
  await chat.value?.persist?.();
};
watch(
  () => s.editingTextId,
  (id, old) => {
    if (old && !id) dirty();
  }
);
e.onEditorEvent('history:changed', dirty);
watch([right, panel, hide], () => {
  const z = s.zoom;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (!s.selectedIds.size && z < 0.6) e.zoomToFit();
      else if (s.selectedIds.size) e.revealNodes([...s.selectedIds], 35);
    })
  );
});
watch(name, dirty);
watch(
  () => s.currentPageId,
  () => {
    if (!switching.value) dirty();
  }
);
watch(
  () => [...s.selectedIds],
  (ids) => {
    if (ids.length !== 1) return;
    let n = e.getNode(ids[0]);
    while (n?.parentId) {
      expanded.add(n.parentId);
      n = e.getNode(n.parentId);
    }
  }
);
function bind(g, label) {
  if (s.editingTextId) e.commitTextEdit();
  const old = e.graph;
  e.replaceGraph(g);
  if (old !== g) e.releaseGraphResources?.(old);
  hide.value = false;
  panel.value = true;
  search.value = false;
  menu.value = '';
  modal.value = '';
  status.value = '已存本机';
  expanded.clear();
  query.value = '';
  tab.value = '文件';
  name.value = label;
  revision.value++;
  const first = e.getChildren(s.currentPageId)[0];
  if (first) expanded.add(first.id);
  e.setTool('SELECT');
  e.zoomToFit();
}
async function save() {
  menu.value = '';
  try {
    if (s.editingTextId) e.commitTextEdit();
    const ok = await output(e, [], name.value, 'fig');
    if (ok) toast('已保存可编辑项目副本');
    return ok;
  } catch (err) {
    fail(err);
    return false;
  }
}
async function replace(kind, file) {
  menu.value = '';
  try {
    if (kind === 'open' && !file) {
      file = await host('open');
      if (!file) return;
    }
    if (kind === 'new') {
      await lib.toHome();
      if (home.value) hub.value?.show('新建文件');
      return;
    }
    await lib.open(
      kind === 'open' ? { file: file.file, name: file.name.replace(/\.[^.]+$/, '') } : { template: 16 }
    );
  } catch (err) {
    fail(err);
  }
}
function showExport() {
  menu.value = '';
  if (!targets.value.length) return toast('请先添加画板或图层');
  modal.value = 'export';
}
async function deliver() {
  busy.value = true;
  try {
    const list = targets.value;
    if (
      await output(
        e,
        list.map((n) => n.id),
        list.length === 1 ? list[0].name : name.value,
        format.value,
        scale.value
      )
    ) {
      modal.value = '';
      toast('已导出到所选位置');
    }
  } catch (err) {
    fail(err);
  } finally {
    busy.value = false;
  }
}
const slides = computed(() => roots.value.filter((n) => n.visible));
function play(idx) {
  if (!slides.value.length) return toast('当前页面没有可预览的图层');
  slideIndex.value = (idx + slides.value.length) % slides.value.length;
  try {
    const n = slides.value[slideIndex.value],
      bytes = png(e, [n.id], Math.min(2, 2200 / Math.max(n.width, n.height)));
    if (!bytes) throw Error('无法预览该图层');
    preview.value = 'data:image/png;base64,' + fromUint8Array(bytes);
    modal.value = 'play';
  } catch (err) {
    fail(err);
  }
}
const actions = {
  new: () => replace('new'),
  open: () => replace('open'),
  save,
  export: showExport,
  collapse: () => (hide.value = !hide.value)
};
window.addEventListener(
  'keydown',
  (ev) => {
    if (!modal.value) return;
    if (ev.key === 'Escape') close();
    if (modal.value === 'play' && ['ArrowLeft', 'ArrowRight'].includes(ev.key))
      play(slideIndex.value + (ev.key === 'ArrowLeft' ? -1 : 1));
    ev.stopImmediatePropagation();
  },
  true
);
shortcuts(e, actions, choose, tools, close, drop, () => home.value || !!modal.value || switching.value);
async function ready() {
  report('画布就绪');
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) e.requestRender();
  });
  e.setViewportChrome({ left: 0, top: 58, right: 0, bottom: 0 });
  available.value = await host('status');
  try {
    await lib.init();
    loaded.value = true;
    if (test)
      setTimeout(async () => {
        try {
          await verify(e, right, lib);
        } catch (err) {
          fail(err);
          report('验证失败 ' + err);
          await host('failed');
        }
      }, 500);
  } catch (err) {
    fail(err);
    status.value = '恢复失败';
  }
}
const oldMenu = window.menu;
window.menu = (k) => {
  if (switching.value) return;
  if ((home.value || modal.value) && !['n', 'o'].includes(k)) {
    if (['z', 'Z'].includes(k) && document.activeElement.matches('textarea,input')) oldMenu(k);
    else if (k === 's' && home.value) toast('本机空间会自动保存');
    return;
  }
  oldMenu(k);
};
window.addEventListener('keydown', (ev) => {
  if (home.value && ev.metaKey && ev.key === 'k') {
    ev.preventDefault();
    document.querySelector('.lookup input')?.focus();
  }
  if (home.value && ev.key === 'Escape' && !modal.value) hub.value?.escape();
});
function snapshot() {
  menu.value = '';
  lib.snapshot(name.value).catch(fail);
}
async function restoreVersion(v) {
  modal.value = '';
  try {
    await lib.restoreVersion(v);
  } catch (err) {
    fail(err);
  }
}
</script>
<template>
  <div class="studio" @pointerdown="!$event.target.closest('.popup,.menuButton') && (menu = '')">
    <header @mousedown.self="host('drag')">
      <div class="row titleTools">
        <button title="首页" :class="{ atHome: home }" @click="lib.toHome"><House /></button><i />
        <div
          class="row tablink"
          v-for="id in tabs"
          :key="id"
          :class="{ current: id === current && !home }"
          @click="lib.open({ id })"
          :title="lib.get(id)?.name"
        >
          <PenTool /><span class="truncate">{{ id === current ? name : lib.get(id)?.name }}</span>
          <span class="dot" v-if="id === current && chat?.busy" />
          <button title="关闭标签" @click.stop="lib.dismiss(id)"><X /></button>
        </div>
        <button title="新建文件" @click="actions.new"><Plus /></button>
      </div>
    </header>
    <Home
      v-show="home"
      ref="hub"
      :lib="lib"
      :toast="toast"
      :fail="fail"
      @import="actions.open"
      @help="modal = 'help'"
    />
    <main :inert="home || switching">
      <aside v-show="!hide" class="left">
        <div class="row between">
          <button class="menuButton logo" @click="toggle('file')">
            <span class="mark">✳</span> AND-Go <ChevronDown />
          </button>
          <button title="收起侧栏" @click="hide = true"><PanelLeft /></button>
        </div>
        <div class="popup" v-if="menu === 'file'">
          <button @click="actions.new"><FilePlus />新建项目 <kbd>⌘ N</kbd></button
          ><button @click="actions.open"><FolderOpen />打开项目 <kbd>⌘ O</kbd></button>
          <button @click="save"><Save />保存项目副本 <kbd>⌘ S</kbd></button
          ><button @click="insert"><ImagePlus />置入图片</button>
          <button @click="showExport"><Download />导出 <kbd>⌘ E</kbd></button>
          <hr />
          <button @click="replace('example')"><RotateCcw />重新载入示例</button>
          <button
            @click="
              modal = 'help';
              menu = '';
            "
          >
            <Keyboard />操作指南
          </button>
        </div>
        <div class="row info"><span class="dot" />{{ status }}</div>
        <input
          class="title"
          v-model="name"
          maxlength="60"
          @blur="name = name.trim() || '未命名项目'"
          @keydown.enter="$event.target.blur()"
        />
        <div class="row">
          <div class="seg">
            <button v-for="t in ['文件', '组件']" :class="{ on: t === tab }" @click="tab = t">
              {{ t }}
            </button>
          </div>
          <button title="操作指南" @click="modal = 'help'"><BookOpen /></button>
        </div>
        <template v-if="tab === '文件'">
          <hr />
          <div class="row">
            <b>页面</b><span class="flex" /><button
              title="搜索图层"
              @click="
                search = !search;
                query = '';
              "
            >
              <Search /></button
            ><button
              title="添加页面"
              @click="
                e.addPage('页面 ' + (pages.length + 1));
                dirty();
              "
            >
              <Plus />
            </button>
          </div>
          <div class="pages">
            <div
              v-for="p in pages"
              :key="p.id"
              class="row item"
              :class="{ active: p.id === s.currentPageId }"
              @click="e.switchPage(p.id)"
              @dblclick="renaming = p.id"
            >
              <input
                v-if="renaming === p.id"
                :ref="(el) => el?.focus()"
                :value="p.name"
                @keydown.enter="$event.target.blur()"
                @blur="rename(p, $event, true)"
              />
              <template v-else><File />{{ p.name }}</template>
            </div>
          </div>
          <hr />
          <div class="row between">
            <b>设计图层</b><small>{{ roots.length }}</small>
          </div>
          <input v-if="search" v-model="query" placeholder="搜索图层名称" />
          <div class="tree">
            <div
              v-for="n in layers"
              :key="n.id"
              :style="{ paddingLeft: Math.min(n.depth * 14, 88) + 'px' }"
              class="layer row"
              :draggable="!n.locked && renaming !== n.id"
              @dragstart="
                grabbed = n.id;
                $event.dataTransfer.setData('text/plain', n.name);
              "
              @dragover.prevent
              @drop.prevent="reorder(n)"
              @dragend="grabbed = null"
              :class="{ picked: s.selectedIds.has(n.id), muted: !n.visible }"
              @click="select(n, $event)"
              @dblclick="focus(n)"
            >
              <button
                class="tiny"
                :style="{ visibility: n.childIds.length ? 'visible' : 'hidden' }"
                @click.stop="expanded.has(n.id) ? expanded.delete(n.id) : expanded.add(n.id)"
              >
                <component :is="expanded.has(n.id) ? ChevronDown : ChevronRight" />
              </button>
              <component :is="icons[n.type] || Shapes" />
              <span
                class="truncate"
                :title="n.name"
                @dblclick.stop="renaming = n.id"
                v-if="renaming !== n.id"
                >{{ n.name }}</span
              >
              <input
                v-else
                :ref="(el) => el?.focus()"
                :value="n.name"
                @keydown.enter="$event.target.blur()"
                @blur="rename(n, $event)"
              />
              <button
                class="reveal"
                :class="{ show: n.locked }"
                @click.stop="change(n.id, { locked: !n.locked })"
              >
                <component :is="n.locked ? Lock : LockOpen" />
              </button>
              <button
                class="reveal"
                :class="{ show: !n.visible }"
                @click.stop="change(n.id, { visible: !n.visible })"
              >
                <component :is="n.visible ? Eye : EyeOff" />
              </button>
            </div>
            <div class="hint" v-if="!layers.length">
              {{ query ? '没有匹配的图层' : '在画布上绘制，或从右侧新建画板。' }}
            </div>
          </div>
        </template>
        <template v-else
          ><hr />
          <b>本页组件</b>
          <div class="hint">将常用图层转为主组件，点击下方组件即可创建实例。</div>
          <button class="outline" :disabled="!selected.length" @click="e.createComponentFromSelection()">
            <Component />创建主组件
          </button>
          <div class="tree">
            <button
              v-for="n in components"
              @click="e.createInstanceFromComponent(n.id, center().x, center().y)"
            >
              <Component />{{ n.name }}
            </button>
          </div>
        </template>
        <div class="row bottom">
          <button title="保存副本" @click="save"><Save /> 保存副本</button><span class="flex" /><button
            title="撤销"
            @click="e.undoAction()"
          >
            <Undo2 /></button
          ><button title="重做" @click="e.redoAction()"><Redo2 /></button>
        </div>
      </aside>
      <section class="viewport" @dragover.prevent @drop.prevent="dragged">
        <CanvasRoot show-rulers @ready="ready" @failed="fail"
          ><CanvasSurface class="surface"
        /></CanvasRoot>
        <div
          v-if="!roots.length && !home && s.activeTool === 'SELECT' && !s.editingTextId"
          class="firstRun"
        >
          <template v-if="chat?.preview.length && !chat.stale">
            <div class="row"><Sparkles />方案预览 · 尚未写入画布</div>
            <img :src="chat.preview[chat.slide]" />
            <div class="row">
              <template v-if="chat.preview.length > 1"
                ><button @click="chat.step(-1)"><ChevronLeft /></button>{{ chat.slide + 1 }} /
                {{ chat.preview.length }}<button @click="chat.step(1)"><ChevronRight /></button
              ></template>
              <button class="primary" @click="chat.accept">应用到画布</button>
            </div>
          </template>
          <template v-else-if="chat?.busy">
            <Persona
              :i="Math.max(0, ['界面', '演示', '运营', '文案', '评审', '品牌'].indexOf(chat.role.label))"
            />
            <h2>{{ chat.role.name }}</h2>
            <div class="row">{{ chat.stage }} · {{ chat.seconds }} 秒</div>
            <button @click="chat.stop">停止任务</button>
          </template>
          <template v-else>
            <span class="mark">✳</span>
            <h2>从这里开始设计</h2>
            <div class="row">
              <button v-for="p in presets.slice(0, 3)" @click="addFrame(p)"><Frame />{{ p[0] }}</button>
            </div>
            <div class="row">
              <button @click="insert"><ImagePlus />置入图片</button
              ><button
                @click="
                  right = '数字员工';
                  hide = false;
                  panel = true;
                "
              >
                <Sparkles />找数字员工
              </button>
            </div>
          </template>
        </div>
        <div class="toolbar row" @mousedown.prevent>
          <button
            v-for="[id, icon, k, label] in tools"
            :class="{ active: s.activeTool === id }"
            :title="label + '  ' + k"
            @click="choose(id)"
          >
            <component :is="icon" />
          </button>
          <i /><button title="置入图片" @click="insert"><ImagePlus /></button
          ><button class="menuButton" title="新建画板" @click="toggle('frame')"><LayoutGrid /></button>
        </div>
        <div class="popup frameMenu" v-if="menu === 'frame'">
          <button v-for="p in presets" @click="addFrame(p)">
            {{ p[0] }} <kbd>{{ p[1] }} × {{ p[2] }}</kbd>
          </button>
        </div>
        <button class="restore" v-if="hide" @click="hide = false"><PanelLeft /></button>
        <div class="zoom row">
          <button title="缩小" @click="e.zoomToLevel(s.zoom / 1.2)"><Minus /></button>
          <button class="menuButton" @click="toggle('zoom')">
            {{ Math.round(s.zoom * 100) }}% <ChevronDown />
          </button>
          <button title="放大" @click="e.zoomToLevel(s.zoom * 1.2)"><Plus /></button><i /><button
            title="适应画布"
            @click="fit"
          >
            <Maximize /></button
          ><button title="属性面板" @click="panel = !panel"><PanelRight /></button>
        </div>
        <div class="popup zoomMenu" v-if="menu === 'zoom'">
          <button @click="fit">适应全部 <kbd>⇧ 1</kbd></button
          ><button
            @click="
              e.zoomToSelection();
              close();
            "
          >
            聚焦选区 <kbd>⇧ 2</kbd></button
          ><button
            v-for="v in [50, 100, 200]"
            @click="
              e.zoomToLevel(v / 100);
              close();
            "
          >
            {{ v }}%
          </button>
        </div>
        <div v-if="!loaded" class="loading">正在准备画布…</div>
      </section>
      <aside v-show="!hide && panel" class="right" :class="{ wide: right === '数字员工' }">
        <div class="row">
          <span class="avatar">{{ lib.index.user.slice(0, 1) }}</span><span class="flex" /><button
            title="预览画板"
            @click="
              play(
                Math.max(
                  0,
                  slides.findIndex((n) => n.id === one?.id)
                )
              )
            "
          >
            <Play /></button
          ><button class="primary" @click="showExport">导出</button>
        </div>
        <div class="seg">
          <button v-for="t in ['设计', '数字员工']" :class="{ on: t === right }" @click="right = t">
            <Sparkles v-if="t === '数字员工'" />{{ t }}
          </button>
        </div>
        <Assistant
          v-if="current"
          :key="current"
          ref="chat"
          :project="current"
          :index="lib.index"
          :toast="toast"
          v-show="right === '数字员工'"
          :e="e"
          :revision="revision"
          :available="available"
        />
        <div class="props" v-show="right === '设计'">
          <template v-if="!selected.length">
            <h3>页面</h3>
            <div class="row">
              <label class="field"
                ><input
                  type="color"
                  :value="hex(s.pageColor)"
                  @change="
                    e.setPageColor(color($event.target.value));
                    dirty();
                  "
                />{{ hex(s.pageColor).slice(1).toUpperCase() }}</label
              ><small>100%</small>
            </div>
            <hr />
            <h3>新建画板</h3>
            <button class="preset" v-for="p in presets" @click="addFrame(p)">
              <Frame />{{ p[0] }}<kbd>{{ p[1] }} × {{ p[2] }}</kbd>
            </button>
            <hr />
            <h3>本地色板</h3>
            <div class="row colors">
              <button
                v-for="c in palette"
                :style="{ background: c }"
                :title="'页面底色 ' + c"
                @click="
                  e.setPageColor(color(c));
                  dirty();
                "
              />
            </div>
            <hr />
            <h3>画板导航</h3>
            <button
              v-for="n in roots.filter((n) => n.type === 'FRAME')"
              class="preset"
              @click="focus(n)"
            >
              <Focus /><span class="truncate">{{ n.name }}</span>
            </button>
          </template>
          <template v-else>
            <div class="row propTitle">
              <b>{{
                one
                  ? {
                      FRAME: '画板',
                      TEXT: '文本',
                      ELLIPSE: '椭圆',
                      RECTANGLE: '矩形',
                      COMPONENT: '主组件',
                      GROUP: '编组',
                      INSTANCE: '实例'
                    }[one.type] || '图层'
                  : '已选 ' + selected.length + ' 层'
              }}</b><span class="flex" /><button title="聚焦" @click="e.zoomToSelection()">
                <Focus /></button
              ><button title="复制图层" @click="e.duplicateSelected()"><Copy /></button
              ><button title="删除" @click="e.deleteSelected()"><Trash2 /></button>
            </div>
            <div class="row between align">
              <button
                v-for="(icon, j) in aligns"
                :title="['左对齐', '水平居中', '右对齐', '顶对齐', '垂直居中', '底对齐'][j]"
                @click="
                  e.alignNodes(
                    [...s.selectedIds],
                    j < 3 ? 'horizontal' : 'vertical',
                    ['min', 'center', 'max'][j % 3]
                  )
                "
              >
                <component :is="icon" />
              </button>
            </div>
            <template v-if="one">
              <div class="grid">
                <label
                  class="field"
                  v-for="[k, t] in [
                    ['x', '横'],
                    ['y', '纵'],
                    ['width', '宽'],
                    ['height', '高'],
                    ['rotation', '旋转'],
                    ['cornerRadius', '圆角']
                  ]"
                  >{{ t
                  }}<input
                    type="number"
                    :value="+one[k]?.toFixed(2)"
                    @change="edit(k, $event.target.value)"
                    @keydown.enter="$event.target.blur()"
                /></label>
              </div>
              <hr />
              <template v-if="['FRAME', 'COMPONENT'].includes(one.type)">
                <h3>布局</h3>
                <select :value="one.layoutMode" @change="e.setLayoutMode(one.id, $event.target.value)">
                  <option value="NONE">自由布局</option>
                  <option value="HORIZONTAL">水平排列</option>
                  <option value="VERTICAL">垂直排列</option>
                  <option value="GRID">网格排列</option>
                </select>
                <div v-if="one.layoutMode !== 'NONE'" class="grid">
                  <label class="field"
                    >间距<input
                      type="number"
                      :value="one.itemSpacing"
                      @change="edit('itemSpacing', $event.target.value)"
                  /></label>
                  <label class="field"
                    >内边距<input
                      type="number"
                      min="0"
                      :value="one.paddingLeft"
                      @change="padding($event.target.value)"
                  /></label>
                </div>
                <label class="row"
                  ><input
                    type="checkbox"
                    :checked="one.clipsContent"
                    @change="change(one.id, { clipsContent: $event.target.checked })"
                  />裁剪溢出内容</label
                >
                <hr
              /></template>
              <template v-if="one.type === 'TEXT'">
                <h3>文字</h3>
                <textarea :value="one.text" @change="edit('text', $event.target.value)"></textarea>
                <select :value="one.fontFamily" @change="edit('fontFamily', $event.target.value)">
                  <option v-for="f in new Set([one.fontFamily, 'Noto Sans SC', 'Inter'])">
                    {{ f }}
                  </option>
                </select>
                <div class="grid">
                  <label class="field"
                    >字号<input
                      type="number"
                      :value="one.fontSize"
                      @change="edit('fontSize', $event.target.value)"
                  /></label>
                  <select :value="one.fontWeight" @change="edit('fontWeight', $event.target.value)">
                    <option value="400">常规</option>
                    <option value="500">中等</option>
                    <option value="700">粗体</option>
                    <option value="900">特粗</option>
                  </select>
                </div>
                <select
                  :value="one.textAlignHorizontal"
                  @change="edit('textAlignHorizontal', $event.target.value)"
                >
                  <option value="LEFT">左对齐</option>
                  <option value="CENTER">居中</option>
                  <option value="RIGHT">右对齐</option>
                </select>
                <hr />
              </template>
              <div class="row between">
                <b>填充</b><span class="flex" /><button
                  v-if="one.fills[0]?.type === 'SOLID'"
                  @click="gradient()"
                >
                  转为渐变</button
                ><button
                  v-if="one.fills[0]?.gradientStops"
                  @click="edit('fills', hex(one.fills[0].gradientStops[0].color))"
                >
                  转为纯色</button
                ><button
                  @click="one.fills.length ? change(one.id, { fills: [] }) : edit('fills', '#dedede')"
                >
                  <component :is="one.fills.length ? Minus : Plus" />
                </button>
              </div>
              <div class="row">
                <div class="row field" v-if="one.fills[0]?.gradientStops" style="overflow: auto">
                  <input
                    type="color"
                    v-for="(stop, j) in one.fills[0].gradientStops"
                    :value="hex(stop.color)"
                    :title="'色标 ' + (j + 1)"
                    @change="gradient(j, $event.target.value)"
                  />
                </div>
                <label class="field" v-else
                  ><input
                    type="color"
                    :value="fillHex"
                    @change="edit('fills', $event.target.value)" /><input
                    :value="fillHex.slice(1).toUpperCase()"
                    maxlength="7"
                    @change="
                      /^#?[a-f0-9]{6}$/i.test($event.target.value) && edit('fills', $event.target.value)
                    "
                    @keydown.enter="$event.target.blur()"
                /></label>
                <label class="field opacity"
                  ><input
                    type="number"
                    :value="Math.round(one.opacity * 100)"
                    @change="edit('opacity', $event.target.value)"
                  />%</label
                >
              </div>
              <div class="row colors">
                <button
                  v-for="c in palette"
                  :style="{ background: c }"
                  :title="c"
                  @click="edit('fills', c)"
                />
              </div>
              <hr />
              <div class="row between">
                <b>描边</b
                ><button
                  @click="
                    one.strokes.length ? change(one.id, { strokes: [] }) : edit('strokes', '#101117')
                  "
                >
                  <component :is="one.strokes.length ? Minus : Plus" />
                </button>
              </div>
              <div v-if="one.strokes.length" class="grid">
                <label class="field"
                  ><input
                    type="color"
                    :value="hex(one.strokes[0].color)"
                    @change="edit('strokes', $event.target.value)"
                  />{{ hex(one.strokes[0].color).slice(1) }}</label
                ><label class="field"
                  >粗细<input
                    type="number"
                    :value="one.strokes[0].weight"
                    @change="edit('strokeWeight', $event.target.value)"
                /></label>
              </div>
            </template>
            <hr />
            <div class="grid">
              <button @click="e.bringForward()"><ArrowUp />上移</button
              ><button @click="e.sendBackward()"><ArrowDown />下移</button>
              <button @click="e.groupSelected()"><Group />编组</button
              ><button @click="e.ungroupSelected()" :disabled="!e.canUngroupSelection()">
                取消编组
              </button>
              <button @click="e.wrapInAutoLayout()">自动布局</button
              ><button @click="e.createComponentFromSelection()">创建组件</button>
            </div>
            <div class="grid" v-if="selected.length > 1">
              <button @click="e.distributeNodes([...s.selectedIds], 'horizontal')">水平等距</button
              ><button @click="e.distributeNodes([...s.selectedIds], 'vertical')">垂直等距</button>
              <button
                v-for="[op, t] in [
                  ['UNION', '联集'],
                  ['SUBTRACT', '减去'],
                  ['INTERSECT', '交集'],
                  ['EXCLUDE', '排除']
                ]"
                @click="e.booleanOperationSelected(op)"
              >
                {{ t }}
              </button>
            </div>
            <hr />
            <button class="outline" @click="right = '数字员工'"><Sparkles />让数字员工修改</button>
          </template>
        </div>
      </aside>
    </main>
    <div v-if="modal" class="shade" :class="{ dark: modal === 'play' }" @click.self="close">
      <template v-if="modal === 'play'">
        <img :src="preview" /><button class="quit" @click="close"><X /></button>
        <div class="controls row">
          <button @click="play(slideIndex - 1)"><ChevronLeft /></button>{{ slideIndex + 1 }} /
          {{ slides.length }}<button @click="play(slideIndex + 1)"><ChevronRight /></button>
        </div>
      </template>
      <div v-else class="box">
        <div class="row between">
          <h2>{{ modal === 'versions' ? '版本历史' : modal === 'export' ? '导出' : '操作指南' }}</h2>
          <button @click="close"><X /></button>
        </div>
        <template v-if="modal === 'versions'">
          <p>点击版本会新建恢复副本，原文件保持不变。</p>
          <div style="max-height: 48vh; overflow: auto">
            <button class="preset" v-for="v in active?.versions" @click="restoreVersion(v)">
              <History /><span class="truncate">{{ v.name }}</span
              ><kbd>{{ new Date(v.when).toLocaleString() }}</kbd>
            </button>
          </div>
          <button
            class="primary"
            @click="
              snapshot();
              close();
            "
          >
            保留当前版本
          </button>
        </template>
        <template v-else-if="modal === 'export'">
          <p>{{ selected.length ? '当前选区' : '当前页面' }} · {{ targets.length }} 个对象</p>
          <select v-model="format">
            <option value="png">PNG · 位图</option>
            <option value="zip">ZIP · 逐个导出 PNG</option>
            <option value="pdf">PDF · 多页预览</option>
            <option value="svg">SVG · 矢量图</option>
            <option value="pptx">PPTX · 演示文稿</option>
          </select>
          <select v-if="['png', 'zip'].includes(format)" v-model="scale">
            <option v-for="n in [1, 2, 3]" :value="n">{{ n }} 倍尺寸</option>
          </select>
          <p>
            {{
              format === 'zip'
                ? '每个对象分别保存为一张图片，按画布图层顺序打包。'
                : format === 'pdf'
                  ? '每个对象各占一页，按原像素尺寸导出为图片，不可编辑文字。'
                  : format === 'pptx'
                    ? '每个顶层画板一页。文字和基础形状优先保留，裁剪或复杂效果可能转为图片。'
                    : '多个对象会按当前排布合并导出。单独导出请先选择一个画板。'
            }}
          </p>
          <button class="primary" :disabled="busy" @click="deliver">
            <Download />{{ busy ? '正在生成…' : '选择保存位置' }}
          </button>
        </template>
        <template v-else
          ><p>双击图层图标聚焦，双击名称重命名。双击画布文字或在右侧改文案。按住空格拖动画布。</p>
          <div
            class="row between"
            v-for="[k, v] in [
              ['选择 / 画板 / 文字', 'V  /  F  /  T'],
              ['矩形 / 椭圆 / 钢笔', 'R  /  O  /  P'],
              ['适应全部 / 聚焦选区', '⇧ 1  /  ⇧ 2'],
              ['复制图层 / 编组', '⌘ D  /  ⌘ G'],
              ['撤销 / 重做', '⌘ Z  /  ⇧ ⌘ Z'],
              ['保存副本 / 打开', '⌘ S  /  ⌘ O'],
              ['导出 / 收起面板', '⌘ E  /  Tab']
            ]"
          >
            {{ k }}<kbd>{{ v }}</kbd>
          </div>
          <p>
            项目使用 .fig
            设计文件交接。本机按文件自动保存，可从菜单保留历史版本。数字员工只在发送需求后联网。
          </p>
        </template>
      </div>
    </div>
    <div v-if="switching" class="blocker"></div>
    <div v-if="msg" class="toast">{{ msg }}</div>
  </div>
</template>
