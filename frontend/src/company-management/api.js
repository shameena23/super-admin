const base = (import.meta.env.VITE_COMPANY_API_URL || 'http://localhost:8002/api').replace(/\/+$/, '')
export const demo = import.meta.env.DEV && import.meta.env.VITE_COMPANY_MOCK_ACCEPT === 'true'
  && ['localhost','127.0.0.1'].includes(location.hostname)
  && ['localhost','127.0.0.1'].includes(new URL(base, location.origin).hostname)
const key = 'cm_sso_token'
let bearer = sessionStorage.getItem(key) || ''

export function setSSO(token) {
  clearTimeout(timer)
  generation++
  bearer = token
  if (token) sessionStorage.setItem(key,token)
  else sessionStorage.removeItem(key)
}

let generation = 0
let timer

export function endSession() {
  setSSO('')
  window.dispatchEvent(new Event('cm-logout'))
}

export async function login(data, employee = false) {
  const result = await request(employee ? 'employee/login' : 'auth/login', 'POST', data)
  if (employee && result?.companies) return result.companies
  if (!result?.expires_in) throw Error('Unexpected login response')
  setSSO(result.token || '')
  timer = setTimeout(endSession, result.expires_in * 1000)
}

export async function request(path, method = 'GET', data) {
  const current = generation
  const headers = {}
  if (bearer && !['auth/login','employee/login'].includes(path)) headers.Authorization = 'Bearer ' + bearer
  if (data !== undefined) headers['Content-Type'] = 'application/json'
  let response
  for (let attempt = 0; attempt < 2; attempt++) {
    if (current !== generation) throw Error('Session changed.')
    try {
      response = await fetch(base + '/' + path, {
        method, headers, credentials:'include', redirect:'error', cache:'no-store',
        signal:AbortSignal.timeout(60000), body:JSON.stringify(data)
      })
    } catch {
      if (method !== 'GET') throw Error('No response. Check the current state before trying again.')
      if (attempt) throw Error('Cannot reach the API. Check your connection and refresh.')
    }
    if (method !== 'GET' || attempt || (response && ![502,503,504].includes(response.status))) break
    await new Promise(resolve => setTimeout(resolve, 600))
  }
  if (current !== generation) throw Error('Session changed.')
  if (response.status === 401 && !['auth/login','employee/login','auth/session','auth/change-password'].includes(path)) endSession()
  if (response.status === 204) return
  const result = await response.json().catch(() => {
    throw Error(response.status >= 500 ? 'Service unavailable.' : 'Unexpected server response.')
  })
  if (!response.ok) {
    const detail = result?.detail
    const message = Array.isArray(detail) ? detail.map(d => d.loc.slice(1).join(' ')+' '+d.msg).join(', ') : detail
    throw Object.assign(Error(message || 'Request failed ('+response.status+')'), {status:response.status})
  }
  return result
}

export async function load(page,open) {
  const keys=['dashboard']
  if(['employees','business','groups'].includes(page))keys.push('resources')
  if(['employees','monitoring','invitations'].includes(page)||page==='groups'&&open)keys.push('groups')
  if(page==='monitoring'||page==='groups'&&open)keys.push('employees')
  const data=Object.fromEntries(await Promise.all(keys.map(async key => [key, await request(key)])))
  if(page==='employees'&&open)data.employees=[await request('employees/'+encodeURIComponent(open))]
  return {employees:[],groups:[],invitations:[],...data}
}
