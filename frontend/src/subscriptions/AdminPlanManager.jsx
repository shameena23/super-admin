import React,{useState} from 'react'
import {Data,metrics,money,Status,useAction} from './common'

function Editor({plan,save,close,busy}) {
  const terms=plan?.terms||{}
  const [error,fail]=useState('')
  const [flags,setFlags]=useState(()=>Object.entries(terms.advanced_features||{}))
  function submit(e) {
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    const name=form.get('name').trim()
    const body={name,currency:form.get('currency').toUpperCase(),monthly_price:form.get('monthly_price'),
      yearly_price:form.get('yearly_price'),trial_days:Number(form.get('trial_days')),
      template_tier:form.get('template_tier').trim()||null,is_active:form.has('is_active'),
      advanced_features:Object.fromEntries(flags)}
    if(Object.keys(body.advanced_features).length!==flags.length)return fail('Feature names must be unique.')
    for(const [, ,field] of metrics)body[field]=form.get(field)===''?null:Number(form.get(field))
    if(plan)body.expected_version=plan.current_version
    else body.code=form.get('code').trim()
    save('admin/plans'+(plan?'/'+encodeURIComponent(plan.id):''),plan?'PUT':'POST',body,
      plan?'Publish a new version of '+name+'? Existing subscribers keep their terms.':'Create '+name+'?')
  }
  return <section><h2>{plan?'Edit '+plan.name:'New plan'}</h2>
    <form onSubmit={submit}><fieldset disabled={busy}>
      <div className="sub-grid">
        <label>Plan name<input name="name" required maxLength={120} defaultValue={plan?.name}/></label>
        <label>Code<input name="code" required pattern="[A-Za-z0-9_\\-]{1,64}" readOnly={!!plan} defaultValue={plan?.code}/></label>
        <label>Currency<input name="currency" required pattern="[A-Za-z]{3}" placeholder="ISO currency" defaultValue={terms.currency}/></label>
        {['monthly_price','yearly_price'].map(key=><label key={key}>{key==='monthly_price'?'Monthly':'Yearly'} price
          <input name={key} type="number" step="0.0001" min="0" required defaultValue={terms[key]}/></label>)}
        <label>Trial days<input name="trial_days" required type="number" min="0" max="36500" defaultValue={terms.trial_days??0}/></label>
      </div>
      <h3>Account limits</h3><p>Leave blank for unlimited. Zero blocks new allocations.</p>
      <div className="sub-grid">
        {metrics.map(([,label,key])=><label key={key}>{label}<input type="number" min="0" max="4294967295"
          name={key} placeholder="Unlimited" defaultValue={terms[key]??''}/></label>)}
        <label>Template tier<input name="template_tier" maxLength={64} defaultValue={terms.template_tier??''}/></label>
      </div>
      <h3>Advanced features</h3>
      {flags.map(([key,on],i)=><div className="sub-actions" key={i}>
        <input aria-label={'Feature '+(i+1)} required pattern="[a-z][a-z0-9_.\\-]{0,63}" value={key}
          onChange={e=>setFlags(flags.map((r,j)=>i===j?[e.target.value,on]:r))}/>
        <label><input type="checkbox" checked={on} onChange={()=>setFlags(flags.map((r,j)=>i===j?[key,!on]:r))}/> Enabled</label>
        <button type="button" onClick={()=>setFlags(flags.filter((_,j)=>i!==j))}>Remove</button>
      </div>)}
      <div className="sub-actions"><button type="button" onClick={()=>setFlags([...flags,['',true]])}>Add feature</button>
        <label><input type="checkbox" name="is_active" defaultChecked={!!plan?.is_active}/> Active plan</label></div>
      {error&&<p role="alert">{error}</p>}
      <div className="sub-actions"><button className="sub-primary">Save plan</button><button type="button" onClick={close}>Cancel</button></div>
    </fieldset></form>
  </section>
}

export default function AdminPlanManager({api,onSaved}) {
  const [editing,edit]=useState(false)
  const {busy,submit,feedback}=useAction(api,onSaved)
  return <Data api={api} paths={['admin/plans']}>{plans=><>
    {feedback}
    {editing!==false?<Editor plan={editing} save={submit} close={()=>edit(false)} busy={busy}/>:
      <section><div className="sub-actions"><h2>Plan manager</h2><button className="sub-primary" disabled={busy} onClick={()=>edit(null)}>New plan</button></div>
        <div className="sub-scroll"><table><thead><tr><th>Plan</th><th>Version</th><th>Monthly</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{plans.map(p=><tr key={p.id}><th>{p.name}</th><td>{p.current_version}</td>
            <td>{money(p.terms.monthly_price,p.terms.currency)}</td><td><Status value={p.is_active?'active':'inactive'}/></td>
            <td><div className="sub-actions"><button disabled={busy} onClick={()=>edit(p)}>Edit</button>
              {!!p.is_active&&<button disabled={busy} onClick={()=>submit('admin/plans/'+encodeURIComponent(p.id)+'?expected_version='+p.current_version,
                'DELETE',undefined,'Archive '+p.name+'? Existing subscriptions will be preserved.')}>Archive</button>}
            </div></td></tr>)}</tbody></table></div>
        {!plans.length&&<p>No plans have been created.</p>}
      </section>}
  </>}</Data>
}
