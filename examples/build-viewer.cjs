// Produce a single offline example from the public JS entry. No bundler, runtime
// eval, network requests or server. Optional brand assets are local to the owner.
const fs = require('node:fs')
const path = require('node:path')
const page = require('./page.cjs')
const root = path.resolve(__dirname, '../javascript')
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8')
const script = code => '<script>\n' + code.replace(/<\/script/gi, '<\\/script') + '\n</script>'
const modules = new Map()

function collect(name) {
  if (modules.has(name)) return
  if (!/^(?:index\.cjs|package\.json|src\/[a-z-]+\.js)$/.test(name)) throw new Error('Unsupported module ' + name)
  const raw = fs.readFileSync(path.join(root, name), 'utf8')
  const code = name === 'package.json' ? 'module.exports = ' + JSON.stringify({ algorithmVersion: JSON.parse(raw).algorithmVersion }) :
    raw.replace(/\brequire\(['"]([^'"]+)['"]\)/g, (_, rel) => {
      const dep = path.posix.join(path.posix.dirname(name), rel)
      collect(dep)
      return 'load(' + JSON.stringify(dep) + ')'
    })
  modules.set(name, JSON.stringify(name) + ':function(module,load){\n' + code + '\n}')
}

function brand(dir) {
  if (!dir) return ''
  const face = fs.readFileSync(path.join(dir, 'fonts/pb-display.woff2')).toString('base64')
  return '<style>@font-face{font-family:"PB Display";src:url(data:font/woff2;base64,' + face +
    ') format("woff2");font-display:block}.wordmark{font-family:"PB Display",serif;letter-spacing:0}</style>'
}

function build(file, assetDirectory) {
  collect('index.cjs')
  const runtime = [
    'const engine = (()=>{', 'const modules = {' + Array.from(modules.values()).join(',\n') + '}',
    'const cache = new Map()', 'function load(name) {',
    ' if (!cache.has(name)) { const m={exports:{}}; cache.set(name,m); modules[name](m,load) }',
    ' return cache.get(name).exports', '}', 'return load("index.cjs")', '})()',
  ].join('\n')
  const html = read('viewer.html')
    .replace('<!-- LICENSE -->', () => '<!--\n' + read('../LICENSE') + '\n-->')
    .replace('<!-- BRAND -->', () => brand(assetDirectory))
    .replace('<!-- ENGINE -->', () => script(runtime))
    .replace('<!-- CHART -->', () => '<style id="pbe-css">' + page.css + '</style>')
    .replace('<!-- VIEWER -->', () => '<script id="pbe-js">' + page.js + '</script>\n' +
      script('const layout = ' + JSON.stringify(page.layout) + '\n' + page.compose + '\n' + read('viewer.js')))
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, html)
}

if (require.main === module) {
  const file = path.join(__dirname, '../dist/PBEngine.html')
  build(file, process.argv[2])
  console.log(file)
}
module.exports = { build }
