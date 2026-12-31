import {confirmAction} from './WorkspaceTools'
import React, {useState} from 'react'

export function Field({label,value,set,...props}) {
  return <label>{label}<input {...props} value={value} onChange={e=>set(e.target.value)}/></label>
}

export function RoleSelect({value,set,all=false}) {
  const options=[['department_member','Department member'],['app_admin','App admin']]
  return <Select label="Role" value={value} set={set} options={all?[[ '', 'All roles'],...options]:options}/>
}

export function Select({label,value,set,options}) {
  return <label>{label}<select value={value} onChange={e=>set(e.target.value)}>
    {options.map(item=>{const [id,name]=Array.isArray(item)?item:[item,item]
      return <option key={id} value={id}>{name}</option>})}
  </select></label>
}

export function Table({heads,rows}) {
  return rows.length ? <div className="scroll"><table><thead><tr>{heads.map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.map(([key,...cells])=><tr key={key}>{cells.map((cell,i)=><td key={i} data-label={heads[i]}>{cell}</td>)}</tr>)}</tbody>
  </table></div> : <p className="workspace-empty">No matching records. Try another search or clear your filters.</p>
}

function toggle(list,id) {
  return list.includes(id)?list.filter(x=>x!==id):[...list,id]
}

export function Choices({label,items,value,set}) {
  return <fieldset><legend>{label}</legend><div className="line">
    {items.map(i=><label key={i.id}><input type="checkbox" checked={value.includes(i.id)}
      onChange={()=>set(toggle(value,i.id))}/>{i.name}</label>)}
    {!items.length && 'No options available.'}
  </div></fieldset>
}

export function Matrix({resources,value,set}) {
  return Object.entries(resources).map(([name,ops])=>
    <Choices key={name} label={name} items={ops.map(id=>({id,name:id}))} value={value[name]||[]}
      set={list=>set({...value,[name]:list})}/>)
}

export function Summary({permissions}) {
  return <span>{Object.entries(permissions).filter(([,ops])=>ops.length)
    .map(([r,ops])=>r+' ('+ops.join(', ')+')').join(' · ')||'None'}</span>
}

export const match=(q,...fields)=>fields.join(' ').toLowerCase().includes(q.trim().toLowerCase())
export const names=(groups,item)=>groups.filter(g=>item.groups.includes(g.id)).map(g=>g.name).join(', ')||'—'
export const status=value=><span className={'tag '+value}>{value}</span>
export const search=(value,set)=><Field label="Search" type="search" value={value} set={set}/>

export async function remove(save,path,message) {
  if (await confirmAction(message)) save(path,'DELETE',undefined,true)
}
