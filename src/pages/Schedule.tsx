import {useEffect,useState} from 'react'
import {useSearchParams} from 'react-router-dom'
import {ChevronLeft,ChevronRight,Plus,Search,X,CalendarDays,Clock3,Layers3,TriangleAlert,SlidersHorizontal,Filter} from 'lucide-react'
import {addDays,format,parseISO} from 'date-fns'
import {id as idl} from 'date-fns/locale'
import {useStore,Task} from '../stores/useStore'
import {Block,todayStr,weekDates,toMin,fmt} from '../lib/time'
import {summarize,fmtDur} from '../lib/schedule'
import {blockProjectId} from '../lib/projects'
import {CATS} from '../lib/categories'
import {Button,Badge} from '../components/ui'
import Grid from '../components/schedule/Grid'
import BlockForm,{Draft} from '../components/schedule/BlockForm'
import BlockDetail from '../components/schedule/BlockDetail'
const shift=(d:string,n:number)=>format(addDays(parseISO(d),n),'yyyy-MM-dd')
export default function Schedule(){
 const {blocks,tasks,prefs,projects}=useStore()
 const [sp]=useSearchParams();const [date,setDate]=useState(()=>{const q=sp.get('tanggal');return q&&/^\d{4}-\d{2}-\d{2}$/.test(q)&&!Number.isNaN(Date.parse(q))?q:todayStr()});const [view,setView]=useState<'day'|'week'>('day')
 const [draft,setDraft]=useState<Draft|null>(null);const [formOpen,setFormOpen]=useState(false);const [sel,setSel]=useState<string|null>(null)
 const [q,setQ]=useState('');const [cat,setCat]=useState('');const [tk,setTk]=useState('');const [st,setSt]=useState<'all'|'open'|'done'>('all');const [pj,setPj]=useState('')
 const [filtersOpen,setFiltersOpen]=useState(false)
 const [now,setNow]=useState(Date.now());useEffect(()=>{const i=setInterval(()=>setNow(Date.now()),60000);return()=>clearInterval(i)},[])
 const nd=new Date(now),nowMin=nd.getHours()*60+nd.getMinutes(),today=todayStr()
 const dates=view==='day'?[date]:weekDates(date)
 const filtered=blocks.filter(b=>(!cat||b.category===cat)&&(!tk||b.taskId===tk)&&(!pj||blockProjectId(b,tasks)===pj)&&(st==='all'||(st==='done')===b.done)&&(!q.trim()||b.title.toLowerCase().includes(q.trim().toLowerCase())))
 const vis=filtered.filter(b=>dates.includes(b.date))
 const winS=prefs.startHour*60,winE=prefs.endHour*60
 const startMin=vis.length?Math.min(winS,Math.floor(Math.min(...vis.map(b=>toMin(b.start)))/60)*60):winS
 const endMin=vis.length?Math.max(winE,Math.min(1440,Math.ceil(Math.max(...vis.map(b=>toMin(b.end)))/60)*60)):winE
 const sum=summarize(filtered,dates,winS,winE)
 const label=view==='day'?format(parseISO(date),'EEEE, d MMMM yyyy',{locale:idl}):`${format(parseISO(dates[0]),'d MMM',{locale:idl})} – ${format(parseISO(dates[6]),'d MMM yyyy',{locale:idl})}`
 const step=view==='day'?1:7,filtersOn=!!(q||cat||tk||pj||st!=='all')
 const openNew=(o:Partial<Draft>={})=>{setDraft({date,...o});setFormOpen(true)}
 const edit=(b:Block)=>{setSel(null);setDraft(b);setFormOpen(true)}
 const cards=[
  {label:'Total Terjadwal',value:fmtDur(sum.total),detail:'durasi gabungan',icon:Clock3,tone:'violet'},
  {label:'Jumlah Blok',value:String(sum.count),detail:view==='day'?'blok hari ini':'blok minggu ini',icon:Layers3,tone:'blue'},
  {label:'Waktu Kosong',value:fmtDur(sum.available),detail:`jam kerja ${fmt(winS)}–${fmt(winE)}`,icon:CalendarDays,tone:'green'},
  {label:'Konflik Jadwal',value:String(sum.conflicts),detail:sum.conflicts?'pasangan bertabrakan':'tidak ada tabrakan',icon:TriangleAlert,tone:sum.conflicts?'amber':'slate'}] as const
 const chipBase='inline-flex items-center gap-1 rounded-full border border-line bg-elevated px-2 py-1 text-xs'
 const clear=()=>{setQ('');setCat('');setTk('');setPj('');setSt('all')}
 const activeChips=[
  ...(q?[{key:'q',label:`Cari: ${q}`,clear:()=>setQ('')}]:[]),
  ...(cat?[{key:'cat',label:cat,clear:()=>setCat('')}]:[]),
  ...(tk?[{key:'tk',label:tasks.find(t=>t.id===tk)?.title??'Tugas',clear:()=>setTk('')}]:[]),
  ...(pj?[{key:'pj',label:projects.find(p=>p.id===pj)?.name??'Proyek',clear:()=>setPj('')}]:[]),
  ...(st!=='all'?[{key:'st',label:st==='done'?'Selesai':'Belum selesai',clear:()=>setSt('all')}]:[])
 ]
 return <div className="page-enter mx-auto max-w-[1440px] space-y-4">
  <section className="stagger-enter flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-end sm:justify-between">
   <div><h1 className="text-2xl font-bold tracking-tight">Jadwal Saya</h1><p className="mt-1 text-sm text-muted">Atur waktumu, satu blok dalam satu waktu.</p></div>
   <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Navigasi kalender">
    <Button variant="ghost" className="h-9" onClick={()=>setDate(today)}>Hari ini</Button>
    <div className="flex overflow-hidden rounded-xl border border-strong">
     <button type="button" aria-label={view==='day'?'Hari sebelumnya':'Minggu sebelumnya'} title="Sebelumnya" onClick={()=>setDate(shift(date,-step))} className="flex h-9 w-9 items-center justify-center text-muted hover:bg-elevated"><ChevronLeft size={16}/></button>
     <button type="button" aria-label={view==='day'?'Hari berikutnya':'Minggu berikutnya'} title="Berikutnya" onClick={()=>setDate(shift(date,step))} className="flex h-9 w-9 items-center justify-center border-l border-line text-muted hover:bg-elevated"><ChevronRight size={16}/></button>
    </div>
    <input type="date" aria-label="Pilih tanggal" className="inp h-9 w-[9.25rem]" value={date} onChange={e=>e.target.value&&setDate(e.target.value)}/>
    <Button className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap" onClick={()=>openNew()}><Plus size={16}/>Tambah Blok</Button>
   </div>
  </section>
  <div className="stagger-enter flex flex-wrap items-center justify-between gap-2" style={{animationDelay:'60ms'}}>
   <p key={label} className="animate-soft-in text-sm font-semibold capitalize" aria-live="polite">{label}</p>
    <div role="group" aria-label="Tampilan kalender" className="flex rounded-xl border border-line bg-elevated p-1">{(['day','week'] as const).map(v=><button key={v} type="button" aria-pressed={view===v} onClick={()=>setView(v)} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${view===v?'bg-surface text-ink shadow-sm':'text-muted hover:text-ink'}`}>{v==='day'?'Hari':'Minggu'}</button>)}</div>
  </div>
   <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
    {cards.map(({label,value,detail,icon:Icon,tone},i)=>{
     const iconTone=tone==='violet'?'bg-violet-500/10 text-violet-600 dark:text-violet-300':tone==='blue'?'bg-blue-500/10 text-blue-600 dark:text-blue-300':tone==='green'?'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300':tone==='amber'?'bg-amber-500/10 text-amber-600 dark:text-amber-300':'bg-slate-500/10 text-slate-600 dark:text-slate-300'
     return <div key={label} style={{animationDelay:`${i*65}ms`}} className="card stagger-enter flex min-h-[112px] items-start gap-3 !p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"><div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconTone}`}><Icon size={17}/></div><div className="min-w-0"><p className="text-xs font-medium text-muted">{label}</p><p key={value} className="animate-soft-in mt-1 truncate text-xl font-semibold tracking-tight">{value}</p><p className="mt-1 truncate text-[11px] text-muted">{detail}</p></div></div>
    })}
   </div>
   <section className="stagger-enter card !p-3" style={{animationDelay:'180ms'}}>
    <div className="flex items-center gap-2 md:hidden"><div className="relative min-w-0 flex-1"><Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><input aria-label="Cari blok" placeholder="Cari jadwal" className="inp pl-8" value={q} onChange={e=>setQ(e.target.value)}/></div><Button variant="ghost" className="inline-flex h-10 items-center gap-1.5 px-3" aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(v=>!v)}><SlidersHorizontal size={16}/>Filter{filtersOn&&<Badge tone="violet">{activeChips.length}</Badge>}</Button></div>
    <div className={`${filtersOpen?'flex':'hidden'} mt-3 flex-col gap-2 md:mt-0 md:flex md:flex-row md:flex-wrap md:items-center`}>
     <div className="relative hidden min-w-[12rem] flex-[1.4] md:block"><Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><input aria-label="Cari blok" placeholder="Cari jadwal" className="inp pl-8" value={q} onChange={e=>setQ(e.target.value)}/></div>
     <select aria-label="Filter kategori" className="inp md:w-auto md:max-w-[10rem]" value={cat} onChange={e=>setCat(e.target.value)}><option value="">Semua kategori</option>{CATS.map(c=><option key={c}>{c}</option>)}</select>
     <select aria-label="Filter tugas" className="inp md:w-auto md:max-w-[12rem]" value={tk} onChange={e=>setTk(e.target.value)}><option value="">Semua tugas</option>{tasks.map((t:Task)=><option key={t.id} value={t.id}>{t.title}</option>)}</select>
     <select aria-label="Filter proyek" className="inp md:w-auto md:max-w-[11rem]" value={pj} onChange={e=>setPj(e.target.value)}><option value="">Semua proyek</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
     <select aria-label="Filter status" className="inp md:w-auto" value={st} onChange={e=>setSt(e.target.value as typeof st)}><option value="all">Semua status</option><option value="open">Belum selesai</option><option value="done">Selesai</option></select>
     {filtersOn&&<Button variant="ghost" className="inline-flex items-center justify-center gap-1 md:ml-auto" onClick={clear}><X size={14}/>Bersihkan</Button>}
    </div>
    <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-line pt-2 md:mt-3">
     <span className="mr-1 inline-flex items-center gap-1 text-xs text-muted"><Filter size={12}/>{vis.length} hasil</span>
     {activeChips.map(c=><button key={c.key} type="button" className={chipBase} onClick={c.clear} aria-label={`Hapus filter ${c.label}`}><span className="max-w-28 truncate">{c.label}</span><X size={12}/></button>)}
    </div>
   </section>
  <div key={`${view}:${dates.join(',')}`} className="schedule-grid-enter"><Grid dates={dates} selected={date} blocks={filtered} tasks={tasks} projects={projects} startMin={startMin} endMin={endMin} today={today} nowMin={nowMin} periodLabel={view==='day'?'hari ini':'minggu ini'}
   onSelectBlock={b=>setSel(b.id)} onSlot={(d,m)=>{setDraft({date:d,start:fmt(m),end:fmt(Math.min(m+60,1439))});setFormOpen(true)}} onPickDate={d=>{setDate(d);setView('day')}} onAdd={()=>openNew()}/></div>
  <BlockForm open={formOpen} draft={draft} onClose={()=>setFormOpen(false)}/>
  <BlockDetail block={blocks.find(b=>b.id===sel)??null} onClose={()=>setSel(null)} onEdit={edit}/></div>}
