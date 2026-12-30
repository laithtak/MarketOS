const $=s=>document.querySelector(s)
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const usd=v=>'$'+v.toLocaleString('en-US')
const stages=['Lead','Qualified','Proposal','Won','Lost']
let state,current
async function api(body){
  const res=await fetch('/api',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
  const data=await res.json()
  if(!res.ok) throw Error(data.error)
  return data
}
function showError(e){
  const el=$('dialog[open] p')||$('#error')
  el.textContent=e.message
  el.scrollIntoView({block:'nearest'})
}
async function load(id){
  state=await api()
  $('#new').hidden=state.role!=='editor'
  const deals=state.campaigns.flatMap(c=>c.deals)
  const total=items=>usd(items.reduce((s,d)=>s+d.value,0))
  $('#user').textContent=state.name+' · '+state.role
  $('#metrics').innerHTML=[['Open pipeline',total(deals.filter(d=>stages.indexOf(d.stage)<3))],
    ['Won revenue',total(deals.filter(d=>d.stage==='Won'))],['Accounts',deals.length],
    ['In review',state.campaigns.filter(c=>c.stage==='Review').length]]
    .map(([k,v])=>`<div><small>${k}</small><strong>${v}</strong></div>`).join('')
  render(id||state.campaigns[0]?.id)
}
function results(c){
  const m=c.performance
  const pct=(n,d)=>d?(100*n/d).toFixed(2)+'%':'—'
  const stats=m?`<p>Click rate <b>${pct(m.clicks,m.impressions)}</b> · Conversion per click <b>${pct(m.conversions,m.clicks)}</b> · Cost per conversion <b>${m.conversions?'$'+(m.spend/m.conversions).toFixed(2):'—'}</b></p>
    <small>${m.impressions} impressions · ${m.clicks} clicks · ${m.conversions} conversions · ${usd(m.spend)} spent</small>
    <p>${esc(m.advice)}</p>`:'<p>No performance data yet.</p>'
  const fields=['impressions','clicks','conversions','spend'].map(k=>
    `<label>${k==='spend'?'Spend in USD':k[0].toUpperCase()+k.slice(1)}<input type="number" name="${k}" min="0" max="10000000000" required value="${m?.[k]??''}"></label>`).join('')
  const comparison=c.baseline&&m?
    `<p>Original conversion per click · ${pct(c.baseline.conversions,c.baseline.clicks)}. Current · ${pct(m.conversions,m.clicks)}.</p>`:''
  return '<hr><h3>Channel performance</h3>'+stats+comparison+(state.role==='editor'?
    `<details><summary>Record cumulative results</summary><form id="measure">${fields}<button>Save results</button></form></details>
    ${m?'<form id="variant"><p><button>Start a test draft</button></p></form>':''}`:'')
}
function render(id){
  $('#error').textContent=''
  current=state.campaigns.find(c=>c.id===id)
  $('nav').innerHTML=state.campaigns.map(c=>`<button data-id="${c.id}" class="${c.id===id?'active':''}">${esc(c.title)}<small>${esc(c.channel)} · ${c.stage}</small></button>`).join('')||'No campaigns yet'
  const c=current
  if(!c){
    if(state.role==='reviewer'){ $('article').innerHTML='<h2>Review queue</h2><p>Campaigns will appear here when an editor creates a brief.</p>'; return }
    $('article').innerHTML='<h2>Plan your first launch</h2><p>Create a brief, draft your message and ask a teammate to review it. Once published, track accounts through to closed revenue.</p>'
    return
  }
  let panel=''
  if(c.stage==='Draft' && state.role==='editor') panel=`
    ${c.feedback?'<p>Reviewer feedback · '+esc(c.feedback)+'</p>':''}
    <form id="submit"><label>Campaign copy<textarea id="copy" name="copy" required maxlength="5000">${esc(c.copy)}</textarea></label>
    <section><button class="secondary" value="save">Save draft</button><button>Submit for review</button>${state.ai?'<button class="secondary" type="button" id="generate">Plan, write and edit with OpenAI</button>':''}</section></form>`
  else if(c.stage==='Draft') panel='<p>Waiting for an editor to submit copy.</p>'
  else panel=`<div class="copy">${esc(c.copy)}</div><small>Written by ${esc(c.author)}</small>`
  if(c.stage==='Review') panel+=state.role==='reviewer'&&![c.author,c.owner].includes(state.name)?
    '<form id="approve"><p><button>Approve copy</button></p></form><form id="return"><label>Requested changes<input name="feedback" maxlength="500" required></label><button class="secondary">Return for edits</button></form>':
    '<p>Waiting for an independent reviewer. Refresh to check status.</p>'
  if(c.stage==='Approved') panel+='<p>Publish the approved text manually, then record the placement here.</p><form id="launch"><label>Published URL or delivery reference<input required maxlength="500" name="proof"></label><button>Mark live</button></form>'
  if(c.stage==='Approved'&&c.canDispatch&&state.role==='editor')
    panel='<form id="dispatch"><button>Send to configured channel</button></form>'+panel
  if(c.stage==='Approved'&&c.delivery)
    panel='<p>Delivery attempted. Verify at destination before recording placement. Do not resend.</p><small>'+esc(c.delivery)+'</small>'+panel.replace('Publish the approved text manually, then record the placement here.','')
  if(c.stage==='Live') panel+=results(c)
  if(c.stage==='Live') panel+=`<p>Placement · ${esc(c.proof)}</p><hr><h3>Sales pipeline</h3>
    ${c.deals.map((d,i)=>`<section><div>${esc(d.account)} · ${usd(d.value)}<small>${esc(d.owner)}</small></div>
    <form id="move-${i}"><select aria-label="Deal stage" name="stage">${stages.map(s=>`<option ${s===d.stage?'selected':''}>${s}</option>`).join('')}</select> <button>Save</button></form></section>`).join('')}
    <hr><form id="add"><label>Account<input name="account" required maxlength="120"></label><label>Deal value in USD<input name="value" type="number" required min="0" max="10000000000"></label><button>Add deal</button></form>`
  $('article').innerHTML=`<section><h2>${esc(c.title)}</h2><mark>${c.stage}</mark></section>
    <small>${esc(c.channel)} · ${usd(c.budget)} budget · Owned by ${esc(c.owner)}</small>
    <p><b>Audience</b> &nbsp; ${esc(c.audience)}</p><p><b>Offer</b> &nbsp; ${esc(c.offer)}</p>
    ${c.brand?'<p><b>Brand voice</b> '+esc(c.brand)+'</p>':''}
    ${c.blocked?'<p><b>Restricted phrases</b> '+esc(c.blocked)+'</p>':''}
    ${c.parent?'<p>Experiment from #'+c.parent+' · '+esc(c.hypothesis)+'</p>':''}<hr>${panel}
    <hr><h3>Recent activity · UTC</h3>${state.events.filter(e=>e.campaign===id).slice(0,8).map(e=>`<p>${esc(e.actor)} · ${esc(e.action)}<small>${e.at}</small></p>`).join('')}`
}
$('nav').onclick=e=>{
  const id=e.target.closest('button')?.dataset.id
  if(id) render(Number(id))
}
$('#reuse').onchange=()=>{
  const c=state.campaigns.find(c=>c.id===Number($('#reuse').value))
  for(const k of ['brand','blocked']) $('#create').elements[k].value=c?.[k]||''
}
$('#new').onclick=()=>{
  const reuse=$('#reuse')
  const previous=reuse.value
  reuse.replaceChildren(new Option('Start fresh',''))
  for(const c of state.campaigns.filter(c=>c.brand||c.blocked))
    reuse.add(new Option(c.title+' · '+c.channel,String(c.id)))
  reuse.value=previous
  $('dialog p').textContent='';$('dialog').showModal()}
$('#cancel').onclick=()=>$('dialog').close()
document.onsubmit=async e=>{
  e.preventDefault()
  const form=e.target
  const [action,index]=(e.submitter?.value || form.id).split('-')
  if(action==='dispatch'&&!confirm('Send approved copy to the configured destination now?')) return
  const data=Object.fromEntries(new FormData(form))
  for(const k of ['value','budget','impressions','clicks','conversions','spend']) if(k in data) data[k]=Number(data[k])
  const button=form.querySelector('button')
  button.disabled=true
  try{
    const r=await api({...data,action,index:Number(index),id:current?.id,version:current?.version})
    if(action==='create'){form.reset();$('dialog').close()}
    await load(r.id)
  }catch(err){showError(err)}finally{button.disabled=false}
}
document.onclick=async e=>{
  if(e.target.id!=='generate') return
  const area=$('#copy'),before=area.value
  if(before&&!confirm('Replace your draft?')) return
  e.target.disabled=true
  try{
    const result=await api({action:'generate',id:current.id})
    if(area.value===before){
      area.value=result.copy
      const note=document.createElement('p')
      note.textContent=result.plan
      area.after(note)
    }
  }catch(err){showError(err)}finally{e.target.disabled=false}
}
load().catch(showError)
