import React,{useEffect,useRef} from 'react'
import {useLocation,useNavigate,useParams} from 'react-router-dom'
import CompanyWorkspace,{tabs,readTheme,Loading} from './CompanyWorkspace'
import CompanyAuth,{titles} from './CompanyAuth'
import EmployeeView,{EmployeeLogin} from './EmployeeView'
import {AcceptInvite} from './InvitationsTab'
import {setSSO} from './api'
import './styles.css'

// Mount under a wildcard route in the host BrowserRouter.
export default function CompanyRoutes() {
  const location=useLocation()
  const navigate=useNavigate()
  const tail=useParams()['*']||''
  const base=location.pathname.slice(0,location.pathname.length-tail.length).replace(/\/$/,'')
  const [legacy,query]=location.hash.startsWith('#/')?location.hash.slice(2).split('?'):['','']
  const params=new URLSearchParams(location.search)
  const hashParams=new URLSearchParams(query)
  const sso=params.get('sso')||hashParams.get('sso')
  const incoming=params.get('token')||hashParams.get('token')
  const page=sso?'dashboard':legacy||tail.replace(/\/$/,'')||(incoming?'accept-invite':'dashboard')
  const secret=useRef(null)
  const valid=Object.hasOwn(tabs,page)||Object.hasOwn(titles,page)||page==='employee'
  const redirect=!!(sso||incoming||legacy||!valid)
  function go(path,notice='',replace=false) {
    navigate(base+'/'+path,{replace,state:{notice}})
  }
  useEffect(()=>{
    if(redirect) {
      if(sso)setSSO(sso)
      if(incoming&&!sso)secret.current={page,token:incoming}
      const record=hashParams.get('record')
      go((valid?page:'dashboard')+(record?'?record='+encodeURIComponent(record):''),'',true)
    } else if(secret.current?.page!==page)secret.current=null
  },[location.key])
  useEffect(()=>{
    const logout=()=>go(page==='employee'?'employee-login':'login','',true)
    window.addEventListener('cm-logout',logout)
    return ()=>window.removeEventListener('cm-logout',logout)
  },[base,page])
  if(redirect)return <Loading/>
  if(page==='employee')return <EmployeeView go={go}/>
  if(Object.hasOwn(titles,page)) {
    const Auth=page==='employee-login'?EmployeeLogin:page==='accept-invite'?AcceptInvite:CompanyAuth
    return <Auth key={page} page={page} go={go} theme={readTheme()} notice={location.state?.notice}
      token={secret.current?.page===page?secret.current.token:''}/>
  }
  return <CompanyWorkspace page={page} go={go} open={params.get('record')||''}/>
}

export {CompanyRoutes}
