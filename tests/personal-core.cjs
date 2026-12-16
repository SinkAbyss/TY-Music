const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('fs')
const vm = require('vm')
function load(file, mocks = {}) {
  const code = ts.transpileModule(fs.readFileSync('src/core/' + file + '.ts','utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS }
  }).outputText
  const exports = {}
  new Function('require','exports',code)(key => { assert.ok(key in mocks, key); return mocks[key] },exports)
  return exports
}
async function test(){
  const calls = []
  const player = {isPlay:true,playMusicInfo:{musicInfo:{source:'wy',meta:{songId:12}},listId:'wy__42'}}
  const settings = { 'player.wyReportOnEnd': true, 'common.wy_cookie': 'mock' }
  const p = load('player/scrobble',{
    '@/utils/diagnostics':load('../utils/diagnostics'),
    '@/store/setting/state':{default:{setting:settings}},'@/store/player/state':{default:player},'@/store/list/state':{},'@/config/constant':{LIST_IDS:{}},
    '@/utils/musicSdk/wy/user':{default:{scrobble:async(...args)=>calls.push(args)}}
  })
  p.updateScrobbleInfo()
  p.updateScrobbleTotalTime(220)
  for(let i=1;i<=125;i++)p.updateScrobblePlayTime(i)
  assert.equal(calls.length,0)
  p.seekScrobble(170)
  p.updateScrobblePlayTime(171)
  p.finishScrobble()
  p.finishScrobble()
  assert.deepEqual(calls,[[12,'42',126]])
  p.updateScrobbleInfo()
  p.updateScrobblePlayTime(1)
  p.finishScrobble()
  assert.equal(calls.length,1)
  settings['player.wyReportOnEnd'] = false
  p.updateScrobbleInfo()
  p.updateScrobbleTotalTime(150)
  for(let i=1;i<=74;i++)p.updateScrobblePlayTime(i)
  assert.equal(calls.length,1)
  p.updateScrobblePlayTime(75)
  assert.deepEqual(calls[1],[12,'42',75])
  settings['player.wyReportOnEnd'] = true
  p.updateScrobblePlayTime(76)
  p.finishScrobble()
  assert.equal(calls.length,2)
  let release, reads=0
  const setting = {'common.wy_cookie':'a','common.apiSource':'user_api_a'}
  const state = {default:{setting}}
  const values = {}
  const account = load('wyAccount',{
    '@/store/setting/state':state,'@/utils/log':{log:{warn(){}}},
    '@/store/user/action.ts':new Proxy({}, {get:(_,key)=>value=>{values[key]=value}}),
    '@/utils/musicSdk/wy/user':{default:{getUid: async cookie=>cookie,getUserPlaylists:uid=>++reads && uid==='a'?new Promise(r=>{release=r}):[uid],getLikedSongList:async()=>[],getAllSublist:async()=>[],getAllSubAlbumList:async()=>[]}}
  })
  const first = account.reloadWyAccount('a')
  await Promise.resolve()
  const pending=account.refreshWyPlaylists('a','a')
  assert.equal(reads,1)
  setting['common.wy_cookie']='b'
  await account.reloadWyAccount('b')
  release(['a'])
  await Promise.all([first,pending])
  assert.deepEqual(values.setWySubscribedPlaylists,['b'])
  assert.equal(values.setWyUid,'b')
  await account.reloadWyAccount('')
  assert.equal(values.setWyUid,null)
  const scripts=load('mergeSource/mergeScript')
  let request, init
  const entries=[0,1].map(index=>({index,name:'mock'+index,script:(index?"globalThis.":"")+"lx.on('request',()=>"+index+");lx.send('inited',{sources:{wy:{actions:['musicUrl'],qualitys:['128k','flac']},tx:{actions:['musicUrl'],qualitys:['128k']}}})"}))
  vm.runInNewContext(scripts.buildMergedScript(entries,{wy:1,tx:0},{},{quality:'128k',at:'test'}),{lx:{on:(event,fn)=>{request=fn},send:(_,data)=>{init=data}},setTimeout,console})
  assert.equal(await request({source:'wy'}),1)
  assert.equal(await request({source:'tx'}),0)
  assert.deepEqual(Object.keys(init.sources),['wy','tx'])
  assert.equal(init.sources.wy.qualitys.join(','),'128k')
  await assert.rejects(request({source:'mg'}),/no handler/)
  global.lx={}
  let hit=false,fail=false,unregistered=false,removed=[]
  const merge=load('mergeSource/mergeSources',{
    '@/utils/diagnostics':load('../utils/diagnostics'),
    './mergeScript':scripts,'./mergeProbeSongs':{prepareProbeSongs:async()=>Object.fromEntries(scripts.MERGE_PLATFORMS.map(key=>[key,{}]))},
    '@/core/apiSource':{setApiSource:id=>{
      setting['common.apiSource']=id
      global.lx.apiInitPromise=[Promise.resolve(!(fail&&id==='new'))]
      if(hit && !(unregistered && id==='new'))global.lx.apis.wy={getMusicUrl:()=>({promise:Promise.resolve({url:'https://example.invalid'})})}
    }},
    '@/utils/data':{addUserApi:async()=>({id:'new'}),getUserApiScript:async()=>'/* mock */'},
    '@/store/userApi':{state:{list:[{id:'user_api_a',name:'A'},{id:'user_api_b',name:scripts.MERGED_API_NAME}]},action:{addUserApi(){}}},
    '@/core/userApi':{removeUserApi:async ids=>removed.push(...ids)},'@/store/setting/state':state,
    '@/plugins/storage':{getData:async()=>null,saveData:async()=>{}}
  })
  await assert.rejects(merge.runMergeSources(),/没有平台达标/)
  hit=true
  fail=true
  await assert.rejects(merge.runMergeSources(),/初始化失败/)
  assert.equal(setting['common.apiSource'],'user_api_a')
  assert.deepEqual(removed,['new'])
  fail=false
  unregistered=true
  await assert.rejects(merge.runMergeSources(),/未成功注册/)
  assert.equal(setting['common.apiSource'],'user_api_a')
  assert.deepEqual(removed,['new','new'])
  removed.pop()
  unregistered=false
  await assert.rejects(merge.runMergeSources({isCancelled:()=>true}),/cancelled/)
  const result=await merge.runMergeSources()
  assert.equal(result.hitCount,1)
  assert.equal(result.outcomes.filter(o=>o.kind==='none').length,4)
  assert.equal(setting['common.apiSource'],'new')
  assert.deepEqual(removed,['new'])
  console.log('Playback, account switch, merge routing and rollback passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
