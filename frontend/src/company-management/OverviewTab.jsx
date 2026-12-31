import React from 'react'
import {Icon,Identity} from './Icons'
import MonitoringTab from './MonitoringTab'

export default function OverviewTab({dashboard:d,employees,groups,invitations,go}) {
  const c=d.company
  const cards=[['Employees',d.employees,'employees'],['Active employees',d.active,'employees'],
    ['Groups',d.groups,'groups'],['Pending invitations',d.pending,'invitations']]
  return <>
    <div className="welcome">
      <div className="intro"><small>Welcome back</small><Identity name={c.name}/></div>
      <div className="actions">
        <button onClick={()=>go('invitations')}><Icon name="add"/>Invite employee</button>
        <button onClick={()=>go('groups')}><Icon name="groups"/>View groups</button>
      </div>
    </div>
    <section><h2>{c.name}</h2><p>{c.description}</p>{[c.email,c.address].filter(Boolean).join(' · ')}</section>
    <div className="stats">{cards.map(([label,count,target])=>{
      const invites=target==='invitations'
      const total=invites?(d.invitation_count??invitations.length):d.employees
      const part=invites?d.pending:d.active
      return <button key={label} onClick={()=>go(target)}>
        <Icon name={target}/><span>{label}</span><strong>{count}</strong>
        <div className="breakdown">{target==='groups'?<small>Manage groups <Icon name="next"/></small>:<>
          <div className="meter"><i style={{width:(total?100*part/total:0)+'%'}}/></div>
          <small>{invites?part+' pending of '+total:d.active+' active / '+(total-part)+' inactive'}</small>
        </>}</div>
      </button>
    })}</div>
    <div className="grid"><section><h3>Business operations</h3><button className="plain" onClick={()=>go('business')}>Explore approved APIs</button></section>
      <section><h3>Account usage</h3><a href="/subscriptions/usage">Review plan limits</a></section></div>
    <h3>Recent administrative activity</h3>
    <MonitoringTab employees={employees} groups={groups} recent/>
  </>
}
