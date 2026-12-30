const base = (import.meta.env.VITE_SUBSCRIPTION_API_URL || '/api').replace(/\/+$/, '')
const messages = {
  UNAUTHORIZED_ACCESS: 'You do not have access to this workspace.',
  PAYMENT_VERIFICATION_REQUIRED: 'Payment verification is required. Your plan has not changed.',
  SUBSCRIPTION_CONFLICT: 'The subscription changed. Refresh before trying again.',
  PLAN_VERSION_CONFLICT: 'This offer has changed. Refresh to see the latest terms.',
  TRIAL_ALREADY_USED: 'This account has already used its trial.',
  SUBSCRIPTION_EXPIRED: 'This subscription has expired.',
  SUBSCRIPTION_STORE_UNAVAILABLE: 'The subscription service is not configured or is temporarily unavailable.'
}

// The host may supply its own authenticated request function instead.
export async function request(path, method='GET', data) {
  let response
  try {
    response = await fetch(base+'/'+path, {
      method, credentials:'include', redirect:'error', cache:'no-store',
      headers:data === undefined ? {} : {'Content-Type':'application/json'},
      body:JSON.stringify(data), signal:AbortSignal.timeout(30000)
    })
  } catch {
    throw Error(method==='GET' ? 'Cannot reach the subscription service.' : 'Response lost. Refresh to check the result before retrying.')
  }
  if (response.status===204) return null
  const result = await response.json().catch(()=>null)
  if (!response.ok) {
    const code = result?.detail
    const message = Array.isArray(code) ? code.map(d=>d.loc?.slice(1).join('.')+' '+d.msg).join(', ') :
      (Object.hasOwn(messages,code) ? messages[code] : 'Request failed ('+response.status+').')
    throw Object.assign(Error(message),{status:response.status,code})
  }
  if (!result || typeof result!=='object') throw Error('Unexpected subscription response. Check the API configuration.')
  return result
}
