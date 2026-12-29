import React,{useState,useEffect} from 'react'
import {request} from './api'
import {Icon} from './Icons'
import {Field,Select,Table} from './Controls'

export default function MonitoringTab({employees,groups,recent=false}){
  const [filters,set]=useState({})
  const [offset,move]=useState(0)
  const [rows,update]=useState(null)
  const [error,fail]=useState('')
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
    'list','read','create','update','delete','assign','permissions','accept','cancel','expire']
  return <>{!recent&&<div className="line">
    <Select label="Employee" options={options(employees)} {...control('employee')}/>
    <Select label="Group" options={options(groups)} {...control('group')}/>
    <Select label="Action" options={[['','All'],...actions]} {...control('action')}/>
    <Select label="Status" options={[['','All'],'success','denied','failed']} {...control('status')}/>
    <Field label="Date (UTC)" type="date" {...control('date')}/>
    <button className="plain" onClick={()=>{move(0);set({})}}>Clear</button>
  </div>}
  {error?<p role="alert">{error}</p>:!rows?<p role="status">Loading activity…</p>:
    <Table heads={['Actor','Employee','Groups','Operation','Status','UTC']} rows={rows.map(r=>[
      r.id,label(employees,r.actor_id),label(employees,r.employee_id),
      r.group_ids.map(id=>label(groups,id)).join(', ')||'—',r.operation_id||r.action,r.status,
      r.created_at.slice(0,19).replace('T',' ')])}/>}
  {!recent&&rows&&<div className="line">
    <button disabled={!offset} onClick={()=>move(offset-limit)}><Icon name="back"/>Previous</button>
    <button disabled={rows.length<limit} onClick={()=>move(offset+limit)}>Next<Icon name="next"/></button>
  </div>}</>
}
