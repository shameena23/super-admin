import {confirmAction} from '../company-management/WorkspaceTools'
import React,{useRef,useState} from 'react'
import {Data,metrics,money,pretty,useAction} from './common'

export default function PlanComparison({api,onSaved,simulateBilling}) {
  const attempt=useRef({})
  const [outcome,setOutcome]=useState('success')
  const [error,fail]=useState('')
  const [cycle,setCycle]=useState('monthly')
  const {busy,submit,feedback}=useAction(api,onSaved)
  return <Data api={api} paths={['plans','subscription','billing/provider']}>{(plans,current,provider)=>{
    const stripe=provider.mode==='stripe_test'
    if(!plans.length)return <section>No active plans are available.</section>
    const features=[...new Set(plans.flatMap(p=>Object.keys(p.terms.advanced_features)))]
    const rows=[
      ['Trial',t=>t.trial_days?t.trial_days+' days':'None'],
      ...metrics.map(([,label,field])=>[label,t=>t[field]??'Unlimited']),
      ['Template tier',t=>t.template_tier??'Unrestricted'],
      ...features.map(key=>[pretty(key),t=>t.advanced_features[key]?'Included':'—'])
    ]
    async function choose(p,trial) {
      const offer={plan_id:p.id,plan_version:p.current_version}
      if(trial)return submit('subscription/trial','POST',offer,'Start the '+p.terms.trial_days+' day trial of '+p.name+'?')
      const reduced=metrics.filter(([, ,key])=>current&&p.terms[key]!=null&&
        (current.terms[key]==null||current.terms[key]>p.terms[key])).map(([,name])=>name)
      const warning=reduced.length?' Lower limits for '+reduced.join(', ')+'. Existing records will be kept.':''
      if(stripe&&Number(p.terms[cycle+'_price'])>0){
        if(!await confirmAction('Open Stripe test checkout for '+p.name+'?'+warning))return
        try{
          const result=await api('billing/checkout','POST',{...offer,billing_cycle:cycle,expected_revision:current?.revision??0})
          if(!result.url?.startsWith('https://checkout.stripe.com/'))throw Error('Unexpected checkout address')
          window.location.assign(result.url)
        }catch(e){fail(e.message)}
        return
      }
      if(!stripe && simulateBilling && Number(p.terms[cycle+'_price'])>0) {
        const data={...offer,billing_cycle:cycle,expected_revision:current?.revision??0,outcome}
        const signature=JSON.stringify(data)
        if(attempt.current.signature!==signature)attempt.current={signature,key:crypto.randomUUID()}
        return submit('billing/simulate','POST',{...data,idempotency_key:attempt.current.key},
          'Simulate payment '+outcome+' for '+p.name+' ('+cycle+')? No money will be charged.'+warning)
      }
      submit('subscription/change-plan','POST',{...offer,billing_cycle:cycle,expected_revision:current?.revision??0},
        'Start a new '+cycle+' period on '+p.name+' for '+money(p.terms[cycle+'_price'],p.terms.currency)+'?'+warning)
    }
    return <section><div className="sub-actions"><h2>Compare plans</h2>
      {['monthly','yearly'].map(c=><button key={c} aria-pressed={cycle===c} onClick={()=>setCycle(c)}>{pretty(c)}</button>)}
    </div>
    {error&&<p role="alert">{error}</p>}
    {stripe?<p>Stripe test checkout · No real charges</p>:simulateBilling?<label>Simulated checkout (no charge) <select value={outcome} disabled={busy}
      onChange={e=>setOutcome(e.target.value)}><option value="success">Success</option>
      <option value="failure">Failure</option></select></label>:
      <p>Paid changes require verified payment. A plan change starts a new billing period.</p>}{feedback}
    <div className="sub-scroll"><table><thead><tr><th>Plan</th>{plans.map(p=><th key={p.id}>{p.name}</th>)}</tr></thead>
      <tbody><tr><th>Price · {cycle}</th>{plans.map(p=><td key={p.id}><strong>{money(p.terms[cycle+'_price'],p.terms.currency)}</strong></td>)}</tr>
      {rows.map(([label,value],i)=><tr key={i}><th>{label}</th>{plans.map(p=><td key={p.id}>{value(p.terms)}</td>)}</tr>)}
      <tr><th>Options</th>{plans.map(p=>{
        const same=current?.plan_id===p.id&&current.plan_version===p.current_version&&current.status==='active'&&
          !current.cancel_at_period_end&&current.billing_cycle===cycle
        return <td key={p.id}><div className="sub-actions">
          <button className="sub-primary" disabled={busy||same} onClick={()=>choose(p,false)}>
            {same?'Current plan':current?'Change plan':'Choose plan'}</button>
          {!current&&p.terms.trial_days>0&&<button disabled={busy} onClick={()=>choose(p,true)}>Start trial</button>}
        </div></td>
      })}</tr></tbody></table></div>
    </section>
  }}</Data>
}
