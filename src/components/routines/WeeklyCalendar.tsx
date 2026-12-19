import {useMemo,useState} from 'react'
import {CalendarDays,ChevronLeft,ChevronRight} from 'lucide-react'
import {addDays,format,parseISO} from 'date-fns'
import {id as idl} from 'date-fns/locale'
import {catColor} from '../../lib/categories'
import {Block,weekDates,todayStr,toMin,fmt} from '../../lib/time'
import {Routine,routineDatesForWeek} from '../../lib/routines'
import {layoutColumns,HOUR_PX} from '../../lib/schedule'
import {Button} from '../ui'

const shift=(date:string,days:number)=>format(addDays(parseISO(date),days),'yyyy-MM-dd')
export default function WeeklyCalendar({routines,onSelect}:{routines:Routine[];onSelect:(routine:Routine)=>void}){
 const [anchor,setAnchor]=useState(todayStr)
 const days=weekDates(anchor),today=todayStr()
 const entries=useMemo(()=>routines.flatMap(r=>routineDatesForWeek(r,anchor).flatMap(date=>r.blocks.map(block=>({
  routine:r,date,block:{id:`${r.id}-${date}-${block.id}`,title:block.title,date,start:block.start,end:block.end,category:block.category,done:false} as Block
 })))),[routines,anchor])
 const startMin=entries.length?Math.min(6*60,Math.floor(Math.min(...entries.map(item=>toMin(item.block.start)))/60)*60):6*60
 const endMin=entries.length?Math.max(22*60,Math.ceil(Math.max(...entries.map(item=>toMin(item.block.end)))/60)*60):22*60
 const hours=Array.from({length:Math.ceil((endMin-startMin)/60)},(_,i)=>Math.floor(startMin/60)+i)
 const label=`${format(parseISO(days[0]),'d MMM',{locale:idl})} – ${format(parseISO(days[6]),'d MMM yyyy',{locale:idl})}`
 return <section data-routine-calendar className="card !p-0" aria-label="Kalender rutinitas mingguan">
  <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
   <div><h2 className="flex items-center gap-2 font-semibold"><CalendarDays size={17} className="text-accent"/>Jadwal Mingguan</h2><p className="mt-0.5 text-xs text-muted">Rutinitas aktif berdasarkan hari dan waktu</p></div>
   <div className="flex items-center gap-2"><p className="min-w-36 text-center text-xs font-medium capitalize" aria-live="polite">{label}</p><Button variant="ghost" className="!p-2" aria-label="Minggu sebelumnya" onClick={()=>setAnchor(shift(anchor,-7))}><ChevronLeft size={16}/></Button><Button variant="ghost" className="!p-2" aria-label="Minggu berikutnya" onClick={()=>setAnchor(shift(anchor,7))}><ChevronRight size={16}/></Button></div>
  </header>
  {entries.length===0?<div className="px-4 py-8 text-center text-sm text-muted">Belum ada rutinitas aktif yang dijadwalkan pada minggu ini.</div>
  :<div className="overflow-x-auto overscroll-x-contain" tabIndex={0} aria-label="Kalender rutinitas, geser untuk melihat seluruh hari"><div className="min-w-[960px]">
   <div className="sticky top-0 z-10 grid border-b border-line bg-surface/95 backdrop-blur" style={{gridTemplateColumns:'56px repeat(7,minmax(0,1fr))'}}>
    <div className="border-r border-line"/>
    {days.map(date=>{const current=date===today;return <div key={date} className={`border-l border-line px-1 py-2 text-center ${current?'bg-brand-violet/5':''}`} aria-current={current?'date':undefined}>
     <p className={`text-[11px] font-medium ${current?'text-accent':'text-muted'}`}>{format(parseISO(date),'EEE',{locale:idl})}</p><p className={`mx-auto mt-1 flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${current?'bg-brand-violet text-white':'text-ink'}`}>{format(parseISO(date),'d')}</p>
    </div>})}
   </div>
   <div className="relative grid" style={{gridTemplateColumns:'56px repeat(7,minmax(0,1fr))',height:(endMin-startMin)/60*HOUR_PX}}>
    <div className="relative border-r border-line bg-surface">{hours.map((hour,i)=><span key={hour} className="absolute right-2 -translate-y-1/2 text-[10px] text-muted" style={{top:i*HOUR_PX}}>{String(hour).padStart(2,'0')}:00</span>)}</div>
    {days.map(date=>{const day=entries.filter(item=>item.date===date),blocks=day.map(item=>item.block),columns=layoutColumns(blocks)
     return <div key={date} className={`relative border-l border-line ${date===today?'bg-brand-violet/[0.025]':''}`}>
      {hours.map((hour,i)=><div key={hour} className="pointer-events-none absolute inset-x-0 border-t border-line" style={{top:i*HOUR_PX}}/>)}
      {day.map(({routine,block},i)=>{const entry=blocks[i],layout=columns.get(entry.id);if(!layout)return null
       const color=routine.color??'#7445FF',categoryColor=catColor(block.category),top=(toMin(block.start)-startMin)/60*HOUR_PX,height=Math.max((toMin(block.end)-toMin(block.start))/60*HOUR_PX-3,24)
       return <button key={entry.id} type="button" onClick={()=>onSelect(routine)} aria-label={`${routine.name}: ${block.title}, ${block.start}–${block.end}`}
        className="absolute z-[1] overflow-hidden rounded-lg border-l-[3px] px-1.5 py-1 text-left text-[10px] leading-tight text-ink transition-[filter,box-shadow] hover:z-[2] hover:brightness-95 hover:shadow-md focus-visible:z-[2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        style={{top:top+1,height,left:`calc(${layout.col*100/layout.cols}% + 2px)`,width:`calc(${100/layout.cols}% - 4px)`,borderLeftColor:color,backgroundColor:`${categoryColor}22`}}>
        <span className="block truncate font-semibold">{block.title}</span><span className="block truncate text-muted">{routine.name} · {block.start}–{block.end}</span>
       </button>
      })}
     </div>})}
   </div>
  </div></div>}
  <footer className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-4 py-2 text-[11px] text-muted"><span>{entries.length} aktivitas berulang minggu ini</span><span>Waktu lokal · {fmt(startMin)}–{fmt(endMin)}</span></footer>
 </section>
}
