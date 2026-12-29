import React,{useEffect,useState} from 'react'
import {request,endSession} from './api'
import {Shell,Loading} from './CompanyWorkspace'
import BusinessOperationsTab from './BusinessOperationsTab'
import CompanyAuth from './CompanyAuth'

export function EmployeeLogin(props) {
  return <CompanyAuth {...props} page="employee-login"/>
}

export default function EmployeeView({go}) {
  const [profile,setProfile]=useState(null)
  const [revision,reload]=useState(0)
  const [error,fail]=useState('')
  const [message,notify]=useState('')
  const refresh=()=>{fail('');notify('');setProfile(null);reload(n=>n+1)}
  useEffect(()=>{
    let active=true
    request('employee/dashboard').then(data=>{if(active)setProfile(data)})
      .catch(err=>{if(active)fail(err.message)})
    return ()=>{active=false}
  },[revision])
  async function check(operation) {
    fail('')
    notify('Checking access…')
    try {
      await request('employee/operations/'+encodeURIComponent(operation))
      notify('Access confirmed for '+operation)
    } catch(err) {
      if(err.status===403)return refresh()
      notify('')
      fail(err.message)
    }
  }
  async function logout() {
    try {await request('employee/logout','POST');endSession()}
    catch(err){fail(err.message)}
  }
  if(!profile)return <Loading error={error} retry={refresh}/>
  const company={name:profile.company,company_id:profile.company_id??profile.company}
  return <Shell page="employee" {...{company,go,refresh,logout}}>{()=> <>
    <section><h2>{profile.name}</h2>{profile.company}</section>
    {error&&<p role="alert">{error}</p>}
    {message&&<p role="status">{message}</p>}
    <div className="grid">{profile.operations.filter(op=>!op.includes(' /')).map(op=>
      <section key={op}><h3>{op}</h3><button className="plain" onClick={()=>check(op)}>Check access</button></section>)}</div>
    {profile.operations.length?<BusinessOperationsTab employee/>:
      <p role="status">No operations assigned. Contact your administrator.</p>}
  </>}</Shell>
}
