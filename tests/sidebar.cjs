const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')
const constants = fs.readFileSync('src/config/constant.ts', 'utf8')
const menuSource = constants.match(/export const NAV_MENUS = \[[\s\S]*?\] as const/)[0]
function load(source, mocks = {}) {
  const code = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
  }).outputText
  const exports = {}
  new Function('require', 'exports', code)(key => mocks[key], exports)
  return exports
}
const { NAV_MENUS } = load(menuSource)
const api = load(fs.readFileSync('src/screens/Home/navOrder.ts', 'utf8'), {
  '@/config/constant': { NAV_MENUS },
})
const { readOrder, move, visibleMenus, group } = api
const ids = (order = '', status = {}, hidden = false) => visibleMenus(order, status, hidden).map(item => item.id)
const { top, children } = readOrder('')
assert.equal(top.length, 8)
assert.equal(children.length, 5)
assert.deepEqual(ids(), NAV_MENUS.map(m => m.id).filter(id => id !== 'nav_play_history'))
const reordered = move(top, top.indexOf(group), 0)
const nested = move(children, children.length - 1, 0)
const saved = [...reordered, ...nested].join(',')
assert.deepEqual(readOrder(saved), { top: reordered, children: nested })
assert.deepEqual(ids(saved).slice(0, nested.length), nested)
assert.deepEqual(ids(saved, {}, true), reordered.slice(1))
assert.deepEqual(ids(saved, Object.fromEntries(children.map(id => [id, false]))), reordered.slice(1))
assert.deepEqual(ids(saved, { nav_search: false, nav_setting: false }), ids(saved))
assert.deepEqual(ids(saved, { nav_listening_rank: false }), ids(saved).filter(id => id !== 'nav_listening_rank'))
assert.deepEqual(readOrder('unknown,nav_top,nav_top,nav_play_history').top, ['nav_top', ...top.filter(id => id !== 'nav_top')])
assert.deepEqual(readOrder(null), readOrder(''))
assert.equal(move(top, 0, -1), top)
assert.equal(move(top, 0, top.length), top)
for (let i = 0; i < top.length; i++) {
  for (let j = 0; j < top.length; j++) {
    const order = move(top, i, j)
    assert.equal(order[j], top[i])
    assert.deepEqual(move(order, j, i), top)
    assert.deepEqual(ids(order.join(',')).sort(), ids().sort())
  }
}
console.log('Sidebar order tests passed')
