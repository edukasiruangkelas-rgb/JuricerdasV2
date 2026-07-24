import { useState, useEffect } from "react";
import {
  BarChart3,
  Trophy,
  Medal,
  Loader2,
} from "lucide-react";
import { getEvents, getCategories, getLeaderboardData } from "../../lib/api";
import { computeLeaderboard } from "../../lib/leaderboard";
import type { Event, Category, Criteria } from "../../types";

interface Toast {
  message: string;
  type: "success" | "error" | "info";
}

export default function LeaderboardPage({ showToast }: { showToast: (msg: string, type: Toast["type"]) => void }) {
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [criteriaInfo, setCriteriaInfo] = useState<Criteria[]>([]);

  useEffect(() => {
    loadEvents();
  }, []);

  useEffect(() => {
    if (selectedEvent) loadCategories(selectedEvent.id);
  }, [selectedEvent]);

  useEffect(() => {
    if (selectedCategory) loadLeaderboard(selectedCategory.id);
  }, [selectedCategory]);

  async function loadEvents() {
    try {
      setLoading(true);
      const data = await getEvents();
      setEvents(data);
      if (data.length > 0 && !selectedEvent) setSelectedEvent(data[0]);
    } catch {
      showToast("Gagal memuat data event", "error");
    } finally {
      setLoading(false);
    }
  }

  async function loadCategories(eventId: string) {
    try {
      setLoadingCategories(true);
      setSelectedCategory(null);
      setLeaderboard([]);
      const data = await getCategories(eventId);
      setCategories(data);
      if (data.length > 0) setSelectedCategory(data[0]);
    } catch {
      showToast("Gagal memuat kategori", "error");
    } finally {
      setLoadingCategories(false);
    }
  }

  async function loadLeaderboard(categoryId: string) {
    try {
      setLoadingData(true);
      setLeaderboard([]);
      const data = await getLeaderboardData(categoryId);
      setCriteriaInfo(data.criteria);
      const entries = computeLeaderboard(data.scores, data.criteria, data.participants.map(p => p.participants));
      setLeaderboard(entries);
    } catch {
      showToast("Gagal memuat data penilaian", "error");
    } finally {
      setLoadingData(false);
    }
  }

  const rankIcon = (rank: number) => {
    if (rank === 1) return <Trophy className="w-5 h-5 text-amber-400" />;
    if (rank === 2) return <Medal className="w-5 h-5 text-slate-400" />;
    if (rank === 3) return <Medal className="w-5 h-5 text-amber-700" />;
    return <span className="text-xs font-bold text-slate-400 w-5 h-5 flex items-center justify-center">{rank}</span>;
  };

  const rankBg = (rank: number) => {
    if (rank === 1) return "bg-amber-50 border-amber-200";
    if (rank === 2) return "bg-slate-50 border-slate-200";
    if (rank === 3) return "bg-orange-50 border-orange-200";
    return "bg-white border-slate-100";
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Papan Peringkat</h2>
          <p className="text-xs text-slate-500 mt-1">Ranking peserta berdasarkan skor tertimbang</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
        </div>
      ) : events.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-slate-100 text-center">
          <BarChart3 className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-900 mb-2">Belum Ada Event</h3>
          <p className="text-sm text-slate-500">Buat event terlebih dahulu di menu Event.</p>
        </div>
      ) : (
        <>
          {events.map((event) => (
            <button
              key={event.id}
              onClick={() => setSelectedEvent(event)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                selectedEvent?.id === event.id
                  ? "bg-[#1E62D4] text-white shadow-lg shadow-blue-500/15"
                  : "bg-white text-slate-600 border border-slate-200 hover:border-blue-300"
              }`}
            >
              {event.name}
            </button>
          ))}

          {selectedEvent && (
            <div className="flex gap-2 overflow-x-auto pb-2">
              {loadingCategories ? (
                <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
              ) : categories.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada kategori</p>
              ) : (
                categories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-2 rounded-lg text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                      selectedCategory?.id === cat.id
                        ? "bg-amber-100 text-amber-700 border border-amber-200"
                        : "bg-white text-slate-500 border border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    {cat.name}
                  </button>
                ))
              )}
            </div>
          )}

          {selectedCategory && (
            <>
              {loadingData ? (
                <div className="flex items-center justify-center py-20">
                  <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                </div>
              ) : leaderboard.length === 0 ? (
                <div className="bg-white rounded-2xl p-12 border border-slate-100 text-center">
                  <BarChart3 className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                  <h3 className="text-lg font-bold text-slate-900 mb-2">Belum Ada Data Penilaian</h3>
                  <p className="text-sm text-slate-500 max-w-md mx-auto">
                    Peringkat akan muncul setelah juri melakukan penilaian dan submit skor untuk kategori ini.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
                    <div className="bg-white rounded-2xl p-4 border border-slate-100">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Peserta</p>
                      <p className="text-2xl font-extrabold text-slate-900 mt-1">{leaderboard.length}</p>
                    </div>
                    <div className="bg-white rounded-2xl p-4 border border-slate-100">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Rata-rata Skor</p>
                      <p className="text-2xl font-extrabold text-slate-900 mt-1">
                        {leaderboard.length > 0
                          ? (leaderboard.reduce((s: number, e: any) => s + e.totalScore, 0) / leaderboard.length).toFixed(1)
                          : "0"}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl p-4 border border-slate-100">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Skor Tertinggi</p>
                      <p className="text-2xl font-extrabold text-slate-900 mt-1">
                        {leaderboard.length > 0 ? leaderboard[0].totalScore.toFixed(1) : "0"}
                      </p>
                    </div>
                    <div className="bg-white rounded-2xl p-4 border border-slate-100">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Skor Terendah</p>
                      <p className="text-2xl font-extrabold text-slate-900 mt-1">
                        {leaderboard.length > 0 ? leaderboard[leaderboard.length - 1].totalScore.toFixed(1) : "0"}
                      </p>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="border-b border-slate-100 bg-slate-50/50">
                            <th className="px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider w-16">Peringkat</th>
                            <th className="px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Peserta</th>
                            {criteriaInfo.map((c) => (
                              <th key={c.id} className="px-3 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider text-center">
                                <div>{c.name}</div>
                                <div className="text-[8px] text-slate-300">({c.weight}%)</div>
                              </th>
                            ))}
                            <th className="px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider text-center w-20">Total</th>
                            <th className="px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider text-center">Juri</th>
                          </tr>
                        </thead>
                        <tbody>
                          {leaderboard.map((entry: any) => (
                            <tr key={entry.participantId} className={`border-b border-slate-50 hover:bg-slate-50/50 transition ${rankBg(entry.rank)}`}>
                              <td className="px-4 py-4">
                                <div className="flex items-center justify-center w-8 h-8">
                                  {rankIcon(entry.rank)}
                                </div>
                              </td>
                              <td className="px-4 py-4">
                                <div className="flex items-center gap-2">
                                  <div
                                    className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-extrabold ${
                                      entry.rank === 1 ? "bg-amber-400" : entry.rank === 2 ? "bg-slate-400" : entry.rank === 3 ? "bg-amber-700" : "bg-blue-500"
                                    }`}
                                  >
                                    {entry.name.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2)}
                                  </div>
                                  <div>
                                    <p className="text-sm font-bold text-slate-900">{entry.name}</p>
                                    {entry.groupName && (
                                      <p className="text-[10px] text-slate-400">{entry.groupName}</p>
                                    )}
                                  </div>
                                </div>
                              </td>
                              {criteriaInfo.map((c) => {
                                const cs = entry.criteriaScores.find((s: any) => s.criteriaId === c.id);
                                return (
                                  <td key={c.id} className="px-3 py-4 text-center">
                                    {cs ? (
                                      <div>
                                        <span className={`text-xs font-extrabold ${
                                          cs.avgScore >= c.maxScore * 0.8 ? "text-emerald-600" : cs.avgScore >= c.maxScore * 0.5 ? "text-amber-600" : "text-slate-500"
                                        }`}>
                                          {cs.avgScore.toFixed(1)}
                                        </span>
                                        <span className="text-[10px] text-slate-300 ml-0.5">/{cs.maxScore}</span>
                                        <div className="text-[9px] text-blue-600 font-bold">{cs.weighted.toFixed(1)}</div>
                                      </div>
                                    ) : (
                                      <span className="text-xs text-slate-300">-</span>
                                    )}
                                  </td>
                                );
                              })}
                              <td className="px-4 py-4 text-center">
                                <span className={`text-lg font-extrabold ${
                                  entry.rank === 1 ? "text-amber-500" : entry.rank <= 3 ? "text-slate-800" : "text-slate-700"
                                }`}>
                                  {entry.totalScore.toFixed(1)}
                                </span>
                              </td>
                              <td className="px-4 py-4 text-center">
                                <span className="text-[11px] font-bold text-slate-400">
                                  {entry.juryCount}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden p-5">
                    <h4 className="text-xs font-extrabold text-slate-700 mb-3">Legenda</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-[11px] text-slate-500">
                      <div className="flex items-center gap-2">
                        <Trophy className="w-4 h-4 text-amber-400" />
                        <span>Peringkat 1 (Emas)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Medal className="w-4 h-4 text-slate-400" />
                        <span>Peringkat 2 (Perak)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Medal className="w-4 h-4 text-amber-700" />
                        <span>Peringkat 3 (Perunggu)</span>
                      </div>
                    </div>
                    <div className="mt-3 text-[11px] text-slate-400">
                      <span className="font-bold">Skor tertimbang</span> = (rata-rata skor / skor maksimal) × bobot. Total = jumlah seluruh skor tertimbang.
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
