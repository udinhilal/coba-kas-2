import { ShieldCheck, LockKeyhole, Sparkles } from "lucide-react";

export default function LoadingScreen({ message = "Menyiapkan data kas Anda..." }) {
  return (
    <main className="auth-loading" role="status" aria-live="polite">
      <div className="auth-loading-glow auth-loading-glow-one" aria-hidden="true" />
      <div className="auth-loading-glow auth-loading-glow-two" aria-hidden="true" />
      <section className="auth-loading-dialog">
        <div className="auth-loading-logo" aria-hidden="true">
          <svg className="auth-loading-mark" viewBox="0 0 72 72" role="img" aria-label="Logo Kas Warga">
            <path d="M17 9v54M17 36 55 9M17 36l38 27" fill="none" stroke="url(#loadingKGradient)" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M37 49c8-10 18-13 27-10-5 10-14 16-27 16-8 0-15-3-20-8" fill="none" stroke="#21BFC5" strokeWidth="5" strokeLinecap="round" />
            <defs><linearGradient id="loadingKGradient" x1="12" y1="8" x2="60" y2="65" gradientUnits="userSpaceOnUse"><stop stopColor="#1595EE"/><stop offset="1" stopColor="#073E91"/></linearGradient></defs>
          </svg>
          <span className="auth-loading-orbit auth-loading-orbit-a" />
          <span className="auth-loading-orbit auth-loading-orbit-b" />
          <span className="auth-loading-spark" />
        </div>
        <div className="auth-loading-brand">kas <span>warga</span></div>
        <div className="auth-loading-status"><span className="auth-loading-status-dot" /> KONEKSI AMAN</div>
        <h1>{message}</h1>
        <p>Mohon tunggu, kami sedang menyiapkan akses aplikasi Anda.</p>
        <div className="auth-loading-track"><span /></div>
        <div className="auth-loading-secure"><ShieldCheck size={16} /><span>Memastikan sesi dan koneksi Supabase</span><LockKeyhole size={14} /></div>
        <div className="auth-loading-sparkle"><Sparkles size={13} /> Data Anda tetap terlindungi</div>
      </section>
      <div className="auth-loading-wave auth-loading-wave-back" />
      <div className="auth-loading-wave auth-loading-wave-front" />
    </main>
  );
}
