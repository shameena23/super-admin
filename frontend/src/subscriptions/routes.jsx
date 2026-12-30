import React,{useState} from 'react'
import {NavLink,Route,Routes,Navigate,Outlet,useLocation} from 'react-router-dom'
import {request} from './api'
import SubscriptionOverview from './SubscriptionOverview'
import UsageOverview from './UsageOverview'
import PlanComparison from './PlanComparison'
import Notifications from './Notifications'
import BillingHistory from './BillingHistory'
import AdminPlanManager from './AdminPlanManager'
import './styles.css'

function Frame({links,notice}) {
  const location=useLocation()
  return <div className="subscriptions">
    <header><small>ACCOUNT MANAGEMENT</small><h1>Subscriptions</h1>
      <nav aria-label="Subscriptions">{links.map(([path,label])=>
        <NavLink key={path} to={path||'.'} end>{label}</NavLink>)}</nav>
    </header>
    {notice?.key===location.key&&<p role="status">{notice.message}</p>}
    <Outlet/>
  </div>
}

// The authenticated host supplies the account context. Authorization is enforced by the API.
export default function SubscriptionRoutes({api=request,simulateBilling=false,platformAdmin=false,customerAccess=!platformAdmin,accountKey}) {
  const location=useLocation()
  const [update,set]=useState(null)
  const links=customerAccess?[['','Overview'],['usage','Usage'],['plans','Plans'],['billing','Billing history'],['notifications','Notifications']]:[]
  if(platformAdmin===true)links.push(['admin','Plan manager'])
  if(!links.length)return <p role="alert">Subscription access required.</p>
  const props={api,onSaved:message=>set(old=>({message,key:location.key,accountKey,revision:(old?.revision||0)+1}))}
  return <Routes>
    <Route element={<Frame key={accountKey} links={links} notice={update?.accountKey===accountKey?update:null}/>}>
      {customerAccess&&<>
        <Route index element={<SubscriptionOverview {...props} key={update?.revision}/>}/>
        <Route path="usage" element={<UsageOverview api={api}/>}/>
        <Route path="plans" element={<PlanComparison simulateBilling={simulateBilling} {...props} key={update?.revision}/>}/>
        <Route path="notifications" element={<Notifications {...props} key={update?.revision}/>}/>
        <Route path="billing" element={<BillingHistory api={api}/>}/>
      </>}
      {platformAdmin===true&&<Route path="admin" element={<AdminPlanManager {...props} key={update?.revision}/>}/>}
      <Route path="*" element={<Navigate to={customerAccess?'..':'../admin'} replace/>}/>
    </Route>
  </Routes>
}
