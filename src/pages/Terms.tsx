import {Link} from 'react-router-dom'
export default function Terms(){
 return <div className="mx-auto max-w-2xl space-y-4 p-4 md:p-8"><img src="/lanila-logo.png" alt="Lanila" className="h-9 w-auto"/>
  <h1 className="text-2xl font-bold">Syarat &amp; Ketentuan serta Kebijakan Privasi</h1>
  <p role="note" className="rounded-xl border border-amber-500 bg-amber-500/10 p-3 text-xs">Ini draf templat singkat dan belum ditinjau ahli hukum. Ganti dengan teks resmi sebelum aplikasi dipakai publik.</p>
  <section className="card space-y-2 text-sm"><h2 className="font-semibold">Penggunaan layanan</h2><p>Lanila Time Blocking membantu kamu merencanakan jadwal, tugas, proyek, dan sesi fokus. Kamu bertanggung jawab atas keakuratan data yang kamu masukkan dan atas kerahasiaan kata sandimu.</p>
   <h2 className="font-semibold">Data yang disimpan</h2><p>Nama, email, dan data yang kamu buat (jadwal, tugas, proyek, rutinitas, sesi fokus) disimpan di layanan basis data Supabase dan dikaitkan dengan akunmu. Aturan akses di basis data membatasi setiap akun hanya pada datanya sendiri. Kata sandi dikelola oleh Supabase Auth dan tidak pernah disimpan sebagai teks biasa.</p>
   <h2 className="font-semibold">Keluar dan penghapusan</h2><p>Keluar dari akun tidak menghapus datamu. Permintaan penghapusan akun atau data dapat diajukan ke pengelola layanan.</p>
   <h2 className="font-semibold">Batas tanggung jawab</h2><p>Layanan diberikan apa adanya. Pengelola tidak bertanggung jawab atas kerugian akibat keputusan yang diambil berdasarkan jadwal atau data di aplikasi.</p></section>
  <Link to="/register" className="text-sm text-accent underline">Kembali ke pendaftaran</Link></div>}
