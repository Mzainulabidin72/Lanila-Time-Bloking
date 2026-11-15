import {createClient} from '@supabase/supabase-js'
import {inspectKey} from './keyCheck'
const url=import.meta.env.VITE_SUPABASE_URL as string|undefined
const key=import.meta.env.VITE_SUPABASE_ANON_KEY as string|undefined
const check=inspectKey(key)
/** Human-readable problem with the configured key (null when fine or not configured). */
export const keyProblem:string|null=key&&!check.ok?check.problem??null:null
if(keyProblem)console.warn('[supabase]',keyProblem)
// Anon key only. A secret/service_role key is refused outright: the client is not created.
export const supabase=url&&key&&!check.fatal?createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}):null
export const isCloud=!!supabase
