import {useEffect,useRef,useState} from 'react'
import {useNavigate} from 'react-router-dom'
import {ChevronUp,LogOut,Settings,UserCircle} from 'lucide-react'
import {useAuth} from '../lib/auth'
import {displayName,initials} from '../lib/userDisplay'
export default function UserMenu(){
 const {user,signOut}=useAuth();const go=useNavigate();const [open,setOpen]=useState(false);const r=useRef<HTMLDivElement>(null)
 useEffect(()=>{if(!open)return
  const d=(e:MouseEvent)=>{if(!r.current?.contains(e.target as Node))setOpen(false)},k=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)}
  document.addEventListener('mousedown',d);document.addEventListener('keydown',k);return()=>{document.removeEventListener('mousedown',d);document.removeEventListener('keydown',k)}},[open])
 if(!user)return null
 const name=displayName(user),item='flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-elevated focus-visible:outline focus-visible:outline-2'
 const nav=(to:string)=>{setOpen(false);go(to)}
 return <div ref={r} className="relative">
  <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={()=>setOpen(!open)} className="flex w-full items-center gap-2 rounded-xl p-1.5 text-left hover:bg-elevated focus-visible:outline focus-visible:outline-2">
   <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-violet/15 text-sm font-semibold text-accent">{initials(name)}</span>
   <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{name}</span><span className="block truncate text-xs text-muted">{user.email}</span></span><ChevronUp size={14} className={`shrink-0 text-muted transition-transform ${open?'':'rotate-180'}`} aria-hidden/></button>
  {open&&<div role="menu" aria-label="Menu akun" className="absolute bottom-full left-0 right-0 z-20 mb-1 rounded-xl border border-line bg-surface p-1 shadow-lg">
   <button role="menuitem" type="button" className={item} onClick={()=>nav('/pengaturan#profil')}><UserCircle size={14}/>Profil Saya</button>
   <button role="menuitem" type="button" className={item} onClick={()=>nav('/pengaturan#akun')}><Settings size={14}/>Pengaturan Akun</button>
   <button role="menuitem" type="button" className={`${item} text-red-600 dark:text-red-400`} onClick={async()=>{setOpen(false);await signOut();go('/login',{replace:true})}}><LogOut size={14}/>Keluar</button></div>}</div>}
