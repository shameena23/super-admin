import React from 'react'
import {Link} from 'react-router-dom'
import {Data,Records,Status,date,money,pretty,useAction} from './common'

export default function SubscriptionOverview({api,onSaved}) {
  const {busy,submit,feedback}=useAction(api,onSaved)
  return <Data api={api} paths={['subscription']}>{sub=>{
    if(!sub)return <section><h2>No subscription yet</h2><Link to="plans">Explore plans and trials</Link></section>
    const trial=sub.billing_cycle==='trial'
    const cancel=later=>submit('subscription/cancel','POST',
      {expected_revision:sub.revision,at_period_end:later},
      later?'Cancel at the end of this period?':'Cancel immediately? You will lose access now.')
    return <>
      <section className="sub-hero">
        <div className="sub-actions"><h2>{sub.terms.display_name}</h2><Status value={sub.status}/></div>
        <p>{trial?'Free trial':money(sub.terms[sub.billing_cycle+'_price'],sub.terms.currency)+' · '+sub.billing_cycle}</p>
        <dl>{[['Period started',sub.period_start],[sub.cancel_at_period_end?'Cancels on':trial?'Trial ends':'Period ends',sub.period_end],
          ['Next renewal',sub.renews_at]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{date(value)}</dd></div>)}</dl>
        {sub.over_limit_since&&<p role="alert">Usage exceeds this plan. Existing records are preserved. <Link to="usage">Review usage</Link></p>}
        <div className="sub-actions">
          <Link to="plans">Compare or change plans</Link>
          {!['cancelled','expired'].includes(sub.status)&&<>
            {sub.period_end&&!sub.cancel_at_period_end&&<button disabled={busy} onClick={()=>cancel(true)}>Cancel at period end</button>}
            <button disabled={busy} onClick={()=>cancel(false)}>Cancel now</button>
          </>}
        </div>{feedback}
      </section>
      {['active','trialing'].includes(sub.status)&&<section><h2>Included features</h2>
        <Data api={api} paths={['subscription/features']}>{features=><>
          <p>Template tier · {features.template_tier??'Unrestricted'}</p>
          <div className="sub-actions">{Object.entries(features.advanced_features).filter(([,on])=>on).map(([key])=>
            <span className="sub-status" key={key}>{pretty(key)}</span>)}</div>
        </>}</Data>
      </section>}
      <Records api={api} path="subscription/history" title="Subscription history" columns={[
        ['Date',r=>date(r.effective_at)],['Event',r=>pretty(r.event_type)],['Plan version',r=>r.plan_version],
        ['Cycle',r=>r.billing_cycle],['Status',r=><Status value={r.status}/>]]}/>
    </>
  }}</Data>
}
