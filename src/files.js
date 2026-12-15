import { exportFigFile, parseFigFile } from '@open-pencil/core/io/formats/fig';
import { renderNodesToImage } from '@open-pencil/core/io/formats/raster';
import { renderNodesToSVG } from '@open-pencil/core/io/formats/svg';
import { renderNodesToPPTX } from '@open-pencil/core/io';
import { fromUint8Array, toUint8Array } from 'js-base64';
import { zipSync } from 'fflate';
import { host } from './host';
export const unpack = (file) => parseFigFile(toUint8Array(file).buffer, { populate: 'all' });
export const pack = async (e) => fromUint8Array(await exportFigFile(e.graph));
// 按画板交付时必须保留设计尺寸。单独导出图层时保留阴影等外观范围。
function boardBounds(e, ids) {
  return ids.length > 0 && ids.every((id) => e.getNode(id)?.type === 'FRAME');
}
export function png(e, ids, scale = 1) {
  return renderNodesToImage(e.renderer.ck, e.renderer, e.graph, e.state.currentPageId, ids, {
    scale,
    useAbsoluteBounds: boardBounds(e, ids),
    format: 'PNG'
  });
}
export async function output(e, ids, name, type, scale = 1) {
  const args = [e.graph, e.state.currentPageId, ids];
  let data;
  if (type === 'fig') data = await exportFigFile(e.graph);
  if (type === 'png') data = png(e, ids, scale);
  if (type === 'zip' || type === 'pdf') {
    const files = {},
      frames = [];
    let pixels = 0;
    for (const [i, id] of ids.entries()) {
      const n = e.getNode(id);
      const resolution = type === 'pdf' ? 1 : scale;
      pixels += n.width * n.height * resolution * resolution;
      if (pixels > 85000000) throw Error('一次导出的像素过多，请分批选择画板');
      const bytes = png(e, [id], resolution);
      if (!bytes?.length) throw Error('无法渲染 ' + n.name);
      if (type === 'pdf') frames.push(fromUint8Array(bytes));
      else
        files[
          String(i + 1).padStart(2, '0') +
            '-' +
            n.name.replace(/[^a-zA-Z0-9\u4e00-\u9fff_-]+/g, '-').slice(0, 62) +
            '.png'
        ] = bytes;
    }
    if (type === 'pdf')
      return host('save', { name: name + '.pdf', file: await host('pdf', { frames }) });
    data = zipSync(files, { level: 0 });
  }
  if (type === 'svg') {
    const svg = renderNodesToSVG(...args, { useAbsoluteBounds: boardBounds(e, ids) });
    if (svg) data = new TextEncoder().encode(svg);
  }
  if (type === 'pptx')
    data = await renderNodesToPPTX(...args, {
      context: { canvasKit: e.renderer.ck, renderer: e.renderer },
      onStats: (s) => report('PPTX ' + JSON.stringify(s))
    });
  if (!data?.length) throw Error('没有可导出的内容，请选择可见图层');
  return host('save', { name: name + '.' + type, file: fromUint8Array(data) });
}
export async function place(e, file, pos) {
  const data = toUint8Array(file.file),
    suffix = file.name.split('.').pop().toLowerCase();
  const mime = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' }[suffix];
  const ok =
    suffix === 'svg'
      ? await e.pasteSVG(new TextDecoder().decode(data), pos.x, pos.y)
      : await e.placeImageFiles([new File([data], file.name, { type: mime })], pos.x, pos.y);
  if (!ok) throw Error('无法放置图片');
}
