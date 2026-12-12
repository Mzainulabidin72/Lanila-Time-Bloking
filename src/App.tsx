import {NavLink,Navigate,Outlet,Route,Routes,useLocation} from 'react-router-dom'
import {useEffect,useState} from 'react'
import {LayoutDashboard,CalendarDays,CheckSquare,Timer,Settings as Cog,Menu,X,FolderKanban,Repeat,ChartNoAxesCombined,Network} from 'lucide-react'
import type {LucideIcon} from 'lucide-react'
import {GuestOnly,Protected,useAuth} from './lib/auth'
import {isCloud} from './lib/supabase'
import {Badge} from './components/ui'
import ThemeToggle from './components/ThemeToggle'
import UserMenu from './components/UserMenu'
import Terms from './pages/Terms'
import {useFocusEngine} from './lib/useFocusEngine'
import {Login,Register,Forgot,Reset} from './pages/AuthPages'
import AuthCallback from './pages/AuthCallback'
import Overview from './pages/Overview';import Schedule from './pages/Schedule';import Tasks from './pages/Tasks';import Focus from './pages/Focus';import Settings from './pages/Settings';import Projects from './pages/Projects';import Routines from './pages/Routines';import Analytics from './pages/Analytics';import Integrations from './pages/Integrations'
type Item=readonly [string,LucideIcon,string]
const nav:Item[]=[['/',LayoutDashboard,'Ringkasan'],['/jadwal',CalendarDays,'Jadwal Saya'],['/tugas',CheckSquare,'Tugas'],['/proyek',FolderKanban,'Proyek'],['/fokus',Timer,'Mode Fokus'],['/rutinitas',Repeat,'Rutinitas'],['/analitik',ChartNoAxesCombined,'Analitik'],['/integrasi',Network,'Jaringan Lanila']]
const settingsNav:Item[]=[['/pengaturan',Cog,'Pengaturan']]
const renderLink=([to,I,l]:Item)=><NavLink key={to} to={to} end={to==='/'} className={({isActive})=>`flex items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-sm transition-colors focus-visible:outline focus-visible:outline-2 active:scale-[.98] ${isActive?'bg-brand-violet/10 font-semibold text-accent':'text-muted hover:bg-elevated hover:text-ink'}`}><I size={18}/>{l}</NavLink>
function Shell(){
 useFocusEngine()
 const {user,syncError}=useAuth();const loc=useLocation();const [open,setOpen]=useState(false)
 const [online,setOnline]=useState(()=>navigator.onLine)
 useEffect(()=>{const update=()=>setOnline(navigator.onLine);window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update)}},[])
 useEffect(()=>setOpen(false),[loc.pathname])
 useEffect(()=>{if(!open)return;const h=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)};window.addEventListener('keydown',h);return()=>window.removeEventListener('keydown',h)},[open])
 return <div className="min-h-screen md:flex">
  <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-surface px-3 py-2 md:hidden">
   <button onClick={()=>setOpen(true)} aria-label="Buka menu" aria-expanded={open} className="rounded-lg p-2 text-muted focus-visible:outline focus-visible:outline-2"><Menu size={22}/></button>
   <img src="/lanila-logo.png" alt="Lanila Time Blocking" className="h-7 w-auto"/><ThemeToggle compact/></header>
  {open&&<div className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={()=>setOpen(false)} aria-hidden/>}
  <aside aria-label="Sidebar" className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col gap-1 overflow-y-auto overscroll-contain border-r border-line bg-surface p-3 pb-4 transition-transform md:sticky md:top-0 md:z-auto md:h-screen md:w-64 md:shrink-0 md:translate-x-0 md:visible ${open?'translate-x-0':'-translate-x-full invisible'}`}>
   <div className="flex items-start justify-between"><div><img src="/lanila-logo.png" alt="Lanila Time Blocking" className="mb-1 h-9 w-auto"/><span className="mb-2 flex items-center gap-1 text-xs font-semibold text-accent">Time Blocking <Badge>{isCloud?'Cloud':'Mode lokal'}</Badge></span></div>
    <button onClick={()=>setOpen(false)} aria-label="Tutup menu" className="rounded-lg p-2 text-muted focus-visible:outline focus-visible:outline-2 md:hidden"><X size={20}/></button></div>
   <nav className="flex flex-col gap-1" aria-label="Navigasi utama">{nav.map(renderLink)}</nav>
   <nav className="mt-2 flex flex-col gap-1 border-t border-line pt-2" aria-label="Pengaturan">{settingsNav.map(renderLink)}</nav>
   <div className="mt-auto space-y-3 pt-4"><ThemeToggle/>
    {user&&<div className="border-t border-line pt-2"><UserMenu/></div>}</div>
  </aside>
  <main className="min-w-0 flex-1 p-4 md:p-8">{(!online||syncError)&&<p role="alert" className="mb-4 rounded-xl bg-amber-500/10 p-2 text-center text-xs text-amber-700 dark:text-amber-300">{!online?'Kamu sedang offline. Perubahan tetap tersimpan di perangkat ini.':syncError}</p>}<Outlet/></main></div>}
export default function App(){
 return <Routes>
  <Route element={<GuestOnly/>}><Route path="/login" element={<Login/>}/><Route path="/register" element={<Register/>}/><Route path="/forgot-password" element={<Forgot/>}/></Route>
  <Route path="/reset-password" element={<Reset/>}/><Route path="/auth/callback" element={<AuthCallback/>}/><Route path="/syarat-ketentuan" element={<Terms/>}/>
  <Route element={<Protected/>}><Route element={<Shell/>}><Route index element={<Overview/>}/><Route path="jadwal" element={<Schedule/>}/><Route path="tugas" element={<Tasks/>}/><Route path="fokus" element={<Focus/>}/><Route path="proyek" element={<Projects/>}/><Route path="proyek/:projectId" element={<Projects/>}/><Route path="rutinitas" element={<Routines/>}/><Route path="analitik" element={<Analytics/>}/><Route path="integrasi" element={<Integrations/>}/><Route path="pengaturan" element={<Settings/>}/></Route></Route>
  <Route path="*" element={<Navigate to="/" replace/>}/></Routes>}
