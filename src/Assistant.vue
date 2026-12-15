<script setup>
import { ref, computed, shallowRef, watch } from 'vue';
import { ArrowUp, Square, ArrowLeft, ArrowRight, Focus, Plus, Check, RotateCcw } from 'lucide-vue-next';
import { hex } from './scene';
import { host } from './host';
import { roles, scope, prompt, validate, apply } from './agent';
const { e, revision, available } = defineProps(['e', 'revision', 'available']);
const i = ref(0),
  role = computed(() => roles[i.value]),
  q = ref(''),
  plan = shallowRef(),
  busy = ref(false),
  msg = ref(''),
  success = ref(false);
const nodes = computed(() => {
  void revision;
  void e.state.sceneVersion;
  return scope(e);
});
const picked = computed(() => {
  void e.state.sceneVersion;
  return e.getSelectedNodes();
});
let version, ids, stopped;
function reset() {
  plan.value = null;
  msg.value = '';
  success.value = false;
}
watch(
  () => [revision, e.state.currentPageId, ...e.state.selectedIds],
  () => {
    if (plan.value) {
      reset();
      msg.value = '画布或选区已经变化，请重新生成。';
    }
  }
);
function cycle(step) {
  reset();
  i.value = (i.value + step + 3) % 3;
}
function check() {
  if (version !== revision || ids !== JSON.stringify(nodes.value.map((n) => n.id)))
    throw Error('画布或选区已经变化，请重新生成。');
}
async function ask() {
  if (!q.value.trim() || busy.value) return;
  reset();
  busy.value = true;
  stopped = false;
  version = revision;
  ids = JSON.stringify(nodes.value.map((n) => n.id));
  try {
    if (picked.value.length && !nodes.value.length) throw Error('请先解锁或显示图层');
    const value = await host('agent', { prompt: prompt(role.value, nodes.value, q.value) });
    if (stopped) return;
    check();
    plan.value = validate(JSON.parse(value), nodes.value);
  } catch (err) {
    msg.value = stopped ? '已停止，画布没有变化。' : err.message;
  } finally {
    busy.value = false;
  }
}
function accept() {
  try {
    check();
    apply(e, plan.value, role.value);
    success.value = true;
    msg.value = '已应用，可一次撤销整组修改。';
    q.value = '';
  } catch (err) {
    msg.value = err.message;
  }
  plan.value = null;
}
</script>
<template>
  <div class="assistant">
    <div class="row between">
      <b>设计数字员工</b
      ><button
        title="清空提案"
        :disabled="busy"
        @click="
          reset();
          q = '';
        "
      >
        <Plus />
      </button>
    </div>
    <div class="dialog">
      <div class="row between" v-if="!plan">
        <button :disabled="busy" @click="cycle(-1)"><ArrowLeft /></button>
        <div class="orb" :class="'role' + i"><span>✳</span></div>
        <button :disabled="busy" @click="cycle(1)"><ArrowRight /></button>
      </div>
      <h2>{{ role.name }}</h2>
      <p>{{ role.brief }}</p>
      <div v-if="plan" class="proposal">
        <b>{{ plan.summary }}</b>
        <p>
          {{
            plan.layers.length
              ? '新画板 · ' + plan.layers.length + ' 层'
              : '修改 ' + plan.patches.size + ' 层'
          }}
        </p>
        <div v-for="[id, d] in plan.patches" :key="id">
          {{ e.getNode(id)?.name }} →
          {{
            Object.keys(d)
              .map(
                (k) =>
                  (({
                    fills: '填充色',
                    fontSize: '字号',
                    fontWeight: '字重',
                    x: '横坐标',
                    y: '纵坐标',
                    opacity: '透明度',
                    rotation: '旋转',
                    width: '宽',
                    height: '高',
                    cornerRadius: '圆角'
                  })[k] || '文案') +
                  ' ' +
                  (k === 'fills' ? hex(d.fills[0].color) : d[k])
              )
              .join('、')
          }}
        </div>
        <div v-for="l in plan.layers" :key="l.name">{{ l.name }}　{{ l.text }}</div>
      </div>
      <template v-else-if="!busy">
        <button
          class="suggest"
          @click="q = picked.length ? '将选中内容的配色调整为深蓝与薄荷绿，保持文字可读' : role.idea"
        >
          {{ picked.length ? '将选中内容改成蓝绿配色' : role.idea }}
        </button>
        <button
          class="suggest"
          v-if="picked.length"
          @click="q = '精简选区内的标题和说明，保留事实与日期，保持原来布局'"
        >
          精简选区内的标题和说明
        </button>
      </template>
      <p v-if="msg" class="note">{{ msg }}</p>
      <p v-if="busy">正在生成提案…</p>
    </div>
    <div v-if="plan" class="row between">
      <button @click="reset">放弃</button
      ><button class="primary" @click="accept"><Check /> 应用到画布</button>
    </div>
    <div v-else class="composer">
      <small
        ><Focus />
        {{
          picked.length
            ? picked[0].name + (picked.length > 1 ? ' 等 ' + picked.length + ' 项' : '')
            : '新建画板 · ' + role.size.join(' × ')
        }}</small
      >
      <textarea
        v-model="q"
        placeholder="描述你的设计需求…"
        maxlength="1800"
        :disabled="busy"
        @keydown.meta.enter.prevent="ask"
      ></textarea>
      <div class="row between">
        <small>{{ available ? '本机 Codex' : '未找到 Codex' }}</small>
        <button
          v-if="busy"
          class="circle"
          @click="
            stopped = true;
            host('stop');
          "
        >
          <Square />
        </button>
        <button v-else class="circle" :disabled="!available || !q.trim()" title="生成提案" @click="ask">
          <ArrowUp />
        </button>
      </div>
    </div>
    <p class="disclose">
      发送后，本机 Codex（智能体）会联网处理需求及选区内最多 100
      层的名称、文字与样式，不发送图片。请勿输入未获授权的内部信息。
    </p>
  </div>
</template>
