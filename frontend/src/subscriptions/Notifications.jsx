import React from 'react'
import {Records,date,pretty,useAction} from './common'

export default function Notifications({api,onSaved}) {
  const {submit,busy,feedback}=useAction(api,onSaved)
  return <>{feedback}<Records api={api} title="Notifications" path="subscription/notifications" columns={[
    ['Date',r=>date(r.created_at)],['Event',r=>pretty(r.event_code)],['Usage',r=>pretty(r.metric)],
    ['Status',r=>r.read_at?'Read':<button disabled={busy} onClick={()=>submit(
      'subscription/notifications/'+encodeURIComponent(r.id)+'/read','PATCH',undefined,
      'Mark this notification as read?')}>Mark read</button>]
  ]}/></>
}
