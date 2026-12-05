import { ShieldCheck, LockKeyhole, Sparkles } from "lucide-react";

export default function LoadingScreen({ message = "Menyiapkan data kas Anda..." }) {
  return (
    <main className="auth-loading" role="status" aria-live="polite">
      <div className="auth-loading-glow auth-loading-glow-one" aria-hidden="true" />
      <div className="auth-loading-glow auth-loading-glow-two" aria-hidden="true" />
      <section className="auth-loading-dialog">
        <div className="auth-loading-logo" aria-hidden="true">
          <span className="auth-loading-mark">K</span>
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
