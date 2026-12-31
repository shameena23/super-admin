import React,{useState} from 'react'
import {Data,Records,Status,date,money} from './common'

function Invoice({api,id,close}){
  return <Data api={api} paths={['billing/invoices/'+encodeURIComponent(id)]}>{r=>
    <section className="invoice"><div className="sub-actions"><h2>{r.invoice_ref?'Invoice':'Transaction statement'}</h2>
      <button onClick={close}>Back</button><button onClick={()=>window.print()}>Print</button></div>
      <p>{r.invoice_ref} · {date(r.created_at)} · {r.provider} · {r.status}</p>
      {r.companies.map((c,i)=><address key={i}>{c.name} · {c.address} · {c.email}</address>)}
      <h3>{r.display_name} · version {r.plan_version} · {r.billing_cycle}</h3>
      <p>Reference {r.transaction_ref}</p>
      <dl>{[['Subtotal',r.subtotal],['Tax',r.tax],['Total',r.amount]].map(([k,v])=>
        <div key={k}><dt>{k}</dt><dd>{money(v,r.currency)}</dd></div>)}</dl>
    </section>}</Data>
}

export default function BillingHistory({api}) {
  const [start,from]=useState(''),[end,to]=useState(''),[id,view]=useState('')
  const [error,fail]=useState('')
  const path='billing/history'
  const dates=(start?'&start='+start:'')+(end?'&end='+end:'')
  const read=(key)=>api(key+dates)
  async function download(format){
    fail('')
    try{
      const all=[]
      for(;;){
        const rows=await read(path+'?limit=100&offset='+all.length)
        all.push(...rows)
        if(all.length>10000)throw Error('Narrow the date range to 10,000 transactions.')
        if(rows.length<100)break
      }
      const keys=['created_at','invoice_ref','transaction_ref','plan_id','plan_version','billing_cycle','currency','amount','provider','status']
      const quote=v=>'"'+String(v??'').replace(/^(?=\s*[=+@-])/,"'").replaceAll('"','""')+'"'
      const data=format==='json'?JSON.stringify(all,null,2):[keys.join(','),...all.map(row=>keys.map(k=>quote(row[k])).join(','))].join('\r\n')
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([data],{type:format==='csv'?'text/csv':'application/json'}))
      a.download='billing.'+format
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),1000)
    }catch(e){fail(e.message)}
  }
  if(id)return <Invoice api={api} id={id} close={()=>view('')}/>
  return <><div className="sub-actions">
    <label>From (UTC)<input type="date" value={start} onChange={e=>from(e.target.value)}/></label>
    <label>Through (UTC)<input type="date" value={end} onChange={e=>to(e.target.value)}/></label>
    {['csv','json'].map(f=><button key={f} onClick={()=>download(f)}>Export {f.toUpperCase()}</button>)}
    {error&&<p role="alert">{error}</p>}
  </div><Records key={dates} api={read} title="Billing history" path={path} columns={[
    ['Date',r=>date(r.created_at)],['Invoice',r=><button onClick={()=>view(r.id)}>{r.invoice_ref||'Statement'}</button>],
    ['Amount',r=>money(r.amount,r.currency)],['Status',r=><Status value={r.status}/>],
    ['Provider',r=>r.provider],['Cycle',r=>r.billing_cycle],['Reference',r=>r.transaction_ref]
  ]}/></>
}
