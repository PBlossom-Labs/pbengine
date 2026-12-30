// Node-only helper. The static template and assets are shared with Python.
const fs = require('node:fs')
const path = require('node:path')
const { output } = require('..')
const read = file => fs.readFileSync(path.join(__dirname, '../python/src/pblossom/web', file), 'utf8')
const layout = read('page.html'), css = read('board.css'), js = read('board.js')

function compose(layout, css, js, data, selected = null) {
  const json = JSON.stringify({data, selected}).replace(/</g, '\\u003c')
  return layout.replace('/* BOARD */', () => css).replace('/* SCRIPT */', () => js)
    .replace('__PB_DATA__', () => json)
}

function html(chart) {
  return compose(layout, css, js, output.forAI(chart))
}

module.exports = { html, compose, layout, css, js }
