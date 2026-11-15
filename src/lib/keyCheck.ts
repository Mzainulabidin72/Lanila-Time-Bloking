export interface KeyCheck{ok:boolean;fatal:boolean;problem?:string}
const b64=(s:string)=>{const t=s.replace(/-/g,'+').replace(/_/g,'/');return atob(t+'='.repeat((4-t.length%4)%4))}
/** Sanity-checks a Supabase client key WITHOUT contacting the server (signature cannot be verified here). */
export function inspectKey(key:string|undefined,now=Date.now()):KeyCheck{
 if(!key)return {ok:false,fatal:false,problem:'VITE_SUPABASE_ANON_KEY kosong'}
 if(key.startsWith('sb_secret_'))return {ok:false,fatal:true,problem:'Ini kunci RAHASIA (secret). Jangan dipakai di frontend: buat ulang kunci itu di dashboard Supabase dan pakai kunci publik.'}
 if(key.startsWith('sb_publishable_'))return {ok:true,fatal:false}
 const parts=key.split('.');if(parts.length!==3)return {ok:false,fatal:false,problem:'Format kunci bukan JWT (harus tiga bagian dipisah titik)'}
 let p:Record<string,unknown>;try{p=JSON.parse(b64(parts[1]))}catch{return {ok:false,fatal:false,problem:'Isi kunci tidak bisa dibaca (kemungkinan terpotong saat disalin)'}}
 if(p.role==='service_role')return {ok:false,fatal:true,problem:'Ini kunci service_role (rahasia). Jangan dipakai di frontend: buat ulang kunci itu dan pakai kunci anon.'}
 const problems:string[]=[]
 if(!p.role)problems.push('tidak ada klaim role (kunci anon asli berisi role "anon")');else if(p.role!=='anon')problems.push(`role "${String(p.role)}", seharusnya "anon"`)
 if(typeof p.iat==='number'&&typeof p.exp==='number'&&p.exp<=p.iat)problems.push('exp lebih kecil dari iat (kunci terpotong atau kedaluwarsa)')
 else if(typeof p.exp==='number'&&p.exp*1000<now)problems.push('kunci sudah kedaluwarsa')
 return problems.length?{ok:false,fatal:false,problem:`Kunci tampak tidak valid: ${problems.join('; ')}. Salin ulang anon public key dari Supabase > Project Settings > API.`}:{ok:true,fatal:false}}
