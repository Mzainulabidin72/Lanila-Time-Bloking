import {useLayoutEffect,useMemo,useRef,useState} from 'react'
import {CalendarCheck,CalendarDays,CheckCircle2,Clock3,Copy,Eye,Pencil,Play,Plus,Power,Repeat,RefreshCw,Search,Trash2,X} from 'lucide-react'
import {addDays,format,parseISO} from 'date-fns'
import {id as idl} from 'date-fns/locale'
import {useStore} from '../stores/useStore'
import {Routine,ROUTINE_CATEGORIES,WEEKDAYS,filterRoutines,isActive,isArchived,nextRoutineDate,routineStats,routineWeeklyStats} from '../lib/routines'
import {fmtDur} from '../lib/schedule'
import {todayStr} from '../lib/time'
import {Badge,Button,EmptyState,Modal} from '../components/ui'
import {useToast} from '../components/Toast'
import {useAuth} from '../lib/auth'
import {supabaseErrorMessage} from '../lib/supabaseErrors'
import type {MutationResult} from '../repositories/remote'
import ActionMenu from '../components/ActionMenu'
import RoutineForm from '../components/routines/RoutineForm'
import ApplyDialog from '../components/routines/ApplyDialog'
import RoutineDetail from '../components/routines/RoutineDetail'
import WeeklyCalendar from '../components/routines/WeeklyCalendar'

type Status='all'|'active'|'paused'|'archived'
const FILTERS:readonly {id:Status;label:string}[]=[{id:'all',label:'Semua'},{id:'active',label:'Aktif'},{id:'paused',label:'Dijeda'},{id:'archived',label:'Diarsipkan'}]
const STEPS=[[Repeat,'Buat template aktivitas','Susun aktivitas harian beserta jamnya.'],[CalendarDays,'Tentukan hari dan waktu','Pilih kapan rutinitas akan berulang.'],[CalendarCheck,'Terapkan ke jadwal','Tinjau bentrok sebelum membuat blok.']] as const
const resultSuffix=(result:MutationResult)=>result==='queued'?' Disimpan lokal menunggu sinkronisasi.':result==='local'?' Disimpan di perangkat ini.':''
const ERROR_TITLE:Record<string,string>={network:'Koneksi server bermasalah',authentication:'Akses data tidak tersedia',permission:'Akses data tidak tersedia',missing_table:'Struktur database belum sesuai',missing_column:'Struktur database belum sesuai',relationship:'Struktur database belum sesuai',configuration:'Konfigurasi server bermasalah',query:'Rutinitas tidak dapat dimuat',unexpected:'Rutinitas tidak dapat dimuat'}
const shortDate=(value:string)=>format(parseISO(value),'EEE, d MMM',{locale:idl})
const nextLabel=(routine:Routine,today:string)=>{
 const date=nextRoutineDate(routine,today)
 if(!date)return isArchived(routine)?'Diarsipkan':!isActive(routine)?'Dijeda':'Tidak ada jadwal berikutnya'
 if(date===today)return 'Hari ini'
 if(date===format(addDays(parseISO(today),1),'yyyy-MM-dd'))return 'Besok'
 return shortDate(date)
}

export default function Routines(){
 const {routines,blocks,projects,tasks,addRoutine,updateRoutine,delRoutine}=useStore()
 const {dataError,retrySync}=useAuth()
 const toast=useToast(),root=useRef<HTMLDivElement>(null)
 const [query,setQuery]=useState(''),[status,setStatus]=useState<Status>('all'),[category,setCategory]=useState(''),[sort,setSort]=useState('time')
 const [form,setForm]=useState<{open:boolean;routine:Routine|null}>({open:false,routine:null})
 const [apply,setApply]=useState<Routine|null>(null),[detail,setDetail]=useState<string|null>(null),[toDelete,setToDelete]=useState<Routine|null>(null),[deleteBusy,setDeleteBusy]=useState(false)
 const today=todayStr(),active=routines.filter(r=>!isArchived(r)&&isActive(r)).length,paused=routines.filter(r=>!isArchived(r)&&!isActive(r)).length,archived=routines.filter(isArchived).length
 const weekly=routineWeeklyStats(routines,blocks,today)
 const categories=ROUTINE_CATEGORIES.filter(value=>routines.some(routine=>routine.category===value))
 const list=useMemo(()=>{
  const filtered=filterRoutines(routines,{q:query,status,category})
  return filtered.sort((a,b)=>{
   if(sort==='name')return a.name.localeCompare(b.name,'id')
   const sa=routineStats(a),sb=routineStats(b)
   if(sort==='duration')return sa.totalMin-sb.totalMin||a.name.localeCompare(b.name,'id')
   return (sa.start??'99:99').localeCompare(sb.start??'99:99')||a.name.localeCompare(b.name,'id')
  })
 },[routines,query,status,category,sort])
 const filterCounts:Record<Status,number>={all:routines.length,active,paused,archived}
 const filtersOn=!!(query.trim()||status!=='all'||category)
 const reset=()=>{setQuery('');setStatus('all');setCategory('')}
 const openForm=(routine:Routine|null=null)=>setForm({open:true,routine})
 const toggle=async(routine:Routine)=>{
  try{const result=await updateRoutine({...routine,active:!isActive(routine)});toast(`${isActive(routine)?'Rutinitas dijeda':'Rutinitas diaktifkan kembali'}.${resultSuffix(result)}`)}
  catch{toast('Status rutinitas tidak dapat disimpan. Coba lagi.','err')}
 }
 const archive=async(routine:Routine)=>{
  try{const result=await updateRoutine({...routine,archived:!isArchived(routine)});toast(`${isArchived(routine)?'Rutinitas dipulihkan':'Rutinitas diarsipkan'}.${resultSuffix(result)}`)}
  catch{toast('Status arsip rutinitas tidak dapat disimpan. Coba lagi.','err')}
 }
 const duplicate=async(routine:Routine)=>{
  const copy:Routine={...routine,id:crypto.randomUUID(),name:`${routine.name} (salinan)`,active:true,archived:false,lastAppliedAt:undefined,blocks:routine.blocks.map(block=>({...block,id:crypto.randomUUID()}))}
  try{const result=await addRoutine(copy);toast(`Rutinitas diduplikasi.${resultSuffix(result)}`)}
  catch{toast('Rutinitas tidak dapat diduplikasi. Coba lagi.','err')}
 }
 const remove=async()=>{
  if(!toDelete)return
  setDeleteBusy(true)
  try{const result=await delRoutine(toDelete.id);toast(`Rutinitas dihapus. Blok pada jadwal tetap tersimpan.${resultSuffix(result)}`);setToDelete(null)}
  catch{toast('Rutinitas tidak dapat dihapus. Coba lagi.','err')}
  finally{setDeleteBusy(false)}
 }
 const visibleKey=list.map(routine=>routine.id).join('|')
 useLayoutEffect(()=>{
  const node=root.current
  if(!node||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
  let cancelled=false,revert:(()=>void)|undefined
  void Promise.all([import('gsap'),import('gsap/ScrollTrigger')]).then(([gsapModule,triggerModule])=>{
   if(cancelled)return
   const gsap=gsapModule.gsap
   gsap.registerPlugin(triggerModule.ScrollTrigger)
   const context=gsap.context(()=>{
    const intro=gsap.timeline({defaults:{duration:.4,ease:'power2.out'}})
    const header=node.querySelector('[data-routine-header]'),stats=node.querySelectorAll('[data-routine-stat]'),filters=node.querySelector('[data-routine-filters]'),calendar=node.querySelector('[data-routine-calendar]'),empty=node.querySelector('[data-routine-empty]')
    if(header)intro.from(header,{y:12,autoAlpha:0})
    if(stats.length)intro.from(stats,{y:12,autoAlpha:0,stagger:.07},'-=.18')
    if(filters)intro.from(filters,{y:8,autoAlpha:0},'-=.15')
    if(calendar)intro.from(calendar,{y:10,autoAlpha:0},'-=.12')
    if(empty)intro.from(empty,{y:10,autoAlpha:0},'-=.12')
    if(empty&&node.querySelector('[data-empty-float]'))gsap.to('[data-empty-float]',{y:-5,duration:2.4,repeat:-1,yoyo:true,ease:'sine.inOut'})
    gsap.utils.toArray<HTMLElement>('[data-routine-card]').forEach(card=>gsap.from(card,{y:14,autoAlpha:0,duration:.38,ease:'power2.out',scrollTrigger:{trigger:card,start:'top 94%',once:true}}))
   },node)
   revert=()=>context.revert()
  }).catch(error=>console.error('[routines] Animasi halaman gagal dimuat.',error))
  return()=>{cancelled=true;revert?.()}
 },[dataError?.kind,visibleKey,routines.length])

 if(dataError)return <div ref={root} className="mx-auto max-w-6xl space-y-5">
  <header data-routine-header><h1 className="text-2xl font-bold tracking-tight">Rutinitas</h1><p className="mt-1 text-sm text-muted">Bangun kebiasaan produktif dengan jadwal yang konsisten.</p></header>
  <section role="alert" className="card flex flex-col items-center gap-3 py-10 text-center">
   <span className="rounded-2xl bg-amber-500/10 p-3 text-amber-700 dark:text-amber-300"><CalendarDays size={24}/></span>
   <h2 className="text-lg font-semibold">{ERROR_TITLE[dataError.kind]??'Rutinitas tidak dapat dimuat'}</h2>
   <p className="max-w-xl text-sm text-muted">{supabaseErrorMessage(dataError.kind)} Data yang ada tidak dihapus atau diganti. Pastikan migrasi rutin terbaru sudah diterapkan, lalu coba lagi.</p>
   {dataError.table&&<p className="text-xs text-muted">Permintaan gagal pada tabel {dataError.table}.</p>}
   <Button className="inline-flex items-center gap-2" onClick={()=>void retrySync()}><RefreshCw size={15}/>Coba lagi</Button>
  </section>
 </div>

 return <div ref={root} className="mx-auto max-w-6xl space-y-5">
  <header data-routine-header className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
   <div><h1 className="text-2xl font-bold tracking-tight">Rutinitas</h1><p className="mt-1 text-sm text-muted">Bangun kebiasaan produktif dengan jadwal yang konsisten.</p></div>
   <Button className="inline-flex min-h-11 w-full items-center justify-center gap-2 transition hover:-translate-y-0.5 active:scale-[.98] sm:w-auto" onClick={()=>openForm()}><Plus size={17}/>Rutinitas Baru</Button>
  </header>

  <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Ringkasan rutinitas">
   {[
    {label:'Total Rutinitas',value:routines.length,detail:'Semua template',Icon:Repeat,tone:'violet'},
    {label:'Rutinitas Aktif',value:active,detail:`${paused} dijeda · ${archived} diarsipkan`,Icon:CheckCircle2,tone:'green'},
    {label:'Aktivitas Minggu Ini',value:weekly.planned,detail:'Aktivitas berulang terjadwal',Icon:CalendarDays,tone:'blue'},
    {label:'Konsistensi Rutinitas',value:`${weekly.consistency}%`,detail:`${weekly.completed} dari ${weekly.expected} aktivitas selesai`,Icon:Clock3,tone:'amber'},
   ].map(({label,value,detail,Icon,tone},index)=>{
    const iconTone=tone==='violet'?'bg-violet-500/10 text-violet-600 dark:text-violet-300':tone==='green'?'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300':tone==='blue'?'bg-blue-500/10 text-blue-600 dark:text-blue-300':'bg-amber-500/10 text-amber-700 dark:text-amber-300'
    return <article key={label} data-routine-stat className="card flex min-h-28 items-start gap-3 !p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
     <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconTone}`}><Icon size={18}/></span>
     <div className="min-w-0"><p className="text-xs font-medium text-muted">{label}</p><p className="mt-1 truncate text-xl font-semibold tracking-tight">{value}</p><p className="mt-1 truncate text-[11px] text-muted">{detail}</p></div>
    </article>
   })}
  </section>

  {routines.length===0?
   <section data-routine-empty className="card mx-auto max-w-3xl space-y-5 !p-5 text-center sm:!p-7" aria-label="Belum ada rutinitas">
    <div data-empty-float className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-violet/10 text-accent"><Repeat size={27}/></div>
    <div><h2 className="text-lg font-semibold">Belum ada rutinitas</h2><p className="mx-auto mt-1 max-w-md text-sm text-muted">Mulai bangun kebiasaan produktif dengan membuat rutinitas harian atau mingguan.</p></div>
    <ol className="grid gap-3 text-left sm:grid-cols-3">{STEPS.map(([Icon,title,text],index)=><li key={title} className="rounded-xl border border-line bg-elevated/50 p-3"><span className="flex items-center gap-2 text-xs font-semibold text-accent"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-violet text-white">{index+1}</span><Icon size={14}/></span><p className="mt-1.5 text-sm font-medium">{title}</p><p className="text-xs text-muted">{text}</p></li>)}</ol>
    <Button className="inline-flex min-h-11 w-full items-center justify-center gap-2 sm:w-auto" onClick={()=>openForm()}><Plus size={16}/>Buat Rutinitas Pertama</Button>
   </section>
  :<>
   <WeeklyCalendar routines={routines} onSelect={routine=>setDetail(routine.id)}/>
   <section data-routine-filters className="card space-y-3 !p-3" aria-label="Kelola rutinitas">
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
     <div className="relative min-w-0 flex-1"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><input aria-label="Cari rutinitas" placeholder="Cari nama, deskripsi, atau aktivitas" className="inp min-h-10 pl-9" value={query} onChange={event=>setQuery(event.target.value)}/></div>
     <div className="flex min-w-0 gap-1 overflow-x-auto rounded-xl border border-line bg-bg p-1" role="group" aria-label="Filter status rutinitas">
      {FILTERS.map(filter=><button key={filter.id} type="button" aria-pressed={status===filter.id} onClick={()=>setStatus(filter.id)} className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${status===filter.id?'bg-surface font-semibold text-accent shadow-sm':'text-muted hover:text-ink'}`}>{filter.label}<span className="rounded-full bg-elevated px-1.5 py-0.5 text-[10px]">{filterCounts[filter.id]}</span></button>)}
     </div>
    </div>
    <div className="flex flex-wrap items-center gap-2">
     {categories.length>0&&<select aria-label="Filter kategori" className="inp min-h-10 w-full sm:w-auto" value={category} onChange={event=>setCategory(event.target.value)}><option value="">Semua kategori</option>{categories.map(value=><option key={value}>{value}</option>)}</select>}
     <select aria-label="Urutkan rutinitas" className="inp min-h-10 w-full sm:w-auto" value={sort} onChange={event=>setSort(event.target.value)}><option value="time">Urut: Waktu mulai</option><option value="name">Urut: Nama A–Z</option><option value="duration">Urut: Durasi</option></select>
     {filtersOn&&<Button variant="ghost" className="inline-flex min-h-10 items-center gap-1.5" onClick={reset}><X size={14}/>Bersihkan filter</Button>}
     <p className="ml-auto text-xs text-muted" aria-live="polite">{list.length} dari {routines.length} rutinitas</p>
    </div>
   </section>
   {list.length===0?<EmptyState title="Tidak ada rutinitas yang cocok" text={query.trim()?`Tidak ada hasil untuk “${query.trim()}”. Coba kata kunci lain atau bersihkan filter.`:'Belum ada rutinitas pada filter ini.'} action={<Button variant="ghost" onClick={reset}>Bersihkan filter</Button>}/>
   :<ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{list.map(routine=>{
    const stats=routineStats(routine),on=isActive(routine),archivedState=isArchived(routine),color=routine.color??'#7445FF'
    const associatedProjects=Array.from(new Set(routine.blocks.map(block=>projects.find(project=>project.id===block.projectId)?.name).filter((value):value is string=>!!value)))
    const associatedTasks=Array.from(new Set(routine.blocks.map(block=>tasks.find(task=>task.id===block.taskId)?.title).filter((value):value is string=>!!value)))
    const daysLabel=routine.weekdays.length===0?'Setiap hari':WEEKDAYS.filter(([day])=>routine.weekdays.includes(day)).map(([,label])=>label).join(' · ')
    return <li key={routine.id} data-routine-card className={`card flex flex-col gap-3 !p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-md ${archivedState?'opacity-80':''}`} style={{borderTop:`3px solid ${color}`}}>
     <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1"><button type="button" onClick={()=>setDetail(routine.id)} className="block max-w-full truncate text-left font-semibold hover:text-accent focus-visible:outline focus-visible:outline-2">{routine.name}</button><p className="mt-0.5 line-clamp-2 min-h-8 text-xs text-muted">{routine.description||'Susunan aktivitas berulang untuk membantu menjaga ritme harian.'}</p></div>
      <ActionMenu label={`Aksi untuk ${routine.name}`} items={[
       {label:'Lihat detail',icon:<Eye size={14}/>,onClick:()=>setDetail(routine.id)},
       {label:'Ubah',icon:<Pencil size={14}/>,onClick:()=>openForm(routine)},
       {label:'Duplikat',icon:<Copy size={14}/>,onClick:()=>void duplicate(routine)},
       ...(!archivedState?[{label:on?'Jeda rutinitas':'Aktifkan rutinitas',icon:<Power size={14}/>,onClick:()=>void toggle(routine)}]:[]),
       {label:archivedState?'Pulihkan':'Arsipkan',icon:<CalendarCheck size={14}/>,onClick:()=>void archive(routine)},
       {label:'Hapus',icon:<Trash2 size={14}/>,onClick:()=>setToDelete(routine),danger:true},
      ]}/>
     </div>
     <div className="flex flex-wrap gap-1.5">{routine.category&&<Badge tone="violet">{routine.category}</Badge>}<Badge tone={archivedState?'slate':on?'green':'amber'}>{archivedState?'Diarsipkan':on?'Aktif':'Dijeda'}</Badge></div>
     <div className="space-y-1.5 text-xs">
      <p className="flex items-start gap-2 text-muted"><Clock3 size={14} className="mt-0.5 shrink-0 text-accent"/><span>{stats.start?`${stats.start}–${stats.end} · ${fmtDur(stats.totalMin)}`:'Jadwal belum diatur'} · {stats.count} aktivitas</span></p>
      <p className="flex items-start gap-2 text-muted"><CalendarDays size={14} className="mt-0.5 shrink-0 text-accent"/><span>{daysLabel}</span></p>
      {(associatedProjects.length>0||associatedTasks.length>0)&&<p className="line-clamp-2 text-muted">{[...associatedProjects.map(value=>`Proyek: ${value}`),...associatedTasks.map(value=>`Tugas: ${value}`)].join(' · ')}</p>}
     </div>
     <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-2 text-[11px] text-muted"><span>Berikutnya: {nextLabel(routine,today)}</span><span>{routine.lastAppliedAt?`Terakhir diterapkan ${format(routine.lastAppliedAt,'d MMM',{locale:idl})}`:'Belum diterapkan'}</span></div>
     <div className="flex gap-2"><Button className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 !py-1.5 text-xs transition active:scale-[.98]" disabled={!on||archivedState} title={on&&!archivedState?'Terapkan ke jadwal':'Aktifkan rutinitas sebelum menerapkan'} onClick={()=>setApply(routine)}><Play size={13}/>Terapkan</Button><Button variant="ghost" className="inline-flex min-h-9 items-center gap-1.5 !py-1.5 text-xs" onClick={()=>setDetail(routine.id)}>Detail</Button></div>
    </li>
   })}</ul>}
  </>}

  <RoutineForm open={form.open} routine={form.routine} onClose={()=>setForm({open:false,routine:null})}/>
  <ApplyDialog routine={apply} onClose={()=>setApply(null)}/>
  <RoutineDetail routine={routines.find(routine=>routine.id===detail)??null} onClose={()=>setDetail(null)} onApply={routine=>{setDetail(null);setApply(routine)}} onEdit={routine=>{setDetail(null);openForm(routine)}}/>
  <Modal open={!!toDelete} onClose={()=>{if(!deleteBusy)setToDelete(null)}} title="Hapus rutinitas?">{toDelete&&<div className="space-y-4"><p className="text-sm text-muted">“{toDelete.name}” akan dihapus permanen. Blok yang sudah diterapkan ke jadwal <b>tetap tersimpan</b>, tetapi tidak lagi terhubung ke rutinitas ini.</p><div className="flex flex-wrap gap-2"><Button variant="danger" disabled={deleteBusy} onClick={()=>void remove()}>{deleteBusy?'Menghapus…':'Ya, hapus rutinitas'}</Button><Button variant="ghost" disabled={deleteBusy} onClick={()=>setToDelete(null)}>Batal</Button></div></div>}</Modal>
 </div>
}
