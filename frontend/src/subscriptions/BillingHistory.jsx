import React from 'react'
import {Records,Status,date,money} from './common'

export default function BillingHistory({api}) {
  return <Records api={api} title="Billing history" path="billing/history" columns={[
    ['Date',r=>date(r.created_at)],['Invoice',r=>r.invoice_ref||'—'],['Transaction',r=>r.transaction_ref],
    ['Provider',r=>r.provider],['Cycle',r=>r.billing_cycle],['Amount',r=>money(r.amount,r.currency)],['Status',r=><Status value={r.status}/>]
  ]}/>
}
