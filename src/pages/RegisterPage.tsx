import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Trophy,
  ShieldCheck,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  UserPlus,
  Check,
  X,
  Zap,
  Scale,
  FileSpreadsheet,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";

interface GoldParticle {
  id: number;
  left: string;
  size: number;
  delay: string;
  duration: string;
  opacity: number;
}

export default function RegisterPage() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);
  const [particles, setParticles] = useState<GoldParticle[]>([]);

  useEffect(() => {
    const generated: GoldParticle[] = Array.from({ length: 24 }).map(
      (_, i) => ({
        id: i,
        left: `${Math.random() * 100}%`,
        size: Math.random() * 6 + 4,
        delay: `${Math.random() * 8}s`,
        duration: `${12 + Math.random() * 14}s`,
        opacity: Math.random() * 0.4 + 0.3,
      })
    );
    setParticles(generated);
  }, []);

  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  const showToast = (message: string, type: "success" | "error") => {
    setToast({ message, type });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !password.trim()) {
      showToast("Semua kolom wajib diisi.", "error");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      showToast("Format email tidak valid.", "error");
      return;
    }
    if (password !== confirmPassword) {
      showToast("Password dan konfirmasi password tidak cocok.", "error");
      return;
    }
    if (password.length < 6) {
      showToast("Password minimal 6 karakter.", "error");
      return;
    }
    if (!agreed) {
      showToast("Anda harus menyetujui ketentuan.", "error");
      return;
    }

    setIsLoading(true);
    const { error } = await signUp(email, password, fullName);
    setIsLoading(false);

    if (error) {
      showToast(error, "error");
    } else {
      showToast("Registrasi berhasil! Silakan login.", "success");
      setTimeout(() => navigate("/login"), 1500);
    }
  };

  return (
    <div className="min-h-screen bg-[#071120] text-slate-100 flex flex-col justify-between overflow-x-hidden relative selection:bg-amber-400 selection:text-black">
      {/* Ambient Lighting Background */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full bg-blue-600/20 blur-[130px] animate-pulse-ambient"></div>
        <div className="absolute top-[25%] left-[25%] w-[450px] h-[450px] rounded-full bg-amber-500/10 blur-[150px]"></div>
        <div
          className="absolute -bottom-20 right-10 w-[550px] h-[550px] rounded-full bg-cyan-500/15 blur-[120px] animate-pulse-ambient"
          style={{ animationDelay: "3s" }}
        ></div>
        {particles.map((p) => (
          <div
            key={p.id}
            className="absolute bg-gradient-to-tr from-amber-400 to-yellow-200 animate-float-up rounded-sm shadow-md"
            style={{
              left: p.left,
              width: `${p.size}px`,
              height: `${p.size}px`,
              opacity: p.opacity,
              animationDelay: p.delay,
              animationDuration: p.duration,
              bottom: "-20px",
            }}
          />
        ))}
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 animate-bounce duration-300">
          <div
            className={`flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-2xl border backdrop-blur-md ${
              toast.type === "success"
                ? "bg-emerald-950/90 border-emerald-500/30 text-emerald-200"
                : "bg-rose-950/90 border-rose-500/30 text-rose-200"
            }`}
          >
            {toast.type === "success" ? (
              <Check className="w-5 h-5 text-emerald-400" />
            ) : (
              <X className="w-5 h-5 text-rose-400" />
            )}
            <span className="text-xs font-semibold tracking-wide">
              {toast.message}
            </span>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="w-full max-w-7xl mx-auto px-6 md:px-12 py-5 flex justify-between items-center relative z-10">
        <Link to="/" className="flex items-center gap-3.5 group">
          <div className="w-11 h-11 bg-gradient-to-br from-amber-300 to-amber-500 rounded-xl flex items-center justify-center shadow-lg shadow-amber-500/10 group-hover:scale-105 transition-all duration-300">
            <Trophy className="w-6 h-6 text-[#071120]" strokeWidth={2.2} />
          </div>
          <div className="flex flex-col">
            <div className="text-2xl font-bold tracking-tight">
              <span className="text-white">Rekap</span>
              <span className="text-amber-400">Lomba</span>
            </div>
            <div className="text-[10px] font-extrabold tracking-[0.25em] text-cyan-400/80 -mt-1 uppercase">
              Sistem Penilaian Lomba
            </div>
          </div>
        </Link>
        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-slate-500/25 bg-slate-800/25 backdrop-blur-sm">
          <ShieldCheck className="w-4.5 h-4.5 text-emerald-400" />
          <span className="text-xs font-semibold text-slate-300 tracking-wide">
            Sistem Aman & Terpercaya
          </span>
        </div>
      </header>

      {/* Main content */}
      <main className="w-full max-w-7xl mx-auto px-6 md:px-12 py-4 md:py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10 flex-grow">
        {/* Left side info */}
        <div className="lg:col-span-7 flex flex-col justify-between h-full space-y-8 pr-0 lg:pr-6">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full border border-blue-500/30 bg-blue-950/20 backdrop-blur-md">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] animate-pulse"></span>
              <span className="text-[10px] md:text-xs font-bold tracking-[0.18em] text-cyan-200">
                SISTEM MULTI-EVENT • MULTI-KATEGORI • REAL-TIME
              </span>
            </div>
            <div className="space-y-2">
              <h1 className="text-4xl md:text-[3.25rem] font-extrabold tracking-tight leading-[1.12] text-white">
                Buat Akun
              </h1>
              <h2 className="text-4xl md:text-[3.25rem] font-extrabold tracking-tight leading-[1.12] text-amber-400">
                Administrator
              </h2>
              <div className="w-16 h-1 rounded-full bg-amber-400 mt-4 shadow-md"></div>
            </div>
            <p className="text-slate-300 text-sm md:text-base leading-relaxed max-w-xl">
              Daftarkan akun admin untuk mulai mengelola event, peserta, juri,
              dan penilaian lomba.
            </p>
          </div>

          {/* Feature cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-[#0B1528]/60 border border-white/8 rounded-2xl p-4 flex flex-col justify-between hover:border-blue-500/30 transition-all duration-300">
              <div className="w-8 h-8 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-400 mb-3">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white mb-1">
                  Aman & Terisolasi
                </h4>
                <p className="text-[10px] text-slate-400">
                  Data terjaga aman & rahasia
                </p>
              </div>
            </div>
            <div className="bg-[#0B1528]/60 border border-white/8 rounded-2xl p-4 flex flex-col justify-between hover:border-amber-500/30 transition-all duration-300">
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-400 mb-3">
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white mb-1">
                  Multi-Event
                </h4>
                <p className="text-[10px] text-slate-400">
                  Kelola banyak event sekaligus
                </p>
              </div>
            </div>
            <div className="bg-[#0B1528]/60 border border-white/8 rounded-2xl p-4 flex flex-col justify-between hover:border-emerald-500/30 transition-all duration-300">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400 mb-3">
                <Scale className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white mb-1">
                  Penilaian Adil
                </h4>
                <p className="text-[10px] text-slate-400">
                  Bobot kriteria otomatis
                </p>
              </div>
            </div>
            <div className="bg-[#0B1528]/60 border border-white/8 rounded-2xl p-4 flex flex-col justify-between hover:border-purple-500/30 transition-all duration-300">
              <div className="w-8 h-8 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-400 mb-3">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white mb-1">
                  Export Laporan
                </h4>
                <p className="text-[10px] text-slate-400">
                  PDF & Excel mudah
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right side register card */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center w-full">
          <div className="bg-white rounded-[2.25rem] p-8 shadow-[0_20px_50px_rgba(0,0,0,0.3)] border border-slate-100 max-w-md w-full relative z-10 transition-all duration-300 hover:shadow-[0_25px_60px_rgba(0,0,0,0.35)]">
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-full bg-[#EEFAF1] flex items-center justify-center text-[#1E8A3B] shadow-inner">
                <UserPlus className="w-7 h-7" strokeWidth={2.2} />
              </div>
            </div>

            <div className="text-center mb-5">
              <h3 className="text-2xl font-extrabold text-[#0F1E36] tracking-tight">
                Pendaftaran Admin
              </h3>
              <p className="text-slate-500 text-xs mt-1 font-medium">
                Lengkapi data untuk membuat akun administrator
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 tracking-wide mb-1">
                  Nama Lengkap{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nama lengkap Anda"
                    className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl py-2.5 pl-10 pr-4 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 tracking-wide mb-1">
                  Email{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@rekaplomba.com"
                    className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl py-2.5 pl-10 pr-4 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 tracking-wide mb-1">
                  Password{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl py-2.5 pl-10 pr-10 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 transition"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 tracking-wide mb-1">
                  Konfirmasi Password{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi password"
                    className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl py-2.5 pl-10 pr-4 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
                  />
                </div>
              </div>

              <div className="pt-1">
                <label className="flex items-start gap-2 cursor-pointer group">
                  <input
                    type="checkbox"
                    required
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-emerald-600 cursor-pointer accent-emerald-600 mt-0.5"
                  />
                  <span className="text-[10px] text-slate-500 leading-tight group-hover:text-slate-700 transition">
                    Saya bersedia mematuhi ketentuan pemrosesan data &
                    kerahasiaan.
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-[#1E8A3B] hover:bg-[#156E2D] text-white font-bold py-3.5 px-4 rounded-xl flex items-center justify-center gap-2 mt-3 shadow-lg shadow-emerald-500/15 transition duration-200 text-xs tracking-wider"
              >
                {isLoading ? (
                  <span className="animate-pulse">MEMPROSES...</span>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>DAFTAR SEBAGAI ADMIN</span>
                  </>
                )}
              </button>
            </form>

            <p className="text-center text-xs font-semibold text-slate-500 mt-4">
              Sudah memiliki akun?{" "}
              <Link
                to="/login"
                className="text-[#1E8A3B] hover:text-[#156E2D] hover:underline font-bold transition"
              >
                Masuk Sekarang
              </Link>
            </p>
          </div>

          {/* Encryption Notice */}
          <div className="flex items-center gap-3 mt-5 px-6 max-w-sm">
            <div className="w-7 h-7 rounded-full bg-slate-800/40 flex items-center justify-center text-cyan-400 border border-slate-700/40 shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <p className="text-[10px] text-slate-400 leading-normal font-medium">
              Sistem ini dilindungi dengan enkripsi data dan hak akses berlapis
              demi keamanan nilai lomba.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full max-w-7xl mx-auto px-6 md:px-12 py-5 border-t border-slate-800/40 relative z-10 flex flex-col md:flex-row justify-between items-center gap-4 text-[11px] text-slate-400">
        <div>
          © 2026{" "}
          <span className="text-slate-300 font-bold">RekapLomba</span>. All
          rights reserved.
        </div>
        <div className="font-semibold text-slate-500">Versi 1.0.0</div>
      </footer>
    </div>
  );
}
