
import LoadingScreen from "./LoadingScreen.jsx";
import { useEffect, useState } from "react";
import { ArrowRight, Eye, EyeOff, Mail, LockKeyhole, UsersRound, ShieldCheck, Sparkles, MapPin } from "lucide-react";
import { supabase, supabaseConfigured } from "./lib/supabaseClient";

export default function AuthGate({ children }) {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState("signin");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [communityIdentity, setCommunityIdentity] = useState({
    rtNumber: "26",
    rwNumber: "04",
    kelurahan: "",
    kecamatan: "",
    kabupatenKota: "",
  });

  // Identitas dibaca sebelum login agar halaman masuk selalu memakai nama lingkungan terkini.
  useEffect(() => {
    if (!supabaseConfigured || !supabase) return undefined;
    let alive = true;
    supabase
      .from("community_identity")
      .select("rt_number, rw_number, kelurahan, kecamatan, kabupaten_kota")
      .eq("id", 1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) {
          console.warn("Identitas lingkungan belum dapat dimuat:", error.message);
          return;
        }
        if (data) {
          setCommunityIdentity({
            rtNumber: String(data.rt_number || "26"),
            rwNumber: String(data.rw_number || "04"),
            kelurahan: String(data.kelurahan || ""),
            kecamatan: String(data.kecamatan || ""),
            kabupatenKota: String(data.kabupaten_kota || ""),
          });
        }
      })
      .catch((error) => console.warn("Gagal memuat identitas lingkungan:", error));
    return () => { alive = false; };
  }, []);

  const communityIdentityLine = `RT ${communityIdentity.rtNumber} / RW ${communityIdentity.rwNumber}`;
  const communityLocationLine = [
    communityIdentity.kelurahan ? `Kel. ${communityIdentity.kelurahan}` : "",
    communityIdentity.kecamatan ? `Kec. ${communityIdentity.kecamatan}` : "",
    communityIdentity.kabupatenKota || "",
  ].filter(Boolean).join(" · ");

  useEffect(() => {
    if (!supabaseConfigured) {
      setReady(true);
      return;
    }

    let alive = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;

      if (error) setNotice(error.message);

      setSession(data?.session ?? null);
      setReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!alive) return;

      setSession(nextSession);
      setReady(true);

      if (event === "PASSWORD_RECOVERY") {
        setMode("update");
        setPassword("");
        setConfirmPassword("");
        setNotice("Silakan buat kata sandi baru.");
      }
    });

    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setNotice("");

    if (!supabaseConfigured) {
      setNotice(
        "Supabase belum dikonfigurasi. Periksa environment variables."
      );
      return;
    }

    if (
      (mode === "signup" || mode === "update") &&
      password !== confirmPassword
    ) {
      setNotice("Ulangi kata sandi harus sama.");
      return;
    }

    if (
      (mode === "signup" || mode === "update") &&
      password.length < 8
    ) {
      setNotice("Kata sandi minimal 8 karakter.");
      return;
    }

    setBusy(true);

    try {
      if (mode === "signin") {
        const { data, error } =
          await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });

        if (error) throw error;

        setSession(data.session);
        setEmail("");
        setPassword("");
        setConfirmPassword("");

      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
  data: {
    full_name: fullName.trim(),
    username: username.trim().toLowerCase(),
  },
  emailRedirectTo: window.location.origin,
},
        });

        if (error) throw error;

        if (!data.session) {
          setNotice(
            "Pendaftaran berhasil. Buka email untuk konfirmasi akun, lalu masuk."
          );
        }

      } else if (mode === "reset") {
        const { error } =
          await supabase.auth.resetPasswordForEmail(
            email.trim(),
            {
              redirectTo: window.location.origin,
            }
          );

        if (error) throw error;

        setNotice(
          "Tautan reset kata sandi berhasil dikirim. Silakan periksa email Anda."
        );

      } else if (mode === "update") {
        const { error } = await supabase.auth.updateUser({
          password,
        });

        if (error) throw error;

        // Keluar agar pengguna login kembali
        // menggunakan kata sandi yang baru.
        await supabase.auth.signOut();

        setSession(null);
        setMode("signin");
        setPassword("");
        setConfirmPassword("");
        setShowPassword(false);
        setShowConfirmPassword(false);

        setNotice(
          "Kata sandi berhasil diperbarui. Silakan login menggunakan kata sandi baru."
        );
      }

    } catch (error) {
      setNotice(
        error?.message || "Autentikasi gagal. Silakan coba lagi."
      );
    } finally {
      setBusy(false);
    }
  };

if (!ready) {
  return (
    <LoadingScreen
      message="Memeriksa sesi login..."
    />
  );
}

  // Masuk ke aplikasi jika sesi aktif,
  // kecuali sedang melakukan pemulihan kata sandi.
  if (session && mode !== "update") {
    return children({
      user: session.user,
      onSignOut: async () => {
        const { error } = await supabase.auth.signOut();
        if (error) setNotice(error.message);
      },
    });
  }

  const title =
    mode === "signin"
      ? "Masuk ke Kas Warga"
      : mode === "signup"
      ? "Daftar akun"
      : mode === "reset"
      ? "Lupa kata sandi"
      : "Buat Kata Sandi Baru";

  const description =
    mode === "signin"
      ? "Sign in untuk masuk ke aplikasi."
      : mode === "signup"
      ? "Buat akun pengelola Kas Warga."
      : mode === "reset"
      ? "Masukkan email terdaftar untuk menerima tautan reset."
      : "Masukkan kata sandi baru untuk akun Anda.";

  return (
    <main className={`auth-shell auth-mode-${mode}`}>
      <div className="auth-orb auth-orb-one" aria-hidden="true" />
      <div className="auth-orb auth-orb-two" aria-hidden="true" />
      <div className="auth-wave auth-wave-back" aria-hidden="true" />
      <div className="auth-layout">
        <section className="auth-intro">
          <div className="auth-logo-wrap">
            <span className="auth-logo-mark">K</span>
            <span className="auth-logo-spark" />
          </div>
          <div className="auth-brand-name">kas <span>warga</span></div>
          <div className="auth-community-pill">{communityIdentityLine}</div>
          {communityLocationLine && <div className="auth-location"><MapPin size={14}/>{communityLocationLine}</div>}
          <div className="auth-community-divider"><span/><UsersRound size={22}/><span/></div>
          <h1>{mode === "signin" ? "Selamat datang kembali" : title}</h1>
          <p className="auth-description">{mode === "signin" ? "Masuk untuk mengelola keuangan warga dengan mudah, aman, dan transparan." : description}</p>
          <div className="auth-trust-note"><ShieldCheck size={19}/><span>Akses aman untuk pengelola kas warga</span></div>
        </section>

        <section className="auth-card">
          <div className="auth-card-heading">
            <span className="auth-card-kicker"><Sparkles size={14}/> PORTAL PENGELOLA</span>
            <h2>{mode === "signin" ? "Masuk akun" : title}</h2>
            <p>{mode === "signin" ? "Silakan masukkan email dan kata sandi Anda." : description}</p>
          </div>
          <form className="auth-form" onSubmit={submit}>
            {mode === "signup" && (
              <>
                <label>Nama lengkap<input autoComplete="name" placeholder="Masukkan nama lengkap" value={fullName} onChange={(e) => setFullName(e.target.value)} required /></label>
                <label>Username<input type="text" autoComplete="username" placeholder="Contoh: hilaludin" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ""))} minLength={3} maxLength={30} pattern="[a-z0-9._-]+" title="Gunakan huruf kecil, angka, titik, garis bawah, atau tanda hubung." required /><small>Username digunakan untuk identitas akun dan nama tampilan.</small></label>
              </>
            )}
            {mode !== "update" && (
              <label className="auth-field-label"><span>Email</span><div className="auth-input-wrap"><Mail size={19}/><input type="email" autoComplete="email" placeholder="Masukkan email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div></label>
            )}
            {mode !== "reset" && (
              <label className="auth-field-label"><span>Kata sandi</span><div className="auth-input-wrap"><LockKeyhole size={19}/><input type={showPassword ? "text" : "password"} minLength={8} autoComplete={mode === "signin" ? "current-password" : "new-password"} placeholder="Masukkan kata sandi" value={password} onChange={(e) => setPassword(e.target.value)} required /><button className="auth-password-toggle" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}>{showPassword ? <EyeOff size={19}/> : <Eye size={19}/>}</button></div></label>
            )}
            {(mode === "signup" || mode === "update") && (
              <label className="auth-field-label"><span>Ulangi kata sandi</span><div className="auth-input-wrap"><LockKeyhole size={19}/><input type={showConfirmPassword ? "text" : "password"} minLength={8} autoComplete="new-password" placeholder="Ulangi kata sandi" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required /><button className="auth-password-toggle" type="button" onClick={() => setShowConfirmPassword((value) => !value)} aria-label={showConfirmPassword ? "Sembunyikan ulangi kata sandi" : "Tampilkan ulangi kata sandi"}>{showConfirmPassword ? <EyeOff size={19}/> : <Eye size={19}/>}</button></div></label>
            )}
            {notice && <p className="auth-message" role="status">{notice}</p>}
            <button className="primary-btn auth-submit" type="submit" disabled={busy}>{busy ? "Memproses…" : mode === "signin" ? <>Masuk <ArrowRight size={19}/></> : mode === "signup" ? "Daftar akun" : mode === "reset" ? "Kirim tautan reset" : "Simpan kata sandi baru"}</button>
          </form>
          <div className="auth-links">
            {mode === "signin" ? <><button type="button" onClick={() => { setMode("signup"); setNotice(""); }}>Daftar akun</button><button type="button" onClick={() => { setMode("reset"); setNotice(""); }}>Lupa kata sandi?</button></> : mode !== "update" ? <button type="button" onClick={() => { setMode("signin"); setNotice(""); setPassword(""); setConfirmPassword(""); }}>Kembali ke halaman masuk</button> : null}
          </div>
          <div className="auth-card-foot"><ShieldCheck size={15}/> Data akun terlindungi melalui autentikasi aman</div>
        </section>
      </div>
      <div className="auth-wave auth-wave-front" aria-hidden="true" />
    </main>
  );
}
