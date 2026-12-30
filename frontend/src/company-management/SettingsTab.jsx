import React,{useState} from 'react'
import {Icon} from './Icons'
import {Field,Select} from './Controls'

export default function SettingsTab({themes,logout,go,dashboard,save,theme,chooseTheme}){
  const [data,set]=useState(()=>Object.fromEntries(['name','email','address','logo','description','date_format','company_status','invite_days','notifications_enabled'].map(k=>[k,dashboard.company[k]??''])))
  const field=key=>({value:data[key],set:v=>set({...data,[key]:v})})
  return <><div className="line"><button onClick={()=>go('change-password')}>Change password</button><button className="plain" onClick={()=>logout(true)}>Sign out everywhere</button></div><form onSubmit={e=>{e.preventDefault();save('settings','PUT',data)}}>
    <h3>Appearance</h3>
    <div className="swatches" role="group" aria-label="Company theme">
      {themes.map(name=><button key={name} type="button" data-theme={name}
        aria-pressed={theme===name} onClick={()=>chooseTheme(name)}>
        <span className="swatch"/>{name}{theme===name&&<Icon name="check"/>}
      </button>)}
    </div>
    <div className="grid">
      <Field label="Company name" required maxLength={120} {...field('name')}/>
      <Field label="Contact email" required type="email" {...field('email')}/>
      <Field label="Address" maxLength={500} {...field('address')}/>
      <Field label="Logo reference" maxLength={500} {...field('logo')}/>
      <label>Description<textarea maxLength={2000} value={data.description} onChange={e=>field('description').set(e.target.value)}/></label>
      <Select label="Date format" options={[['ISO','YYYY-MM-DD'],['UK','DD/MM/YYYY'],['US','MM/DD/YYYY']]} {...field('date_format')}/>
      <Select label="Company status" options={['active','inactive']} {...field('company_status')}/>
      <Field label="Invitation validity (days)" type="number" min={1} max={90} required {...field('invite_days')}/>
      <label><input type="checkbox" checked={!!data.notifications_enabled}
        onChange={e=>set({...data,notifications_enabled:e.target.checked})}/>Show company notifications</label>
    </div><p>Inactive companies block employee sign-in and access. Owners can still manage settings.</p><button><Icon name="save"/>Save settings</button>
  </form></>
}
