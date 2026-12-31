import {confirmAction} from './WorkspaceTools'
import React,{useState,useEffect,useMemo,useRef} from 'react'
import {request} from './api'
import {Icon} from './Icons'

function resourcesFor(endpoints,catalog) {
  const names=new Map()
  for(const [name,operations] of Object.entries(catalog||{}))
    for(const op of operations)names.set(op,name)
  const groups=new Map()
  for(const item of endpoints) {
    const name=names.get(item.method+' '+item.path) || item.resource ||
      item.path.split('/').find(part=>part&&!/^(api|v\d+|\{.*\})$/i.test(part)) || 'Root'
    if(!groups.has(name))groups.set(name,[])
    groups.get(name).push(item)
  }
  return groups
}

function Endpoint({item}) {
  return <><span className="http-method" data-method={item.method}>{item.method}</span><code>{item.path}</code></>
}

const phrases={200:'OK',201:'Created',202:'Accepted',204:'No Content',400:'Bad Request',
  401:'Unauthorized',403:'Forbidden',404:'Not Found',409:'Conflict',422:'Unprocessable Content',
  429:'Too Many Requests',500:'Internal Server Error',502:'Bad Gateway',503:'Service Unavailable',504:'Gateway Timeout'}

function LiveResponse({result,busy}) {
  const output=useRef(null)
  const [label,setLabel]=useState('Copy JSON')
  const code=Number(result?.code)
  const valid=Number.isInteger(code)&&code>=100&&code<600
  const state=busy?'Executing':!result?'Ready':result.failed||code>=400?'error':'Completed'
  const text=busy?'Waiting for response…':result?JSON.stringify(result.data,null,2):'Execute an operation to see its response.'
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setLabel('Copied')
    } catch {
      if(!output.current)return
      const range=document.createRange()
      range.selectNodeContents(output.current)
      const selection=window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      setLabel('Copy manually')
    }
  }
  return <section><div className="response-head"><h3>Live Response</h3>
    <span className="response-code" role="status" data-state={state}>
      {valid?[code,phrases[code]].filter(Boolean).join(' '):state}
    </span>
    <button className="plain" disabled={busy||!result} onClick={copy}>{label}</button>
  </div><pre ref={output}>{text}</pre></section>
}

function objectValue(text,label) {
  const value=JSON.parse(text||'{}')
  if(!value||Array.isArray(value)||typeof value!=='object')throw Error(label+' must be a JSON object.')
  return value
}

function Editor({item,busy,setBusy}) {
  const [result,setResult]=useState(null)
  const [error,fail]=useState('')
  const raw=item.path_parameters
  const keys=Array.isArray(raw)?raw.map(p=>typeof p==='string'?p:p?.name).filter(Boolean):
    raw&&typeof raw==='object'?Object.keys(raw.properties||raw):[]
  const required=new Set([...keys,...Array.from(item.path.matchAll(/\{([^}]+)\}/g),m=>m[1])])
  async function execute(e) {
    e.preventDefault()
    if(busy)return
    fail('')
    const fields=new FormData(e.currentTarget)
    let payload
    try {
      const path_parameters=objectValue(fields.get('path'),'Path parameters')
      const query_parameters=objectValue(fields.get('query'),'Query parameters')
      const request_body=JSON.parse(fields.get('body')?.trim()||'null')
      for(const k of required) {
        if(!Object.hasOwn(path_parameters,k)||path_parameters[k]==null||path_parameters[k]==='')
          throw Error('Provide a value for '+k+'.')
      }
      payload={path_parameters,query_parameters,request_body}
    } catch(err) {
      fail(err instanceof SyntaxError?'Check the JSON in each field.':err.message)
      return
    }
    if(!['GET','HEAD','OPTIONS'].includes(item.method)&&
      !await confirmAction('Execute '+item.method+' '+item.path+'? This may change data.'))return
    setBusy(true)
    setResult(null)
    try {
      const data=await request('business/execute/'+encodeURIComponent(item.id),'POST',payload)
      setResult({data:data??null,code:data?.status_code??data?.http_status??data?.status})
    } catch(err) {
      setResult({data:{error:err.message},failed:true,code:err.status})
    } finally {setBusy(false)}
  }
  const options={rows:4,spellCheck:false,autoComplete:'off'}
  return <>
    <form onSubmit={execute}><h3>Execute Operation</h3>
      <div className="endpoint-title"><Endpoint item={item}/></div>
      <details><summary>Endpoint ID, parameters and request schema</summary><pre>{JSON.stringify(item,null,2)}</pre></details>
      <div className="parameter-pair">
        <label>Path Parameters (JSON)<textarea name="path" {...options} defaultValue={JSON.stringify(Object.fromEntries([...required].map(k=>[k,''])),null,2)}/></label>
        <label>Query Parameters (JSON)<textarea name="query" {...options} defaultValue="{}"/></label>
      </div>
      {item.method!=='GET'&&<label>Request Body (JSON)<textarea name="body" {...options} defaultValue="null"/></label>}
      <button disabled={busy}><Icon name="next"/>Execute</button>
      {error&&<p role="alert">{error}</p>}
    </form>
    <LiveResponse key={busy?'waiting':'result'} busy={busy} result={result}/>
  </>
}

export default function BusinessOperationsTab({resources,employee=false}) {
  const [items,setItems]=useState(null)
  const [error,fail]=useState('')
  const [query,search]=useState('')
  const [selected,choose]=useState('')
  const [id,select]=useState(null)
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    let active=true
    request('business/operations').then(rows=>{if(active)setItems(rows)})
      .catch(err=>{if(active)fail(err.message)})
    return ()=>{active=false}
  },[])
  const groups=useMemo(()=>resourcesFor(items||[],resources?.resources),[items,resources])
  const active=selected||groups.keys().next().value
  const operations=groups.get(active)||[]
  const item=operations.find(op=>op.id===id)||operations[0]
  const matches=[...groups.keys()].filter(name=>name.toLowerCase().includes(query.trim().toLowerCase()))
  return <div className="business">{employee&&<h2>Business Operations</h2>}
    {error?<p role="alert">{error}</p>:!item?<p role="status">{items?'No executable endpoints assigned.':'Loading approved endpoints…'}</p>:
      <div className="operation-layout">
        <section><h3>API Resources</h3>
          <input type="search" aria-label="Search resources" placeholder="Search resources" value={query} onChange={e=>search(e.target.value)}/>
          <div className="resource-list">
            {matches.map(name=><button className="plain" key={name} disabled={busy} aria-pressed={active===name}
              onClick={()=>{if(name!==active){choose(name);select(null)}}}>
              <span>{name}</span><small>{groups.get(name).length}</small></button>)}
            {!matches.length&&<p role="status">No matching resources.</p>}
          </div>
        </section>
        <div className="operation-main"><section><h3>Approved Operations</h3>
          <div className="operation-pills">{operations.map(op=>
            <button key={op.id} className="plain" disabled={busy} aria-pressed={item===op} onClick={()=>select(op.id)}>
              <Endpoint item={op}/>
            </button>)}</div>
        </section>
        <Editor key={item.id} item={item} busy={busy} setBusy={setBusy}/></div>
      </div>}
  </div>
}
