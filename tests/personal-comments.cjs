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
 for (const [extra, expected] of [
   [{ext:{msg:'当前地区暂不可用'},message:'其他提示'}, '当前地区暂不可用'],
   [{ext:null,message:'请先打开官方客户端'},'请先打开官方客户端'],
   [{msg:'该歌曲暂时无法评论'},'该歌曲暂时无法评论'],
   [{ext:{msg:'MUSIC_U=private'}},null],
   [{ext:{msg:'hello'}},null],
   [{ext:{msg:'https://example.org'}},null],
   [{},null]
 ]) {
   response={statusCode:200,body:{code:512,...extra}}
   await assert.rejects(api.sendComment('321','hello'),err=>{
     assert.equal(err.message,'HTTP 200，网易云错误码 512')
     assert.equal(JSON.stringify(err),'{}')
     if(expected) assert.equal(err.commentNotice,expected)
     else assert.match(err.commentNotice,/未提供具体原因/)
     return true
   })
 }
 for(const [body,reason] of [
   [null,'空响应'], ['   ','空响应'], ['<!DOCTYPE html><html>private','返回网页'],
   ['{"code":','未解析的 JSON 文本'],['private','返回文本'], [[], '返回数组'],
   [{code:[200]},'错误码格式异常'], [{code:'bad'},'错误码格式异常'],
   [{data:{code:200}},'仅含嵌套错误码'], [{message:'需要客户端确认'},'缺少错误码'],
   [true,'响应格式异常']
 ]) {
   response={statusCode:200,body}
   await assert.rejects(api.sendComment('321','hello'),err=>{
     assert.equal(err.message,'HTTP 200，'+reason)
     assert.equal(JSON.stringify(err),'{}')
     return true
   })
 }
 response={statusCode:200,body:'\uFEFF {"code":"200","comment":{"commentId":"123"}}'}
 assert.equal((await api.sendComment('321','hello')).comment.commentId,'123')
 response={statusCode:200,body:'{"code":512,"ext":{"msg":"该歌曲暂时无法评论"}}'}
 await assert.rejects(api.replyComment('321','hello','456'),err=>err.commentNotice==='该歌曲暂时无法评论')
 state.setting['common.wy_cookie']=''
 await assert.rejects(api.sendComment('321','hi'),/登录/)
 assert.equal(calls.length,24)
 console.log('2 TSX syntax checks and 25 mock cases passed')
})()
