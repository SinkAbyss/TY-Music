const fs=require('fs'),ts=require('typescript'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(f,'utf8')
for(const f of ['src/screens/Comment/components/CommentInput.tsx','src/screens/Comment/index.tsx']){
 const r=ts.transpileModule(read(f),{fileName:f,reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2020}})
 assert.equal(r.diagnostics.length,0)
}
let calls=[],response
const state={setting:{'common.wy_cookie':'__csrf=test; dummy=value'}}
const parse=new Function(read('src/utils/musicSdk/wy/loginCookie.js').replaceAll('export const','const')+';return parseCookie')()
const mock=(url,opts)=>{calls.push({url,opts});return {promise:response}}
const api=new Function('httpFetch','settingState','weapi','parseCookie',read('src/utils/musicSdk/wy/comment.js').replace(/^import .*$/gm,'').replace('export default','return'))(mock,state,x=>x,parse)
;(async()=>{
 response={statusCode:200,body:{code:200}}
 await api.sendComment('321','hello')
 assert.deepEqual(calls[0].opts.form,{threadId:'R_SO_4_321',csrf_token:'test',content:'hello'})
 await api.replyComment('321','hi','456')
 assert.equal(calls[1].opts.form.commentId,'456')
 response={statusCode:200,body:{code:403}}
 await assert.rejects(api.sendComment('321','hello'),/403/)
 response=Promise.reject(new Error('timeout'))
 await assert.rejects(api.replyComment('321','hi','456'),/timeout/)
 state.setting['common.wy_cookie']=''
 await assert.rejects(api.sendComment('321','hi'),/登录/)
 assert.equal(calls.length,4)
 console.log('2 TSX syntax checks and 5 mock cases passed')
})()
