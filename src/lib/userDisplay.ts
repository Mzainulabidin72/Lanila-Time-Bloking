export const displayName=(u:{email?:string;user_metadata?:{full_name?:string}})=>u.user_metadata?.full_name?.trim()||u.email?.split('@')[0]||'Pengguna'
export const initials=(n:string)=>n.split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0].toUpperCase()).join('')||'?'
