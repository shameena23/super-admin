import {useDirectory,ImportCSV} from './Directory'
import {confirmAction} from './WorkspaceTools'
import React,{useState,useRef} from 'react'
import {demo} from './api'
import {RoleSelect,Field,Choices,Table,Select,search,match,names,status} from './Controls'
import CompanyAuth from './CompanyAuth'

export function AcceptInvite(props) {
  return <CompanyAuth {...props} page="accept-invite"/>
}

function InviteLink({link,dismiss}) {
  const input=useRef(null)
  const [notice,setNotice]=useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setNotice('Link copied.')
    } catch {
      input.current?.select()
      setNotice('Copy the selected link manually.')
    }
  }
  return <section><h3>Invitation created</h3>
    <p>Share this single-use link with the employee; it is shown only once.</p>
    <input ref={input} readOnly value={link} aria-label="Invitation link" autoComplete="off"/>
    <div className="line"><button onClick={copy}>Copy Link</button>
      <button className="plain" onClick={dismiss}>Dismiss</button>
      {notice&&<span role="status">{notice}</span>}</div>
  </section>
}

export default function InvitationsTab({dashboard,groups,invitations,save,date,link,dismiss}) {
  const [email,setEmail]=useState('')
  const [ids,set]=useState([])
  const [role,setRole]=useState('department_member')
  const [q,query]=useState('')
  const [filter,setFilter]=useState('')
  const [filterRole,byRole]=useState('')
  const [sort,setSort]=useState('created_at')
  const page=useDirectory('invitations',{search:q,role:filterRole,status:filter,sort})
  function actions(i) {
    if(!['pending','expired'].includes(i.status))return '—'
    const path='invitations/'+encodeURIComponent(i.id)
    return <div className="line">
      <button className="plain" onClick={async()=>{
        if(await confirmAction('Replace the old link and restart expiry?'))save(path+'/resend','POST')
      }}>Resend</button>
      {i.status==='pending'&&<>
      {demo&&<button className="plain" onClick={()=>{
        const name=window.prompt('New employee name')?.trim()
        if(name)save(path+'/mock-accept','POST',{name})
      }}>Mock accept</button>}
      <button className="danger" onClick={async()=>{
        if(await confirmAction('Cancel invitation for '+i.email+'?'))save(path,'PATCH',{status:'cancelled'})
      }}>Cancel</button></> }
    </div>
  }
  return <>
    {link&&<InviteLink link={link} dismiss={dismiss}/>}
    <form onSubmit={e=>{e.preventDefault();save('invitations','POST',{email,groups:ids,role_type:role})}}>
      <h3>Invite employee</h3><p>Invitations expire after {dashboard.company.invite_days??7} days.</p>
      <Field required type="email" label="Work email" value={email} set={setEmail}/>
      <RoleSelect value={role} set={setRole}/>
      <Choices label="Starting groups" items={groups} value={ids} set={set}/>
      <button>Create invitation</button>
    </form>
    <ImportCSV save={save}/><h3>Invitation history</h3><div className="line">{search(q,query)}<RoleSelect all value={filterRole} set={byRole}/>
      <Select label="Sort by" options={['created_at','email','status','role_type']} value={sort} set={setSort}/>
      <Select label="Status" options={[[ '', 'All statuses'],'pending','accepted','cancelled','expired']} value={filter} set={setFilter}/></div>
    {page.controls}<Table heads={['Email','Role','Groups','Created','Expires','Status','Actions']} rows={page.items
      .map(i=>[i.id,i.email,i.role_type,names(groups,i),date(i.created_at),date(i.expires_at),status(i.status),actions(i)])}/>
  </>
}
