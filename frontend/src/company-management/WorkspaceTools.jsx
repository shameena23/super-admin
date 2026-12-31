import React,{useEffect,useState} from 'react'
import './workspace.css'

const key='workspace:mode'
function mode(){
  try{return localStorage.getItem(key)==='dark'?'dark':'light'}catch{return 'light'}
}
export function useMode(){
  const [value,set]=useState(mode)
  useEffect(()=>{
    const refresh=()=>set(mode())
    window.addEventListener('storage',refresh)
    return ()=>window.removeEventListener('storage',refresh)
  },[])
  return [value,<button className="plain mode" aria-label="Toggle dark and light theme" aria-pressed={value==='dark'}
    onClick={()=>{
      const next=value==='dark'?'light':'dark'
      set(next)
      try{localStorage.setItem(key,next)}catch{}
    }}>{value==='dark'?'☀ Light':'☾ Dark'}</button>]
}

export function confirmAction(message){
  return new Promise(resolve=>{
    const dialog=document.createElement('dialog')
    dialog.className='workspace-confirm'
    dialog.dataset.mode=mode()
    const text=document.createElement('p')
    text.textContent=message
    dialog.append(text)
    for(const name of ['Cancel','Confirm']){
      const button=document.createElement('button')
      button.textContent=name
      button.onclick=()=>dialog.close(name)
      dialog.append(button)
    }
    dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue==='Confirm')}
    document.body.append(dialog)
    dialog.showModal()
  })
}
export function Skeleton(){
  return <div className="workspace-loader" role="status" aria-label="Loading"><i/><i/><i/></div>
}
export function Alerts({api,customer=true}){
  const [events,set]=useState([])
  const [warnings,warn]=useState([])
  useEffect(()=>{
    if(!customer)return
    let live=true
    api('subscription/notifications?limit=100').then(rows=>{
      if(live)set(rows.filter(r=>!r.read_at))
    }).catch(()=>{})
    api('subscription/usage').then(({metrics})=>{
      if(live)warn(Object.entries(metrics).filter(([,m])=>m.available&&m.limit!=null&&m.used>=m.limit*.8)
        .map(([key,m])=>key.replaceAll('_',' ')+': '+(m.used>=m.limit?'100%':'80%')+' limit reached'))
    }).catch(()=>{})
    return ()=>{live=false}
  },[api,customer])
  return customer&&<>
    <details className="bell"><summary aria-label="Notifications">🔔 {events.length}</summary>
      <div>{events.length?events.map(e=><p key={e.id}>{e.event_code.replaceAll('_',' ')} {e.metric}</p>):'No unread notifications'}</div>
    </details>
    {warnings.length>0&&<div role="status" className="quota">{warnings.join(' · ')}</div>}
  </>
}
