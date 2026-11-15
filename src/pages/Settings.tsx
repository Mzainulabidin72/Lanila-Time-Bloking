import {useEffect,useState} from 'react'
import {useLocation,useNavigate} from 'react-router-dom'
import {useAuth} from '../lib/auth'
import {isCloud} from '../lib/supabase'
import ThemeToggle from '../components/ThemeToggle'
import {Button,Field} from '../components/ui'
import {PasswordInput} from '../components/ui'
import {useToast} from '../components/Toast'
import {useStore} from '../stores/useStore'
import {remote} from '../repositories/remote'
import {Backup,backupCount,clearLocalBackup,readLocalBackup} from '../lib/localBackup'
export default function Settings(){
 const {user,signOut,updateName,updatePassword}=useAuth();const {prefs,setPrefs,setData}=useStore();const go=useNavigate();const toast=useToast();const {hash}=useLocation()
 const [name,setName]=useState((user?.user_metadata?.full_name as string|undefined)??'');const [nerr,setNerr]=useState<string|null>(null)
 const [pw,setPw]=useState('');const [pw2,setPw2]=useState('');const [perr,setPerr]=useState<string|null>(null)
 const [bk,setBk]=useState<Backup|null|undefined>(undefined);const [busy,setBusy]=useState(false)
 useEffect(()=>{if(hash)document.getElementById(hash.slice(1))?.scrollIntoView()},[hash])
 useEffect(()=>{if(user)readLocalBackup().then(b=>setBk(b??null)).catch(()=>setBk(null))},[user])
 const saveName=async(e:React.FormEvent)=>{e.preventDefault();if(!name.trim()){setNerr('Nama tidak boleh kosong');return};setNerr(null);const m=await updateName(name.trim());if(m)setNerr(m);else toast('Nama diperbarui')}
 const savePw=async(e:React.FormEvent)=>{e.preventDefault();if(pw.length<8){setPerr('Minimal 8 karakter');return};if(pw!==pw2){setPerr('Konfirmasi tidak cocok');return};setPerr(null);const m=await updatePassword(pw);if(m)setPerr(m);else{setPw('');setPw2('');toast('Kata sandi diperbarui')}}
 const doImport=async()=>{if(!bk)return;setBusy(true)
  try{const done=await remote.importAll(bk);const d=await remote.fetchAll();if(d)setData(d);toast(`Impor selesai: ${done.map(x=>`${x.count} ${x.table.replace('tb_','')}`).join(', ')}`)}
  catch(e){toast(`Impor gagal: ${e instanceof Error?e.message:'kesalahan tidak dikenal'}. Cadangan lokalmu tetap aman.`,'err')}
  setBusy(false)}
 return <div className="mx-auto max-w-2xl space-y-4"><h1 className="text-2xl font-bold">Pengaturan</h1>
  {user&&<section id="profil" className="card space-y-3"><h2 className="font-semibold">Profil Saya</h2>
   <form onSubmit={saveName} className="space-y-3" noValidate><Field label="Nama lengkap" id="pf-name" error={nerr}><input id="pf-name" autoComplete="name" className="inp" value={name} onChange={e=>setName(e.target.value)} aria-invalid={!!nerr}/></Field>
    <Field label="Email" id="pf-email" hint="Email tidak bisa diubah di sini."><input id="pf-email" className="inp" value={user.email??''} readOnly/></Field><Button>Simpan nama</Button></form></section>}
  {user&&<section id="akun" className="card space-y-3"><h2 className="font-semibold">Pengaturan Akun</h2>
   <form onSubmit={savePw} className="space-y-3" noValidate><Field label="Kata sandi baru" id="ac-pw" hint="Minimal 8 karakter" error={perr}><PasswordInput id="ac-pw" autoComplete="new-password" value={pw} onChange={e=>setPw(e.target.value)}/></Field>
    <Field label="Konfirmasi kata sandi baru" id="ac-pw2"><PasswordInput id="ac-pw2" autoComplete="new-password" value={pw2} onChange={e=>setPw2(e.target.value)}/></Field><Button disabled={!pw}>Ganti kata sandi</Button></form>
   <div className="border-t border-line pt-3"><p className="mb-2 text-xs text-muted">Keluar tidak menghapus datamu; semuanya tetap tersimpan di akun.</p><Button variant="ghost" onClick={async()=>{await signOut();go('/login',{replace:true})}}>Keluar</Button></div></section>}
  {user&&isCloud&&<section id="data" className="card space-y-2"><h2 className="font-semibold">Data lokal</h2>
   {bk===undefined?<p className="text-sm text-muted">Memeriksa…</p>:!bk||backupCount(bk)===0?<p className="text-sm text-muted">Tidak ada data lokal yang perlu diimpor.</p>
   :<><p className="text-sm text-muted">Saat pertama kali masuk di perangkat ini, data yang sebelumnya tersimpan di browser dicadangkan agar tidak hilang. Kamu bisa mengimpornya ke akun ini (id yang sama akan diperbarui, tidak digandakan).</p>
    <p className="text-sm">{bk.tasks.length} tugas · {bk.blocks.length} blok · {bk.projects.length} proyek · {bk.routines.length} rutinitas · {bk.sessions.length} sesi fokus</p>
    <div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={doImport}>{busy?'Mengimpor…':'Impor ke akun saya'}</Button><Button variant="ghost" disabled={busy} onClick={async()=>{if(confirm('Hapus cadangan lokal dari perangkat ini? Data yang sudah ada di akun tidak terpengaruh.')){await clearLocalBackup();setBk(null);toast('Cadangan lokal dihapus')}}}>Hapus cadangan lokal</Button></div></>}</section>}
  <section className="card space-y-2"><h2 className="font-semibold">Tema</h2><p className="text-sm text-muted">Pilih Terang, Gelap, atau Sistem (mengikuti pengaturan perangkat). Pilihan tersimpan di browser ini.</p><ThemeToggle/></section>
  <section className="card space-y-2"><h2 className="font-semibold">Jam kerja (rentang jadwal)</h2><p className="text-sm text-muted">Dipakai untuk rentang timeline dan perhitungan waktu kosong di Jadwal Saya. Tersimpan di browser ini.</p>
   <div className="flex gap-3"><Field label="Mulai" id="sh"><select id="sh" className="inp" value={prefs.startHour} onChange={e=>{const v=Number(e.target.value);setPrefs({startHour:v,endHour:Math.max(prefs.endHour,v+1)})}}>{Array.from({length:23},(_,h)=><option key={h} value={h}>{String(h).padStart(2,'0')}:00</option>)}</select></Field>
    <Field label="Selesai" id="eh"><select id="eh" className="inp" value={prefs.endHour} onChange={e=>setPrefs({...prefs,endHour:Number(e.target.value)})}>{Array.from({length:24-prefs.startHour},(_,i)=>prefs.startHour+1+i).map(h=><option key={h} value={h}>{String(h).padStart(2,'0')}:00</option>)}</select></Field></div></section>
  {!user&&<section className="card"><h2 className="font-semibold">Akun</h2><p className="text-sm text-muted">{isCloud?'Belum masuk.':'Mode lokal: Supabase belum dikonfigurasi, data hanya tersimpan di browser ini.'}</p></section>}</div>}
