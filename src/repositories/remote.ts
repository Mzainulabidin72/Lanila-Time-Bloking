import {supabase} from '../lib/supabase'
import type {Block} from '../lib/time'
import type {Task} from '../stores/useStore'
import {blockToRow,rowToBlock,taskToRow,rowToTask,sessionToRow,rowToSession,projectToRow,rowToProject,routineToRow,rowToRoutine} from './mappers'
import type {FocusSession} from '../lib/focusTimer'
import type {Backup} from '../lib/localBackup'
import type {Project} from '../lib/projects'
import type {Routine} from '../lib/routines'
import {syncStatus} from '../lib/syncStatus'
import {get,set} from 'idb-keyval'
import {logSupabaseError,SupabaseDataError,supabaseErrorMessage} from '../lib/supabaseErrors'
type QueueItem = {id:string; table:string; action:'upsert'|'delete'; row?:object}
export type MutationResult='synced'|'queued'|'local'
const QUEUE_KEY='lanila-tb-sync-queue'
const enqueue=async(item:QueueItem)=>{const q=(await get(QUEUE_KEY) as QueueItem[]|undefined)??[];await set(QUEUE_KEY,[...q.filter(x=>x.id!==item.id||x.table!==item.table),item]);syncStatus.set(navigator.onLine?'pending':'offline','Perubahan tersimpan lokal menunggu sinkronisasi.')}
const flush=async()=>{
 if(!navigator.onLine||!supabase)return
 const q=(await get(QUEUE_KEY) as QueueItem[]|undefined)??[]
 if(!q.length)return
 syncStatus.set('syncing','Mengirim perubahan tersimpan...')
 const remaining:QueueItem[]=[]
 for(const item of q){
  const request=item.action==='delete'?supabase.from(item.table).delete().eq('id',item.id):supabase.from(item.table).upsert(item.row??{})
  const {error}=await request
  if(error){logSupabaseError(`retry ${item.action} ${item.table}`,error);remaining.push(item)}
 }
 await set(QUEUE_KEY,remaining)
 if(remaining.length){syncStatus.set('failed',`Sinkronisasi tertunda: ${remaining.length} perubahan gagal dikirim.`);return}
 syncStatus.set('connected','Perubahan berhasil disimpan di cloud.')
}
if(typeof window!== 'undefined'){window.addEventListener('online',()=>void flush());window.addEventListener('offline',()=>syncStatus.set('offline','Koneksi internet terputus. Perubahan tetap tersimpan.'))}
const mutate=async(item:QueueItem)=>{
 if(!supabase)return 'local' as const
 if(!navigator.onLine){await enqueue(item);return 'queued' as const}
 syncStatus.set('syncing','Mengirim perubahan...')
 const request=item.action==='delete'?supabase.from(item.table).delete().eq('id',item.id):supabase.from(item.table).upsert(item.row??{})
 const {error}=await request
 if(error){logSupabaseError(`${item.action} ${item.table}`,error);await enqueue(item);syncStatus.set('failed',supabaseErrorMessage(new SupabaseDataError(error,item.table).kind));return 'queued' as const}
 syncStatus.set('connected','Perubahan berhasil disimpan di cloud.')
 return 'synced' as const
}
// user_id comes from DB default auth.uid() and is enforced by RLS; the client never sends it.
export const remote={
 retry:flush,
 async fetchAll(){
  if(!supabase)return null
  syncStatus.set('syncing','Memeriksa sinkronisasi dengan server...')
  const [b,t,s,pj,rt]=await Promise.all([supabase.from('tb_time_blocks').select('*').order('block_date').order('start_time'),supabase.from('tb_tasks').select('*').order('created_at'),supabase.from('tb_focus_sessions').select('id,session_type,status,task_id,project_id,objective,planned_seconds,actual_seconds,started_at,ended_at,minutes').order('ended_at'),supabase.from('tb_projects').select('*').order('created_at'),supabase.from('tb_routines').select('*').order('created_at')])
  const failures=[['tb_time_blocks',b.error],['tb_tasks',t.error],['tb_focus_sessions',s.error],['tb_projects',pj.error],['tb_routines',rt.error]].filter((entry):entry is [string,NonNullable<typeof b.error>]=>!!entry[1])
  if(failures.length){failures.forEach(([table,error])=>logSupabaseError(`select ${table}`,error));const [table,error]=failures.find(([name])=>name==='tb_tasks')??failures[0];const failure=new SupabaseDataError(error,table);syncStatus.set('failed',supabaseErrorMessage(failure.kind));throw failure}
  syncStatus.set('connected','Koneksi server dan data berhasil diperiksa.')
  return {blocks:(b.data??[]).map(rowToBlock),tasks:(t.data??[]).map(rowToTask),sessions:(s.data??[]).map(rowToSession),projects:(pj.data??[]).map(rowToProject),routines:(rt.data??[]).map(rowToRoutine)}},
 /** User-initiated import of the local backup. Parent rows first; dangling links are dropped. Idempotent by id. */
 async importAll(b:Backup){
  if(!supabase)throw new Error('Supabase belum dikonfigurasi')
  const pj=new Set(b.projects.map(p=>p.id)),rt=new Set(b.routines.map(r=>r.id)),tk=new Set(b.tasks.map(t=>t.id))
  const steps:[string,object[]][]=[
   ['tb_projects',b.projects.map(projectToRow)],['tb_routines',b.routines.map(routineToRow)],
   ['tb_tasks',b.tasks.map(t=>taskToRow({...t,projectId:t.projectId&&pj.has(t.projectId)?t.projectId:undefined}))],
   ['tb_time_blocks',b.blocks.map(x=>blockToRow({...x,taskId:x.taskId&&tk.has(x.taskId)?x.taskId:undefined,projectId:x.projectId&&pj.has(x.projectId)?x.projectId:undefined,routineId:x.routineId&&rt.has(x.routineId)?x.routineId:undefined,routineBlockId:x.routineId&&rt.has(x.routineId)?x.routineBlockId:undefined}))],
   ['tb_focus_sessions',b.sessions.filter(s=>!s.id.startsWith('legacy-')).map(s=>sessionToRow({...s,taskId:s.taskId&&tk.has(s.taskId)?s.taskId:undefined,projectId:s.projectId&&pj.has(s.projectId)?s.projectId:undefined}))]]
  const done:{table:string;count:number}[]=[]
  for(const [table,rows] of steps){if(!rows.length)continue;const {error}=await supabase.from(table).upsert(rows);if(error)throw new Error(`${table}: ${error.message}`);done.push({table,count:rows.length})}
  return done},
 upsertTask:(t:Task)=>void mutate({id:t.id,table:'tb_tasks',action:'upsert',row:taskToRow(t)}),
 deleteTask:(id:string)=>void mutate({id,table:'tb_tasks',action:'delete'}),
 upsertBlock:(b:Block)=>void mutate({id:b.id,table:'tb_time_blocks',action:'upsert',row:blockToRow(b)}),
 deleteBlock:(id:string)=>void mutate({id,table:'tb_time_blocks',action:'delete'}),
 upsertProject:(p:Project)=>mutate({id:p.id,table:'tb_projects',action:'upsert',row:projectToRow(p)}),
 deleteProject:(id:string)=>mutate({id,table:'tb_projects',action:'delete'}),
 upsertRoutine:(r:Routine)=>void mutate({id:r.id,table:'tb_routines',action:'upsert',row:routineToRow(r)}),
 deleteRoutine:(id:string)=>void mutate({id,table:'tb_routines',action:'delete'}),
 upsertSession:(x:FocusSession)=>void mutate({id:x.id,table:'tb_focus_sessions',action:'upsert',row:sessionToRow(x)})} // idempotent by id
