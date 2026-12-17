import {FormEvent,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {Link,useParams} from 'react-router-dom'
import {Activity,Archive,ArchiveRestore,ArrowLeft,BookOpen,Briefcase,CalendarDays,CalendarClock,Check,CheckCircle2,Clock3,Ellipsis,Flag,FolderKanban,Heart,ListTodo,Plus,RefreshCw,Rocket,Search,Target,Trash2,TrendingUp} from 'lucide-react'
import type {LucideIcon} from 'lucide-react'
import {differenceInCalendarDays,parseISO} from 'date-fns'
import {useStore} from '../stores/useStore'
import {PROJECT_COLORS,STATE_LABEL,projectMatchesFilter,projectProgress,projectState,projectStats,sortProjects,blockProjectId} from '../lib/projects'
import type {Project,ProjectFilter,ProjectIcon,ProjectPriority,ProjectSort} from '../lib/projects'
import {todayStr} from '../lib/time'
import {fmtDur} from '../lib/schedule'
import {fmtSec} from '../lib/focusTimer'
import {STATUS_LABEL} from '../lib/tasks'
import {Badge,Button,EmptyState,Field,Modal} from '../components/ui'
import {useToast} from '../components/Toast'
import {useAuth} from '../lib/auth'
import {supabaseErrorMessage} from '../lib/supabaseErrors'
import type {MutationResult} from '../repositories/remote'

const TONE={active:'violet',done:'green',late:'red',archived:'slate'} as const
const FILTERS:readonly {id:ProjectFilter;label:string}[]=[
 {id:'all',label:'Semua'},{id:'active',label:'Aktif'},{id:'done',label:'Selesai'},{id:'archived',label:'Diarsipkan'}]
const PROJECT_ICONS:Record<ProjectIcon,{label:string;Icon:LucideIcon}>={
 folder:{label:'Folder',Icon:FolderKanban},briefcase:{label:'Koper',Icon:Briefcase},book:{label:'Buku',Icon:BookOpen},
 rocket:{label:'Roket',Icon:Rocket},target:{label:'Target',Icon:Target},heart:{label:'Hati',Icon:Heart},
}
const PRIORITIES:readonly {id:ProjectPriority;label:string}[]=[
 {id:'high',label:'Tinggi'},{id:'mid',label:'Sedang'},{id:'low',label:'Rendah'}]
const SORT_OPTIONS:readonly {id:ProjectSort;label:string}[]=[
 {id:'newest',label:'Terbaru'},{id:'oldest',label:'Terlama'},{id:'progress',label:'Progres tertinggi'},{id:'deadline',label:'Tenggat terdekat'}]
const ERROR_TITLE:Record<string,string>={
 network:'Koneksi Server Bermasalah',invalid_credentials:'Konfigurasi Server Bermasalah',
 authentication:'Akses Data Tidak Tersedia',permission:'Akses Data Tidak Tersedia',
 missing_table:'Struktur database belum sesuai dengan versi aplikasi.',
 missing_column:'Struktur database belum sesuai dengan versi aplikasi.',
 relationship:'Struktur database belum sesuai dengan versi aplikasi.',
 configuration:'Konfigurasi Server Bermasalah',query:'Proyek Tidak Dapat Dimuat',unexpected:'Proyek Tidak Dapat Dimuat',
}
const dateLabel=(value?:number)=>value?new Intl.DateTimeFormat('id-ID',{dateStyle:'medium'}).format(new Date(value)):'—'
const projectDateLabel=(value?:string)=>value?new Intl.DateTimeFormat('id-ID',{dateStyle:'medium'}).format(new Date(`${value}T00:00:00`)):'Belum ditentukan'
const validDate=(value:string)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const [year,month,day]=value.split('-').map(Number),d=new Date(year,month-1,day);return d.getFullYear()===year&&d.getMonth()===month-1&&d.getDate()===day}
const daysLeft=(value:string|undefined,today:string)=>value?differenceInCalendarDays(parseISO(value),parseISO(today)):null
const remainingLabel=(value:string|undefined,today:string)=>{
 const days=value?daysLeft(value,today):null
 if(days===null)return 'Tanpa tenggat'
 if(days<0)return `${Math.abs(days)} hari terlambat`
 if(days===0)return 'Jatuh tempo hari ini'
 return `${days} hari lagi`
}
const priorityLabel=(priority?:ProjectPriority)=>PRIORITIES.find(item=>item.id===priority)?.label??'Sedang'
const resultMessage=(result:MutationResult,success:string)=>result==='synced'?success:result==='queued'?`${success} Disimpan lokal menunggu sinkronisasi.`:`${success} Disimpan di perangkat ini.`
function ProjectForm({open,project,onClose}:{open:boolean;project:Project|null;onClose:()=>void}){
 const {addProject,updateProject}=useStore();const toast=useToast()
 const modalRoot=useRef<HTMLDivElement>(null),closing=useRef(false)
 const [name,setName]=useState(''),[description,setDescription]=useState(''),[color,setColor]=useState(PROJECT_COLORS[0]),[startDate,setStartDate]=useState(''),[deadline,setDeadline]=useState(''),[priority,setPriority]=useState<ProjectPriority>('mid'),[icon,setIcon]=useState<ProjectIcon>('folder'),[status,setStatus]=useState<Project['status']>('active')
 const [touched,setTouched]=useState(false),[busy,setBusy]=useState(false);const saving=useRef(false)
 useEffect(()=>{if(!open)return;setName(project?.name??'');setDescription(project?.description??'');setColor(project?.color??PROJECT_COLORS[0]);setStartDate(project?.startDate??'');setDeadline(project?.deadline??'');setPriority(project?.priority??'mid');setIcon(project?.icon??'folder');setStatus(project?.status??'active');setTouched(false);setBusy(false);saving.current=false;closing.current=false},[open,project])
 const closeForm=()=>{if(closing.current)return;closing.current=true
  void (async()=>{const dialog=modalRoot.current?.querySelector('dialog')
   if(dialog?.open&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    try{const {gsap}=await import('gsap');await gsap.to(dialog,{opacity:0,y:8,scale:.98,duration:.16,ease:'power2.in'}).then();gsap.set(dialog,{clearProps:'all'})}
    catch(error){if(import.meta.env.DEV)console.error('[projects] Animasi penutupan dialog gagal.',error)}
   }
   onClose()
  })()}
 const nameError=name.trim()?'':'Nama proyek wajib diisi'
 const startError=startDate&&!validDate(startDate)?'Tanggal mulai tidak valid':null
 const deadlineError=deadline&&!validDate(deadline)?'Tanggal tidak valid':null
 const rangeError=startDate&&deadline&&startDate>deadline?'Tanggal mulai tidak boleh setelah tenggat':null
 const submit=async(e:FormEvent)=>{e.preventDefault();setTouched(true);if(nameError||startError||deadlineError||rangeError||saving.current)return
  saving.current=true;setBusy(true)
  try{
   const values={name:name.trim(),description:description.trim()||undefined,color,status,startDate:startDate||undefined,deadline:deadline||undefined,priority,icon}
   const result=project?await updateProject({...project,...values}):await addProject({id:crypto.randomUUID(),...values})
   toast(resultMessage(result,project?'Proyek diperbarui':'Proyek dibuat'))
   closeForm()
  }catch{toast('Gagal memproses penyimpanan proyek. Periksa status sinkronisasi dan coba lagi.','err');saving.current=false;setBusy(false)}
 }
 return <div ref={modalRoot}><Modal open={open} onClose={closeForm} title={project?'Ubah proyek':'Proyek baru'}>{open&&<form onSubmit={submit} className="space-y-4" noValidate>
  <Field label="Nama proyek" id="project-name" error={touched?nameError:null}><input id="project-name" autoFocus maxLength={100} className="inp" value={name} onChange={e=>setName(e.target.value)} aria-invalid={touched&&!!nameError}/></Field>
  <Field label="Deskripsi (opsional)" id="project-description"><textarea id="project-description" rows={3} maxLength={500} className="inp" value={description} onChange={e=>setDescription(e.target.value)}/></Field>
  <div className="grid gap-3 sm:grid-cols-2">
   <Field label="Tanggal mulai (opsional)" id="project-start" error={touched?startError||rangeError:null}><input id="project-start" type="date" className="inp" value={startDate} onChange={e=>setStartDate(e.target.value)} aria-invalid={touched&&!!(startError||rangeError)}/></Field>
   <Field label="Tenggat (opsional)" id="project-deadline" error={touched?deadlineError||rangeError:null}><input id="project-deadline" type="date" className="inp" value={deadline} onChange={e=>setDeadline(e.target.value)} aria-invalid={touched&&!!(deadlineError||rangeError)}/></Field>
   <Field label="Prioritas" id="project-priority"><select id="project-priority" className="inp" value={priority} onChange={e=>setPriority(e.target.value as ProjectPriority)}>{PRIORITIES.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
   <Field label="Status" id="project-status"><select id="project-status" className="inp" value={status} onChange={e=>setStatus(e.target.value as Project['status'])}><option value="active">Aktif</option><option value="archived">Diarsipkan</option></select></Field>
  </div>
  <div role="group" aria-label="Ikon proyek"><p className="mb-2 text-sm font-medium">Ikon proyek</p><div className="grid grid-cols-3 gap-2 sm:grid-cols-6">{(Object.entries(PROJECT_ICONS) as [ProjectIcon,{label:string;Icon:LucideIcon}][]).map(([id,item])=><button key={id} type="button" aria-label={item.label} aria-pressed={icon===id} onClick={()=>setIcon(id)} className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl border text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${icon===id?'border-accent bg-brand-violet/10 text-accent':'border-line text-muted hover:bg-elevated'}`}><item.Icon size={17}/>{item.label}</button>)}</div></div>
  <div role="group" aria-label="Warna proyek"><p className="mb-2 text-sm font-medium">Warna proyek</p><div className="flex flex-wrap gap-3">{PROJECT_COLORS.map(c=><button key={c} type="button" aria-label={`Pilih warna ${c}`} aria-pressed={color===c} onClick={()=>setColor(c)} className={`h-8 w-8 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${color===c?'ring-2 ring-ink ring-offset-2 ring-offset-surface':''}`} style={{background:c}}/>)}</div></div>
  <div className="flex flex-wrap gap-2 pt-1"><Button disabled={busy} className="inline-flex items-center gap-2">{busy?<><RefreshCw size={14} className="animate-spin"/>Menyimpan…</>:project?'Simpan perubahan':'Simpan proyek'}</Button><Button type="button" variant="ghost" disabled={busy} onClick={closeForm}>Batal</Button></div>
 </form>}</Modal></div>
}

function DeleteProjectDialog({project,onClose,onConfirm,busy}:{project:Project|null;onClose:()=>void;onConfirm:()=>void;busy:boolean}){
 return <Modal open={!!project} onClose={onClose} title="Hapus proyek?">{project&&<div className="space-y-4">
  <p className="text-sm text-muted">Proyek “{project.name}” akan dihapus. Tugas dan blok waktu tetap ada, tetapi tidak lagi terhubung ke proyek ini.</p>
  <div className="flex gap-2"><Button variant="danger" disabled={busy} onClick={onConfirm}>{busy?'Menghapus…':'Hapus proyek'}</Button><Button variant="ghost" disabled={busy} onClick={onClose}>Batal</Button></div>
 </div>}</Modal>
}

export default function Projects(){
 const {projectId}=useParams();const {projects,tasks,blocks,focus,updateProject,setTask,delProject}=useStore();const {dataError,retrySync}=useAuth();const toast=useToast();const today=todayStr()
 const root=useRef<HTMLDivElement>(null)
 const [filter,setFilter]=useState<ProjectFilter>('all'),[query,setQuery]=useState(''),[sort,setSort]=useState<ProjectSort>('newest')
 const [form,setForm]=useState<{open:boolean;project:Project|null}>({open:false,project:null}),[toDelete,setToDelete]=useState<Project|null>(null),[deleteBusy,setDeleteBusy]=useState(false)
 const [attach,setAttach]=useState('')
 const statsById=useMemo(()=>new Map(projects.map(project=>[project.id,projectStats(project,tasks,blocks,focus.sessions)])),[projects,tasks,blocks,focus.sessions])
 const statesById=useMemo(()=>new Map(projects.map(project=>[project.id,projectState(project,statsById.get(project.id)!,today)])),[projects,statsById,today])
 const counts=useMemo(()=>FILTERS.reduce((result,item)=>({...result,[item.id]:projects.filter(project=>projectMatchesFilter(statesById.get(project.id)!,item.id)).length}),{} as Record<ProjectFilter,number>),[projects,statesById])
 const filtered=useMemo(()=>sortProjects(projects.filter(project=>projectMatchesFilter(statesById.get(project.id)!,filter)&&(!query.trim()||`${project.name} ${project.description??''}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))),tasks,sort),[projects,statesById,filter,query,tasks,sort])
 const projectKey=filtered.map(project=>project.id).join('|')
 const selected=projects.find(project=>project.id===projectId)
 const selectedStats=selected?statsById.get(selected.id):undefined
 const projectBlocks=useMemo(()=>selected?blocks.filter(block=>blockProjectId(block,tasks)===selected.id).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start)):[],[selected,blocks,tasks])
 const free=tasks.filter(task=>!task.projectId&&task.status!=='done')
 const activeCount=projects.filter(project=>{const state=statesById.get(project.id);return state==='active'||state==='late'}).length
 const doneCount=projects.filter(project=>statesById.get(project.id)==='done').length
 const totalProgress=projectProgress(projects,tasks)
 const animationKey=`${projectKey}|${activeCount}|${doneCount}|${totalProgress}`
 const openForm=(project:Project|null=null)=>setForm({open:true,project})
 const projectStatsFor=(project:Project)=>statsById.get(project.id)!
 const projectStateFor=(project:Project)=>statesById.get(project.id)!
 const toggleArchive=async(project:Project)=>{const archived=project.status!=='archived'
  try{const result=await updateProject({...project,status:archived?'archived':'active'});toast(resultMessage(result,archived?'Proyek diarsipkan.':'Proyek diaktifkan kembali.'))}
  catch{toast('Status proyek tidak dapat disimpan. Coba lagi.','err')}}
 const confirmDelete=async()=>{if(!toDelete)return;setDeleteBusy(true)
  try{const result=await delProject(toDelete.id);setToDelete(null);toast(resultMessage(result,'Proyek dihapus. Tugas dan blok waktu tetap tersimpan.'))}
  catch{toast('Proyek tidak dapat dihapus. Coba lagi.','err')}
  finally{setDeleteBusy(false)}}
 useLayoutEffect(()=>{
  const node=root.current;if(!node||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
  let cancelled=false,revert:(()=>void)|undefined
  void Promise.all([import('gsap'),import('gsap/ScrollTrigger')]).then(([gsapModule,triggerModule])=>{
   if(cancelled)return
   const gsap=gsapModule.gsap;gsap.registerPlugin(triggerModule.ScrollTrigger)
   const context=gsap.context(()=>{
    const intro=gsap.timeline({defaults:{duration:.42,ease:'power2.out'}})
    const header=node.querySelector('[data-project-header]'),stats=node.querySelectorAll('[data-project-stat]'),filters=node.querySelector('[data-project-filters]'),emptyParts=node.querySelectorAll('[data-project-empty-part]')
    if(header)intro.from(header,{y:12,autoAlpha:0})
    if(stats.length)intro.from(stats,{y:12,autoAlpha:0,stagger:.07},'-=.2')
    if(filters)intro.from(filters,{y:8,autoAlpha:0},'-=.18')
    if(emptyParts.length)intro.from(emptyParts,{y:10,autoAlpha:0,stagger:.08},'-=.12')
    gsap.utils.toArray<HTMLElement>('[data-project-card]').forEach(card=>gsap.from(card,{y:16,autoAlpha:0,duration:.42,ease:'power2.out',scrollTrigger:{trigger:card,start:'top 92%',once:true}}))
    gsap.utils.toArray<HTMLElement>('[data-project-progress]').forEach(bar=>gsap.fromTo(bar,{scaleX:0},{scaleX:1,duration:.7,ease:'power2.out',transformOrigin:'left center',scrollTrigger:{trigger:bar,start:'top 92%',once:true}}))
    gsap.utils.toArray<HTMLElement>('[data-count-value]').forEach(element=>{const value=Number(element.dataset.countValue);gsap.fromTo(element,{textContent:0},{textContent:value,duration:.7,ease:'power1.out',snap:{textContent:1}})})
    if(node.querySelector('[data-empty-float]'))gsap.to('[data-empty-float]',{y:-5,duration:2.4,repeat:-1,yoyo:true,ease:'sine.inOut'})
   },node)
   revert=()=>context.revert()
  }).catch(error=>{if(import.meta.env.DEV)console.error('[projects] Animasi GSAP gagal dimuat.',error)})
  return()=>{cancelled=true;revert?.()}
 },[projectId,dataError?.kind,animationKey])
 if(dataError)return <div ref={root} className="page-enter mx-auto max-w-4xl space-y-5">
  <header data-project-header><h1 className="text-2xl font-bold">Proyek</h1><p className="mt-1 text-sm text-muted">Kelompokkan tugas dan blok waktu berdasarkan tujuan.</p></header>
  <section role="alert" className="card flex flex-col items-center gap-3 py-10 text-center">
   <span className="rounded-2xl bg-amber-500/10 p-3 text-amber-700 dark:text-amber-300"><FolderKanban size={25}/></span>
   <h2 className="text-lg font-semibold">{ERROR_TITLE[dataError.kind]??'Proyek Tidak Dapat Dimuat'}</h2>
   <p className="max-w-xl text-sm text-muted">{supabaseErrorMessage(dataError.kind)} Data proyek tidak dihapus. Coba lagi setelah koneksi atau struktur server diperiksa.</p>
   {dataError.table&&<p className="text-xs text-muted">Permintaan gagal pada tabel {dataError.table}.</p>}
   <Button className="inline-flex items-center gap-2" onClick={()=>void retrySync()}><RefreshCw size={15}/>Coba lagi</Button>
  </section>
 </div>
 if(projectId&&!selected)return <div ref={root} className="mx-auto max-w-5xl space-y-4"><Link to="/proyek" className="inline-flex items-center gap-2 text-sm text-accent hover:underline"><ArrowLeft size={16}/>Semua proyek</Link><EmptyState title="Proyek tidak ditemukan" text="Proyek ini mungkin telah dihapus atau tidak tersedia."/></div>
 if(selected&&selectedStats){
  const ProjectSymbol=PROJECT_ICONS[selected.icon??'folder']?.Icon??FolderKanban
  const state=projectStateFor(selected)
  return <div ref={root} className="page-enter mx-auto max-w-6xl space-y-5">
   <Link to="/proyek" className="inline-flex min-h-10 items-center gap-2 text-sm text-muted hover:text-accent"><ArrowLeft size={16}/>Semua proyek</Link>
   <header data-project-header className="flex flex-wrap items-start justify-between gap-4">
    <div className="flex min-w-0 items-start gap-3"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-violet/10" style={{color:selected.color}}><ProjectSymbol size={23}/></span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-bold">{selected.name}</h1><Badge tone={TONE[state]}>{STATE_LABEL[state]}</Badge></div><p className="mt-1 text-sm text-muted">{selected.description||'Ringkasan tugas dan waktu untuk proyek ini.'}</p></div></div>
    <div className="flex flex-wrap gap-2"><Button variant="ghost" onClick={()=>openForm(selected)}>Ubah proyek</Button><Button variant="ghost" onClick={()=>void toggleArchive(selected)}>{selected.status==='archived'?'Aktifkan':'Arsipkan'}</Button></div>
   </header>
   <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    <div data-project-stat className="card !p-4"><p className="flex items-center gap-2 text-xs text-muted"><ListTodo size={15} className="text-accent"/>Progres tugas</p><p className="mt-1 text-xl font-semibold">{selectedStats.done} / {selectedStats.total}</p><p className="text-xs text-muted">{selectedStats.pct===null?'Belum ada tugas':`${selectedStats.pct}% selesai`}</p></div>
    <div data-project-stat className="card !p-4"><p className="flex items-center gap-2 text-xs text-muted"><CalendarDays size={15} className="text-accent"/>Periode proyek</p><p className="mt-1 text-sm font-semibold">{projectDateLabel(selected.startDate)}</p><p className="text-xs text-muted">Mulai</p></div>
    <div data-project-stat className="card !p-4"><p className="flex items-center gap-2 text-xs text-muted"><CalendarClock size={15} className="text-accent"/>Tenggat</p><p className="mt-1 text-sm font-semibold">{projectDateLabel(selected.deadline)}</p><p className="text-xs text-muted">{remainingLabel(selected.deadline,today)}</p></div>
    <div data-project-stat className="card !p-4"><p className="flex items-center gap-2 text-xs text-muted"><Activity size={15} className="text-accent"/>Waktu terjadwal</p><p className="mt-1 text-xl font-semibold">{fmtDur(selectedStats.scheduledMin)}</p><p className="text-xs text-muted">{projectBlocks.length} blok · Fokus {fmtSec(selectedStats.focusSec)}</p></div>
   </section>
   <section className="card !p-4 sm:!p-5">
    <div className="mb-3 flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-semibold"><ListTodo size={18} className="text-accent"/>Tugas <span className="text-sm font-normal text-muted">({selectedStats.total})</span></h2><Link to="/tugas" className="text-xs text-accent hover:underline">Kelola tugas</Link></div>
    <div className="mb-4 h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-label={`Progres ${selected.name}`} aria-valuenow={selectedStats.pct??0} aria-valuemin={0} aria-valuemax={100}><div data-project-progress className="h-full rounded-full" style={{width:`${selectedStats.pct??0}%`,background:selected.color}}/></div>
    {!selectedStats.total?<p className="rounded-xl border border-dashed border-strong p-4 text-center text-sm text-muted">Belum ada tugas terkait proyek ini.</p>:<ul className="space-y-2">{selectedStats.tasks.map(task=><li key={task.id} className="flex items-center justify-between gap-3 rounded-xl bg-elevated/60 p-3"><span className={`min-w-0 truncate text-sm ${task.status==='done'?'line-through text-muted':''}`}>{task.title}</span><span className="flex shrink-0 items-center gap-2 text-xs text-muted">{STATUS_LABEL[task.status]}<button type="button" onClick={()=>setTask(task.id,{projectId:undefined})} className="rounded-lg px-2 py-1 text-accent hover:bg-brand-violet/10 focus-visible:outline focus-visible:outline-2">Lepas</button></span></li>)}</ul>}
    {selected.status==='active'&&<div className="mt-3 flex flex-wrap gap-2"><label className="sr-only" htmlFor="project-attach">Tambahkan tugas ke proyek</label><select id="project-attach" className="inp min-w-0 flex-1" value={attach} onChange={e=>setAttach(e.target.value)}><option value="">Pilih tugas untuk ditambahkan…</option>{free.map(task=><option key={task.id} value={task.id}>{task.title}</option>)}</select><Button disabled={!attach} onClick={()=>{setTask(attach,{projectId:selected.id});setAttach('');toast('Tugas ditambahkan ke proyek')}}>Tambah tugas</Button></div>}
   </section>
   <section className="card !p-4 sm:!p-5">
    <div className="mb-3 flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-semibold"><CalendarDays size={18} className="text-accent"/>Linimasa proyek</h2><Link to="/jadwal" className="text-xs text-accent hover:underline">Buka jadwal</Link></div>
    <div className="mb-4 grid gap-2 rounded-xl bg-elevated/50 p-3 text-sm sm:grid-cols-2"><span className="text-muted">Mulai <strong className="ml-1 font-medium text-ink">{projectDateLabel(selected.startDate)}</strong></span><span className="text-muted">Tenggat <strong className="ml-1 font-medium text-ink">{projectDateLabel(selected.deadline)}</strong></span></div>
    {!projectBlocks.length?<p className="rounded-xl border border-dashed border-strong p-4 text-center text-sm text-muted">Belum ada blok waktu. Jadwal proyek dan tugas terkait akan tampil di sini.</p>:<ul className="max-h-80 space-y-2 overflow-y-auto">{projectBlocks.map(block=><li key={block.id} className="flex items-center justify-between gap-3 rounded-xl bg-elevated/60 p-3"><span className="min-w-0 truncate text-sm">{block.title}</span><span className="shrink-0 text-right text-xs text-muted">{projectDateLabel(block.date)}<br/>{block.start}–{block.end}{block.done&&<span className="ml-1 text-emerald-600 dark:text-emerald-300">· Selesai</span>}</span></li>)}</ul>}
   </section>
   <p className="text-xs text-muted">Dibuat {dateLabel(selected.createdAt)} · Aktivitas terakhir {dateLabel(selected.updatedAt??selected.createdAt)} · Prioritas {priorityLabel(selected.priority)}</p>
   <ProjectForm open={form.open} project={form.project} onClose={()=>setForm({open:false,project:null})}/>
   <DeleteProjectDialog project={toDelete} onClose={()=>setToDelete(null)} onConfirm={()=>void confirmDelete()} busy={deleteBusy}/>
  </div>
 }
 const summaryCards=[
  {label:'Total Proyek',value:projects.length,description:'Seluruh proyek tersimpan',Icon:FolderKanban,tone:'text-accent'},
  {label:'Proyek Aktif',value:activeCount,description:'Termasuk proyek yang terlambat',Icon:Activity,tone:'text-blue-600 dark:text-blue-300'},
  {label:'Proyek Selesai',value:doneCount,description:'Semua tugas telah selesai',Icon:CheckCircle2,tone:'text-emerald-600 dark:text-emerald-300'},
  {label:'Total Progres',value:totalProgress,description:'Penyelesaian tugas semua proyek',Icon:TrendingUp,tone:'text-violet-600 dark:text-violet-300',suffix:'%'},
 ]
 return <div ref={root} className="page-enter mx-auto max-w-6xl space-y-5">
  <header data-project-header className="flex flex-wrap items-end justify-between gap-4">
   <div><div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-bold">Proyek</h1><Badge>{projects.length} total</Badge></div><p className="mt-1 text-sm text-muted">Kelompokkan tugas dan blok waktu berdasarkan tujuan.</p></div>
   <Button className="inline-flex min-h-11 items-center gap-2" onClick={()=>openForm()}><Plus size={17}/>Proyek Baru</Button>
  </header>
  <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Statistik proyek">
   {summaryCards.map(({label,value,description,Icon,tone,suffix},index)=><div key={label} data-project-stat className="card !p-4 transition-all hover:-translate-y-0.5 hover:shadow-md sm:!p-5" style={{animationDelay:`${index*60}ms`}}>
    <div className="flex items-center justify-between gap-2"><span className="text-xs font-medium text-muted">{label}</span><span className={`rounded-xl bg-elevated p-2 ${tone}`}><Icon size={17}/></span></div>
    <p className="mt-3 text-2xl font-semibold tracking-tight"><span data-count-value={value}>{value}</span>{suffix??''}</p><p className="mt-1 text-xs text-muted">{description}</p>
   </div>)}
  </section>
  <section data-project-filters className="space-y-3">
   <div className="flex flex-wrap items-center justify-between gap-3">
    <div className="grid w-full grid-cols-2 gap-1 rounded-xl border border-line bg-elevated/60 p-1 sm:flex sm:w-auto" role="group" aria-label="Filter proyek">{FILTERS.map(item=><button key={item.id} type="button" aria-pressed={filter===item.id} onClick={()=>setFilter(item.id)} className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 text-sm transition-colors focus-visible:outline focus-visible:outline-2 sm:shrink-0 ${filter===item.id?'bg-surface font-medium text-accent shadow-sm':'text-muted hover:text-ink'}`}>{item.label}<span className={`rounded-full px-1.5 py-0.5 text-xs ${filter===item.id?'bg-brand-violet/10 text-accent':'bg-elevated text-muted'}`}>{counts[item.id]}</span></button>)}</div>
    <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:flex-1 sm:justify-end">
     <label className="relative min-w-[12rem] flex-1 sm:max-w-xs"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><span className="sr-only">Cari proyek</span><input type="search" className="inp min-h-10 pl-9" placeholder="Cari proyek…" value={query} onChange={e=>setQuery(e.target.value)}/></label>
     <label className="flex min-w-0 items-center gap-2"><span className="sr-only">Urutkan proyek</span><select aria-label="Urutkan proyek" className="inp min-h-10 w-full sm:w-auto" value={sort} onChange={e=>setSort(e.target.value as ProjectSort)}>{SORT_OPTIONS.map(option=><option key={option.id} value={option.id}>Urut: {option.label}</option>)}</select></label>
    </div>
   </div>
  </section>
  {filtered.length===0?
   projects.length===0&&!query.trim()&&filter==='all'?
    <section className="rounded-2xl border border-dashed border-strong bg-elevated/30 px-5 py-8 text-center sm:px-10 sm:py-10">
     <div data-project-empty-part data-empty-float className="relative mx-auto mb-5 flex h-24 w-24 items-center justify-center rounded-[2rem] bg-brand-violet/10 text-accent shadow-sm"><FolderKanban size={42} aria-hidden/><span className="absolute -right-2 -top-1 flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface text-emerald-600 shadow-sm"><Check size={17}/></span><span className="absolute -bottom-2 -left-2 flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface text-accent shadow-sm"><CalendarDays size={16}/></span></div>
     <h2 data-project-empty-part className="text-xl font-semibold">Belum Ada Proyek</h2>
     <p data-project-empty-part className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted">Buat proyek untuk mengelompokkan tugas, memantau progres, dan menjaga jadwal penting tetap terarah.</p>
     <Button data-project-empty-part className="mt-5 inline-flex min-h-11 items-center gap-2" onClick={()=>openForm()}><Plus size={16}/>Buat Proyek Pertama</Button>
     <p data-project-empty-part className="mx-auto mt-4 flex max-w-lg items-center justify-center gap-2 text-xs text-muted"><CheckCircle2 size={14} className="shrink-0 text-accent"/>Pantau tugas, progres, tenggat, dan jadwal dari satu tempat.</p>
    </section>
   :<EmptyState title={query.trim()?'Proyek tidak ditemukan':filter==='done'?'Belum ada proyek selesai':filter==='archived'?'Belum ada proyek diarsipkan':'Belum ada proyek aktif'} text={query.trim()?'Coba kata kunci lain atau hapus pencarian.':filter==='active'?'Proyek selesai dan diarsipkan tersedia di filter lainnya.':'Proyek akan muncul di sini saat memenuhi filter ini.'} action={query.trim()?<Button variant="ghost" onClick={()=>setQuery('')}>Hapus pencarian</Button>:undefined}/>
   :<ul className="grid auto-rows-fr gap-4 sm:grid-cols-2 xl:grid-cols-3">{filtered.map(project=>{
    const stats=projectStatsFor(project),state=projectStateFor(project),latest=project.updatedAt??project.createdAt,remaining=daysLeft(project.deadline,today),ProjectSymbol=PROJECT_ICONS[project.icon??'folder']?.Icon??FolderKanban
    return <li key={project.id} data-project-card className="card flex min-h-72 min-w-0 flex-col !p-4 transition duration-200 hover:-translate-y-0.5 hover:border-strong hover:shadow-md sm:!p-5">
     <div className="flex items-start justify-between gap-3">
      <Link to={`/proyek/${project.id}`} className="group flex min-w-0 items-start gap-3 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-violet/10" style={{color:project.color}}><ProjectSymbol size={21}/></span><span className="min-w-0"><span className="block truncate font-semibold group-hover:text-accent">{project.name}</span><span className="mt-1 block line-clamp-2 min-h-10 text-sm text-muted">{project.description||'Belum ada deskripsi proyek.'}</span></span></Link>
      <div className="flex shrink-0 items-center gap-1"><Badge tone={TONE[state]}>{STATE_LABEL[state]}</Badge><details className="relative"><summary aria-label={`Menu ${project.name}`} className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-lg text-muted hover:bg-elevated focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"><Ellipsis size={18}/></summary><div className="absolute right-0 z-10 mt-1 min-w-40 rounded-xl border border-line bg-surface p-1 shadow-lg">
       <Link to={`/proyek/${project.id}`} className="block rounded-lg px-3 py-2 text-sm hover:bg-elevated">Lihat detail</Link>
       <button type="button" onClick={e=>{e.currentTarget.closest('details')?.removeAttribute('open');openForm(project)}} className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-elevated">Ubah proyek</button>
       <button type="button" onClick={e=>{e.currentTarget.closest('details')?.removeAttribute('open');void toggleArchive(project)}} className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-elevated">{project.status==='archived'?'Aktifkan kembali':'Arsipkan proyek'}</button>
       <button type="button" onClick={e=>{e.currentTarget.closest('details')?.removeAttribute('open');setToDelete(project)}} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-500/10 dark:text-red-400"><Trash2 size={14}/>Hapus proyek</button>
      </div></details></div>
     </div>
     <div className="mt-4">
      <div className="flex items-center justify-between gap-2 text-xs"><span className="font-medium">{stats.total?`${stats.done} dari ${stats.total} tugas selesai`:'Belum ada tugas'}</span><span className="font-semibold text-muted">{stats.pct===null?'—':`${stats.pct}%`}</span></div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-label={`Progres ${project.name}`} aria-valuenow={stats.pct??0} aria-valuemin={0} aria-valuemax={100}><div data-project-progress className="h-full rounded-full" style={{width:`${stats.pct??0}%`,background:project.color}}/></div>
     </div>
     <div className="mt-4 grid grid-cols-1 gap-x-3 gap-y-2 text-xs text-muted sm:grid-cols-2">
      <span className="inline-flex min-w-0 items-center gap-1.5"><CalendarDays size={14} className="shrink-0"/>Mulai {projectDateLabel(project.startDate)}</span>
      <span className="inline-flex min-w-0 items-center gap-1.5"><Flag size={14} className="shrink-0"/>Prioritas {priorityLabel(project.priority)}</span>
      <span className="inline-flex min-w-0 items-center gap-1.5"><CalendarClock size={14} className="shrink-0"/>{project.deadline?`Tenggat ${projectDateLabel(project.deadline)}`:'Tanpa tenggat'}</span>
      <span className={`inline-flex min-w-0 items-center gap-1.5 ${remaining!==null&&remaining<0?'text-red-600 dark:text-red-400':''}`}><Clock3 size={14} className="shrink-0"/>{remainingLabel(project.deadline,today)}</span>
     </div>
     <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted"><span className="min-w-0">{stats.total} tugas · Aktivitas {dateLabel(latest)}</span><div className="flex shrink-0 items-center gap-1"><Link to={`/proyek/${project.id}`} className="rounded-lg px-3 py-2 font-medium text-accent hover:bg-brand-violet/10">Buka</Link><button type="button" aria-label={project.status==='archived'?`Aktifkan ${project.name}`:`Arsipkan ${project.name}`} title={project.status==='archived'?'Aktifkan':'Arsipkan'} onClick={()=>void toggleArchive(project)} className="rounded-lg p-2 hover:bg-elevated focus-visible:outline focus-visible:outline-2"><span className="sr-only">{project.status==='archived'?'Aktifkan':'Arsipkan'}</span>{project.status==='archived'?<ArchiveRestore size={15}/>:<Archive size={15}/>}</button></div></div>
    </li>
   })}</ul>}
  <ProjectForm open={form.open} project={form.project} onClose={()=>setForm({open:false,project:null})}/>
  <DeleteProjectDialog project={toDelete} onClose={()=>setToDelete(null)} onConfirm={()=>void confirmDelete()} busy={deleteBusy}/>
 </div>
}
