import { ShieldCheck, LockKeyhole, Sparkles } from "lucide-react";

export default function LoadingScreen({ message = "Menyiapkan data kas Anda..." }) {
  return (
    <main className="auth-loading" role="status" aria-live="polite">
      <div className="auth-loading-glow auth-loading-glow-one" aria-hidden="true" />
      <div className="auth-loading-glow auth-loading-glow-two" aria-hidden="true" />
      <section className="auth-loading-dialog">
        <div className="auth-loading-logo" aria-hidden="true">
          <span className="auth-loading-aura" />
          <svg className="auth-loading-mark" viewBox="0 0 88 88" role="img" aria-label="Logo Kas Warga">
            <defs>
              <linearGradient id="loadingKGradient" x1="18" y1="10" x2="68" y2="78" gradientUnits="userSpaceOnUse">
                <stop stopColor="#159BFA" />
                <stop offset="1" stopColor="#073D91" />
              </linearGradient>
              <linearGradient id="loadingAccentGradient" x1="20" y1="58" x2="76" y2="45" gradientUnits="userSpaceOnUse">
                <stop stopColor="#20D6C5" />
                <stop offset="1" stopColor="#11A8D8" />
              </linearGradient>
            </defs>
            <path className="auth-loading-k-stroke" d="M24 13V75M24 44 67 13M24 44 67 75" fill="none" stroke="url(#loadingKGradient)" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
            <path className="auth-loading-k-swoosh" d="M29 59C42 43 59 39 76 44 68 61 51 69 34 66 27 65 22 62 18 58" fill="none" stroke="url(#loadingAccentGradient)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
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
