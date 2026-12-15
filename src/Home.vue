<script setup>
import { computed, ref, nextTick, watch } from 'vue';
import {
  Clock3,
  FolderClosed,
  Trash2,
  Search,
  PanelsTopLeft,
  Presentation,
  Image,
  Plus,
  ArrowUp,
  Upload,
  Plug,
  ChevronDown,
  ChevronRight,
  Settings2,
  LibraryBig,
  Layers,
  History,
  LayoutGrid,
  List,
  Ellipsis,
  Star,
  X,
  PenTool,
  Files,
  PenLine,
  FilePlus,
  FolderInput,
  RotateCcw,
  BookOpen,
  Paperclip,
  Bot,
  Check,
  Command,
  Shapes,
  ArrowUpRight,
  FileText,
  Palette,
  CheckCircle2,
  HardDrive,
  ArrowLeft
} from 'lucide-vue-next';
import { host } from './host';
import { uid } from './library';
import { templates, kinds } from './templates';
import { roles, skills } from './agent';
import { presets } from './scene';
import Persona from './Persona.vue';
import Remix from './Remix.vue';
import './home.css';
const { lib, toast, fail } = defineProps(['lib', 'toast', 'fail']);
const emit = defineEmits(['import', 'help']);
const { index: db, open, get, persist, patch, available } = lib;
const area = ref('最近'),
  search = ref(''),
  folder = ref(''),
  category = ref(-1),
  q = ref(''),
  sheet = ref(''),
  popup = ref(''),
  order = ref('浏览时间'),
  filter = ref(-2),
  edit = ref(''),
  target = ref(null),
  entry = ref(null),
  role = ref(-1),
  skill = ref(''),
  brief = ref(null),
  input = ref(null),
  viewport = ref(null),
  pick = ref(0),
  config = ref({}),
  custom = ref({}),
  agentPath = ref(''),
  point = ref({}),
  width = ref(1440),
  height = ref(900),
  dragging = ref('');
const nav = [
  ['最近', Clock3],
  ['草稿箱', Files],
  ['模板库', LibraryBig],
  ['数字员工', Bot],
  ['回收站', Trash2]
];
const kindsUI = [
  ['生成 UI', PanelsTopLeft, 0],
  ['生成运营物料', Image, 2],
  ['生成 PPT', Presentation, 1]
];
const title = computed(() =>
  search.value ? '搜索结果' : area.value === '最近' ? '最近文件' : folder.value || area.value
);
const allSkills = computed(() => [...skills, ...db.skills]);
const selectedSkill = computed(() => allSkills.value.find((s) => s.id === skill.value));
const pinned = computed(() => db.projects.filter((f) => f.pin && !f.trash));
const inspirations = computed(() =>
  category.value < 0 ? templates.slice(0, 5) : templates.filter((t) => t.kind === category.value)
);
const results = computed(() => {
  const trash = area.value === '回收站',
    library = area.value === '模板库';
  const list = db.projects.filter(
    (f) =>
      !!f.trash === trash &&
      (library
        ? f.shared
        : search.value
          ? true
          : area.value === '草稿箱'
            ? !f.folder
            : area.value === '项目'
              ? !folder.value || f.folder === folder.value
              : true)
  );
  if (library) list.push(...templates);
  return list
    .filter(
      (f) =>
        (filter.value === -2 || filter.value === f.kind) &&
        f.name.toLowerCase().includes(search.value.trim().toLowerCase())
    )
    .sort((a, b) =>
      order.value === '名称' ? a.name.localeCompare(b.name, 'zh') : (b[sort()] || 0) - (a[sort()] || 0)
    );
});
const sort = () =>
  order.value === '修改时间' ? 'updated' : order.value === '创建时间' ? 'created' : 'opened';
const isTemplate = (f) => typeof f.id === 'number';
function when(n) {
  if (!n) return '';
  const m = Math.floor((Date.now() - n) / 60000);
  return m < 1
    ? '刚刚'
    : m < 60
      ? m + ' 分钟前'
      : m < 1440
        ? Math.floor(m / 60) + ' 小时前'
        : new Date(n).toLocaleDateString();
}
function go(a, dir = '') {
  area.value = a;
  folder.value = dir;
  search.value = '';
  popup.value = '';
  sheet.value = '';
  filter.value = -2;
  viewport.value?.scrollTo(0, 0);
}
function toggle(t) {
  popup.value = popup.value === t ? '' : t;
}
function show(s, f = null) {
  popup.value = '';
  sheet.value = s;
  target.value = f;
  edit.value = '';
  if (s === '空间设置') {
    const { user, team, guide, brand } = db;
    config.value = { user, team, guide, brand: [...brand] };
  }
  if (s === '岗位详情') config.value = { skill: roles[f].skill, note: '', ...db.staff[f] };
  if (s === '重命名') edit.value = f.name;
  if (s === '重命名项目') edit.value = folder.value;
  if (s === '新建文件') {
    pick.value = category.value < 0 ? -1 : category.value;
  }
  if (s === '连接 Agent') detect();
  if (s === '自定义技能') custom.value = { id: uid(), name: '', body: '', ...f };
  nextTick(() => entry.value?.focus?.());
}
async function detect() {
  agentPath.value = await host('locate');
  available.value = !!agentPath.value;
}
function escape() {
  if (popup.value) popup.value = '';
  else if (sheet.value) sheet.value = '';
  else search.value = '';
}
function choose(k) {
  category.value = category.value === k ? -1 : k;
  role.value = category.value;
  skill.value = '';
  input.value?.focus();
}
async function attach(asSkill = false) {
  try {
    const a = await host('brief');
    if (a) {
      if (asSkill) {
        show('自定义技能');
        custom.value.name = a.name.replace(/\.\w+$/, '').slice(0, 24);
        custom.value.body = a.text.replace(/^---[\s\S]*?---\s*/, '').trim();
      } else brief.value = a;
    }
  } catch (err) {
    fail(err);
  }
  popup.value = '';
}
function newFile() {
  const preset =
    pick.value === -1
      ? null
      : pick.value === 5
        ? ['自定义', width.value, height.value]
        : presets[pick.value];
  if (preset && preset.slice(1).some((n) => !Number.isInteger(n) || n < 1 || n > 16384))
    return toast('宽高需为 1 到 16384 的整数');
  sheet.value = '';
  open({
    name: edit.value.trim(),
    preset,
    kind: [0, 1, 2, 0, 2][pick.value] ?? -1,
    folder: folder.value
  });
}
function autoRole() {
  if (role.value !== -1) return role.value;
  if (/演示|汇报|ppt|幻灯/i.test(q.value)) return 1;
  if (/海报|活动图|运营图|宣传|物料|横幅/.test(q.value)) return 2;
  if (/文案|标题/.test(q.value)) return 3;
  if (/检查|评审/.test(q.value)) return 4;
  return 0;
}
async function start(i, send = false) {
  const text = q.value.trim();
  if (send && !text) return;
  const f = await open({
    folder: folder.value,
    name: text.slice(0, 23) || roles[i].name + ' · 设计任务',
    kind: i < 3 ? i : category.value,
    assistant: { i, q: text, skill: skill.value, brief: brief.value, send }
  });
  if (f) {
    q.value = '';
    brief.value = null;
    sheet.value = '';
    popup.value = '';
  }
}
function activate(f) {
  if (area.value === '回收站') return show('还原文件', f);
  if (isTemplate(f)) return open({ template: f.id, folder: folder.value });
  if (area.value === '模板库') return open({ copy: f.id, folder: folder.value });
  open({ id: f.id });
}
function more(f, ev) {
  target.value = f;
  point.value = {
    left: Math.max(10, Math.min(innerWidth - 208, ev.clientX - 144)) + 'px',
    top: Math.max(47, Math.min(innerHeight - 284, ev.clientY)) + 'px'
  };
  popup.value = '管理';
}
async function update(f, delta, t) {
  popup.value = '';
  sheet.value = '';
  try {
    await patch(f.id, delta);
    if (t && Object.keys(delta).every((k) => f[k] === delta[k])) toast(t);
  } catch (err) {
    fail(err);
  }
}
async function removeSkill() {
  const id = target.value.id;
  db.skills = db.skills.filter((t) => t.id !== id);
  for (const [k, v] of Object.entries(db.staff)) if (v.skill === id) v.skill = roles[k].skill;
  await persist();
  sheet.value = '';
  toast('技能已删除');
}
async function confirm() {
  const v = edit.value.trim(),
    f = target.value;
  if (sheet.value === '新建文件') return newFile();
  if (sheet.value === '重命名' && v) return update(f, { name: v });
  if (sheet.value === '重命名项目' && v) {
    if (db.folders.includes(v) && v !== folder.value) return toast('这个项目已经存在');
    for (const f of db.projects) if (f.folder === folder.value) f.folder = v;
    db.folders.splice(db.folders.indexOf(folder.value), 1, v);
    folder.value = v;
  } else if (sheet.value === '移除项目') {
    for (const f of db.projects) if (f.folder === folder.value) f.folder = '';
    db.folders = db.folders.filter((d) => d !== folder.value);
    go('项目');
  } else if (sheet.value === '新建项目' && v) {
    if (db.folders.includes(v)) return toast('这个项目已经存在');
    db.folders.push(v);
    if (f) await update(f, { folder: v });
    go('项目', v);
  } else if (sheet.value === '空间设置') {
    const { user, team, brand, guide } = config.value;
    if (!user.trim() || !team.trim()) return toast('请填写名称');
    Object.assign(db, { user, team, brand, guide });
  } else if (sheet.value === '岗位详情') {
    db.staff[f] = { ...config.value };
  } else if (sheet.value === '自定义技能') {
    const c = custom.value;
    if (!c.name.trim() || !c.body.trim() || c.body.length > 4000)
      return toast('请输入技能名和 4000 字以内的技能指令');
    db.skills = [...db.skills.filter((j) => j.id !== c.id), c];
  } else return;
  await persist();
  sheet.value = '';
  toast('已保存');
}

const hint = computed(() =>
  category.value < 0 ? '描述你想设计的内容，或从下方模板开始…' : roles[category.value].idea
);
const remix = ref(null);
watch(search, () => {
  filter.value = -2;
});
defineExpose({ remix, show, escape, go, start, activate, area, q, category, results, choose });
</script>
<template>
  <div
    class="home"
    @pointerdown="!$event.target.closest('.popup,.trigger') && (popup = '')"
    @keydown.esc.stop="escape"
    @contextmenu.prevent
    @dragend="dragging = ''"
  >
    <nav>
      <button class="identity" @click="show('空间设置')">
        <span class="face">{{ db.user.slice(0, 1) }}</span
        ><strong class="truncate">{{ db.user }}</strong
        ><Settings2 />
      </button>
      <label class="lookup row"
        ><Search /><input
          v-model="search"
          placeholder="搜索文件"
          @keydown.esc.stop="search = ''"
        /><button v-if="search" @click="search = ''"><X /></button><kbd v-else>⌘ K</kbd></label
      >
      <button v-for="[a, icon] in nav" :class="{ here: a === area }" @click="go(a)">
        <component :is="icon" />{{ a
        }}<small v-if="a === '回收站' && db.projects.some((f) => f.trash)">{{
          db.projects.filter((f) => f.trash).length
        }}</small>
      </button>
      <hr />
      <div class="subhead">快捷访问</div>
      <div
        class="pins"
        :class="{ dropzone: dragging }"
        @dragover.prevent
        @drop.prevent="
          dragging && update(get(dragging), { pin: true });
          dragging = '';
        "
      >
        <button v-for="f in pinned" @click="open({ id: f.id })" @contextmenu.prevent="more(f, $event)">
          <PenTool /><span class="truncate">{{ f.name }}</span
          ><Star class="pin" @click.stop="update(f, { pin: false })" />
        </button>
        <div v-if="!pinned.length || dragging" class="slot">将文件拖到这里即可收藏</div>
      </div>
      <hr />
      <button class="team" @click="go('项目')">
        <span class="spaceIcon"><Shapes /></span><strong class="truncate">{{ db.team }}</strong
        ><ChevronRight />
      </button>
      <button :class="{ here: area === '项目' && !folder }" @click="go('项目')">
        <FolderClosed />项目<span class="flex" /><Plus @click.stop="show('新建项目')" />
      </button>
      <div class="folders">
        <button v-for="dir in db.folders" :class="{ here: dir === folder }" @click="go('项目', dir)">
          <ChevronRight /><span class="truncate">{{ dir }}</span>
        </button>
      </div>
      <button @click="show('空间设置')"><Palette />品牌与空间设置</button>
      <span class="flex" />
      <button v-if="lib.chat.value?.busy" class="running" @click="open({ id: lib.current.value })">
        <span class="dot" /><span class="truncate">{{ lib.active.value?.name }}</span
        ><ChevronRight />
      </button>
      <button class="brandFoot" @click="emit('help')">
        <span class="mark">✳</span> AND-Go <span class="flex" /><BookOpen />
      </button>
    </nav>
    <div class="workspace" ref="viewport" @scroll="popup === '管理' && (popup = '')">
      <div class="row actions">
        <button @click="show('连接 Agent')"><Plug />连接 Agent</button><i />
        <button @click="emit('import')"><Upload />导入文件</button>
        <button class="primary" @click="show('新建文件')" :disabled="!lib.usable.value">
          <Plus />新建文件
        </button>
      </div>
      <div v-if="area === '最近' && !search" class="launch">
        <h1>今天有什么灵感？</h1>
        <div class="row chips">
          <button
            v-for="[n, icon, k] in kindsUI"
            :class="{ primary: category === k }"
            @click="choose(k)"
          >
            <component :is="icon" />{{ n }}
          </button>
        </div>
        <div class="askBox">
          <textarea
            ref="input"
            v-model="q"
            maxlength="2600"
            rows="2"
            :placeholder="hint"
            @keydown.enter="
              !$event.isComposing &&
              !$event.shiftKey &&
              ($event.preventDefault(), start(autoRole(), true))
            "
          />
          <div class="row">
            <button class="trigger attach" title="添加附件、技能或选择数字员工" @click="toggle('添加')">
              <Plus />
            </button>
            <button class="pill" v-if="brief" @click="brief = null">
              <Paperclip /><span class="truncate">{{ brief.name }}</span
              ><X />
            </button>
            <button class="pill" v-if="selectedSkill" @click="skill = ''">
              {{ selectedSkill.name }} <X />
            </button>
            <span class="flex" />
            <button class="trigger" @click="toggle('岗位')">
              {{ role < 0 ? '自动' : roles[role].name }} <ChevronDown />
            </button>
            <button
              class="circle"
              :disabled="!q.trim() || !lib.usable.value"
              @click="start(autoRole(), true)"
              title="发送给本机 Codex，联网处理需求和所附资料"
            >
              <ArrowUp />
            </button>
          </div>
          <small v-if="q || brief" class="notice"
            >发送将由本机 Codex 联网处理需求、技能、品牌说明与所附资料</small
          >
          <div class="popup" v-if="popup === '添加'">
            <button @click="attach()"><Paperclip />上传需求文档 <kbd>TXT / MD</kbd></button>
            <button @click="popup = '岗位'"><Bot />设计数字员工</button>
            <button @click="popup = '技能'"><Command />选择技能</button>
            <button @click="go('模板库')"><LibraryBig />浏览模板</button>
            <button @click="show('空间设置')"><Palette />品牌规范</button>
          </div>
          <div class="popup roles" v-if="popup === '岗位'">
            <button
              @click="
                role = -1;
                popup = '';
              "
            >
              自动分配 <Check v-if="role === -1" /></button
            ><button
              v-for="(r, i) in roles"
              @click="
                role = i;
                skill = '';
                popup = '';
              "
            >
              <Persona :i="i" />{{ r.name }}<Check v-if="role === i" />
            </button>
          </div>
          <div class="popup" v-if="popup === '技能'">
            <button
              v-for="s in allSkills"
              @click="
                skill = s.id;
                popup = '';
              "
            >
              {{ s.name }}<Check v-if="skill === s.id" /></button
            ><button @click="show('自定义技能')"><Plus />自定义技能</button>
          </div>
        </div>
        <div class="inspiration">
          <button
            v-for="t in inspirations"
            :title="t.name + ' · 用此模板新建文件'"
            :style="{ flex: t.kind === 2 ? '0.75' : t.kind === 1 ? '1.778' : '1.6' }"
            @click="activate(t)"
          >
            <img :src="t.thumb" /><span>{{ t.name }}</span>
          </button>
        </div>
      </div>
      <div class="filesSection" v-if="area !== '数字员工' || search">
        <p v-if="area === '模板库'">点击模板创建可编辑副本，或使用「快速套版」批量替换文案与配色。</p>
        <div class="row sectionTitle">
          <component :is="search ? Search : nav.find((n) => n[0] === area)?.[1] || FolderClosed" />
          <strong class="truncate">{{ title }}</strong>
          <template v-if="folder && !search">
            <button @click="show('重命名项目')"><PenLine />重命名</button>
            <button @click="show('移除项目')"><Trash2 />移除项目</button>
          </template>
          <button v-if="area === '项目'" @click="show('新建项目')"><Plus />新建项目</button>
          <select v-model="filter">
            <option :value="-2">全部类型</option>
            <option v-for="(k, i) in kinds" :value="i">{{ k }}</option>
            <option :value="-1">综合设计</option>
          </select>
          <select v-model="order">
            <option v-for="o in ['浏览时间', '修改时间', '创建时间', '名称']">{{ o }}</option>
          </select>
          <i /><button
            @click="
              db.list = !db.list;
              persist();
            "
            :title="db.list ? '切换到网格' : '切换到列表'"
          >
            <LayoutGrid v-if="db.list" /><List v-else />
          </button>
        </div>
        <div v-if="area === '项目' && !folder && !search" class="dirlist">
          <button v-for="dir in db.folders" @click="go('项目', dir)">
            <FolderClosed />{{ dir
            }}<small>{{ db.projects.filter((f) => !f.trash && f.folder === dir).length }}</small>
          </button>
        </div>
        <div class="cards" :class="{ listing: db.list }">
          <article
            v-for="f in results"
            :key="f.id"
            tabindex="0"
            @keydown.enter.self="activate(f)"
            :draggable="!isTemplate(f) && !f.trash"
            @dragstart="
              dragging = f.id;
              $event.dataTransfer.setData('text/plain', f.name);
            "
            @click="activate(f)"
            @contextmenu.prevent="!isTemplate(f) && more(f, $event)"
          >
            <div class="art">
              <img v-if="f.thumb" :src="f.thumb" draggable="false" /><FileText v-else />
            </div>
            <div class="meta">
              <div class="row">
                <PenTool /><strong class="truncate">{{ f.name }}</strong
                ><Star v-if="f.pin" class="pin" />
              </div>
              <small>{{
                isTemplate(f)
                  ? (kinds[f.kind] || '综合设计') + ' · 内置模板'
                  : area === '模板库'
                    ? '我的模板 · 点击使用副本'
                    : (f.folder || (f.sample ? '示例' : '草稿箱')) +
                      ' · ' +
                      (when(f[sort()]) || '内置文件')
              }}</small>
            </div>
            <button v-if="area === '模板库'" class="quickRemix" @click.stop="show('快速套版', f)">
              <Layers />快速套版
            </button>
            <button
              v-if="!isTemplate(f)"
              title="更多选项"
              class="trigger dots"
              @click.stop="more(f, $event)"
            >
              <Ellipsis />
            </button>
          </article>
        </div>
        <div v-if="!results.length" class="empty">
          <Files /><strong>{{
            search ? '没有匹配的文件' : area === '回收站' ? '回收站是空的' : '这里还没有文件'
          }}</strong
          ><button
            v-if="search || filter !== -2"
            @click="
              search = '';
              filter = -2;
            "
          >
            清除筛选</button
          ><button v-else-if="area !== '回收站'" @click="show('新建文件')">新建文件</button>
        </div>
      </div>
      <div class="employees" v-else>
        <h2>设计数字员工</h2>
        <p>选择岗位开启设计任务，或在文件中选中图层后邀请数字员工改稿。</p>
        <div class="staff">
          <section v-for="(r, i) in roles" @click="show('岗位详情', i)">
            <Persona :i="i" />
            <h2>{{ r.name }}</h2>
            <p>{{ r.brief }}</p>
            <div class="row between">
              <small
                ><Command />{{
                  allSkills.find((t) => t.id === (db.staff[i]?.skill || r.skill))?.name
                }}</small
              ><button @click.stop="start(i)">开始对话 <ArrowUpRight /></button>
            </div>
          </section>
        </div>

        <div class="row sectionTitle">
          <Command /><strong class="flex">我的技能</strong
          ><button @click="attach(true)"><Upload />导入技能文档</button
          ><button class="primary" @click="show('自定义技能')"><Plus />新建技能</button>
        </div>
        <div class="dirlist">
          <button v-for="s in db.skills" @click="show('自定义技能', s)">{{ s.name }} <PenLine /></button>
        </div>
        <p v-if="!db.skills.length">
          将常用规范写成技能，或导入纯文本技能说明。可在任意岗位的对话中选用。
        </p>
      </div>
    </div>
    <div v-if="popup === '管理' && target" class="popup manage" :style="point">
      <template v-if="target.trash"
        ><button @click="update(target, { trash: false }, '文件已还原')">
          <RotateCcw />还原文件
        </button></template
      >
      <template v-else>
        <button @click="show('重命名', target)"><PenLine />重命名</button>
        <button @click="update(target, { pin: !target.pin })">
          <Star />{{ target.pin ? '取消收藏' : '添加到快捷访问' }}
        </button>
        <button
          @click="
            popup = '';
            open({ copy: target.id });
          "
        >
          <Files />创建副本
        </button>
        <button @click="show('移动到', target)"><FolderInput />移动到项目</button>
        <button
          @click="
            update(
              target,
              { shared: !target.shared },
              target.shared ? '已从模板库移除' : '模板库已收录该文件'
            )
          "
        >
          <LibraryBig />{{ target.shared ? '移出模板库' : '添加到模板库' }}
        </button>
        <hr />
        <button class="danger" @click="update(target, { trash: true }, '已移到回收站')">
          <Trash2 />移到回收站
        </button>
      </template>
    </div>
    <Remix
      v-if="sheet === '快速套版'"
      :lib="lib"
      :target="target"
      :fail="fail"
      ref="remix"
      @close="sheet = ''"
    />
    <div class="shade" v-else-if="sheet" @click.self="escape">
      <form class="box" @submit.prevent="confirm">
        <div class="row between">
          <h2>{{ sheet }}</h2>
          <button type="button" @click="sheet = ''"><X /></button>
        </div>
        <template v-if="sheet === '新建文件'">
          <input v-model="edit" ref="entry" placeholder="文件名称（可选）" maxlength="60" />
          <div class="choices">
            <button
              type="button"
              v-for="([label, w, h], i) in [['空白画布'], ...presets, ['自定义尺寸']]"
              :class="{ chosen: pick === i - 1 }"
              @click="pick = i - 1"
            >
              <span :style="{ aspectRatio: w ? w + '/' + h : '1.4' }"></span>{{ label
              }}<small>{{ w ? w + ' × ' + h : ' ' }}</small>
            </button>
          </div>
          <div class="row" v-if="pick === 5">
            <input type="number" v-model.number="width" min="1" max="16384" /> ×
            <input type="number" v-model.number="height" min="1" max="16384" />
          </div>
          <button class="primary">创建文件</button>
        </template>
        <template v-if="['重命名', '新建项目', '重命名项目'].includes(sheet)"
          ><input v-model="edit" ref="entry" required maxlength="60" placeholder="输入名称" /><button
            class="primary"
            :disabled="!edit.trim()"
          >
            确定
          </button></template
        >
        <template v-if="sheet === '移动到'"
          ><button
            type="button"
            v-for="dir in ['', ...db.folders]"
            @click="update(target, { folder: dir }, '文件已移动')"
          >
            <FolderClosed />{{ dir || '草稿箱' }}<Check v-if="dir === target.folder" /></button
          ><button type="button" @click="show('新建项目', target)"><Plus />新建项目</button></template
        >
        <template v-if="sheet === '移除项目'"
          ><p>移除「{{ folder }}」后，文件将转入草稿箱。所有文件和历史版本都会保留。</p>
          <button class="primary">移除项目并保留文件</button></template
        >
        <template v-if="sheet === '还原文件'"
          ><p>{{ target.name }} 将回到原来的位置。</p>
          <button type="button" class="primary" @click="update(target, { trash: false }, '文件已还原')">
            还原
          </button></template
        >
        <template v-if="sheet === '空间设置'">
          <label>我的名字<input v-model="config.user" maxlength="20" required /></label>
          <label>本机空间<input v-model="config.team" maxlength="30" required /></label>
          <label>品牌色 · 主色 / 深色 / 浅色 / 强调色</label>
          <div class="row swatches">
            <label v-for="(c, i) in config.brand"
              ><input type="color" v-model="config.brand[i]" />{{ c }}</label
            >
          </div>
          <label
            >品牌规范<textarea
              v-model="config.guide"
              rows="4"
              maxlength="1500"
              placeholder="描述品牌语气、视觉规范和禁用表达…"
            />
          </label>
          <small>品牌色同步到本机色板。发送联网任务时会附上品牌规范。</small>
          <button class="primary">保存设置</button>
        </template>
        <template v-if="sheet === '自定义技能'">
          <input v-model="custom.name" placeholder="技能名称" maxlength="24" required />
          <textarea
            v-model="custom.body"
            rows="10"
            maxlength="4000"
            placeholder="说明适用场景、操作顺序、边界和验收条件…"
            required
          />
          <small>仅加载文字指令，不执行脚本。{{ custom.body.length }} / 4000</small>
          <button class="primary">保存技能</button>
          <button v-if="target" type="button" class="danger" @click="sheet = '删除技能'">
            删除此技能
          </button>
        </template>
        <template v-if="sheet === '删除技能'"
          ><p>确认删除「{{ target.name }}」？已绑定该技能的岗位会恢复默认技能。</p>
          <button class="primary" type="button" @click="removeSkill">确认删除</button></template
        >
        <template v-if="sheet === '连接 Agent'">
          <div class="row">
            <HardDrive /><strong>Codex · 本机命令行</strong><span class="flex" /><small
              ><span v-if="available" class="dot" />{{
                available ? '已检测到程序' : '未找到程序'
              }}</small
            >
          </div>
          <p class="path">{{ agentPath || '请在本机安装 Codex，完成登录后重新检测。' }}</p>
          <p>
            使用本机已登录账号执行任务。发送时会联网处理需求、所选技能、品牌说明、近期对话和选区摘要，并消耗账号额度。检测结果不代表账号已登录。
          </p>
          <p>仅在你确认提案后写入画布。离线时可以使用模板与本地技能。</p>
          <button
            type="button"
            class="outline"
            @click="
              detect();
              toast('已重新检测本机程序');
            "
          >
            重新检测
          </button>
          <button type="button" class="primary" @click="go('数字员工')">选择数字员工</button>
        </template>
        <template v-if="sheet === '岗位详情'">
          <div class="row">
            <Persona :i="target" />
            <h2>{{ roles[target].name }}</h2>
          </div>
          <label
            >默认技能<select v-model="config.skill">
              <option v-for="s in allSkills" :value="s.id">{{ s.name }}</option>
            </select></label
          >
          <p style="max-height: 120px; overflow: auto">
            {{ allSkills.find((t) => t.id === config.skill)?.body }}
          </p>
          <label
            >岗位补充指令<textarea
              v-model="config.note"
              rows="4"
              maxlength="1200"
              placeholder="例如：按产品周报惯例，先列结论，再给出数据，最后说明风险。"
            />
          </label>
          <small>默认画板 {{ roles[target].size.join(' × ') }} · 对本机该岗位生效</small>
          <button class="primary">保存岗位配置</button>
        </template>
      </form>
    </div>
  </div>
</template>
