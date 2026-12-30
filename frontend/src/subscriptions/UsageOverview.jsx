import React from 'react'
import {Data,metrics,date,Status} from './common'

export default function UsageOverview({api}) {
  return <Data api={api} paths={['subscription/usage']}>{usage=><>
    <div className="sub-actions"><Status value={usage.status}/><span>{date(usage.period_start)} – {date(usage.period_end)}</span></div>
    <div className="sub-grid">{metrics.map(([key,label])=>{
      const m=usage.metrics[key]
      const known=m.available&&m.used!=null
      return <section key={key}><h2>{label}</h2>
        <p><strong>{known?m.used.toLocaleString():'Unknown'}</strong> / {m.limit==null?'Unlimited':m.limit.toLocaleString()}</p>
        {known&&m.limit!=null&&<progress aria-label={label} max={m.limit||1} value={Math.min(m.used,m.limit||1)}/>}
        {!known?<p>Awaiting verified usage.</p>:m.over_limit?<p role="alert">Over limit by {m.used-m.limit}. New allocations paused.</p>:
          m.at_limit?<p>Limit reached</p>:<p>{m.limit==null?'No cap':m.remaining.toLocaleString()+' remaining'}</p>}
      </section>
    })}</div>
  </>}</Data>
}
