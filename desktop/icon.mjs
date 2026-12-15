import { readFileSync, writeFileSync } from 'node:fs'
// 按尺寸组装系统图标，保留高分屏分辨率。
function block(id, data) {
  const header = Buffer.alloc(8)
  header.write(id)
  header.writeUInt32BE(data.length + 8, 4)
  return Buffer.concat([header, data])
}
const sizes = {
  icp4: '16',
  icp5: '32',
  icp6: '32@2x',
  ic07: '128',
  ic08: '256',
  ic09: '512',
  ic10: '512@2x',
  ic11: '16@2x',
  ic12: '32@2x',
  ic13: '128@2x',
  ic14: '256@2x'
}
const parts = Object.entries(sizes).map(([id, sz]) =>
  block(id, readFileSync('build/AppIcon.iconset/icon_' + parseInt(sz) + 'x' + sz + '.png'))
)
writeFileSync('desktop/AppIcon.icns', block('icns', Buffer.concat(parts)))
