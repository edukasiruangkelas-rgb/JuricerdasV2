import { useState, useEffect, type ReactNode } from "react";
import { useNavigate, useLocation, NavLink } from "react-router-dom";
import {
  Trophy,
  ShieldCheck,
  User,
  Users,
  LogOut,
  ChevronDown,
  Calendar,
  Clock, Timer,
  Bell,
  ChevronRight,
  BarChart3,
  FileSpreadsheet,
  Settings,
  Sliders,
  Edit,
  List,
  Folder,
  Moon,
  Sun,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";

const NAV_ITEMS = [
  { name: "Dashboard", path: "/", icon: Trophy, roles: ["admin", "juri"] },
  { name: "Event", path: "/events", icon: List, roles: ["admin"] },
  { name: "Kategori", path: "/categories", icon: Folder, roles: ["admin"] },
  { name: "Peserta", path: "/participants", icon: Users, roles: ["admin"] },
  { name: "Juri", path: "/jurors", icon: User, roles: ["admin"] },
  { name: "Kriteria & Bobot", path: "/criteria", icon: Sliders, roles: ["admin"] },
  { name: "Timer", path: "/timer", icon: Timer, roles: ["admin", "juri"] },
  { name: "Penilaian", path: "/scoring", icon: Edit, roles: ["admin", "juri"] },
  { name: "Papan Peringkat", path: "/leaderboard", icon: BarChart3, roles: ["admin", "juri"] },
  { name: "Laporan", path: "/reports", icon: FileSpreadsheet, roles: ["admin"] },
  { name: "Pengaturan", path: "/settings", icon: Settings, roles: ["admin"] },
];

interface LayoutProps {
  children: ReactNode;
  toast?: { message: string; type: "success" | "error" | "info" } | null;
}

export default function Layout({ children, toast }: LayoutProps) {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("darkMode") === "true");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("darkMode", String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  const [timeString, setTimeString] = useState(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")} WIB`;
  });

  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      setTimeString(
        `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")} WIB`
      );
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  const [dateString] = useState(() => {
    const now = new Date();
    const months = [
      "Januari","Februari","Maret","April","Mei","Juni",
      "Juli","Agustus","September","Oktober","November","Desember",
    ];
    return `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
  });

  const handleLogout = async () => {
    await signOut();
    navigate("/login");
  };

  const isActive = (path: string) => {
    if (path === "/") return location.pathname === "/";
    return location.pathname.startsWith(path);
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-slate-900 text-slate-800 dark:text-slate-200 flex flex-row overflow-x-hidden font-sans relative">
      {toast && (
        <div className="fixed top-6 right-6 z-50 animate-bounce duration-300">
          <div
            className={`flex items-center gap-3 px-5 py-3.5 rounded-xl shadow-2xl border backdrop-blur-md ${
              toast.type === "success"
                ? "bg-emerald-900/95 border-emerald-500/30 text-emerald-100"
                : toast.type === "info"
                  ? "bg-blue-950/95 border-blue-500/30 text-blue-100"
                  : "bg-rose-950/95 border-rose-500/30 text-rose-100"
            }`}
          >
            <span className="text-xs font-semibold tracking-wide">
              {toast.message}
            </span>
          </div>
        </div>
      )}

      {/* SIDEBAR OVERLAY */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR */}
      <aside className={`fixed lg:static inset-y-0 left-0 z-50 w-[280px] bg-[#071120] text-slate-300 flex flex-col justify-between shrink-0 border-r border-slate-800/40 min-h-screen transition-transform duration-300 ${
        sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      }`}>
        <div className="flex flex-col">
          <div className="p-6 border-b border-slate-800/40 flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-amber-300 to-amber-500 rounded-lg flex items-center justify-center shadow-md">
              <Trophy className="w-5.5 h-5.5 text-[#071120]" strokeWidth={2.5} />
            </div>
            <div className="flex flex-col">
              <div className="text-xl font-extrabold tracking-tight text-white leading-tight">
                Rekap<span className="text-amber-400">Lomba</span>
              </div>
              <div className="text-[9px] font-extrabold tracking-[0.2em] text-cyan-400/80 uppercase">
                Sistem Penilaian Lomba
              </div>
            </div>
          </div>

          <div className="p-5 border-b border-slate-800/40 flex items-center justify-between relative">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-blue-500/10 border border-blue-400/30 flex items-center justify-center text-blue-400 shadow-inner relative">
                <User className="w-6 h-6" strokeWidth={2.2} />
                <div className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-[#071120]"></div>
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-bold text-white tracking-wide">
                  {profile?.full_name || "Admin"}
                </span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[9px] px-2 py-0.5 rounded bg-blue-900/40 text-blue-300 font-bold border border-blue-500/15">
                    {profile?.role === "admin" ? "Administrator" : "Juri"}
                  </span>
                </div>
                <div className="flex items-center gap-1 mt-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                  <span className="text-[9px] text-slate-400 font-semibold">Online</span>
                </div>
              </div>
            </div>
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="p-1.5 hover:bg-slate-800/50 rounded-lg text-slate-400 hover:text-white transition cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
            {showProfileMenu && (
              <div className="absolute top-18 right-4 w-48 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl py-2 z-30 animate-fade-in">
                <div className="border-t border-slate-800 my-1.5"></div>
                <button
                  onClick={handleLogout}
                  className="w-full text-left px-4 py-2 text-xs hover:bg-rose-950/50 text-rose-400 hover:text-rose-300 flex items-center gap-2 font-bold"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar (Log Out)</span>
                </button>
              </div>
            )}
          </div>

          <nav className="p-4 space-y-1">
            {NAV_ITEMS.filter((item) => item.roles.includes(profile?.role || "admin")).map((item) => {
              const IconComponent = item.icon;
              const active = isActive(item.path);
              return (
                <NavLink
                  key={item.name}
                  to={item.path}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs font-bold tracking-wide transition cursor-pointer ${
                    active
                      ? "bg-[#1E62D4] text-white shadow-lg shadow-blue-500/10"
                      : "text-slate-400 hover:text-white hover:bg-slate-800/30"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <IconComponent
                      className={`w-4.5 h-4.5 ${active ? "text-white" : "text-slate-400"}`}
                    />
                    <span>{item.name}</span>
                  </div>
                  {active && (
                    <ChevronRight className="w-3.5 h-3.5 text-white/60" />
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="p-4">
          <div className="bg-blue-950/20 border border-blue-500/20 rounded-2xl p-4 text-left">
            <div className="flex items-center gap-2 text-cyan-400 mb-1.5">
              <ShieldCheck className="w-4.5 h-4.5" />
              <span className="text-[10px] font-extrabold uppercase tracking-wider">
                Sistem Aman & Terpercaya
              </span>
            </div>
            <p className="text-[9px] text-slate-400 leading-normal font-medium">
              Data penilaian terenkripsi dan hanya dapat diakses oleh pihak berwenang.
            </p>
          </div>
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="mt-3 w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-slate-800/50 hover:bg-slate-700/50 border border-slate-700/40 text-xs font-bold text-slate-400 hover:text-white transition cursor-pointer"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {darkMode ? "Mode Terang" : "Mode Gelap"}
          </button>
          <div className="text-[10px] text-slate-500 mt-4 text-center">
            © 2026 <span className="font-semibold text-slate-400">RekapLomba</span>. All rights reserved.
          </div>
        </div>
      </aside>

      {/* MAIN */}
      <main className="flex-grow flex flex-col justify-between overflow-y-auto h-screen relative bg-[#F4F6F9] dark:bg-slate-900">
        <div className="bg-white dark:bg-slate-800 border-b border-slate-100 dark:border-slate-700 py-4 px-4 sm:px-8 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl text-slate-600 dark:text-slate-300 transition cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex flex-col">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-none">
                {NAV_ITEMS.find((n) => isActive(n.path))?.name || "Dashboard"}
              </h1>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1 hidden sm:block">
                Selamat datang, {profile?.full_name || "Admin"}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="hidden md:flex items-center gap-2 px-3.5 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-100 dark:border-slate-600 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300">
              <Calendar className="w-4 h-4 text-[#1E62D4]" />
              <span>{dateString}</span>
            </div>
            <div className="hidden sm:flex items-center gap-2 px-3.5 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-100 dark:border-slate-600 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300">
              <Clock className="w-4 h-4 text-[#1E62D4]" />
              <span>{timeString}</span>
            </div>
            <button className="w-10 h-10 bg-slate-50 dark:bg-slate-700/50 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-100 dark:border-slate-600 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 transition relative cursor-pointer">
              <Bell className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>

        <div className="flex-grow p-4 sm:p-8">{children}</div>

        <div className="bg-white dark:bg-slate-800 border-t border-slate-100 dark:border-slate-700 py-4 px-4 sm:px-8 flex justify-between items-center text-[10px] text-slate-400 dark:text-slate-500">
          <div>
            © 2026 <span className="font-semibold text-slate-500 dark:text-slate-400">RekapLomba</span>. All rights reserved.
          </div>
          <div className="flex items-center gap-4">
            <span className="font-semibold text-slate-400 dark:text-slate-500">v1.0.0</span>
          </div>
        </div>
      </main>
    </div>
  );
}
