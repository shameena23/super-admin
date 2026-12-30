import React,{useState,useEffect} from 'react'
import {login,request,endSession} from './api'
import {Brand,Icon} from './Icons'

export const titles={
  login:'Administrator sign in','employee-login':'Employee sign in',register:'Create account',
  'forgot-password':'Forgot password','reset-password':'Reset password','change-password':'Change password',
  'verify-email':'Verify email','accept-invite':'Accept invitation'
}

function Showcase() {
  return <div className="showcase"><div className="pitch"><Brand/>
    <h2>Manage Every Company, Team &amp; Permission</h2>
    <div className="benefits">{['Isolated Companies','Group & Individual RBAC','Real-Time Audit Logs'].map(text=>
      <span key={text}><Icon name="check"/>{text}</span>)}</div>
    <div className="preview" aria-hidden="true"><div className="rail"/>
      <div className="chart">{Array.from({length:9},(_,i)=><i key={i}/>)}</div>
      <div className="ring"/><div className="roster"><i/><i/><i/></div>
    </div>
  </div></div>
}

export default function CompanyAuth({page,go,token,notice,theme}) {
  const [error,fail]=useState('')
  const [busy,setBusy]=useState(false)
  const employee=page==='employee-login',signIn=employee||page==='login'
  const register=page==='register',invite=page==='accept-invite',forgot=page==='forgot-password'
  const verify=page==='verify-email',change=page==='change-password'
  const [company,showCompany]=useState('')
  const [inviteToken,setInviteToken]=useState(token||'')
  const [choices,setChoices]=useState([])
  const [hint,setHint]=useState(()=>{
    if(!employee)return null
    try {return JSON.parse(sessionStorage.getItem('cm_invite_company'))} catch {return null}
  })
  useEffect(()=>{
    if(!invite)return
    showCompany('')
    if(!inviteToken||inviteToken.length<32)return
    let active=true
    const timer=setTimeout(()=>{
      request('invitations/preview','POST',{token:inviteToken}).then(info=>{
        if(active){showCompany(info.company_name);fail('')}
      }).catch(err=>{if(active)fail(err.message)})
    },token?0:300)
    return ()=>{active=false;clearTimeout(timer)}
  },[invite,token,inviteToken])
  function clearHint() {
    setHint(null)
    setChoices([])
    try {sessionStorage.removeItem('cm_invite_company')} catch {}
  }
  const links=page==='login'?['register','forgot-password','employee-login']:change?['settings']:['login']
  async function submit(e) {
    e.preventDefault()
    if(busy)return
    const data=Object.fromEntries(new FormData(e.currentTarget))
    if(data.confirm_password && data.confirm_password!==data.password)return fail('Passwords do not match.')
    setBusy(true)
    fail('')
    try {
      if(signIn) {
        const matches=await login(employee?data:{...data,remember_me:!!data.remember_me},employee)
        if(matches)return setChoices(matches)
        if(employee)clearHint()
        go(employee?'employee':'dashboard','',true)
      } else if(invite) {
        const {full_name,password,token}=data
        const info=await request('invitations/accept','POST',{full_name,password,token})
        try {
          sessionStorage.setItem('cm_invite_company',JSON.stringify({id:info.company_id,name:info.company_name}))
        } catch {}
        go('employee-login','Invitation accepted. Your employee account is active.',true)
      } else {
        await request('auth/'+page,'POST',data)
        if(change||page==='reset-password')endSession()
        go('login',register?'Account created. Please sign in.':
          forgot?'If the account exists, check your email for the next step.':
          verify?'Email verified. Sign in to continue.':'Password updated. Please sign in again.',true)
      }
    } catch(err){fail(err.message)} finally {setBusy(false)}
  }
  return <div className="cm account" data-theme={theme}><Showcase/>
    <form method="post" onSubmit={submit}><Brand/><h1>{titles[page]}</h1>
      {notice&&<p role="status">{notice}</p>}
      {(register||invite)&&<label>Full name<input required name="full_name" autoComplete="name" maxLength={120}/></label>}
      {register&&<label>Company name<input required name="company_name" autoComplete="organization" maxLength={120}/></label>}
      {(register||forgot||employee)&&<label>{employee?'Work email':'Email'}<input required type="email" name="email" autoComplete={employee?'username':'email'}/></label>}
      {invite&&company&&<p>Joining <strong>{company}</strong></p>}
      {employee&&hint?.id&&<div className="line"><input type="hidden" name="company_id" value={hint.id}/>
        <span>Company · {hint.name}</span><button type="button" className="plain" onClick={clearHint}>Use another company</button></div>}
      {employee&&choices.length>0&&<label>Choose your company<select name="company_id" required defaultValue="">
        <option value="">Select company</option>
        {choices.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
      </select></label>}
      {(verify||invite||page==='reset-password')&&<label>Single-use token<input required type="password" name="token" onChange={e=>setInviteToken(e.target.value)} readOnly={!!token} defaultValue={token} autoComplete="off"/></label>}
      {change&&<label>Current password<input required type="password" name="current_password" autoComplete="current-password"/></label>}
      {page==='login'&&<label>Email or username<input required name="username" autoComplete="username"/></label>}
      {signIn?<><label>Password<input required name="password" type="password" autoComplete="current-password"/></label>
        {!employee&&<label><input type="checkbox" name="remember_me"/>Remember me for 7 days</label>}</>:
        !verify&&!forgot&&<>
          <label>New password (12–256 characters)<input required type="password" name="password" minLength={12} maxLength={256} autoComplete="new-password"/></label>
          <label>Confirm password<input required type="password" name="confirm_password" autoComplete="new-password"/></label>
        </>}
      {error&&<p role="alert">{error}</p>}
      <button disabled={busy}>{busy?'Please wait…':signIn?'Sign in':forgot?'Send recovery link':titles[page]}<Icon name="next"/></button>
      <div className="line">{links.map(key=><button key={key} type="button" className="plain" disabled={busy}
        onClick={()=>go(key)}>{change?'Cancel':titles[key]}</button>)}</div>
    </form>
  </div>
}
