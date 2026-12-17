import type {Block} from './time'
import {duration} from './time'
import type {Task} from '../stores/useStore'
import type {FocusSession} from './focusTimer'
export interface Project{id:string;name:string;description?:string;color:string;status:'active'|'archived';startDate?:string;deadline?:string;priority?:ProjectPriority;icon?:ProjectIcon;createdAt?:number;updatedAt?:number}
export type ProjectPriority=Task['priority']
export type ProjectIcon='folder'|'briefcase'|'book'|'rocket'|'target'|'heart'
export const PROJECT_COLORS=['#7445FF','#3985FF','#10B981','#F59E0B','#F0566B','#06B6D4','#EC4899','#64748B']
/** A block belongs to its own project, otherwise to the project of its linked task. */
export const blockProjectId=(b:Block,tasks:Task[])=>b.projectId??tasks.find(t=>t.id===b.taskId)?.projectId
export function projectStats(p:Project,tasks:Task[],blocks:Block[],sessions:FocusSession[]){
 const pt=tasks.filter(t=>t.projectId===p.id),ids=new Set(pt.map(t=>t.id)),done=pt.filter(t=>t.status==='done').length
 return {tasks:pt,total:pt.length,done,pct:pt.length?Math.round(done/pt.length*100):null as number|null,
  scheduledMin:blocks.filter(b=>blockProjectId(b,tasks)===p.id).reduce((a,b)=>a+duration(b),0),
  focusSec:sessions.filter(s=>s.type==='focus'&&!!s.taskId&&ids.has(s.taskId)).reduce((a,s)=>a+s.actualSec,0)}}
export type ProjectState='active'|'done'|'late'|'archived'
/** archived > done (all tasks done, >=1 task) > late (deadline passed) > active */
export const projectState=(p:Project,st:{total:number;done:number},today:string):ProjectState=>p.status==='archived'?'archived':st.total>0&&st.done===st.total?'done':p.deadline&&p.deadline<today?'late':'active'
export const STATE_LABEL:Record<ProjectState,string>={active:'Aktif',done:'Selesai',late:'Terlambat',archived:'Diarsipkan'}
export type ProjectFilter='all'|'active'|'done'|'archived'
export const projectMatchesFilter=(state:ProjectState,filter:ProjectFilter)=>filter==='all'||(filter==='active'&&(state==='active'||state==='late'))||state===filter
export type ProjectSort='newest'|'oldest'|'progress'|'deadline'
export function sortProjects(projects:Project[],tasks:Task[],sort:ProjectSort){
 const taskStats=new Map(projects.map(project=>{const related=tasks.filter(task=>task.projectId===project.id);return [project.id,related.length?related.filter(task=>task.status==='done').length/related.length:-1] as const}))
 return [...projects].sort((a,b)=>{
  if(sort==='newest')return (b.createdAt??0)-(a.createdAt??0)||a.name.localeCompare(b.name,'id')
  if(sort==='oldest')return (a.createdAt??0)-(b.createdAt??0)||a.name.localeCompare(b.name,'id')
  if(sort==='progress')return taskStats.get(b.id)!-taskStats.get(a.id)!||a.name.localeCompare(b.name,'id')
  return (a.deadline??'9999-12-31').localeCompare(b.deadline??'9999-12-31')||a.name.localeCompare(b.name,'id')
 })
}
export function projectProgress(projects:Project[],tasks:Task[]){
 const ids=new Set(projects.map(project=>project.id)),related=tasks.filter(task=>task.projectId&&ids.has(task.projectId))
 return related.length?Math.round(related.filter(t=>t.status==='done').length/related.length*100):0
}
