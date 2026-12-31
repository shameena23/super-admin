import {useDirectory} from './Directory'
import {Select as FilterSelect} from './Controls'
import {confirmAction} from './WorkspaceTools'
import React,{useState} from 'react'
import {Icon,Identity} from './Icons'
import {Choices,RoleSelect,Field,Table,Matrix,Summary,match,search,remove} from './Controls'

function GroupEditor({item,source,employees,resources,save,select}) {
  const [name,setName]=useState(item?.name||(source?source.name.slice(0,113)+' (copy)':''))
  const [role,setRole]=useState((item||source)?.role_type||'department_member')
  const [ids,setIds]=useState([])
  const [value,set]=useState((item||source)?.permissions||{})
  const [q,query]=useState('')
  async function submit(e){
    e.preventDefault()
    save(item?'groups/'+encodeURIComponent(item.id):'groups',item?'PUT':'POST',{name,permissions:value,role_type:role},true)
  }
  return <><button className="plain" onClick={()=>select('')}><Icon name="back"/>Groups</button>
    <form onSubmit={submit}><Field label="Group name" required maxLength={120} value={name} set={setName}/>
      <RoleSelect value={role} set={setRole}/>
      <h3>Group permissions</h3><p>{resources.fixture && 'Development resource fixture'}</p>
      <div className="grid"><Matrix resources={resources.resources} value={value} set={set}/></div>
      <button><Icon name="save"/>Save group</button></form>
    {item&&<section><h3>Members ({item.members.length})</h3>
      <p>Membership changes save immediately and reload this page. Save permission edits first.</p>
      <Choices label="Add employees" items={employees.filter(e=>!e.is_owner&&!e.groups.includes(item.id))} value={ids} set={setIds}/>
      <button disabled={!ids.length||ids.length>100} onClick={()=>save('employees/bulk','POST',{employee_ids:ids,group_ids:[item.id]})}>Add selected ({ids.length}/100)</button>
      {search(q,query)}
      <Table heads={['Employee','Email','Membership']} rows={employees.filter(e=>match(q,e.name,e.email)).map(e=>{
        const has=e.groups.includes(item.id)
        return [e.id,<Identity name={e.name}/>,e.email,<button className="plain" onClick={async()=>{
          if(!has||await confirmAction('Remove this member from the group?'))
            save('employees/'+encodeURIComponent(e.id)+'/groups','PUT',has?e.groups.filter(id=>id!==item.id):[...e.groups,item.id])
        }}>{has?'Remove member':'Add member'}</button>]
      })}/>
      <button className="danger" onClick={()=>remove(save,'groups/'+encodeURIComponent(item.id),'Delete this group? Employees and invitations will lose the assignment.')}><Icon name="remove"/>Delete group</button>
    </section>}</>
}

export default function GroupsTab(props) {
  const [q,set]=useState('')
  const [role,setRole]=useState('')
  const [status,setStatus]=useState('')
  const [sort,setSort]=useState('name')
  const page=useDirectory('groups',{search:q,role,status,sort},!props.open)
  const {groups,open,select}=props
  const source=groups.find(g=>'copy:'+g.id===open)
  const item=groups.find(g=>g.id===open)
  if(item||source||open==='new')return <GroupEditor source={source} {...props} item={item}/>
  return <><div className="line">{search(q,set)}<RoleSelect value={role} set={setRole} all/>
    <FilterSelect label="Membership" value={status} set={setStatus} options={[[ '', 'All groups'],'empty','populated']}/>
    <FilterSelect label="Sort by" value={sort} set={setSort} options={['name','role_type']}/><button onClick={()=>select('new')}><Icon name="add"/>Create group</button></div>
    {page.controls}<Table heads={['Group','Role','Members','Permissions','Details','Copy']} rows={page.items
      .map(g=>[g.id,g.name,g.role_type,g.members.length,<Summary permissions={g.permissions}/>,<button className="plain" onClick={()=>select(g.id)}><Icon name="edit"/>Manage</button>,
        <button className="plain" onClick={()=>select('copy:'+g.id)}>Duplicate</button>])}/></>
}
