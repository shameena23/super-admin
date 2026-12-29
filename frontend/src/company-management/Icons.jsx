import React from 'react'

const paths = {
  brand:'M4 21V3h11v18M15 9h5v12M2 21h20M8 7h3m-3 4h3m-3 4h3',
  dashboard:'M3 3h7v10H3zM14 3h7v6h-7zM3 17h7v4H3zM14 13h7v8h-7z',
  employees:'M16 21v-2a6 6 0 0 0-12 0v2M14 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4q5 3 0 6m1 4q4 2 3 7',
  groups:'M9 4h6v5H9zM2 16h7v5H2zM15 16h7v5h-7zM12 9v3M5 16v-4h14v4',
  invitations:'M2 5h20v14H2zM2 6l10 8L22 6',
  monitoring:'M2 12h5l3-9 4 18 3-9h5',
  settings:'M3 7h4m5 0h9M3 17h9m5 0h4M7 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M12 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
  theme:'M12 2a10 10 0 1 0 0 20c5 0-2-7 5-7s5-13-5-13M7 11h.5M11 7h.5M16 9h.5',
  logout:'M10 3H4v18h6M9 12h12l-5-5m5 5-5 5',
  refresh:'M20 10A8 8 0 1 0 20 15M20 4v6h-6',
  save:'M4 3h12l4 4v14H4zM8 3v6h7V3M8 21v-7h8v7',
  edit:'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',
  add:'M12 4v16M4 12h16', check:'M4 12l5 5L20 6',
  back:'M21 12H3l7-7m-7 7 7 7', next:'M3 12h18l-7-7m7 7-7 7',
  remove:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'
}

export function Icon({name}) {
  return <svg aria-hidden="true" viewBox="0 0 24 24"><path d={paths[name]}/></svg>
}
export function Brand({children}) {
  return <div className="brand"><Icon name="brand"/>Super Admin{children}</div>
}
export function Identity({name}) {
  const words = (name || '').trim().split(/\s+/)
  const initials = [words[0],words.length > 1 && words.at(-1)].filter(Boolean).map(w=>Array.from(w)[0]).join('').toUpperCase()
  return <div className="identity"><div className="avatar" aria-hidden="true">{initials}</div><span>{name}</span></div>
}
