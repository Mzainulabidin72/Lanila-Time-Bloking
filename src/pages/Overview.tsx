import {useEffect,useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {addDays,format,parseISO} from 'date-fns'
import {id as localeId} from 'date-fns/locale'
import {CalendarClock,CheckCircle2,ChevronLeft,ChevronRight,Clock3,Timer,Plus,CheckSquare,TimerReset,TrendingUp} from 'lucide-react'
import {useStore} from '../stores/useStore'
import {useAuth} from '../lib/auth'
import {duration,todayStr,toMin} from '../lib/time'
import {todayFocusSec,fmtSec} from '../lib/focusTimer'
import {Badge,Button,EmptyState,Skeleton} from '../components/ui'
import {catColor} from '../lib/categories'

const priorityOrder={high:0,mid:1,low:2}
const shift=(date:string,amount:number)=>format(addDays(parseISO(date),amount),'yyyy-MM-dd')

export default function Overview(){
 const {blocks,tasks,focus,setTask}=useStore()
 const {user,dataReady}=useAuth()
 const [selectedDate,setSelectedDate]=useState(todayStr())
 const [now,setNow]=useState(Date.now())
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(timer)},[])

 const d=new Date(now)
 const today=todayStr()
 const dayBlocks=useMemo(()=>blocks.filter(b=>b.date===selectedDate).sort((a,b)=>a.start.localeCompare(b.start)),[blocks,selectedDate])
 const planned=dayBlocks.reduce((sum,b)=>sum+duration(b),0)
 const doneMinutes=dayBlocks.filter(b=>b.done).reduce((sum,b)=>sum+duration(b),0)
 const progress=planned?Math.round(doneMinutes/planned*100):0
 const nowMinutes=d.getHours()*60+d.getMinutes()
 const remainingTasks=tasks.filter(t=>t.status!=='done')
 const focusToday=Math.round(todayFocusSec(focus.sessions,now)/60)
 const next=blocks.filter(b=>!b.done&&new Date(`${b.date}T${b.start}`).getTime()>now).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))[0]

 const priorityTasks=remainingTasks.sort((a,b)=>priorityOrder[a.priority]-priorityOrder[b.priority]||(a.due??'9999').localeCompare(b.due??'9999')).slice(0,4)
 const h=d.getHours()
 const greeting=h<11?'Selamat pagi':h<15?'Selamat siang':h<18?'Selamat sore':'Selamat malam'
 const name=(user?.user_metadata?.full_name as string|undefined)?.trim().split(/\s+/)[0]

 const weekKeys=Array.from({length:7},(_,i)=>shift(today,-6+i))
 const weekRows=weekKeys.map(date=>{const bs=blocks.filter(b=>b.date===date);return {date,planned:bs.reduce((s,b)=>s+duration(b),0),done:bs.filter(b=>b.done).reduce((s,b)=>s+duration(b),0)}})
 const best=weekRows.reduce((a,b)=>(b.done>a.done?b:a),weekRows[0])
 const weekCompletion=weekRows.reduce((s,r)=>s+r.done,0)/Math.max(1,weekRows.reduce((s,r)=>s+r.planned,0))*100
 const avgDaily=weekRows.reduce((s,r)=>s+r.planned,0)/7/60
 const completedTasks=tasks.filter(t=>t.status==='done').length

 const stats=[
  {label:'Jam Terencana',value:`${(planned/60).toFixed(1)} jam`,detail:`${dayBlocks.length} blok hari ini`,icon:CalendarClock,tone:'violet'},
  {label:'Blok Selesai',value:`${dayBlocks.filter(b=>b.done).length} / ${dayBlocks.length}`,detail:planned?`${progress}% dari waktu terencana`:'Belum ada blok',icon:CheckCircle2,tone:'green'},
  {label:'Tugas Tersisa',value:String(remainingTasks.length),detail:remainingTasks.length?'Tugas belum selesai':'Semua tugas selesai',icon:CheckSquare,tone:'amber'},
  {label:'Fokus Hari Ini',value:`${focusToday} mnt`,detail:'Durasi fokus tercatat',icon:Timer,tone:'blue'},
  {label:'Sesi Berikutnya',value:next?.start??'—',detail:next?next.title:'Belum ada jadwal',icon:TimerReset,tone:'slate'},
 ] as const

 let timelineContent=<div className="space-y-3"><Skeleton className="h-16 w-full"/><Skeleton className="h-16 w-full"/><Skeleton className="h-16 w-full"/></div>
 if(dataReady&&dayBlocks.length===0){
  timelineContent=<EmptyState title="Belum ada jadwal pada tanggal ini." text="Tambahkan blok pertama dan mulai atur hari dengan lebih jelas." action={<Link to="/jadwal" className="btn inline-flex items-center gap-2"><Plus size={15}/>Buat Jadwal Pertama</Link>}/>
 }
 if(dataReady&&dayBlocks.length>0){
  timelineContent=<div className="relative pl-14">{dayBlocks.map((block,index)=>{
   const start=toMin(block.start),end=toMin(block.end)
   const isPast=selectedDate<today||(selectedDate===today&&end<=nowMinutes)
   const isNow=selectedDate===today&&start<=nowMinutes&&nowMinutes<end
   return (<div key={block.id} className="relative pb-3">
    {index<dayBlocks.length-1&&<span className="absolute bottom-0 left-[-37px] top-10 w-px bg-line"/>}
    <time className="absolute left-[-56px] top-3 w-10 text-right text-xs font-medium text-muted">{block.start}</time>
    <span className={`absolute left-[-43px] top-4 h-3 w-3 rounded-full border-2 border-surface ${isNow?'bg-accent shadow-[0_0_0_3px_var(--elevated)]':isPast?'bg-muted/50':'bg-brand-violet'}`}/>
    <Link to="/jadwal" className={`group block rounded-xl border px-3.5 py-3 transition-all hover:-translate-y-px hover:shadow-sm ${isPast?'opacity-65':isNow?'border-accent/50 bg-accent/5':'border-line bg-elevated/35'}`} style={{borderLeftColor:catColor(block.category),borderLeftWidth:3}}>
     <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className={`truncate text-sm font-semibold ${block.done?'line-through':''}`}>{block.title}</p><p className="mt-1 text-xs text-muted">{block.start}–{block.end} · {duration(block)} mnt</p></div>{block.done?<Badge tone="green">Selesai</Badge>:isNow?<Badge tone="violet">Berlangsung</Badge>:<Badge>{block.category}</Badge>}</div>
    </Link>
   </div>)}
  )}</div>
 }

 return <div className="mx-auto max-w-[1500px] space-y-5">
  <header className="flex flex-wrap items-end justify-between gap-4">
   <div><p className="mb-1 text-sm font-medium text-accent">{greeting}{name?`, ${name}`:''}</p><h1 className="text-2xl font-bold tracking-tight md:text-[28px]">{format(d,'EEEE, d MMMM yyyy',{locale:localeId})}</h1><p className="mt-1 text-sm text-muted">Kelola energi dan waktu, satu prioritas dalam satu waktu.</p></div>
   <div className="flex gap-2"><Link className="btn inline-flex items-center gap-2" to="/jadwal"><CalendarClock size={16}/>Rencanakan Hariku</Link><Link className="btn inline-flex items-center gap-2 !bg-brand" to="/fokus"><Timer size={16}/>Mulai Fokus</Link></div>
  </header>

  <section className="grid grid-cols-2 gap-3 xl:grid-cols-5" aria-label="Ringkasan produktivitas">
   {stats.map((stat,i)=>{const Icon=stat.icon;return <article key={stat.label} className={`card min-h-[118px] !p-4 transition-transform hover:-translate-y-0.5 ${i===4?'col-span-2 xl:col-span-1':''}`}>
    <div className="flex items-start justify-between gap-2"><p className="text-xs font-medium text-muted">{stat.label}</p><span className={`flex h-8 w-8 items-center justify-center rounded-xl ${stat.tone==='green'?'bg-emerald-500/10 text-emerald-600':stat.tone==='amber'?'bg-amber-500/10 text-amber-600':stat.tone==='blue'?'bg-blue-500/10 text-blue-600':'bg-brand-violet/10 text-accent'}`}><Icon size={16}/></span></div>
    {!dataReady?<><Skeleton className="mt-3 h-6 w-20"/><Skeleton className="mt-2 h-3 w-24"/></>:<><p className="mt-2 text-[22px] font-bold leading-none">{stat.value}</p><p className="mt-2 truncate text-xs text-muted">{stat.detail}</p></>}
   </article>})}
  </section>

  <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,.75fr)]">
   <section className="card min-w-0">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">Linimasa harian</h2><p className="text-xs text-muted">{format(parseISO(selectedDate),'d MMMM yyyy',{locale:localeId})}</p></div>
     <div className="flex items-center gap-1"><button className="icon-btn" aria-label="Tanggal sebelumnya" onClick={()=>setSelectedDate(shift(selectedDate,-1))}><ChevronLeft size={16}/></button><Button variant="ghost" onClick={()=>setSelectedDate(today)}>Hari ini</Button><button className="icon-btn" aria-label="Tanggal berikutnya" onClick={()=>setSelectedDate(shift(selectedDate,1))}><ChevronRight size={16}/></button><Link to="/jadwal" className="btn ml-1 inline-flex items-center gap-1"><Plus size={15}/>Tambah</Link></div></div>
    {timelineContent}
   </section>

   <aside className="space-y-5">
    <section className="card">
     <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Progres harian</h2><span className="text-lg font-bold text-accent">{progress}%</span></div>
     <div className="h-2.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-gradient-to-r from-brand-violet to-blue-500 transition-[width] duration-500" style={{width:`${planned?progress:0}%`}}/></div>
     <div className="mt-3 grid grid-cols-2 gap-2 text-xs"><div className="rounded-lg bg-elevated px-3 py-2"><span className="block text-muted">Selesai</span><b>{doneMinutes} mnt</b></div><div className="rounded-lg bg-elevated px-3 py-2"><span className="block text-muted">Terencana</span><b>{planned} mnt</b></div></div>
    </section>
    <section className="card">
     <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Tugas prioritas</h2><Link to="/tugas" className="text-xs font-medium text-accent">Lihat semua</Link></div>
     {priorityTasks.length===0?<EmptyState title="Belum ada tugas." text="Tambahkan tugas agar prioritasmu terlihat." action={<Link to="/tugas" className="btn">Tambah Tugas</Link>}/>:<ul className="space-y-2">{priorityTasks.map(task=><li key={task.id} className="flex items-center gap-2 rounded-lg border border-line px-2.5 py-2"><button type="button" aria-label={`Tandai ${task.title} selesai`} onClick={()=>setTask(task.id,{status:'done'})} className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-strong text-transparent hover:border-accent hover:text-accent"><CheckCircle2 size={13}/></button><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{task.title}</p><p className="text-xs text-muted">{task.due?`Tenggat ${task.due}`:'Tanpa tenggat'} · {task.est} mnt</p></div><Badge tone={task.priority==='high'?'red':task.priority==='mid'?'amber':'slate'}>{task.priority==='high'?'Tinggi':task.priority==='mid'?'Sedang':'Rendah'}</Badge></li>)}</ul>}
    </section>
    <section className="card">
     <h2 className="mb-3 font-semibold">Aktivitas berikutnya</h2>
     {next?<div className="flex items-center gap-3"><div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-brand-violet/10 text-accent"><Clock3 size={16}/><span className="mt-0.5 text-[10px] font-bold">{next.start}</span></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{next.title}</p><p className="text-xs text-muted">{next.category} · {duration(next)} mnt</p></div></div>:<p className="text-sm text-muted">Tidak ada aktivitas mendatang.</p>}
    </section>
   </aside>
  </div>

  <section className="card">
   <div className="mb-4 flex items-center justify-between"><div><h2 className="font-semibold">Insight produktivitas</h2><p className="text-xs text-muted">Ringkasan 7 hari terakhir dari data aplikasi</p></div><TrendingUp size={18} className="text-accent"/></div>
   {weekRows.every(r=>r.planned===0&&r.done===0&&focus.sessions.every(s=>weekKeys.indexOf(format(s.endedAt?new Date(s.endedAt):new Date(),'yyyy-MM-dd'))<0))?<EmptyState title="Insight belum tersedia." text="Tambahkan jadwal atau selesaikan sesi fokus untuk melihat tren mingguan."/>:
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[
     ['Hari paling produktif',best.done?format(parseISO(best.date),'EEEE',{locale:localeId}):'—','Durasi terjadwal paling selesai'],
     ['Total fokus',fmtSec(focus.sessions.filter(s=>weekKeys.includes(format(new Date(s.endedAt),'yyyy-MM-dd'))).reduce((s,x)=>s+x.actualSec,0)),'Minggu ini'],
     ['Tingkat selesai mingguan',`${Math.round(weekCompletion)}%`,'Blok selesai / terencana'],
     ['Rata-rata terencana',`${avgDaily.toFixed(1)} jam/hari`,`${completedTasks} tugas selesai`],
    ].map(([label,value,detail])=><article key={label} className="rounded-xl border border-line bg-elevated/25 p-3"><p className="text-xs text-muted">{label}</p><p className="mt-1 text-xl font-bold">{value}</p><p className="mt-1 text-xs text-muted">{detail}</p></article>)}</div>}
  </section>
 </div>
}
