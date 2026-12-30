import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {createServer} from 'node:http'
import {createHmac,randomUUID} from 'node:crypto'

test('launch lifecycle and write boundaries',{timeout:15000},async t=>{
  const dir=mkdtempSync(tmpdir()+'/market-')
  const origin='http://127.0.0.1:18741'
  const password=randomUUID()
  const secret=randomUUID()
  const received=[]
  const gateway=createServer(async(req,res)=>{
    let body=''
    for await(const chunk of req) body+=chunk
    received.push({body,headers:req.headers})
    res.end()
  })
  gateway.listen(18742,'127.0.0.1')
  await once(gateway,'listening')
  t.after(()=>gateway.close())
  const routes=[{space:'default',channel:'Email',url:'http://127.0.0.1:18742',secret}]
  const users={outside:{role:'editor',password,space:'other'},a:{role:'editor',password},b:{role:'reviewer',password},c:{role:'reviewer',password}}
  let proc
  const mock=dir+'/provider.mjs'
  writeFileSync(mock,`
    globalThis.fetch=async (url,options)=>{
      const [system,input]=JSON.parse(options.body).messages
      const data=JSON.parse(input.content)
      const text=system.content.startsWith('Plan') && data.title==='Launch'?'plan':
        system.content.startsWith('Write') && data.plan==='plan'?'draft':
        system.content.startsWith('Edit') && data.draft==='draft'?'edited':null
      if(!text) throw Error('Unexpected handoff')
      return Response.json({choices:[{message:{content:text}}]})
    }
  `)
  async function start(ai=false){
    proc=spawn(process.execPath,['server.mjs'],{env:{...(ai?{NODE_OPTIONS:'--import='+mock,OPENAI_API_KEY:'test',OPENAI_MODEL:'mock'}:{}),DELIVERY_ROUTES:JSON.stringify(routes),PORT:'18741',ORIGIN:origin,DB:dir+'/db',USERS:JSON.stringify(users)},stdio:['ignore','pipe','inherit']})
    await once(proc.stdout,'data')
  }
  async function stop(){
    const done=once(proc,'exit')
    proc.kill()
    await done
  }
  t.after(async()=>{if(proc.exitCode===null&&!proc.killed) await stop();rmSync(dir,{recursive:true})})
  await start()
  async function call(user,p,status=200,source=origin){
    const r=await fetch(origin+'/api',{method:p?'POST':'GET',headers:{origin:source,'content-type':'application/json',
      authorization:'Basic '+Buffer.from(user+':'+password).toString('base64')},body:p?JSON.stringify(p):undefined})
    assert.equal(r.status,status)
    return r.json()
  }
  await call('x',null,401)
  const brief={action:'create',title:'Launch',offer:'Book demo',audience:'SMBs',budget:0,channel:'Email'}
  await call('a',brief,403,'https://invalid.example')
  await call('a',{...brief,budget:-1},422)
  await call('b',brief,403)
  const {id}=await call('a',brief)
  const write=(user,action,version,extra={},status)=>call(user,{id,action,version,...extra},status)
  await write('a','launch',1,{proof:'x'},409)
  await write('a','generate',1,{},503)
  await write('a','submit',1,{copy:'first'})
  await write('a','submit',1,{copy:'stale'},409)
  await write('a','approve',2,{},403)
  await write('c','return',2,{feedback:'revise'})
  await write('c','save',3,{copy:'final'},403)
  await write('c','generate',3,{},403)
  await write('c','submit',3,{copy:'final'},403)
  await write('a','submit',3,{copy:'final'})
  await write('a','approve',4,{},403)
  await write('a','submit',4,{copy:'rewrite'},409)
  await write('a','return',4,{},403)
  // Separate campaign with an eligible reviewer
  const second=await call('a',brief)
  const post=(action,version,extra={},status)=>call('b',{id:second.id,action,version,...extra},status)
  await call('a',{...second,action:'save',version:1,copy:'ok'})
  await call('a',{...second,action:'submit',version:2,copy:'ok'})
  const dispatch=(version,status)=>call('a',{...second,action:'dispatch',version},status)
  await dispatch(3,409)
  await post('approve',3)
  await post('dispatch',4,{},403)
  await dispatch(4,200)
  await dispatch(4,409)
  assert.equal(received.length,1)
  const {body,headers}=received[0]
  assert.equal(JSON.parse(body).copy,'ok')
  assert.equal(headers['x-marketos-signature'],createHmac('sha256',secret).update(body).digest('hex'))
  await post('launch',4,{proof:'ref'})
  await post('add',5,{account:'Acme',value:250})
  await post('add',6,{account:'ACME',value:250},409)
  await post('move',6,{index:0,stage:'Won'})
  await stop()
  await start(true)
  const result=await call('a')
  assert.equal(result.campaigns[0].deals[0].stage,'Won')
  assert.equal(result.events.length,12)
  const other=await call('outside')
  assert.deepEqual(other.events,[])
  assert.deepEqual(other.campaigns,[])
  await call('outside',{...second,action:'variant',version:7},404)
  const measures={...second,action:'measure',version:7,impressions:100,clicks:10,conversions:2,spend:70}
  await call('a',{...measures,clicks:101},422)
  await call('a',measures)
  const child=await call('a',{...second,action:'variant',version:8})
  const [draft,live]=(await call('a')).campaigns
  assert.equal(draft.stage,'Draft')
  assert.equal(draft.parent,live.id)
  assert.equal(draft.deals.length,0)
  assert.equal(live.stage,'Live')
  await call('a',{...child,action:'dispatch',version:1},409)
  const batch=await call('a',{...brief,channel:'Email, LinkedIn',blocked:'Guaranteed'})
  assert.equal(batch.ids.length,2)
  await call('outside',{action:'generate',id:batch.id},404)
  const generated=await call('a',{action:'generate',id:batch.id})
  assert.deepEqual(generated,{copy:'edited',plan:'plan'})
  await call('a',{action:'generate',id:batch.id},429)
  await call('a',{id:batch.id,action:'submit',version:1,copy:'GUARANTEED returns'},422)
  await call('a',{...brief,channel:'Email,email'},422)
  assert.ok(!JSON.stringify(result).includes(password))
})
