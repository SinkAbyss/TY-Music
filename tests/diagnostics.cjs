const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('node:fs')
const d = {}
new Function('exports',ts.transpileModule(fs.readFileSync('src/utils/diagnostics.ts','utf8'),{
  compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}
}).outputText)(d)
let count = 0
const off = d.subscribe(()=>count++)
const base = 'https://music.163.com/weapi/'
assert.equal(d.monitorWy('https://music.163.com.invalid/api/test'),undefined)
d.monitorWy(base+'resource/comments/add?csrf_token=private')(200,{code:512, message:'private'})
assert.match(d.snapshot()[0].line,/发送评论.*200.*512/)
assert.equal(d.snapshot()[0].level,'警告')
d.monitorWy(base+'private')(200,'<html>private</html>')
assert.match(d.snapshot()[0].line,/无可识别/)
d.monitorWy(base+'feedback/weblog')(200,{code:200})
assert.equal(d.snapshot()[0].level,'成功')
d.monitorWy(base+'user/playlist')()
assert.equal(d.snapshot()[0].level,'错误')
assert.ok(!JSON.stringify(d.snapshot()).includes('private'))
for(const v of ['https://private','Cookie=private','MUSIC_U=private','csrf=private','abc\nprivate']){
  assert.equal(d.safeName(v),'[已隐藏]')
}
assert.equal(count,4)
off()
d.toggleRecording()
d.trace('评论','警告','private')
assert.equal(d.snapshot().length,4)
d.toggleRecording()
for(let i=0;i<502;i++)d.trace('听歌','信息','test'+i)
assert.equal(d.snapshot().length,500)
assert.match(d.snapshot()[0].line,/test501$/)
d.clearLog()
assert.equal(d.snapshot().length,0)
assert.equal(count,4)
console.log('diagnostic mock cases passed')
