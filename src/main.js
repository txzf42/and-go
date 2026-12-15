import { createApp } from 'vue';
import { fontManager } from '@open-pencil/core/text';
import App from './App.vue';
async function main() {
  for (const style of ['Regular', 'Bold']) {
    const data = await (await fetch('/' + style + '.ttf')).arrayBuffer();
    const face = new FontFace('AndGo Measure', data.slice(0), {
      weight: style === 'Bold' ? '700' : '400'
    });
    document.fonts.add(await face.load());
    await fontManager.markLoaded('Noto Sans SC', style, data);
  }
  fontManager.setCJKFallbackFamily('Noto Sans SC');
  const app = createApp(App);
  app.config.errorHandler = (err) => report(err + ' ' + err.stack);
  app.mount('#app');
}
main();
