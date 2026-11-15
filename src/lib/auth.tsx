import {createContext,useContext,useEffect,useRef,useState,ReactNode} from 'react'
import {Navigate,Outlet,useLocation} from 'react-router-dom'
import type {User} from '@supabase/supabase-js'
import {supabase,isCloud} from './supabase'
import {remote} from '../repositories/remote'
import {useStore} from '../stores/useStore'
import {saveLocalBackup,hasSeenCloud,markSeenCloud} from './localBackup'
interface Ctx{user:User|null;loading:boolean;dataReady:boolean;syncError:string|null
 signIn:(e:string,p:string)=>Promise<string|null>;signUp:(n:string,e:string,p:string)=>Promise<{error:string|null;verify:boolean}>
 signOut:()=>Promise<void>;resetPassword:(e:string)=>Promise<void>;updatePassword:(p:string)=>Promise<string|null>;updateName:(n:string)=>Promise<string|null>}
const C=createContext<Ctx>(null!)
export const useAuth=()=>useContext(C)
const generic='Terjadi kesalahan. Periksa koneksi lalu coba lagi.'
const keyErr='Konfigurasi Supabase tidak valid (kunci API). Periksa VITE_SUPABASE_ANON_KEY di .env.local.'
const isKeyErr=(m:string)=>/api key|apikey|jwt/i.test(m)
const storeHydrated=()=>new Promise<void>(res=>{if(useStore.persist.hasHydrated())res();else{const un=useStore.persist.onFinishHydration(()=>{un();res()})}})
export function AuthProvider({children}:{children:ReactNode}){
 const [user,setUser]=useState<User|null>(null);const [loading,setLoading]=useState(isCloud);const [dataReady,setReady]=useState(!isCloud);const [syncError,setErr]=useState<string|null>(null)
 const had=useRef(false)
 useEffect(()=>{if(!supabase)return
  supabase.auth.getSession().then(({data})=>{setUser(data.session?.user??null)}).finally(()=>setLoading(false))
  const {data:sub}=supabase.auth.onAuthStateChange((_e,s)=>setUser(s?.user??null));return()=>sub.subscription.unsubscribe()},[])
 const uid=user?.id
 useEffect(()=>{if(!isCloud)return
  if(!uid){if(had.current){useStore.getState().clearAll();had.current=false};setReady(false);return}
  had.current=true;let alive=true;setReady(false);setErr(null)
  ;(async()=>{await storeHydrated();if(!alive)return
   // first cloud login on this device: keep a copy of any local-mode data BEFORE the remote data replaces the view
   if(!hasSeenCloud()){const st=useStore.getState();await saveLocalBackup({blocks:st.blocks,tasks:st.tasks,projects:st.projects,routines:st.routines,sessions:st.focus.sessions})}
   const d=await remote.fetchAll();if(alive&&d){useStore.getState().setData(d);markSeenCloud()}})().catch(()=>{if(alive)setErr('Gagal sinkron dengan server. Menampilkan data lokal.')}).finally(()=>{if(alive)setReady(true)})
  return()=>{alive=false}},[uid])
 const api:Ctx={user,loading,dataReady,syncError,
  async signIn(email,password){try{const {error}=await supabase!.auth.signInWithPassword({email,password})
   if(!error)return null;if(/invalid login/i.test(error.message))return 'Email atau kata sandi salah';if(/not confirmed/i.test(error.message))return 'Email belum diverifikasi. Cek kotak masukmu.';if(isKeyErr(error.message))return keyErr;return generic}catch{return generic}},
  async signUp(name,email,password){try{const {data,error}=await supabase!.auth.signUp({email,password,options:{data:{full_name:name,terms_accepted_at:new Date().toISOString()},emailRedirectTo:`${window.location.origin}/auth/callback`}})
   if(error)return {error:/registered|exists/i.test(error.message)?'Email sudah terdaftar':isKeyErr(error.message)?keyErr:generic,verify:false}
   if(data.user&&data.user.identities?.length===0)return {error:'Email sudah terdaftar',verify:false}
   return {error:null,verify:!data.session}}catch{return {error:generic,verify:false}}},
  async signOut(){await supabase?.auth.signOut();useStore.getState().clearAll()},
  async resetPassword(email){try{await supabase!.auth.resetPasswordForEmail(email,{redirectTo:`${window.location.origin}/reset-password`})}catch{/* generic success shown regardless */}},
  async updatePassword(password){try{const {error}=await supabase!.auth.updateUser({password});return error?generic:null}catch{return generic}},
  async updateName(name){try{const {data,error}=await supabase!.auth.updateUser({data:{full_name:name}});if(error)return generic;if(data.user)setUser(data.user);return null}catch{return generic}}}
 return <C.Provider value={api}>{children}</C.Provider>}
const Loading=()=><p role="status" className="p-8 text-sm text-muted">Memuat…</p>
export function Protected(){const {user,loading,dataReady}=useAuth();const loc=useLocation()
 if(loading||(isCloud&&user&&!dataReady))return <Loading/>
 if(isCloud&&!user)return <Navigate to="/login" replace state={{from:loc.pathname+loc.search}}/>
 return <Outlet/>}
export function GuestOnly(){const {user,loading}=useAuth();const loc=useLocation()
 if(loading)return <Loading/>
 if(user)return <Navigate to={(loc.state as {from?:string}|null)?.from||'/'} replace/>
 return <Outlet/>}
