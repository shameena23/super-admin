import {confirmAction,Skeleton} from '../company-management/WorkspaceTools'
import React,{useEffect,useRef,useState} from 'react'

export const metrics = [
  ['companies','Companies','max_companies'], ['employees','Employees','max_employees'],
  ['dashboards','Dashboards','max_dashboards'], ['api_endpoints','API endpoints','max_api_endpoints'],
  ['ai_usage','AI usage','ai_usage_limit']
]
export const pretty = value => String(value??'—').replaceAll('_',' ')
export function money(value,currency) {
  try {return new Intl.NumberFormat(undefined,{style:'currency',currency,maximumFractionDigits:4}).format(value)}
  catch {return currency+' '+value}
}
export function date(value) {
  if(!value)return '—'
  return new Date(value.slice(0,10)+'T00:00:00Z').toLocaleDateString(undefined,{dateStyle:'medium',timeZone:'UTC'})
}
export function Status({value}) {
  return <span className="sub-status" data-status={value}>{pretty(value)}</span>
}

async function read(api,path) {
  try {return await api(path)}
  catch(err) {
    if(path.startsWith('billing/history')&&err.status===404)throw Error('Billing history is not available yet.')
    if(path==='subscription/usage'&&err.code==='INVALID_SUBSCRIPTION')throw Error('Choose a plan to start tracking usage.')
    if(path==='subscription' && err.status===404 && err.code==='INVALID_SUBSCRIPTION')return null
    throw err
  }
}

export function Data({api,paths,children}) {
  const [attempt,retry]=useState(0)
  const [state,set]=useState({})
  const key=JSON.stringify(paths)
  useEffect(()=>{
    let live=true
    set({})
    Promise.all(JSON.parse(key).map(path=>read(api,path))).then(rows=>{
      if(live)set({rows,key})
    }).catch(error=>{if(live)set({error,key})})
    return ()=>{live=false}
  },[key,api,attempt])
  if(state.key!==key)return <Skeleton/>
  if(state.error)return <section role="alert">{state.error.message} <button onClick={()=>retry(x=>x+1)}>Retry</button></section>
  return children(...state.rows)
}

export function useAction(api,onSaved) {
  const lock=useRef(false)
  const [busy,setBusy]=useState(false)
  const [error,fail]=useState('')
  async function submit(path,method,data,question) {
    if(lock.current || !await confirmAction(question))return
    lock.current=true
    setBusy(true)
    fail('')
    try {
      const result=await api(path,method,data)
      onSaved(result?.warning||'Changes saved.')
    } catch(err){fail(err.message)}
    finally {lock.current=false;setBusy(false)}
  }
  return {busy,submit,feedback:error&&<p role="alert">{error}</p>}
}

export function Records({api,path,columns,title}) {
  const [offset,move]=useState(0)
  return <section><h2>{title}</h2>
    <Data api={api} paths={[path+'?limit=50&offset='+offset]}>{rows=><>
      {!rows.length?<p className="workspace-empty">No records for this page.</p>:<div className="sub-scroll">
        <table><thead><tr>{columns.map(([label])=><th key={label}>{label}</th>)}</tr></thead>
          <tbody>{rows.map(row=><tr key={row.id}>{columns.map(([label,render])=>
            <td key={label} data-label={label}>{render(row)}</td>)}</tr>)}</tbody>
        </table></div>}
      {(offset>0||rows.length===50)&&<div className="sub-actions">
        <button disabled={!offset} onClick={()=>move(offset-50)}>Previous</button>
        <button disabled={rows.length<50} onClick={()=>move(offset+50)}>Next</button>
      </div>}
    </>}</Data>
  </section>
}
