<script setup>
import { ref, computed, onBeforeUnmount, watch, nextTick } from 'vue';
import { X, ChevronLeft, ChevronRight, RotateCcw, ArrowRight } from 'lucide-vue-next';
import { buildTemplate } from './templates';
import { fitting } from './agent';
import { hex, fill } from './scene';
const { lib, target, fail } = defineProps(['lib', 'target', 'fail']);
const emit = defineEmits(['close']);
let g, timer;
const pages = ref([]),
  page = ref(0),
  label = ref(target.name + ' · 新版'),
  image = ref(''),
  colors = ref([]),
  loading = ref(true),
  error = ref(''),
  saving = ref(false);
const current = computed(() => pages.value[page.value]);
const count = computed(() =>
  pages.value.reduce((n, p) => n + p.fields.filter((f) => f.text !== f.initial).length, 0)
);
async function prepare() {
  try {
    g = typeof target.id === 'number' ? buildTemplate(target.id) : await lib.readGraph(target);
    const swatches = new Map();
    for (const root of g.getChildren(g.getPages()[0].id)) {
      if (root.type !== 'FRAME' || !root.visible || root.locked) continue;
      const fields = [];
      function visit(n) {
        if (!n.visible || n.locked || n.type === 'INSTANCE') return;
        if (n.type === 'TEXT' && n.text.length <= 1200) {
          fields.push({
            id: n.id,
            text: n.text,
            initial: n.text,
            size: n.fontSize,
            newSize: n.fontSize,
            family: n.fontFamily,
            styles: n.styleRuns || []
          });
        }
        if (n.fills.length === 1 && n.fills[0].type === 'SOLID') {
          const color = hex(n.fills[0].color);
          if (!swatches.has(color)) swatches.set(color, { color, initial: color, ids: [] });
          swatches.get(color).ids.push(n.id);
        }
        g.getChildren(n.id).forEach(visit);
      }
      visit(root);
      pages.value.push({ name: root.name, id: root.id, fields });
    }
    colors.value = [...swatches.values()].slice(0, 16);
    if (!pages.value.length) throw Error('该文件首页没有未锁定的画板，请直接打开编辑');
    render();
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}
function render() {
  clearTimeout(timer);
  try {
    for (const p of pages.value)
      for (const v of p.fields) {
        const n = g.getNode(v.id);
        if (n.text === v.text) continue;
        const { adjusted } = fitting(
          { layers: [], changes: [{ id: n.id, key: 'text', value: v.text }] },
          [{ ...n, fontSize: v.size }]
        );
        v.newSize = v.initial === v.text ? v.size : Number(adjusted.changes[1]?.value || v.size);
        g.updateNode(n.id, {
          text: v.text,
          fontSize: v.newSize,
          fontFamily: /[\u3000-\u9fff]/.test(v.text) && v.text !== v.initial ? 'Noto Sans SC' : v.family,
          styleRuns: v.initial === v.text ? JSON.parse(JSON.stringify(v.styles)) : []
        });
      }
    for (const color of colors.value)
      for (const id of color.ids) {
        const f = g.getNode(id).fills[0];
        if (hex(f.color) !== color.color)
          g.updateNode(id, { fills: [{ ...f, color: { ...fill(color.color).color, a: f.color.a } }] });
      }
    image.value = lib.preview(g, current.value.id);
  } catch (err) {
    error.value = err.message;
  }
}
function refresh() {
  clearTimeout(timer);
  timer = setTimeout(render, 180);
}
function reset() {
  for (const p of pages.value) for (const v of p.fields) v.text = v.initial;
  for (const c of colors.value) c.color = c.initial;
  render();
}
async function submit() {
  if (saving.value || loading.value || error.value) return;
  saving.value = true;
  try {
    render();
    if (
      !error.value &&
      (await lib.open({ graph: g, name: label.value.trim() || target.name, kind: target.kind }))
    )
      emit('close');
  } catch (err) {
    fail(err);
  } finally {
    saving.value = false;
  }
}
const ready = prepare();
watch(page, render);
onBeforeUnmount(() => clearTimeout(timer));
defineExpose({ ready, current, submit, render, page, colors });
</script>
<template>
  <div class="shade" @click.self="emit('close')">
    <div class="remix">
      <div class="row top">
        <strong>快速套版</strong><span class="truncate">{{ target.name }}</span
        ><button @click="emit('close')"><X /></button>
      </div>
      <p class="empty" v-if="error || loading">{{ error || '正在加载模板…' }}</p>
      <template v-else>
        <div class="split">
          <div class="preview">
            <img :src="image" />
            <div class="row">
              <button :disabled="page === 0" @click="page--"><ChevronLeft /></button>
              {{ page + 1 }} / {{ pages.length }}
              <button :disabled="page === pages.length - 1" @click="page++"><ChevronRight /></button>
            </div>
          </div>
          <div class="fields">
            <b>文件名</b><input v-model="label" maxlength="60" />
            <hr />
            <b>替换整套模板的纯色</b>
            <div class="row strips">
              <input
                type="color"
                v-for="s in colors"
                v-model="s.color"
                @input="refresh"
                :title="s.initial + ' · ' + s.ids.length + ' 层'"
              />
            </div>
            <hr />
            <div class="row between">
              <b class="truncate">{{ current.name }}</b
              ><small>{{ current.fields.length }} 段文字</small>
            </div>
            <label v-for="v in current.fields" :key="v.id">
              <small class="row"
                ><span class="truncate">{{ v.initial }}</span
                ><span v-if="v.newSize !== v.size">适配至 {{ v.newSize }} px</span></small
              >
              <textarea v-model="v.text" maxlength="1200" rows="1" @input="refresh" />
            </label>
            <p v-if="!current.fields.length">没有可替换的短文本，可以在画布中进一步编辑。</p>
          </div>
        </div>
        <div class="row bottomBar">
          <button @click="reset"><RotateCcw />还原模板</button
          ><small>已改写 {{ count }} 段文案 · 保留源文件</small><span class="flex" /><button
            class="primary"
            @click="submit"
            :disabled="saving"
          >
            创建副本并编辑 <ArrowRight />
          </button>
        </div>
      </template>
    </div>
  </div>
</template>
<style scoped>
.remix {
  display: flex;
  flex-direction: column;
  background: #fff;
  border-radius: 18px;
  width: min(1020px, 92vw);
  height: min(730px, 87vh);
  overflow: hidden;
  box-shadow: 0 12px 50px #0001;
}
.top,
.bottomBar {
  height: 64px;
  gap: 18px;
  padding: 0 22px;
  flex: none;
}
.top strong {
  font-size: 17px;
}
.top span {
  color: var(--sub);
}
.split {
  min-height: 0;
  display: flex;
  flex: 1;
  border-block: 1px solid var(--divider);
}
.preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 17px;
  background: #f5f5f7;
  padding: 26px 28px 12px;
  flex: 1;
  min-width: 0;
}
.preview img {
  flex: 1;
  min-height: 0;
  width: 100%;
  object-fit: contain;
  filter: drop-shadow(0 2px 5px #0001);
}
.fields {
  width: 325px;
  overflow: auto;
  padding: 20px;
}
.fields b {
  display: block;
  padding: 0;
  margin: 6px 0;
}
.fields hr {
  margin: 17px 0;
}
.fields label {
  display: block;
  padding: 2px 0;
}
.fields textarea {
  resize: vertical;
  min-height: 36px;
}
.strips {
  flex-wrap: wrap;
  gap: 8px;
  margin: 13px 0 4px;
}
.strips input {
  width: 28px;
  height: 28px;
}
</style>
