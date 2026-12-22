const fs = require('fs')
const path = require('path')
const dir = path.join('assets', 'login', 'flow')
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.svg')).sort()
const body = files
  .map((file) => {
    const key = file.replace('.svg', '').replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase())
    const xml = fs.readFileSync(path.join(dir, file), 'utf8').trim()
    return `  ${key}: ${JSON.stringify(xml)},`
  })
  .join('\n')
fs.writeFileSync(path.join('src', 'ui', 'flowSvg.ts'), `export const flowSvg = {\n${body}\n} as const\n`)
console.log(files.length)
