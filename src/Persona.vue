<script setup>
const { i = 0 } = defineProps(['i']);
const themes = [
  ['#b2ffbf', '#20bd77'],
  ['#bfc2ff', '#8065fb'],
  ['#ffda81', '#ff6a38'],
  ['#ffc0e4', '#e95a96'],
  ['#a3efff', '#168ce0'],
  ['#f4ff98', '#aac72c']
];
</script>
<template>
  <span class="bot" :style="{ '--lightbot': themes[i][0], '--deep': themes[i][1] }"
    ><span class="head"
      ><span class="visor"><em /><em /></span></span
    ><span class="pin">{{ ['✳', '✦', '✿', '✎', '✧', '●'][i] }}</span></span
  >
</template>
<style scoped>
.bot {
  position: relative;
  display: inline-flex;
  width: 1em;
  height: 1em;
  flex: none;
  border-radius: 50%;
  background: linear-gradient(145deg, var(--lightbot), white);
  isolation: isolate;
}
.bot:before,
.bot:after,
.head,
.visor,
.pin {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
}
.bot:before {
  content: '';
  inset: 69% 19% 1%;
  background: linear-gradient(#fff 12%, var(--lightbot) 64%, var(--deep));
  border-radius: 46% 46% 50% 50%;
  box-shadow: inset -0.03em -0.025em 0.04em #0001;
}
.bot:after {
  content: '';
  inset: 42% 7% 36%;
  background: linear-gradient(var(--lightbot), var(--deep));
  border-radius: 1em;
  z-index: -1;
}
.head {
  inset: 19% 12% 23%;
  background: radial-gradient(ellipse at 40% 23%, #fff 9%, var(--lightbot) 52%, var(--deep));
  box-shadow:
    inset 0 0.025em 0.025em white,
    0 0.035em 0.055em #0002;
  border-radius: 47% 47% 44% 44%;
}
.visor {
  inset: 20% 12% 15%;
  border-radius: 42% 42% 48% 48%;
  background: linear-gradient(160deg, #48535c, #191a26 65%);
  box-shadow:
    inset 0.01em 0.02em 0.03em #0009,
    0 0.02em 0.025em white;
  gap: 0.12em;
}
em {
  width: 0.055em;
  height: 0.13em;
  background: #fffff3;
  border-radius: 0.1em;
  box-shadow: 0 0 0.05em var(--lightbot);
}
.pin {
  font-size: 0.29em;
  top: -0.08em;
  right: 0.31em;
  color: var(--deep);
  transform: rotate(14deg);
  text-shadow: 0 0.02em 0.04em white;
}
</style>
