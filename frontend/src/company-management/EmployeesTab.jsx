import {useDirectory} from './Directory'
import {confirmAction} from './WorkspaceTools'
import React,{useState} from 'react'
import {Icon,Identity} from './Icons'
import {RoleSelect,Field,Select,Choices,Table,Matrix,Summary,match,names,status,search,remove} from './Controls'

function Limits({employee,groups,resources,save}) {
  const assigned=groups.filter(g=>employee.groups.includes(g.id))
  const max=Object.fromEntries(Object.entries(resources).map(([key,ops])=>
    [key,ops.filter(op=>assigned.some(g=>g.permissions[key]?.includes(op)))]).filter(([,ops])=>ops.length))
  const [inherit,setInherit]=useState(employee.restrictions===null)
  const [value,set]=useState(()=>Object.fromEntries(Object.entries(max).map(([key,ops])=>
    [key,ops.filter(op=>employee.restrictions==null || employee.restrictions[key]?.includes(op))])))
  if(employee.is_owner)return <p>Owners have all approved operations while active.</p>
  return <section><h3>Individual permissions</h3>
    <p>Current access · <Summary permissions={employee.effective}/></p>
    <label><input type="checkbox" checked={inherit} onChange={e=>setInherit(e.target.checked)}/>Inherit all approved group permissions</label>
    <p>Turn off inheritance to restrict access. Uncheck all operations to deny all.</p>
    <fieldset disabled={inherit}><Matrix resources={max} value={value} set={set}/></fieldset>
    <button onClick={()=>save('employees/'+encodeURIComponent(employee.id)+'/permissions','PUT',{restrictions:inherit?null:value})}>Save access</button>
  </section>
}

function Profile({item,groups,resources,save}) {
  const [name,setName]=useState(item.name)
  const [email,setEmail]=useState(item.email)
  const [state,setState]=useState(item.status)
  const [ids,setIds]=useState(item.groups)
  const path='employees/'+encodeURIComponent(item.id)
  async function submit(e) {
    e.preventDefault()
    if(state!=='active' && item.status==='active' && !await confirmAction('Disable access for this employee?'))return
    save(path,'PUT',{name,email,status:state})
  }
  return <>
    <form onSubmit={submit}><div className="line">
      <Field required maxLength={120} label="Name" value={name} set={setName}/>
      <Field required label="Email" type="email" value={email} set={setEmail}/>
      <Select label="Account status" options={['active','inactive','suspended']} value={state} set={setState}/>
      <button><Icon name="save"/>Save profile</button>
    </div></form>
    <section><Choices label="Assigned groups" items={groups} value={ids} set={setIds}/>
      <button onClick={()=>save(path+'/groups','PUT',ids)}><Icon name="save"/>Save groups</button></section>
    <Limits resources={resources.resources} employee={item} groups={groups} save={save}/>
    <button className="danger" onClick={()=>remove(save,path,'Remove '+item.email+' and all memberships?')}><Icon name="remove"/>Remove employee</button>
  </>
}

export default function EmployeesTab({resources,employees,groups,save,date,open,select,go}) {
  const [q,set]=useState('')
  const [filter,statusFilter]=useState('')
  const [group,setGroup]=useState('')
  const [sort,sortBy]=useState('name')
  const [selected,pick]=useState([])
  const [nextStatus,setNextStatus]=useState('')
  const [assign,setAssign]=useState('')
  const [role,setRole]=useState('')
  const page=useDirectory('employees',{search:q,status:filter,group,role,sort},!open)
  const visible=page.items
  const ids=visible.filter(e=>!e.is_owner).map(e=>e.id)
  const chosen=ids.filter(id=>selected.includes(id))
  async function apply() {
    if(await confirmAction('Update '+chosen.length+' selected employees?'))
      save('employees/bulk','POST',{employee_ids:chosen,status:nextStatus||null,group_ids:assign?[assign]:[]})
  }
  const item=employees.find(e=>e.id===open)
  if(item)return <><button className="plain" onClick={()=>select('')}><Icon name="back"/>Employees</button>
    <h2>{item.name}</h2><p>Role · {item.role_type}</p><p>Joined {date(item.created_at)} · Save one section at a time. Saving reloads all sections.</p>
    <Profile resources={resources} item={item} groups={groups} save={save}/></>
  return <>{page.controls}<div className="line">{search(q,set)}<RoleSelect all value={role} set={setRole}/>
    <Select label="Status" options={[[ '', 'All statuses'],'active','inactive','suspended']} value={filter} set={statusFilter}/>
    <Select label="Group" options={[[ '', 'All groups'],...groups.map(g=>[g.id,g.name])]} value={group} set={setGroup}/>
    <Select label="Sort by" options={['name','email','status',['created_at','Newest first']]} value={sort} set={sortBy}/>
    <button onClick={()=>go('invitations')}><Icon name="add"/>Invite employee</button></div>
    <div className="line">
      <label><input type="checkbox" disabled={!ids.length||ids.length>100}
        checked={!!ids.length&&chosen.length===ids.length} onChange={e=>pick(e.target.checked?ids:[])}/>Select visible</label>
      <Select label="New status" options={[[ '', 'Unchanged'],'active','inactive','suspended']} value={nextStatus} set={setNextStatus}/>
      <Select label="Add to group" options={[[ '', 'Unchanged'],...groups.map(g=>[g.id,g.name])]} value={assign} set={setAssign}/>
      <button disabled={!chosen.length||chosen.length>100||(!nextStatus&&!assign)} onClick={apply}>Apply to {chosen.length}</button>
      {ids.length>100&&<small>Filter or select up to 100 at a time.</small>}
    </div>
    <Table heads={['Select','Employee','Email','Groups','Status','Joined','Details']}
      rows={visible.map(e=>[e.id,<input type="checkbox" aria-label={'Select '+e.name}
        disabled={e.is_owner||(!selected.includes(e.id)&&chosen.length>=100)} checked={selected.includes(e.id)}
        onChange={ev=>pick(ev.target.checked?[...chosen,e.id]:chosen.filter(id=>id!==e.id))}/>,<Identity name={e.name}/>,e.email,names(groups,e),status(e.status),date(e.created_at),
          <button className="plain" onClick={()=>select(e.id)}><Icon name="edit"/>Manage</button>])}/>
  </>
}
