import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {randomUUID} from 'node:crypto'

test('launch lifecycle and write boundaries',{timeout:15000},async t=>{
  const dir=mkdtempSync(tmpdir()+'/market-')
  const origin='http://127.0.0.1:18741'
  const password=randomUUID()
  const users={a:{role:'editor',password},b:{role:'reviewer',password},c:{role:'reviewer',password}}
  let proc
  async function start(){
    proc=spawn(process.execPath,['server.mjs'],{env:{PORT:'18741',ORIGIN:origin,DB:dir+'/db',USERS:JSON.stringify(users)},stdio:['ignore','pipe','inherit']})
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
  await post('approve',3)
  await post('launch',4,{proof:'ref'})
  await post('add',5,{account:'Acme',value:250})
  await post('add',6,{account:'ACME',value:250},409)
  await post('move',6,{index:0,stage:'Won'})
  await stop()
  await start()
  const result=await call('a')
  assert.equal(result.campaigns[0].deals[0].stage,'Won')
  assert.equal(result.events.length,11)
  assert.ok(!JSON.stringify(result).includes(password))
})
