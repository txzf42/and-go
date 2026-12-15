<script setup>
import { computed, ref, shallowRef, nextTick, watch, onBeforeUnmount } from 'vue';
import { useChat } from '@ai-sdk/vue';
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  History,
  MessageSquarePlus,
  Square,
  Plus,
  X,
  Command,
  Focus,
  Paperclip,
  Copy,
  RotateCcw,
  Layers,
  ArrowUpRight,
  Bot,
  Undo2,
  ListChecks,
  ArrowDown,
  FileText,
  LoaderCircle,
  Trash2
} from 'lucide-vue-next';
import MarkdownIt from 'markdown-it';
import { roles, skills, scope, validate, apply, fitting } from './agent';
import { localTasks, body, proposal, visual, transport } from './flow';
import { uid, read, write } from './library';
import { host } from './host';
import Persona from './Persona.vue';
import './chat.css';
const { e, project, index, revision, toast, available } = defineProps([
  'e',
  'project',
  'index',
  'revision',
  'toast',
  'available'
]);
const q = ref(''),
  i = ref(0),
  chosen = ref(''),
  popup = ref(''),
  brief = ref(null),
  busy = ref(false),
  stage = ref(''),
  seconds = ref(0),
  feedback = ref(''),
  stream = ref(null),
  composer = ref(null),
  threads = ref([]),
  thread = ref(uid()),
  preview = ref([]),
  slide = ref(0),
  scrolled = ref(false),
  historyQuery = ref(''),
  newBoard = ref(false);
const markdown = new MarkdownIt({ html: false, linkify: false, breaks: true }).disable([
  'link',
  'image',
  'autolink'
]);
const session = uid();
const role = computed(() => roles[i.value]);
const list = computed(() => [...skills, ...index.skills]);
const skill = computed(
  () =>
    list.value.find(
      (t) => t.id === (chosen.value || index.staff?.[i.value]?.skill || role.value.skill)
    ) || skills.find((t) => t.id === role.value.skill)
);
const nodes = computed(() => {
  void revision;
  void e.state.sceneVersion;
  return scope(e);
});
const picked = computed(() => {
  void e.state.sceneVersion;
  return e.getSelectedNodes();
});
function step(n) {
  if (preview.value.length)
    slide.value = (slide.value + n + preview.value.length) % preview.value.length;
}
const active = computed(() => !newBoard.value && picked.value.length > 0);
const exampleTasks = computed(() =>
  active.value
    ? [
        [
          '梳理选区内的主次层级，让关键操作更突出',
          '放大标题，精简描述，让这一页适合投影',
          '强化主题与时间信息，保留日期和地点',
          '精简选区内的标题和说明，保留事实',
          '检查选区的可读性、对齐与层级，只给建议',
          '按照我的品牌规范调整选区的配色'
        ][i.value],
        '保留布局，把配色改为深蓝与薄荷绿',
        '为这份设计给出三条改进建议，先不修改'
      ]
    : [role.value.idea, '先梳理目标和信息层级，给我两个创意方向']
);
const sessionConfig = shallowRef({
  id: thread.value,
  generateId: uid,
  transport: transport(() => task)
});
const chat = useChat(sessionConfig);
const { messages, error } = chat;
const last = computed(() => messages.value.at(-1));
const plan = computed(() => last.value && proposal(last.value));
const pending = computed(() => plan.value?.state === '待确认');
const stale = computed(() => {
  const p = plan.value;
  return (
    pending.value &&
    (p.session !== session ||
      p.page !== e.state.currentPageId ||
      (p.nodes.length && JSON.stringify(p.nodes) !== JSON.stringify(nodes.value)))
  );
});
const adapt = ref(true);
const sizes = computed(() => (pending.value ? fitting(plan.value.result, plan.value.nodes) : null));
const result = computed(() => (adapt.value && sizes.value ? sizes.value.adjusted : plan.value?.result));
const fields = {
  color: '填充',
  x: '横坐标',
  y: '纵坐标',
  width: '宽',
  height: '高',
  text: '文案',
  fontSize: '字号',
  fontWeight: '字重',
  opacity: '不透明度',
  rotation: '旋转',
  cornerRadius: '圆角'
};
const detail = computed(() => {
  const p = plan.value;
  if (!p?.result) return [];
  return result.value.layers.length
    ? result.value.layers.map(
        (l) => '第 ' + (l.page || 1) + ' 页 · ' + l.name + ' · ' + (l.text || l.color)
      )
    : result.value.changes.map((d) => {
        const n = p.nodes.find((n) => n.id === d.id);
        return n.name + '  /  ' + fields[d.key] + '  ' + (n[d.key] ?? '') + ' → ' + d.value;
      });
});
let task,
  clock,
  stopped = false,
  initial = false,
  saveTimer;
function scroll() {
  nextTick(() => {
    if (stream.value) stream.value.scrollTop = stream.value.scrollHeight;
  });
}
function toggle(key) {
  confirming.value = '';
  popup.value = popup.value === key ? '' : key;
}
function cycle(step) {
  choose((i.value + step + roles.length) % roles.length);
}
function choose(k) {
  i.value = k;
  chosen.value = '';
  popup.value = '';
}
function assign(s) {
  chosen.value = s.id;
  popup.value = '';
}
function saveThread() {
  const old = threads.value.find((t) => t.id === thread.value);
  const t = {
    id: thread.value,
    i: i.value,
    chosen: chosen.value,
    messages: messages.value,
    q: q.value,
    when: old?.when || Date.now(),
    title: body(messages.value[0] || { parts: [] }).slice(0, 44) || q.value.slice(0, 44) || '新对话'
  };
  threads.value = threads.value.filter((item) => item.id !== thread.value);
  if (t.messages.length || q.value.trim()) threads.value.unshift(t);
}
async function persist() {
  if (!initial) return;
  clearTimeout(saveTimer);
  saveThread();
  await write('chat-' + project, { threads: threads.value, current: thread.value });
}
function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => persist().catch((err) => toast(err.message)), 450);
}
function load(t) {
  thread.value = t?.id || uid();
  i.value = t?.i ?? i.value;
  chosen.value = t?.chosen || '';
  brief.value = null;
  newBoard.value = false;
  q.value = t?.q || '';
  popup.value = '';
  feedback.value = '';
  historyQuery.value = '';
  preview.value = [];
  slide.value = 0;
  sessionConfig.value = {
    ...sessionConfig.value,
    id: thread.value,
    messages: JSON.parse(JSON.stringify(t?.messages || []))
  };
  scroll();
}
const ready = read('chat-' + project)
  .then((data) => {
    if (data) {
      threads.value = data.threads;
      load(threads.value.find((t) => t.id === data.current));
    }
    initial = true;
  })
  .catch(() => toast('对话记录读取失败，已暂停写入对话'));
async function switchThread(t) {
  if (busy.value) return;
  await persist();
  load(t);
  saveSoon();
}
function start(o) {
  choose(o.i);
  q.value = o.q || '';
  chosen.value = o.skill || '';
  brief.value = o.brief || null;
  if (o.send) ask();
  else nextTick(() => composer.value?.focus());
}
async function attach() {
  popup.value = '';
  try {
    const f = await host('brief');
    if (f) brief.value = f;
  } catch (err) {
    toast(err.message);
  }
}
function mark(state) {
  const copy = JSON.parse(JSON.stringify(messages.value));
  const p = proposal(copy.at(-1));
  if (!p) return;
  p.state = state;
  if (state !== '待确认') {
    delete p.result;
    delete p.nodes;
  }
  messages.value = copy;
  preview.value = [];
  slide.value = 0;
  saveSoon();
}
function accept() {
  if (!pending.value || busy.value) return;
  try {
    const p = plan.value;
    if (stale.value || (p.nodes.length && JSON.stringify(scope(e)) !== JSON.stringify(p.nodes)))
      throw Error('目标已变化，请重新生成');
    const checked = validate(result.value, p.nodes);
    apply(e, checked, p.role);
    mark('已应用');
    toast('已应用到画布，可按 ⌘ Z 撤销');
    newBoard.value = false;
  } catch (err) {
    toast(err.message);
  }
}
async function ask(local = null, retry = false) {
  if (busy.value) return;
  await ready;
  const text = retry
    ? body([...messages.value].reverse().find((m) => m.role === 'user'))
    : local != null
      ? localTasks[local]
      : q.value.trim();
  if (!text || busy.value) return;
  if (local == null && !available) {
    feedback.value = '未找到本机 Codex。可以先使用本地技能。';
    return;
  }
  if (active.value && !nodes.value.length) return toast('请先显示并解锁目标图层');
  if (local != null && !active.value) return toast('请选择要处理的图层');
  popup.value = '';
  busy.value = true;
  stopped = false;
  feedback.value = '';
  seconds.value = 0;
  if (pending.value && !retry) mark('被后续任务替代');
  stage.value = local != null ? '正在执行本地技能' : '正在启动本机 Codex';
  clock = setInterval(() => seconds.value++, 1000);
  task = JSON.parse(
    JSON.stringify({
      role: role.value,
      skill: skill.value,
      profile: index.staff?.[i.value]?.note || '',
      nodes: active.value ? nodes.value : [],
      local,
      brief: local == null ? brief.value : null,
      guide: index.guide,
      brand: index.brand,
      page: e.state.currentPageId,
      session
    })
  );
  if (!retry && local == null) q.value = '';
  preview.value = [];
  slide.value = 0;
  try {
    if (retry) await chat.regenerate();
    else
      await chat.sendMessage({
        text,
        metadata: {
          local,
          scope: active.value ? picked.value[0].name + ' · ' + nodes.value.length + ' 层' : '新画板',
          attachment: task.brief?.name
        }
      });
    if (stopped) feedback.value = '已停止，画布没有变化';
    else if (error.value) feedback.value = error.value.message;
    else {
      if (local == null) brief.value = null;
    }
  } catch (err) {
    feedback.value = err.message;
  } finally {
    clearInterval(clock);
    busy.value = false;
    stage.value = '';
    scroll();
    await persist().catch((err) => toast(err.message));
  }
}
function stop() {
  stopped = true;
  stage.value = '正在停止';
  chat.stop();
}
function retry() {
  const m = [...messages.value].reverse().find((t) => t.role === 'user');
  if (!m) return;
  if (m.metadata?.attachment && !brief.value) {
    q.value = body(m);
    toast('原附件未保留，请重新添加后发送');
    return;
  }
  return ask(m.metadata?.local ?? null, true);
}
function removeThread(t) {
  if (busy.value) return;
  threads.value = threads.value.filter((old) => old.id !== t.id);
  if (thread.value === t.id) load();
  persist().catch((err) => toast(err.message));
}
const confirming = ref('');
function copy(m) {
  host('copy', { text: body(m) }).then(() => toast('已复制到剪贴板'));
}
function scrollStatus() {
  const el = stream.value;
  scrolled.value = el && el.scrollHeight - el.scrollTop - el.clientHeight > 80;
}
watch([q, chosen, i], saveSoon);
watch(
  () => last.value?.id,
  () => {
    adapt.value = true;
  }
);
watch([result, stale], () => {
  preview.value = [];
  slide.value = 0;
  if (pending.value && !stale.value)
    try {
      preview.value = visual(e, validate(result.value, plan.value.nodes), plan.value.role);
    } catch {}
});
watch([messages, busy], () => {
  if (!scrolled.value) scroll();
});
watch(
  () => [...e.state.selectedIds],
  () => {
    newBoard.value = false;
  }
);
watch(
  () => e.state.currentPageId,
  () => (popup.value = '')
);
window.activity = (phase) => {
  if (busy.value && !stopped)
    stage.value =
      {
        'thread.started': '会话已建立',
        'turn.started': '正在生成设计方案',
        'turn.completed': '正在校验图层'
      }[phase] || stage.value;
};
onBeforeUnmount(() => {
  clearInterval(clock);
  clearTimeout(saveTimer);
});
defineExpose({
  step,
  role,
  stage,
  seconds,
  slide,
  start,
  ready,
  persist,
  busy,
  ask,
  accept,
  q,
  messages,
  plan,
  feedback,
  stop,
  switchThread,
  threads,
  stale,
  preview,
  mark,
  choose
});
</script>
<template>
  <div
    class="assistant"
    @pointerdown="!$event.target.closest('.popup,.trigger') && (popup = '')"
    @keydown.esc.stop="popup = ''"
  >
    <div class="row chatHead">
      <button class="trigger" :disabled="busy" @click="toggle('员工')">
        <Bot />{{ messages.length ? role.name : '设计数字员工' }}<ChevronDown />
      </button>
      <span class="flex" />
      <button title="选择技能" class="trigger" :disabled="busy" @click="toggle('技能')">
        <Command />
      </button>
      <button
        title="历史对话"
        class="trigger"
        :disabled="busy"
        @click="
          saveThread();
          toggle('历史');
        "
      >
        <History />
      </button>
      <button title="新对话" :disabled="busy" @click="switchThread()"><MessageSquarePlus /></button>
    </div>
    <div v-if="popup === '历史'" class="popup chats">
      <input placeholder="搜索对话" v-model="historyQuery" />
      <div v-for="t in threads.filter((t) => t.title.includes(historyQuery))" class="row">
        <button style="flex: 1; min-width: 0" @click="switchThread(t)">
          <span class="truncate">{{ t.title }}</span
          ><Check v-if="t.id === thread" /><small>{{ new Date(t.when).toLocaleDateString() }}</small>
        </button>
        <button
          style="width: auto"
          title="删除对话"
          @click="confirming === t.id ? removeThread(t) : (confirming = t.id)"
        >
          <Trash2 /><span v-if="confirming === t.id">确认</span>
        </button>
      </div>
      <p v-if="!threads.some((t) => t.title.includes(historyQuery))">没有找到对话</p>
    </div>
    <div v-if="popup === '员工'" class="popup chats">
      <button v-for="(r, k) in roles" @click="choose(k)">
        <Persona :i="k" />{{ r.name }}<Check v-if="i === k" />
      </button>
    </div>
    <div v-if="popup === '技能'" class="popup chats">
      <b>本轮技能</b>
      <button v-for="s in list" @click="assign(s)" :title="s.body">
        <Command />{{ s.name }}<Check v-if="s.id === skill.id" />
      </button>
      <p>{{ skill.body }}</p>
    </div>
    <div ref="stream" class="stream" @scroll="scrollStatus">
      <div v-if="!messages.length" class="welcome">
        <div class="row carousel">
          <button title="上一位" @click="cycle(-1)"><ChevronLeft /></button>
          <button class="sideBot" @click="cycle(-1)">
            <Persona :i="(i + roles.length - 1) % roles.length" />
          </button>
          <Persona :key="i" :i="i" />
          <button class="sideBot" @click="cycle(1)"><Persona :i="(i + 1) % roles.length" /></button>
          <button title="下一位" @click="cycle(1)"><ChevronRight /></button>
        </div>
        <h2>{{ role.name }}</h2>
        <p>{{ role.brief }}</p>
        <div class="pager">
          <button v-for="(r, k) in roles" :class="{ now: i === k }" :title="r.name" @click="choose(k)" />
        </div>
        <button
          class="suggestion"
          v-for="t in exampleTasks"
          @click="
            q = t;
            composer.focus();
          "
        >
          <span>{{ t }}</span
          ><ArrowUpRight />
        </button>
        <div class="quickTools" v-if="active">
          <button v-for="k in [0, 2]" @click="ask(k)"><ListChecks />{{ localTasks[k] }}</button>
        </div>
      </div>
      <div class="turn" v-for="m in messages" :key="m.id" :class="{ user: m.role === 'user' }">
        <small v-if="m.role === 'user'">{{ m.metadata?.scope }} {{ m.metadata?.attachment }}</small>
        <div class="row" v-else>
          <Persona
            :i="
              Math.max(
                0,
                roles.findIndex((r) => r.name === proposal(m)?.by)
              )
            "
          /><strong>{{ proposal(m)?.by }}</strong
          ><small>{{ proposal(m)?.skill }}</small>
        </div>
        <div
          v-if="m.role === 'assistant'"
          class="words formatted"
          v-html="markdown.render(body(m))"
        ></div>
        <div
          v-else
          class="words"
          @dblclick="
            q = body(m);
            composer.focus();
          "
          title="双击重新编辑"
        >
          {{ body(m) }}
        </div>
        <div v-if="m.id === last.id && pending" class="offer">
          <template v-if="preview.length && !stale">
            <img :src="preview[slide]" @load="scroll" />
            <div class="row between" v-if="preview.length > 1">
              <button :disabled="slide === 0" @click="slide--"><ChevronLeft /></button
              ><small>{{ slide + 1 }} / {{ preview.length }}</small
              ><button :disabled="slide === preview.length - 1" @click="slide++">
                <ChevronRight />
              </button>
            </div>
          </template>
          <label v-if="sizes.notes.length" class="resizeHint" :title="sizes.notes.join(' · ')"
            ><input type="checkbox" v-model="adapt" />适配 {{ sizes.notes.length }} 处字号 ·
            {{ sizes.notes[0].split(' · ').at(-1) }}</label
          >
          <details :open="detail.length < 6">
            <summary>
              {{
                plan.result.layers.length
                  ? '新增 ' +
                    Math.max(...plan.result.layers.map((l) => l.page || 1)) +
                    ' 张画板 · ' +
                    detail.length +
                    ' 个图层'
                  : '查看 ' + detail.length + ' 项修改'
              }}
            </summary>
            <div class="diff">
              <div v-for="t in detail">{{ t }}</div>
            </div>
          </details>
          <p v-if="stale">文件或目标已变化，请重新生成。</p>
          <div class="row between">
            <button @click="mark('已放弃')">放弃</button
            ><button class="primary" :disabled="!!stale || busy" @click="accept">
              <Check />应用到画布
            </button>
          </div>
        </div>
        <div v-if="m.role === 'assistant'" class="row turnOps">
          <small v-if="proposal(m)?.state === '已应用'" class="good"><Check />已应用</small>
          <small v-else-if="proposal(m)?.state === '已放弃'">已放弃</small>
          <button title="复制回答" @click="copy(m)"><Copy /></button>
          <button
            v-if="m.id === last.id && !busy && !['已应用'].includes(proposal(m)?.state)"
            title="按当前选区重新生成"
            @click="retry"
          >
            <RotateCcw />重新生成
          </button>
        </div>
      </div>
      <div v-if="busy" class="row progress"><LoaderCircle />{{ stage }} · {{ seconds }} 秒</div>
      <div v-if="feedback" class="feedback">
        {{ feedback }}<button v-if="messages.length" @click="retry"><RotateCcw />重试</button>
      </div>
    </div>
    <button v-if="scrolled && messages.length" class="down" @click="scroll"><ArrowDown /></button>
    <div class="composer">
      <div class="row tags">
        <button v-if="active" @click="newBoard = true" title="移除选区上下文，改为新建画板">
          <Focus /><span class="truncate">{{ picked[0].name }} · {{ nodes.length }} 层</span><X />
        </button>
        <button v-else @click="picked.length ? (newBoard = false) : toggle('员工')" class="trigger">
          <Layers />新建画板 · {{ role.size.join(' × ') }}
        </button>
        <button v-if="brief" @click="brief = null">
          <FileText /><span class="truncate">{{ brief.name }}</span
          ><X />
        </button>
      </div>
      <textarea
        v-model="q"
        ref="composer"
        maxlength="2600"
        :placeholder="active ? '描述你想怎样修改选区…' : '描述需求，或先讨论设计思路…'"
        @keydown.enter="!$event.shiftKey && !$event.isComposing && ($event.preventDefault(), ask())"
      />
      <div class="row">
        <button class="trigger attach" :disabled="busy" title="附件与本地技能" @click="toggle('工具')">
          <Plus />
        </button>
        <button class="trigger skill" :disabled="busy" @click="toggle('技能')">
          <span class="truncate">{{ skill.name }}</span
          ><ChevronDown />
        </button>
        <span class="flex" />
        <small>{{ available ? 'Codex' : '离线' }}</small>
        <button v-if="busy" class="circle" @click="stop" title="停止"><Square /></button>
        <button
          v-else
          class="circle"
          :disabled="!q.trim() || !available"
          title="发送，换行请按 ⇧ 回车"
          @click="ask()"
        >
          <ArrowUp />
        </button>
      </div>
      <div class="popup local" v-if="popup === '工具'">
        <button @click="attach"><Paperclip />附加需求文档</button>
        <hr />
        <small>本地技能 · 无需联网</small>
        <button v-for="(t, k) in localTasks" :disabled="!active" @click="ask(k)">
          <ListChecks />{{ t }}
        </button>
        <p v-if="!active">选中图层即可使用本地技能</p>
      </div>
    </div>
    <p class="disclose">
      发送后联网处理需求、所附资料、技能、品牌规范、最近对话与选区摘要（最多 100 层）。请勿提交保密信息。
    </p>
  </div>
</template>
