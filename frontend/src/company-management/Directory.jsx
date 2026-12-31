import React,{useEffect,useState} from 'react'
import {request} from './api'
import {Table} from './Controls'
import {confirmAction,Skeleton} from './WorkspaceTools'

export function useDirectory(name,filters,enabled=true){
  const query=new URLSearchParams(filters).toString()
  const [page,move]=useState({})
  const offset=page.query===query?page.offset:0
  const path=name+'?limit=20&offset='+offset+'&'+query
  const [state,set]=useState({})
  useEffect(()=>{
    if(!enabled)return
    let live=true
    const timer=setTimeout(()=>request(path).then(data=>{
      if(live)set({path,...data})
    }).catch(e=>{if(live)set({path,error:e.message})}),180)
    return ()=>{live=false;clearTimeout(timer)}
  },[path,enabled])
  const ready=state.path===path
  return {items:ready?state.items||[]:[],controls:!ready?<Skeleton/>:state.error?<p role="alert">{state.error}</p>:
    <div className="line pager"><span>{state.total?offset+1:0}–{offset+state.items.length} of {state.total}</span>
      <button className="plain" disabled={!offset} onClick={()=>move({query,offset:offset-20})}>Previous</button>
      <button className="plain" disabled={offset+20>=state.total} onClick={()=>move({query,offset:offset+20})}>Next</button></div>}
}

export function ImportCSV({save}){
  const [preview,set]=useState(null)
  const current=React.useRef(0)
  const [error,fail]=useState('')
  async function read(file){
    const version=++current.current
    set(null);fail('')
    if(!file)return
    try{
      if(file.size>65536)throw Error('Choose a CSV under 64 KB.')
      const csv_text=await file.text()
      const {rows}=await request('invitations/import','POST',{csv_text})
      if(current.current===version)set({rows,csv_text,valid:rows.filter(r=>!r.error).length})
    }catch(e){if(current.current===version)fail(e.message)}
  }
  return <details className="import"><summary>Import employee invitations · CSV</summary>
    <p>Up to 100 rows. Header: email,role_type,groups. Separate group IDs with semicolons.</p>
    <input type="file" accept=".csv" aria-label="Preview CSV" onChange={e=>read(e.target.files[0])}/>
    {error&&<p role="alert">{error}</p>}
    {preview&&<><Table heads={['Line','Email','Validation']} rows={preview.rows.map(r=>[r.line,r.line,r.email,r.error||'Valid'])}/>
      <button disabled={!preview.valid} onClick={async()=>{
        if(await confirmAction('Invite '+preview.valid+' valid employees?'))save('invitations/import','POST',{csv_text:preview.csv_text,send:true})
      }}>Invite valid rows ({preview.valid})</button></>}
  </details>
}
