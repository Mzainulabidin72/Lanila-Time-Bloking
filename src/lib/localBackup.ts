import {del,get,set} from 'idb-keyval'
import type {Block} from './time'
import type {Task} from '../stores/useStore'
import type {Project} from './projects'
import type {Routine} from './routines'
import type {FocusSession} from './focusTimer'
export interface Backup{blocks:Block[];tasks:Task[];projects:Project[];routines:Routine[];sessions:FocusSession[];savedAt:number}
export type Snapshot=Omit<Backup,'savedAt'>
const KEY='lanila-local-backup',SEEN='lanila-cloud-seen'
const union=<T extends {id:string}>(a:T[]=[],b:T[]=[])=>{const ids=new Set(a.map(x=>x.id));return [...a,...b.filter(x=>!ids.has(x.id))]}
export const backupCount=(b?:Snapshot|null)=>b?b.blocks.length+b.tasks.length+b.projects.length+b.routines.length+b.sessions.length:0
/** Union by id; items already in the backup win. Never removes anything. */
export const mergeBackup=(old:Backup|undefined|null,cur:Snapshot,now=Date.now()):Backup=>({blocks:union(old?.blocks,cur.blocks),tasks:union(old?.tasks,cur.tasks),projects:union(old?.projects,cur.projects),routines:union(old?.routines,cur.routines),sessions:union(old?.sessions,cur.sessions),savedAt:now})
export async function saveLocalBackup(cur:Snapshot){try{const old=await get<Backup>(KEY),m=mergeBackup(old,cur);if(backupCount(m)>0&&backupCount(m)!==backupCount(old))await set(KEY,m)}catch{/* storage unavailable */}}
export const readLocalBackup=()=>get<Backup>(KEY)
export const clearLocalBackup=()=>del(KEY)
export const hasSeenCloud=()=>{try{return localStorage.getItem(SEEN)==='1'}catch{return false}}
export const markSeenCloud=()=>{try{localStorage.setItem(SEEN,'1')}catch{/* ignore */}}
