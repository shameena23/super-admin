import React,{useState,useEffect} from 'react'
import {confirmAction} from './WorkspaceTools'
import {request} from './api'
import {Icon} from './Icons'
import {Field,Select,Table} from './Controls'

function csvCell(value) {
  const text=Array.isArray(value)?value.join('; '):String(value??'')
  const safe=/^\s*[=+@-]|^[\t\r\n]/.test(text)?"'"+text:text
  return '"'+safe.replaceAll('"','""')+'"'
}

export function auditFile(rows,format) {
  const fields=['id','actor_id','employee_id','group_ids','target_id','action','resource','operation_id','status','created_at']
  const records=rows.map(row=>Object.fromEntries(fields.map(k=>[k,row[k]])))
  if(format==='json')return JSON.stringify(records,null,2)
  return [fields.join(','),...records.map(row=>fields.map(k=>csvCell(row[k])).join(','))].join('\r\n')
}

export default function MonitoringTab({employees,groups,recent=false}){
  const [filters,set]=useState({})
  const [offset,move]=useState(0)
  const [rows,update]=useState(null)
  const [error,fail]=useState('')
  const [exporting,mark]=useState(false)
  const [exportError,report]=useState('')
  async function download(format) {
    mark(true)
    report('')
    try {
      const all=[]
      const params=new URLSearchParams({limit:200})
      for(const [key,value] of Object.entries(filters))if(value)params.set(key,value)
      for(;;){
        params.set('offset',all.length)
        const page=await request('monitoring?'+params)
        all.push(...page)
        if(all.length>10000)throw Error('Narrow your date range to 10,000 events or fewer.')
        if(page.length<200)break
      }
      const blob=new Blob([auditFile(all,format)],{type:format==='csv'?'text/csv;charset=utf-8':'application/json'})
      const link=document.createElement('a')
      link.href=URL.createObjectURL(blob)
      link.download='audit.'+format
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),1000)
    } catch(err){report(err.message)} finally {mark(false)}
  }
  const limit=recent?5:50
  useEffect(()=>{
    let active=true
    update(null)
    fail('')
    const params=new URLSearchParams({limit,offset})
    for(const [k,v] of Object.entries(filters))if(v)params.set(k,v)
    request('monitoring?'+params).then(data=>{if(active)update(data)})
      .catch(e=>{if(active)fail(e.message)})
    return ()=>{active=false}
  },[filters,offset,limit])
  const control=k=>({value:filters[k]||'',set:v=>{move(0);set({...filters,[k]:v})}})
  const options=items=>[['','All'],...items.map(i=>[i.id,i.name])]
  const label=(items,id)=>items.find(i=>i.id===id)?.name||id||'—'
  const actions=['register','verify-email','login','logout','logout-all','password-reset','password-changed',
    'resend','active','inactive','suspended','list','read','create','update','delete','assign','permissions','accept','cancel','expire']
  return <>{recent&&exportError&&<p role="alert">{exportError}</p>}{!recent&&<div className="line">
    <Select label="Employee" options={options(employees)} {...control('employee')}/>
    <Select label="Group" options={options(groups)} {...control('group')}/>
    <Select label="Action" options={[['','All'],...actions]} {...control('action')}/>
    <Select label="Status" options={[['','All'],'sent','success','denied','failed']} {...control('status')}/>
    <Field label="From (UTC)" type="date" {...control('start')}/>
    <Field label="Through (UTC)" type="date" {...control('end')}/>
    {['csv','json'].map(format=><button key={format} disabled={exporting||!rows?.length}
      onClick={()=>download(format)}>Export {format.toUpperCase()}</button>)}
    {exportError&&<p role="alert">{exportError}</p>}
    <button className="plain" onClick={()=>{move(0);set({})}}>Clear</button>
  </div>}
  {error?<p role="alert">{error}</p>:!rows?<p role="status">Loading activity…</p>:
    <Table heads={['Actor','Employee','Groups','Operation','Status','UTC']} rows={rows.map(r=>[
      r.id,label(employees,r.actor_id),label(employees,r.employee_id),
      r.group_ids.map(id=>label(groups,id)).join(', ')||'—',r.operation_id||r.action,r.resource==='mail'&&r.status==='failed'?<button onClick={async()=>{
        if(!await confirmAction('Retry delivery? A new link replaces the old one.'))return
        try{await request('mail/'+encodeURIComponent(r.id)+'/retry','POST');set({...filters})}
        catch(e){report(e.message)}
      }}>Retry failed email</button>:r.status,
      r.created_at.slice(0,19).replace('T',' ')])}/>}
  {!recent&&rows&&<div className="line">
    <button disabled={!offset} onClick={()=>move(offset-limit)}><Icon name="back"/>Previous</button>
    <button disabled={rows.length<limit} onClick={()=>move(offset+limit)}>Next<Icon name="next"/></button>
  </div>}</>
}
