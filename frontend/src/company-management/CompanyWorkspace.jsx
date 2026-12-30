import React,{useState,useEffect} from 'react'
import {request,load,endSession,setSSO} from './api'
import {Brand,Identity,Icon} from './Icons'
import OverviewTab from './OverviewTab'
import EmployeesTab from './EmployeesTab'
import GroupsTab from './GroupsTab'
import InvitationsTab from './InvitationsTab'
import MonitoringTab from './MonitoringTab'
import BusinessOperationsTab from './BusinessOperationsTab'
import SettingsTab from './SettingsTab'

export const tabs={
  dashboard:['Overview',OverviewTab], employees:['Employees',EmployeesTab],
  groups:['Groups',GroupsTab], invitations:['Invitations',InvitationsTab],
  monitoring:['Monitoring',MonitoringTab],business:['Business Operations',BusinessOperationsTab],
  settings:['Settings',SettingsTab]
}
const themes=['slate','day','emerald','sunset']
const last='cm:appearance'
export function readTheme(key=last) {
  try {
    const value=localStorage.getItem(key)
    if(themes.includes(value))return value
  } catch {}
  return 'slate'
}

function Notifications() {
  const [events,setEvents]=useState([])
  const [error,fail]=useState('')
  const [loading,setLoading]=useState(false)
  async function show(e) {
    if(!e.currentTarget.open||loading)return
    setLoading(true)
    fail('')
    try {setEvents(await request('notifications'))}
    catch(err){fail(err.message)}
    finally {setLoading(false)}
  }
  return <details onToggle={show}><summary>Notifications</summary>
    {loading?'Loading…':error?<p role="alert">{error}</p>:events.length?
      <ul>{events.map(event=><li key={event.id}>{event.operation_id.replace(/[._]/g,' ')} · {event.created_at.slice(0,19).replace('T',' ')} UTC</li>)}</ul>:
      <p>No recent notifications.</p>}
  </details>
}

export function Shell({company,page,go,refresh,logout,children}) {
  const [expanded,expand]=useState(false)
  const employee=page==='employee'
  const key=last+':'+(company.company_id??company.id??JSON.stringify([company.name,company.email]))
  const [theme,setTheme]=useState(()=>readTheme(key))
  useEffect(()=>{
    try {
      localStorage.setItem(last,theme)
      localStorage.setItem(key,theme)
    } catch {}
  },[theme,key])
  const pages=employee?{employee:['My access']}:tabs
  return <div className="cm workspace" data-theme={theme}>
    <nav aria-label="Company management" className={expanded?'expanded':''} onKeyDown={e=>{
      if(e.key==='Escape'&&expanded){expand(false);e.currentTarget.querySelector('.menu-toggle').focus()}
    }}>
      <Brand><button className="menu-toggle" aria-expanded={expanded}
        aria-label={expanded?'Close menu':'Open menu'} onClick={()=>expand(!expanded)}/></Brand>
      <Identity name={company.name}/>
      {Object.entries(pages).map(([path,[label]])=>
        <button key={path} aria-current={path===page?'page':undefined}
          onClick={()=>{expand(false);employee?refresh():go(path)}}>
          <Icon name={employee?'dashboard':path==='business'?'next':path}/>{label}
        </button>)}
      <footer><button onClick={()=>logout(false)}><Icon name="logout"/>Sign out</button>
        <div className="dots">{themes.map(name=><button key={name} data-theme={name}
          title={name+' theme'} aria-label={name+' theme'} aria-pressed={theme===name} onClick={()=>setTheme(name)}/>)}</div>
      </footer>
    </nav>
    <main><div className="line"><h1>{pages[page][0]}</h1>
      <button className="plain" onClick={refresh}><Icon name="refresh"/>Refresh</button></div>
      {children({themes,theme,chooseTheme:setTheme})}
    </main>
  </div>
}

export function Loading({error,retry}) {
  return <div className="cm account" data-theme={readTheme()}>{error?
    <section><p role="alert">{error}</p><button onClick={retry}>Refresh data</button></section>:
    <p role="status">Loading workspace…</p>}</div>
}

export default function CompanyWorkspace({page,go,open}) {
  const [data,setData]=useState(null)
  const [version,reload]=useState(0)
  const [error,fail]=useState('')
  const [saved,markSaved]=useState(0)
  const [busy,setBusy]=useState(false)
  const [link,setLink]=useState('')
  function refresh() {
    setLink('')
    setData(null)
    reload(n=>n+1)
  }
  useEffect(()=>{setLink('');fail('')},[page])
  useEffect(()=>{
    let active=true
    fail('')
    async function fetchData() {
      try {
        await request('auth/session')
        if(active){
          const next=await load()
          if(active)setData(next)
        }
      } catch(err) {
        if(!active)return
        if(err.status===401){setSSO('');go('login','',true)}
        else fail(err.message)
      }
    }
    fetchData()
    return ()=>{active=false}
  },[version])
  async function save(path,method,body,close=false) {
    if(busy)return
    fail('')
    setBusy(true)
    setLink('')
    try {
      const result=await request(path,method,body)
      if(path.startsWith('auth/logout'))return endSession()
      if(method==='POST'&&(path==='invitations'||path.endsWith('/resend')))setLink(result?.invite_link||'')
      const next=await load()
      setData(next)
      markSaved(n=>n+1)
      if(close)go(page)
    } catch(err){fail(err.message)} finally {setBusy(false)}
  }
  if(!data)return <Loading error={error} retry={refresh}/>
  const Tab=tabs[page][1]
  const company=data.dashboard.company
  function date(value) {
    const [y,m,d]=value.slice(0,10).split('-')
    return {UK:[d,m,y].join('/'),US:[m,d,y].join('/')}[company.date_format]||value.slice(0,10)
  }
  const logout=all=>save(all?'auth/logout-all':'auth/logout','POST')
  const select=id=>go(page+(id?'?record='+encodeURIComponent(id):''))
  return <Shell company={company} page={page} go={go} logout={logout} refresh={refresh}>
    {appearance=><>
      {company.notifications_enabled&&<Notifications/>}
      {busy&&<p role="status">Saving…</p>}
      {error&&<p role="alert">{error}</p>}
      <fieldset className="content" disabled={busy}>
        <Tab key={page+':'+open+':'+version+':'+saved} {...data} {...appearance} {...{save,date,open,select,go,logout}}
          link={link} dismiss={()=>setLink('')}/>
      </fieldset>
    </>}
  </Shell>
}
