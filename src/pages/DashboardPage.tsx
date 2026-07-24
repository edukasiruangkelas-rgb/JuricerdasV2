import { useState, useEffect } from "react";
import {
  Trophy,
  Users,
  User,
  Folder,
  Plus,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { getEvents, getEventStats } from "../lib/api";
import type { Event } from "../types";

interface Toast {
  message: string;
  type: "success" | "error" | "info";
}

export default function DashboardPage() {
  const { profile } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [stats, setStats] = useState<
    Record<string, { participants: number; categories: number; jurors: number }>
  >({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      const data = await getEvents();
      setEvents(data);

      const statsMap: Record<
        string,
        { participants: number; categories: number; jurors: number }
      > = {};
      await Promise.all(
        data.map(async (ev) => {
          try {
            statsMap[ev.id] = await getEventStats(ev.id);
          } catch {
            statsMap[ev.id] = { participants: 0, categories: 0, jurors: 0 };
          }
        })
      );
      setStats(statsMap);
    } catch {
    } finally {
      setLoading(false);
    }
  }

  const totalParticipants = Object.values(stats).reduce((s: number, v: { participants: number; categories: number; jurors: number }) => s + v.participants, 0);
  const totalJurors = Object.values(stats).reduce((s: number, v: { participants: number; categories: number; jurors: number }) => s + v.jurors, 0);
  const activeEvents = events.filter((e) => e.status === "active").length;

  const chartData = events.slice(0, 8).map((ev) => ({
    name: ev.name.length > 12 ? ev.name.slice(0, 12) + "..." : ev.name,
    participants: stats[ev.id]?.participants || 0,
    categories: stats[ev.id]?.categories || 0,
  }));
  const maxVal = Math.max(1, ...chartData.map((d) => d.participants));
  const barWidth = Math.max(20, Math.min(40, 300 / Math.max(1, chartData.length)));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between hover:shadow-[0_8px_30px_rgba(0,0,0,0.04)] transition duration-300 group">
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-slate-400 tracking-wide uppercase block">Total Event</span>
            <span className="text-3xl font-extrabold text-slate-900 block tracking-tight group-hover:text-blue-600 transition">
              {loading ? "..." : events.length}
            </span>
          </div>
          <div className="w-14 h-14 rounded-full bg-[#EBF3FF] flex items-center justify-center text-[#2F7CF6] shadow-sm shrink-0">
            <Trophy className="w-7 h-7" strokeWidth={2.2} />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between hover:shadow-[0_8px_30px_rgba(0,0,0,0.04)] transition duration-300 group">
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-slate-400 tracking-wide uppercase block">Total Peserta</span>
            <span className="text-3xl font-extrabold text-slate-900 block tracking-tight group-hover:text-emerald-600 transition">
              {loading ? "..." : totalParticipants}
            </span>
          </div>
          <div className="w-14 h-14 rounded-full bg-[#E2F7E6] flex items-center justify-center text-[#1E8A3B] shadow-sm shrink-0">
            <Users className="w-7 h-7" strokeWidth={2.2} />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between hover:shadow-[0_8px_30px_rgba(0,0,0,0.04)] transition duration-300 group">
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-slate-400 tracking-wide uppercase block">Total Juri</span>
            <span className="text-3xl font-extrabold text-slate-900 block tracking-tight group-hover:text-amber-500 transition">
              {loading ? "..." : totalJurors}
            </span>
          </div>
          <div className="w-14 h-14 rounded-full bg-[#FFF2E6] flex items-center justify-center text-[#E17A16] shadow-sm shrink-0">
            <User className="w-6 h-6" strokeWidth={2.2} />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between hover:shadow-[0_8px_30px_rgba(0,0,0,0.04)] transition duration-300 group">
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-slate-400 tracking-wide uppercase block">Event Aktif</span>
            <span className="text-xl font-extrabold text-amber-600 tracking-wide block uppercase leading-none mt-1 py-1 px-3.5 rounded bg-amber-50 border border-amber-100 inline-block">
              {activeEvents > 0 ? `${activeEvents} EVENT` : "BELUM ADA"}
            </span>
          </div>
          <div className="w-14 h-14 rounded-full bg-[#F3EBFD] flex items-center justify-center text-[#7C3AED] shadow-sm shrink-0">
            <Folder className="w-6 h-6" strokeWidth={2.2} />
          </div>
        </div>
      </div>

      {events.length > 0 && chartData.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Chart */}
          <div className="bg-white rounded-2xl border border-slate-100 p-6">
            <h3 className="text-sm font-extrabold text-slate-900 mb-4">Peserta per Event</h3>
            <div className="flex items-end gap-3" style={{ height: 180 }}>
              {chartData.map((d, i) => {
                const h = maxVal > 0 ? (d.participants / maxVal) * 140 : 0;
                return (
                  <div key={i} className="flex flex-col items-center flex-1" title={`${d.name}: ${d.participants} peserta`}>
                    <span className="text-[9px] font-bold text-slate-400 mb-1">{d.participants}</span>
                    <div
                      className="w-full rounded-t-lg bg-blue-500 hover:bg-blue-600 transition-colors"
                      style={{ height: `${Math.max(4, h)}px`, maxWidth: barWidth }}
                    />
                    <span className="text-[8px] text-slate-400 mt-1.5 truncate w-full text-center">{d.name}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recent Events */}
          <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h3 className="text-sm font-extrabold text-slate-900">Event Terbaru</h3>
            </div>
            <div className="divide-y divide-slate-50">
              {events.slice(0, 5).map((event) => (
                <div key={event.id} className="px-6 py-4 flex items-center justify-between hover:bg-slate-50/50 transition">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-500">
                      <Trophy className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">{event.name}</h4>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {stats[event.id]?.categories || 0} kategori · {stats[event.id]?.participants || 0} peserta
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                        event.status === "active"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : event.status === "closed"
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {event.status === "active" ? "Aktif" : event.status === "closed" ? "Selesai" : "Draft"}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-300" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {events.length === 0 && !loading && (
        <div className="bg-white rounded-2xl p-8 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
          <div className="text-center space-y-4">
            <div className="w-20 h-20 rounded-full bg-amber-100 flex items-center justify-center mx-auto">
              <Trophy className="w-10 h-10 text-amber-500" />
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900">Selamat Datang di RekapLomba!</h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Mulai dengan membuat event baru. Anda bisa menambahkan peserta, juri, kriteria penilaian, dan mengelola semuanya dari sini.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
