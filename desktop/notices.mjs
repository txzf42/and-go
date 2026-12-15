import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs'
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'))
const notices = [
  'AND-Go · 第三方软件及字体许可证',
  'Noto Sans SC（思源黑体简体版）字重实例来自 https://github.com/google/fonts/tree/main/ofl/notosanssc ，许可证见 OFL.txt。'
]
for (const [dir, info] of Object.entries(lock.packages)) {
  if (!dir || !existsSync(dir)) continue
  const name = dir.split('node_modules/').pop()
  const files = readdirSync(dir).filter((n) => /^(licen[cs]e|copying|notice)(\.(txt|md))?$/i.test(n))
  if (name === '@open-pencil/core')
    files.push(
      ...readdirSync(dir + '/assets')
        .filter((n) => n.endsWith('OFL.txt'))
        .map((n) => 'assets/' + n)
    )
  notices.push(
    name + ' ' + info.version + ' ' + (info.license || ''),
    ...files.map((file) => readFileSync(dir + '/' + file, 'utf8'))
  )
}
writeFileSync('dist/ThirdPartyNotices.txt', notices.join('\n\n'))
