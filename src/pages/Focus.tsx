import {FormEvent,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {Link,useSearchParams} from 'react-router-dom'
import {Bell,BellOff,CalendarClock,CheckCircle2,Clock3,Coffee,Flame,FolderKanban,Pause,Play,RotateCcw,Settings2,Square,Target,Volume2,VolumeX} from 'lucide-react'
import {useStore} from '../stores/useStore'
import {FocusHistoryRange,FocusSettings,SessionType,TYPE_LABEL,completedFocusToday,filterFocusSessions,focusWeek,fmtSec,minutesFor,nextSessionType,remainingMs,streakDays,todayFocusSec} from '../lib/focusTimer'
import {PRIORITY_LABEL} from '../lib/categories'
import {todayStr} from '../lib/time'
import {fmtDur} from '../lib/schedule'
import {chime,requestNotifyPermission,unlockAudio} from '../lib/notify'
import {Badge,Button,EmptyState,Field,Modal} from '../components/ui'
import {useToast} from '../components/Toast'
import {useAuth} from '../lib/auth'
import {supabaseErrorMessage} from '../lib/supabaseErrors'
import TimerRing from '../components/focus/TimerRing'

const MODES:SessionType[]=['focus','short_break','long_break']
const RANGES:readonly {id:FocusHistoryRange;label:string}[]=[
 {id:'today',label:'Hari ini'},{id:'week',label:'Minggu ini'},{id:'month',label:'Bulan ini'},{id:'all',label:'Semua'}]
type Confirm={kind:'end'|'reset'|'mode'|'done';mode?:SessionType}|null
const formatTime=(value:number)=>new Intl.DateTimeFormat('id-ID',{hour:'2-digit',minute:'2-digit'}).format(new Date(value))
const formatDate=(value:number)=>new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric'}).format(new Date(value))

export default function Focus(){
 const {focus,tasks,blocks,projects,startSession,pauseFocus,resumeFocus,resetFocus,endSession,dismissSummary,setFocusSettings,setTask}=useStore()
 const [searchParams]=useSearchParams()
 const {dataError,syncStatus,retrySync}=useAuth()
 const toast=useToast(),root=useRef<HTMLDivElement>(null)
 const {active,summary,sessions,settings}=focus
 const [,tick]=useState(0)
 const [mode,setMode]=useState<SessionType>('focus')
 const [taskId,setTaskId]=useState('')
 const [projectId,setProjectId]=useState('')
 const [objective,setObjective]=useState('')
 const appliedTaskQuery=useRef<string|null>(null)
 const [confirm,setConfirm]=useState<Confirm>(null)
 const [settingsOpen,setSettingsOpen]=useState(false)
 const [historyRange,setHistoryRange]=useState<FocusHistoryRange>('today')
 const [showAll,setShowAll]=useState(false)
 const [draft,setDraft]=useState<FocusSettings>(settings)

 const running=!!active&&active.endsAt!==null
 const paused=!!active&&active.endsAt===null
 useEffect(()=>{
  const requestedTask=searchParams.get('tugas')
  if(!requestedTask){appliedTaskQuery.current=null;return}
  if(appliedTaskQuery.current===requestedTask)return
  const task=tasks.find(item=>item.id===requestedTask)
  if(!task)return
  appliedTaskQuery.current=requestedTask
  setTaskId(task.id);setProjectId(task.projectId??'')
 },[searchParams,tasks])
 useEffect(()=>{if(!running)return;const timer=window.setInterval(()=>tick(x=>x+1),1000);return()=>window.clearInterval(timer)},[running])
 useLayoutEffect(()=>{
  const node=root.current
  if(!node||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
  let alive=true,context:{revert:()=>void}|undefined
  void import('gsap').then(({gsap})=>{
   if(!alive)return
   context=gsap.context(()=>{
    gsap.from('[data-focus-header]',{y:10,autoAlpha:0,duration:.4,ease:'power2.out'})
    gsap.from('[data-focus-stat]',{y:12,autoAlpha:0,duration:.38,stagger:.07,ease:'power2.out',delay:.08})
    gsap.from('[data-focus-panel]',{y:14,autoAlpha:0,duration:.45,stagger:.1,ease:'power2.out',delay:.12})
    gsap.utils.toArray<HTMLElement>('[data-focus-counter]').forEach(element=>{
     const value={count:0},target=Number(element.dataset.focusCounter)
     gsap.to(value,{count:target,duration:.7,ease:'power1.out',onUpdate:()=>{element.textContent=`${Math.round(value.count).toLocaleString('id-ID')}${element.dataset.focusSuffix??''}`}})
    })
   },node)
  }).catch(error=>{if(import.meta.env.DEV)console.error('[focus] Animasi masuk gagal.',error)})
  return()=>{alive=false;context?.revert()}
 },[])

 const start=(options?:{type?:SessionType;taskId?:string;projectId?:string;objective?:string})=>{
  const next=options?.type??mode
  const selectedTaskId=options?options.taskId:taskId||undefined
  const selectedTask=selectedTaskId?tasks.find(task=>task.id===selectedTaskId):undefined
  const selectedProjectId=options?(options.projectId??selectedTask?.projectId):(projectId||selectedTask?.projectId)
  setMode(next)
  if(settings.sound)unlockAudio()
  useStore.getState().startSession({
   type:next,
   taskId:next==='focus'?selectedTaskId:undefined,
   projectId:next==='focus'?selectedProjectId:undefined,
   objective:next==='focus'?(options?options.objective:objective.trim()||undefined):undefined,
  })
  if(settings.sound){chime()}
 }
 useEffect(()=>{
  const handleKeyDown=(event:KeyboardEvent)=>{
   if(event.repeat||event.altKey||event.ctrlKey||event.metaKey)return
   const target=event.target as HTMLElement|null
   if(target&&(target.isContentEditable||['INPUT','TEXTAREA','SELECT','BUTTON','A'].includes(target.tagName)))return
   if(document.querySelector('dialog[open]'))return
   if(event.code==='Space'){
    event.preventDefault()
    const state=useStore.getState()
    if(state.focus.active){if(state.focus.active.endsAt!==null){state.pauseFocus();if(state.focus.settings.sound)chime()}else{state.resumeFocus();if(state.focus.settings.sound)chime()}}
    else if(!state.focus.summary)start()
   }else if(event.key.toLowerCase()==='r'&&useStore.getState().focus.active)setConfirm({kind:'reset'})
  }
  window.addEventListener('keydown',handleKeyDown)
  return()=>window.removeEventListener('keydown',handleKeyDown)
 },[mode,taskId,projectId,objective,settings.sound])

 const now=Date.now(),type=active?.type??mode
 const plannedMs=active?.plannedMs??minutesFor(type,settings)*60000
 const left=active?remainingMs(active,now):summary?0:plannedMs
 const secs=Math.ceil(left/1000),mm=String(Math.floor(secs/60)).padStart(2,'0'),ss=String(secs%60).padStart(2,'0')
 useEffect(()=>{
  if(!active)return
  const previous=document.title
  document.title=`${mm}:${ss} · ${TYPE_LABEL[active.type]}`
  return()=>{document.title=previous}
 },[active,mm,ss])

 const openTasks=tasks.filter(task=>task.status!=='done')
 const selectedTask=tasks.find(task=>task.id===taskId)
 const selectedProject=projects.find(project=>project.id===projectId)
 const todaySec=todayFocusSec(sessions,now)
 const doneToday=completedFocusToday(sessions,now)
 const allFocusSec=sessions.filter(session=>session.type==='focus').reduce((total,session)=>total+session.actualSec,0)
 const goalSec=settings.goalMin*60
 const streak=streakDays(sessions,now)
 const status=active?(running?'Berjalan':'Dijeda'):summary?'Selesai':'Siap'
 const todayBlocks=blocks.filter(block=>block.date===todayStr()).sort((a,b)=>a.start.localeCompare(b.start))
 const taskLabel=(id?:string,obj?:string)=>(id&&tasks.find(task=>task.id===id)?.title)||obj||'Fokus tanpa tugas'
 const nextType=summary?nextSessionType(summary.type,doneToday,Math.max(1,settings.longEvery)):'focus'
 const summaryTask=summary?.taskId?tasks.find(task=>task.id===summary.taskId):undefined
 const historyAnchor=historyRange==='week'?(()=>{const date=new Date(now);date.setDate(date.getDate()-(date.getDay()+6)%7);return date.toDateString()})():historyRange==='month'?`${new Date(now).getFullYear()}-${new Date(now).getMonth()}`:new Date(now).toDateString()
 const filteredHistory=useMemo(()=>filterFocusSessions(sessions,historyRange,now).sort((a,b)=>b.endedAt-a.endedAt),[sessions,historyRange,historyAnchor])
 const visibleHistory=showAll?filteredHistory.slice(0,100):filteredHistory.slice(0,8)
 const week=useMemo(()=>focusWeek(sessions,now),[sessions,new Date(now).toDateString()])
 const weeklyMax=Math.max(1,...week.map(day=>day.focusSec))
 const weekFocusSec=week.reduce((total,day)=>total+day.focusSec,0)
 const completedSessions=sessions.filter(session=>session.type==='focus'&&session.status==='completed')
 const averageSessionSec=completedSessions.length?Math.round(completedSessions.reduce((total,session)=>total+session.actualSec,0)/completedSessions.length):0
 const productiveDay=useMemo(()=>{
  const totals=new Map<string,number>()
  for(const session of sessions)if(session.type==='focus')totals.set(new Date(session.endedAt).toLocaleDateString('sv-SE'),(totals.get(new Date(session.endedAt).toLocaleDateString('sv-SE'))??0)+session.actualSec)
  return [...totals.entries()].sort((a,b)=>b[1]-a[1])[0]
 },[sessions])
 const focusCycle=summary?.type==='focus'?((Math.max(1,doneToday)-1)%settings.longEvery)+1:doneToday%settings.longEvery
 const eta=running&&active?.endsAt?`Selesai sekitar ${formatTime(active.endsAt)}`:paused?'Selesai setelah dilanjutkan':!summary?`Perkiraan selesai ${formatTime(now+plannedMs)}`:'Sesi berikutnya kapan saja'

 const chooseMode=(selected:SessionType)=>{
  if(selected===type)return
  if(active){setConfirm({kind:'mode',mode:selected});return}
  setMode(selected)
  if(summary)dismissSummary()
 }
 const toggleNotifications=async()=>{
  if(settings.browserNotifications){setFocusSettings({browserNotifications:false});toast('Notifikasi browser dimatikan.');return}
  const permission=await requestNotifyPermission()
  if(permission==='granted'){setFocusSettings({browserNotifications:true});toast('Notifikasi sesi diaktifkan.')}
  else{setFocusSettings({browserNotifications:false});toast(permission==='unsupported'?'Browser ini tidak mendukung notifikasi.':'Izin notifikasi belum diberikan.')}
 }
 const doConfirm=()=>{
  if(!confirm)return
  if(confirm.kind==='end'){const result=endSession();toast(result?.recorded?`Sesi diakhiri lebih awal. ${fmtSec(result.recorded.actualSec)} tercatat sebagai terputus.`:'Sesi kurang dari 1 menit, jadi tidak dicatat.')}
  if(confirm.kind==='reset'){resetFocus();toast('Timer di-reset. Sesi ini tidak dicatat.')}
  if(confirm.kind==='mode'&&confirm.mode){endSession();setMode(confirm.mode);toast('Sesi sebelumnya diakhiri sebagai sesi terputus.')}
  if(confirm.kind==='done'&&summaryTask){setTask(summaryTask.id,{status:'done'});toast('Tugas ditandai selesai')}
  setConfirm(null)
 }
 const saveSettings=(event:FormEvent)=>{
  event.preventDefault()
  const clamp=(value:number,min:number,max:number)=>Math.min(max,Math.max(min,Math.round(value)||min))
  setFocusSettings({
   focusMin:clamp(draft.focusMin,1,180),shortMin:clamp(draft.shortMin,1,60),longMin:clamp(draft.longMin,1,90),
   goalMin:clamp(draft.goalMin,10,720),longEvery:clamp(draft.longEvery,2,8),
   sound:draft.sound,browserNotifications:draft.browserNotifications,
   autoStartBreaks:draft.autoStartBreaks,autoStartFocus:draft.autoStartFocus,
  })
  setSettingsOpen(false);toast('Pengaturan timer disimpan')
 }
 const numberField=(key:'focusMin'|'shortMin'|'longMin'|'longEvery'|'goalMin',label:string,id:string,min=1,max=180)=>
  <Field key={id} label={label} id={id}><input id={id} type="number" min={min} max={max} className="inp" value={draft[key]} onChange={event=>setDraft({...draft,[key]:Number(event.target.value)})}/></Field>
 const stat=(Icon:typeof Clock3,title:string,value:string,count?:number,suffix='')=>
  <article key={title} data-focus-stat className="card !p-4 transition-transform duration-200 hover:-translate-y-0.5">
   <div className="flex items-center justify-between text-muted"><p className="text-xs font-medium">{title}</p><span className="rounded-lg bg-brand-violet/10 p-2 text-accent"><Icon size={16}/></span></div>
   <p className="mt-2 text-xl font-semibold tabular-nums" {...(count!==undefined?{'data-focus-counter':count,'data-focus-suffix':suffix}:{})}>{value}</p>
   <div className="mt-2 h-1 rounded-full bg-line"><div className="h-full rounded-full bg-accent" style={{width:`${title==='Target Fokus Harian'?Math.min(100,todaySec/goalSec*100):title==='Sesi Selesai'?Math.min(100,doneToday/8*100):title==='Total Fokus Hari Ini'?Math.min(100,todaySec/goalSec*100):Math.min(100,allFocusSec/(goalSec*60)*100)}%`}}/></div>
  </article>

 return <main ref={root} className="mx-auto max-w-6xl space-y-5 pb-6">
  <header data-focus-header className="flex flex-wrap items-end justify-between gap-3">
   <div><p className="mb-1 text-xs font-semibold uppercase tracking-[.16em] text-accent">Ruang kerja</p><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Mode Fokus</h1><p className="mt-1 text-sm text-muted">Satu hal dalam satu waktu.</p></div>
   <div className="flex flex-wrap items-center gap-2 text-sm text-muted"><span>{new Date(now).toLocaleDateString('id-ID',{dateStyle:'full'})}</span><Badge tone={active?'violet':summary?'green':'slate'}>{status}</Badge></div>
  </header>

  {dataError&&<div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-100">
   <div><p className="font-medium">Data cloud belum dapat diperiksa.</p><p className="mt-0.5 text-xs opacity-80">{supabaseErrorMessage(dataError.kind)} Timer tetap berjalan dan tersimpan di perangkat.{dataError.table?` Tabel: ${dataError.table}.`:''}</p></div>
   <Button variant="ghost" className="!px-3 !py-1.5" onClick={()=>void retrySync()}>Coba lagi</Button>
  </div>}
  {!dataError&&(syncStatus==='offline'||syncStatus==='failed')&&<div role="status" className="rounded-xl border border-line bg-elevated/50 px-4 py-2 text-xs text-muted">Status sinkronisasi: {syncStatus==='offline'?'offline — sesi disimpan lokal':'ada perubahan yang menunggu sinkronisasi'}. Timer tetap berjalan.</div>}

  <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Statistik fokus">
   {stat(Clock3,'Total Fokus Hari Ini',fmtDur(Math.round(todaySec/60)),Math.round(todaySec/60),' mnt')}
   {stat(CheckCircle2,'Sesi Selesai',String(doneToday),doneToday,' sesi')}
   {stat(Flame,'Total Durasi Fokus',fmtDur(Math.round(allFocusSec/60)),Math.round(allFocusSec/60),' mnt')}
   {stat(Target,'Target Fokus Harian',fmtDur(settings.goalMin),settings.goalMin,' mnt')}
  </section>

  <section data-focus-panel className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(18rem,.85fr)]">
   <div className={`card relative overflow-hidden !p-4 text-center sm:!p-6 ${running?'ring-1 ring-brand-violet/25':''}`} aria-label="Timer fokus">
    {running&&<div aria-hidden className="pointer-events-none absolute inset-x-1/4 top-0 h-32 rounded-full bg-brand-violet/10 blur-3xl motion-reduce:hidden"/>}
    <div className="relative flex flex-wrap justify-center gap-1.5" role="group" aria-label="Mode sesi">
     {MODES.map(sessionType=><Button key={sessionType} variant={type===sessionType?'primary':'ghost'} aria-pressed={type===sessionType} title={active?'Mengganti mode akan mengakhiri sesi aktif.':''} className="!px-3 !py-2 text-xs" onClick={()=>chooseMode(sessionType)}>{TYPE_LABEL[sessionType]} <span className="ml-1 opacity-70">{minutesFor(sessionType,settings)}m</span></Button>)}
    </div>
    <div className="relative mx-auto mt-5 flex w-fit items-center justify-center">
     <TimerRing fraction={active?left/plannedMs:summary?0:1} running={running}>
      <span role="timer" aria-live="off" className="text-5xl font-semibold tabular-nums tracking-tight sm:text-6xl">{mm}:{ss}</span>
      <span className="mt-1 text-sm font-medium">{summary&&!active?'Selesai':TYPE_LABEL[type]}</span>
      <span className="mt-1 text-xs text-muted">{eta}</span>
     </TimerRing>
    </div>
    <div className="mx-auto mt-4 max-w-sm">
     <div className="flex items-center justify-between text-xs text-muted"><span>Siklus fokus</span><span>{focusCycle} dari {settings.longEvery} sesi · istirahat panjang</span></div>
     <div className="mt-2 flex gap-1.5" aria-label={`Siklus fokus: ${focusCycle} dari ${settings.longEvery} sesi`} role="img">
      {Array.from({length:settings.longEvery},(_,index)=><span key={index} className={`h-1.5 flex-1 rounded-full transition-colors ${index<focusCycle?'bg-accent':'bg-line'}`}/>)}
     </div>
    </div>

    {active?<div className="mt-4 rounded-xl bg-elevated/65 px-3 py-2 text-sm">
     <p>{active.type==='focus'?<>Fokus pada <b>{taskLabel(active.taskId,active.objective)}</b></>:'Waktunya beristirahat.'}</p>
     {active.type==='focus'&&active.projectId&&<p className="mt-1 text-xs text-muted">Proyek: {projects.find(project=>project.id===active.projectId)?.name??'Proyek terhubung'}</p>}
    </div>:summary?<div className="mt-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-3 text-sm">
     <p className="font-semibold">{summary.type==='focus'?`Sesi fokus selesai · ${fmtSec(summary.actualSec)}`:'Istirahat selesai'}</p>
     {summary.type==='focus'&&<p className="mt-1 text-muted">Tugas: {taskLabel(summary.taskId,summary.objective)}{summary.projectId?` · ${projects.find(project=>project.id===summary.projectId)?.name??'Proyek'}`:''}</p>}
     {summaryTask&&summaryTask.status!=='done'&&<button className="mt-1 text-xs text-accent underline" onClick={()=>setConfirm({kind:'done'})}>Tandai tugas ini selesai</button>}
    </div>:<div className="mx-auto mt-4 grid max-w-xl gap-3 text-left sm:grid-cols-2">
     <Field label="Tugas" id="f-task"><select id="f-task" className="inp" value={taskId} onChange={event=>{const id=event.target.value;setTaskId(id);setProjectId(tasks.find(task=>task.id===id)?.projectId??'')}}><option value="">Tanpa tugas</option>{openTasks.map(task=><option key={task.id} value={task.id}>{task.title} · {PRIORITY_LABEL[task.priority]}</option>)}</select></Field>
     <Field label="Proyek" id="f-project"><select id="f-project" className="inp" value={projectId} onChange={event=>setProjectId(event.target.value)}><option value="">Tanpa proyek</option>{projects.map(project=><option key={project.id} value={project.id}>{project.name}{project.status==='archived'?' · Diarsipkan':''}</option>)}</select></Field>
     <Field label="Tujuan fokus (opsional)" id="f-objective"><input id="f-objective" maxLength={80} placeholder="Contoh: Menyelesaikan draf proposal" className="inp" value={objective} onChange={event=>setObjective(event.target.value)}/></Field>
     <div className="flex items-end rounded-xl bg-elevated/55 px-3 py-2 text-xs text-muted">
      {selectedTask?<p><span className="font-medium text-ink">{selectedTask.title}</span><br/>Prioritas {PRIORITY_LABEL[selectedTask.priority]} · estimasi {selectedTask.est} mnt{selectedTask.due?` · tenggat ${selectedTask.due}`:''}</p>
       :selectedProject?<p className="inline-flex items-center gap-2"><FolderKanban size={15}/><span><b className="text-ink">{selectedProject.name}</b><br/>Fokus proyek tanpa tugas</span></p>
       :<p>Pilih tugas/proyek atau mulai tanpa tugas.</p>}
     </div>
    </div>}

    <div className="relative mt-5 flex flex-wrap justify-center gap-2">
     {!active&&!summary&&<Button className="inline-flex min-h-11 items-center gap-2 !px-6" onClick={()=>start()}><Play size={17}/>Mulai Fokus</Button>}
     {running&&<><Button className="inline-flex min-h-11 items-center gap-2 !px-6" onClick={()=>{pauseFocus();if(settings.sound)chime()}}><Pause size={17}/>Jeda</Button><Button variant="ghost" className="inline-flex min-h-11 items-center gap-2" onClick={()=>setConfirm({kind:'reset'})}><RotateCcw size={15}/>Reset</Button><Button variant="ghost" className="inline-flex min-h-11 items-center gap-2" onClick={()=>setConfirm({kind:'end'})}><Square size={14}/>Akhiri sesi</Button></>}
     {paused&&<><Button className="inline-flex min-h-11 items-center gap-2 !px-6" onClick={()=>{resumeFocus();if(settings.sound)chime()}}><Play size={17}/>Lanjutkan</Button><Button variant="ghost" className="inline-flex min-h-11 items-center gap-2" onClick={()=>setConfirm({kind:'reset'})}><RotateCcw size={15}/>Reset</Button><Button variant="ghost" className="inline-flex min-h-11 items-center gap-2" onClick={()=>setConfirm({kind:'end'})}><Square size={14}/>Akhiri sesi</Button></>}
     {!active&&summary&&<><Button className="inline-flex min-h-11 items-center gap-2 !px-5" onClick={()=>start({type:nextType,taskId:nextType==='focus'&&summaryTask?.status!=='done'?summaryTask?.id:undefined,projectId:nextType==='focus'?summary?.projectId:undefined})}><Play size={17}/>Mulai berikutnya · {TYPE_LABEL[nextType]}</Button><Button variant="ghost" className="inline-flex min-h-11" onClick={dismissSummary}>Tutup ringkasan</Button></>}
    </div>
    <div className="relative mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-line pt-3 text-xs text-muted">
     <button type="button" onClick={()=>{const on=!settings.sound;setFocusSettings({sound:on});if(on){unlockAudio();chime()}}} aria-pressed={settings.sound} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 hover:bg-elevated focus-visible:outline focus-visible:outline-2">{settings.sound?<Volume2 size={14}/>:<VolumeX size={14}/>}Suara {settings.sound?'aktif':'mati'}</button>
     <button type="button" onClick={()=>void toggleNotifications()} aria-pressed={settings.browserNotifications} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 hover:bg-elevated focus-visible:outline focus-visible:outline-2">{settings.browserNotifications?<Bell size={14}/>:<BellOff size={14}/>}Notifikasi {settings.browserNotifications?'aktif':'mati'}</button>
     <button type="button" onClick={()=>{setDraft(settings);setSettingsOpen(true)}} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 hover:bg-elevated focus-visible:outline focus-visible:outline-2"><Settings2 size={14}/>Pengaturan</button>
     <span><kbd className="rounded border border-strong px-1">Spasi</kbd> mulai/jeda · <kbd className="rounded border border-strong px-1">R</kbd> reset</span>
    </div>
   </div>

   <aside className="card space-y-4 !p-4 sm:!p-5">
    <div><p className="text-xs font-semibold uppercase tracking-wide text-accent">Sesi berikutnya</p><h2 className="mt-1 text-lg font-semibold">{summary?TYPE_LABEL[nextType]:active?TYPE_LABEL[active.type]:'Siapkan fokusmu'}</h2><p className="mt-1 text-sm text-muted">{summary?'Lanjutkan alur Pomodoro sesuai siklusmu.':active?'Timer tersimpan otomatis di perangkat ini.':'Pilih tugas dan proyek sebelum memulai, atau mulai tanpa keduanya.'}</p></div>
    <div className="grid grid-cols-2 gap-2">
     <div className="rounded-xl bg-elevated/65 p-3"><p className="text-xs text-muted">Sesi selesai hari ini</p><p className="mt-1 font-semibold">{doneToday}</p></div>
     <div className="rounded-xl bg-elevated/65 p-3"><p className="text-xs text-muted">Streak fokus</p><p className="mt-1 font-semibold">{streak?`${streak} hari`:'Belum ada'}</p></div>
    </div>
    <div className="rounded-xl border border-line p-3">
     <div className="flex items-center justify-between gap-2"><span className="text-sm font-medium">Target harian</span><span className="text-xs text-muted">{Math.min(100,Math.round(todaySec/goalSec*100))}%</span></div>
     <div className="mt-2 h-2 rounded-full bg-line" role="progressbar" aria-valuenow={Math.min(100,Math.round(todaySec/goalSec*100))} aria-valuemin={0} aria-valuemax={100} aria-label="Progres target fokus harian"><div className="h-full rounded-full bg-accent transition-[width] duration-500 motion-reduce:transition-none" style={{width:`${Math.min(100,todaySec/goalSec*100)}%`}}/></div>
     <p className="mt-2 text-xs text-muted">{todaySec>=goalSec?'Target tercapai':`${fmtDur(Math.max(0,settings.goalMin-Math.round(todaySec/60)))} lagi untuk mencapai target`}</p>
    </div>
    <div className="rounded-xl bg-brand-violet/5 p-3">
     <p className="flex items-center gap-2 text-sm font-medium"><CalendarClock size={16} className="text-accent"/>Rencana hari ini</p>
     {todayBlocks.length===0?<div className="mt-3"><p className="text-xs text-muted">Belum ada blok fokus terjadwal.</p><Link to="/jadwal" className="mt-2 inline-block text-xs font-medium text-accent underline">Buka Jadwal</Link></div>
      :<ul className="mt-2 space-y-1.5">{todayBlocks.slice(0,4).map(block=>{const task=tasks.find(item=>item.id===block.taskId);return <li key={block.id} className="flex items-center gap-2 rounded-lg bg-surface px-2 py-2 text-xs"><div className="min-w-0 flex-1"><p className={`truncate font-medium ${block.done?'line-through opacity-60':''}`}>{block.title}</p><p className="text-muted">{block.start}–{block.end}{task?` · ${task.title}`:''}</p></div>{!block.done&&<Button variant="ghost" disabled={!!active} className="!px-2 !py-1 text-xs" onClick={()=>start({type:'focus',taskId:block.taskId,projectId:block.projectId??task?.projectId,objective:block.taskId?undefined:block.title})}>Fokus</Button>}</li>})}</ul>}
    </div>
   </aside>
  </section>

  <section data-focus-panel className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(18rem,.75fr)]">
   <div className="card !p-4 sm:!p-5">
    <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-xs font-semibold uppercase tracking-wide text-accent">Analitik</p><h2 className="mt-1 text-lg font-semibold">Ritme fokus mingguan</h2></div><p className="text-xs text-muted">Dihitung dari sesi tersimpan</p></div>
    <div className="mt-5 grid h-36 grid-cols-7 items-end gap-2" aria-label="Grafik durasi fokus tujuh hari terakhir" role="img">
     {week.map(day=><div key={day.date} className="flex h-full flex-col items-center justify-end gap-2">
      <div className="flex h-full w-full items-end rounded-t-lg bg-elevated/55"><div className="w-full rounded-t-lg bg-accent/80 transition-[height] duration-500 motion-reduce:transition-none" style={{height:`${day.focusSec?Math.max(8,day.focusSec/weeklyMax*100):2}%`}} title={`${day.label}: ${fmtDur(Math.round(day.focusSec/60))}`}/></div>
      <span className="text-[11px] text-muted">{day.label}</span>
     </div>)}
    </div>
    <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
     <div><p className="text-xs text-muted">Minggu ini</p><p className="mt-1 text-sm font-semibold">{fmtDur(Math.round(weekFocusSec/60))}</p></div>
     <div><p className="text-xs text-muted">Rata-rata sesi</p><p className="mt-1 text-sm font-semibold">{averageSessionSec?fmtSec(averageSessionSec):'–'}</p></div>
     <div><p className="text-xs text-muted">Hari terproduktif</p><p className="mt-1 truncate text-sm font-semibold">{productiveDay?new Intl.DateTimeFormat('id-ID',{weekday:'short'}).format(new Date(`${productiveDay[0]}T12:00:00`)):'–'}</p></div>
    </div>
   </div>
   <section data-focus-panel className="card !p-4 sm:!p-5">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-semibold uppercase tracking-wide text-accent">Riwayat</p><h2 className="mt-1 text-lg font-semibold">Sesi fokus</h2></div>
     <label className="sr-only" htmlFor="focus-history-filter">Filter riwayat sesi</label><select id="focus-history-filter" className="inp !w-auto !py-1.5 text-xs" value={historyRange} onChange={event=>{setHistoryRange(event.target.value as FocusHistoryRange);setShowAll(false)}}>{RANGES.map(range=><option key={range.id} value={range.id}>{range.label}</option>)}</select>
    </div>
    {filteredHistory.length===0?<div className="mt-4"><EmptyState title="Belum ada riwayat di periode ini" text="Sesi yang diselesaikan atau diakhiri akan muncul di sini."/></div>
     :<ul className="mt-3 max-h-[28rem] space-y-1 overflow-y-auto">{visibleHistory.map(session=>{
      const linkedProject=session.projectId?projects.find(project=>project.id===session.projectId):undefined
      return <li key={session.id} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-elevated/70">
       <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${session.type==='focus'?'bg-brand-violet/10 text-accent':'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'}`}>{session.type==='focus'?<Target size={16}/>:<Coffee size={16}/>}</span>
       <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{session.type==='focus'?taskLabel(session.taskId,session.objective):TYPE_LABEL[session.type]}</p><p className="truncate text-xs text-muted">{formatDate(session.startedAt)} · {formatTime(session.startedAt)}–{formatTime(session.endedAt)} · {fmtSec(session.actualSec)}{linkedProject?` · ${linkedProject.name}`:''}</p></div>
       <Badge tone={session.status==='completed'?'green':'amber'}>{session.status==='completed'?'Selesai':'Terputus'}</Badge>
      </li>
     })}</ul>}
    {filteredHistory.length>8&&<button className="mt-2 w-full rounded-lg py-2 text-xs font-medium text-accent hover:bg-elevated" onClick={()=>setShowAll(!showAll)}>{showAll?'Tampilkan lebih sedikit':'Tampilkan semua sesi'}</button>}
   </section>
  </section>

  <Modal open={!!confirm} onClose={()=>setConfirm(null)} title={confirm?.kind==='end'?'Akhiri sesi?':confirm?.kind==='reset'?'Reset timer?':confirm?.kind==='mode'?'Ganti mode?':'Tandai tugas selesai?'}>
   {confirm&&<form onSubmit={event=>{event.preventDefault();doConfirm()}} className="space-y-4">
    <p className="text-sm text-muted">{confirm.kind==='end'?'Waktu yang sudah berjalan dicatat sebagai sesi terputus (minimal 1 menit) dan tidak dihitung sebagai sesi penuh.':confirm.kind==='reset'?'Timer kembali ke durasi awal dan sesi ini tidak dicatat.':confirm.kind==='mode'?'Sesi aktif akan diakhiri sebagai sesi terputus sebelum mode diganti.':`“${summaryTask?.title}” akan ditandai selesai.`}</p>
    <div className="flex gap-2"><Button autoFocus>Ya, lanjutkan</Button><Button type="button" variant="ghost" onClick={()=>setConfirm(null)}>Batal</Button></div>
   </form>}
  </Modal>
  <Modal open={settingsOpen} onClose={()=>setSettingsOpen(false)} title="Pengaturan fokus">
   <form onSubmit={saveSettings} className="space-y-5">
    <div><h3 className="mb-3 text-sm font-semibold">Durasi & target</h3><div className="grid grid-cols-2 gap-3">{numberField('focusMin','Fokus (menit)','s-focus',1,180)}{numberField('shortMin','Istirahat singkat','s-short',1,60)}{numberField('longMin','Istirahat panjang','s-long',1,90)}{numberField('longEvery','Istirahat panjang setiap sesi','s-every',2,8)}{numberField('goalMin','Target harian (menit)','s-goal',10,720)}</div></div>
    <div><h3 className="mb-2 text-sm font-semibold">Perilaku</h3><div className="space-y-2">
     {([['autoStartBreaks','Mulai istirahat otomatis setelah fokus'],['autoStartFocus','Mulai fokus otomatis setelah istirahat'],['sound','Bunyikan saat sesi selesai'],['browserNotifications','Tampilkan notifikasi browser']] as const).map(([key,label])=><label key={key} className="flex min-h-10 items-center justify-between gap-3 rounded-lg px-2 text-sm hover:bg-elevated"><span>{label}</span><input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={draft[key]} onChange={async event=>{const checked=event.target.checked;if(key==='browserNotifications'&&checked){const permission=await requestNotifyPermission();if(permission!=='granted'){toast(permission==='unsupported'?'Browser ini tidak mendukung notifikasi.':'Izin notifikasi belum diberikan.');return}}if(key==='sound'&&checked)unlockAudio();setDraft({...draft,[key]:checked})}}/></label>)}
    </div><p className="mt-2 text-xs text-muted">Notifikasi browser meminta izin hanya saat kamu mengaktifkannya dari kontrol notifikasi.</p></div>
    <div className="flex gap-2 border-t border-line pt-3"><Button>Simpan pengaturan</Button><Button type="button" variant="ghost" onClick={()=>setSettingsOpen(false)}>Batal</Button></div>
   </form>
  </Modal>
 </main>
}
