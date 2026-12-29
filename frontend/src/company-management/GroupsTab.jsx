import React,{useState} from 'react'
import {Icon,Identity} from './Icons'
import {Field,Table,Matrix,Summary,match,search,remove} from './Controls'

function GroupEditor({item,employees,resources,save,select}) {
  const [name,setName]=useState(item?.name||'')
  const [value,set]=useState(item?.permissions||{})
  const [q,query]=useState('')
  function submit(e){
    e.preventDefault()
    save(item?'groups/'+encodeURIComponent(item.id):'groups',item?'PUT':'POST',{name,permissions:value},true)
  }
  return <><button className="plain" onClick={()=>select('')}><Icon name="back"/>Groups</button>
    <form onSubmit={submit}><Field label="Group name" required maxLength={120} value={name} set={setName}/>
      <h3>Group permissions</h3><p>{resources.fixture && 'Development resource fixture'}</p>
      <div className="grid"><Matrix resources={resources.resources} value={value} set={set}/></div>
      <button><Icon name="save"/>Save group</button></form>
    {item&&<section><h3>Members ({item.members.length})</h3>
      <p>Membership changes save immediately and reload this page. Save permission edits first.</p>
      {search(q,query)}
      <Table heads={['Employee','Email','Membership']} rows={employees.filter(e=>match(q,e.name,e.email)).map(e=>{
        const has=e.groups.includes(item.id)
        return [e.id,<Identity name={e.name}/>,e.email,<button className="plain" onClick={async()=>{
          if(!has||window.confirm('Remove this member from the group?'))
            save('employees/'+encodeURIComponent(e.id)+'/groups','PUT',has?e.groups.filter(id=>id!==item.id):[...e.groups,item.id])
        }}>{has?'Remove member':'Add member'}</button>]
      })}/>
      <button className="danger" onClick={()=>remove(save,'groups/'+encodeURIComponent(item.id),'Delete this group? Employees and invitations will lose the assignment.')}><Icon name="remove"/>Delete group</button>
    </section>}</>
}

export default function GroupsTab(props) {
  const [q,set]=useState('')
  const {groups,open,select}=props
  const item=groups.find(g=>g.id===open)
  if(item||open==='new')return <GroupEditor {...props} item={item}/>
  return <><div className="line">{search(q,set)}<button onClick={()=>select('new')}><Icon name="add"/>Create group</button></div>
    <Table heads={['Group','Members','Permissions','Details']} rows={groups.filter(g=>match(q,g.name))
      .map(g=>[g.id,g.name,g.members.length,<Summary permissions={g.permissions}/>,<button className="plain" onClick={()=>select(g.id)}><Icon name="edit"/>Manage</button>])}/></>
}
