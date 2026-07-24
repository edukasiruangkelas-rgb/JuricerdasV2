import { useState, useEffect } from "react";
import {
  FileSpreadsheet,
  Printer,
  Loader2,
  Download,
  Trophy,
  Medal,
} from "lucide-react";
import {
  getEvents,
  getCategories,
  getLeaderboardData,
  getCategoryJuryNames,
} from "../../lib/api";
import { computeLeaderboard } from "../../lib/leaderboard";
import type { Event, Category, Criteria } from "../../types";
import * as XLSX from "xlsx";

interface Toast {
  message: string;
  type: "success" | "error" | "info";
}

export default function ReportsPage({ showToast }: { showToast: (msg: string, type: Toast["type"]) => void }) {
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [criteriaInfo, setCriteriaInfo] = useState<Criteria[]>([]);
  const [juryNames, setJuryNames] = useState<string[]>([]);
  const [exporting, setExporting] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);

  useEffect(() => {
    loadEvents();
  }, []);

  useEffect(() => {
    if (selectedEvent) loadCategories(selectedEvent.id);
  }, [selectedEvent]);

  useEffect(() => {
    if (selectedCategory) {
      loadLeaderboard(selectedCategory.id);
      loadJuryNames(selectedCategory.id);
    }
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
      const data = await getLeaderboardData(categoryId);
      setCriteriaInfo(data.criteria);
      const entries = computeLeaderboard(data.scores, data.criteria, data.participants.map((p) => p.participants));
      setLeaderboard(entries);
    } catch {
      showToast("Gagal memuat data penilaian", "error");
    } finally {
      setLoadingData(false);
    }
  }

  async function loadJuryNames(categoryId: string) {
    try {
      const data = await getCategoryJuryNames(categoryId);
      setJuryNames(data.map((d) => d.users.full_name));
    } catch {
      setJuryNames([]);
    }
  }

  function exportToExcel() {
    if (!selectedEvent || !selectedCategory || leaderboard.length === 0) return;
    try {
      setExporting(true);

      const headers = ["Peringkat", "Nama Peserta", "Kelompok"];
      for (const c of criteriaInfo) {
        headers.push(`${c.name} (Rata2)`);
        headers.push(`${c.name} (Tertimbang)`);
      }
      headers.push("Total Skor", "Jumlah Juri");

      const rows = leaderboard.map((entry: any) => {
        const row: (string | number)[] = [
          entry.rank,
          entry.name,
          entry.groupName || "-",
        ];
        for (const c of criteriaInfo) {
          const cs = entry.criteriaScores.find((s: any) => s.criteriaId === c.id);
          row.push(cs ? cs.avgScore : "-");
          row.push(cs ? cs.weighted : "-");
        }
        row.push(entry.totalScore, entry.juryCount);
        return row;
      });

      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      ws["!cols"] = [
        { wch: 10 },
        { wch: 25 },
        { wch: 20 },
        ...criteriaInfo.flatMap(() => [{ wch: 15 }, { wch: 15 }]),
        { wch: 12 },
        { wch: 12 },
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Peringkat");

      const categoryName = selectedCategory.name.replace(/[^a-zA-Z0-9]/g, "_");
      const eventName = selectedEvent.name.replace(/[^a-zA-Z0-9]/g, "_");
      XLSX.writeFile(wb, `Laporan_${eventName}_${categoryName}.xlsx`);

      showToast("Laporan berhasil diexport ke Excel", "success");
    } catch {
      showToast("Gagal mengexport laporan", "error");
    } finally {
      setExporting(false);
    }
  }

  function handlePrint() {
    setPreviewMode(true);
    setTimeout(() => {
      window.print();
      setTimeout(() => setPreviewMode(false), 500);
    }, 300);
  }

  const rankIcon = (rank: number) => {
    if (rank === 1) return <Trophy className="w-4 h-4 text-amber-400" />;
    if (rank === 2) return <Medal className="w-4 h-4 text-slate-400" />;
    if (rank === 3) return <Medal className="w-4 h-4 text-amber-700" />;
    return null;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Laporan</h2>
          <p className="text-xs text-slate-500 mt-1">Export data penilaian ke Excel atau cetak laporan</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
        </div>
      ) : events.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-slate-100 text-center">
          <FileSpreadsheet className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-900 mb-2">Belum Ada Event</h3>
          <p className="text-sm text-slate-500">Buat event terlebih dahulu di menu Event.</p>
        </div>
      ) : (
        <>
          <div className="flex gap-2 overflow-x-auto pb-2">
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
          </div>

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
                  <FileSpreadsheet className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                  <h3 className="text-lg font-bold text-slate-900 mb-2">Belum Ada Data</h3>
                  <p className="text-sm text-slate-500 max-w-md mx-auto">
                    Belum ada penilaian yang disubmit untuk kategori ini.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex gap-3 print-hidden">
                    <button
                      onClick={exportToExcel}
                      disabled={exporting}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 px-4 rounded-xl flex items-center gap-2 text-xs shadow-lg shadow-emerald-500/15 transition cursor-pointer disabled:opacity-50"
                    >
                      {exporting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      Export Excel
                    </button>
                    <button
                      onClick={handlePrint}
                      className="bg-slate-700 hover:bg-slate-800 text-white font-bold py-2.5 px-4 rounded-xl flex items-center gap-2 text-xs shadow-lg shadow-slate-500/15 transition cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                      Cetak / PDF
                    </button>
                  </div>

                  <div
                    id="report-content"
                    className={`bg-white rounded-2xl border border-slate-100 overflow-hidden ${
                      previewMode ? "shadow-none border-0" : ""
                    }`}
                  >
                    <div className="p-6 border-b border-slate-100 print:pb-4">
                      <h3 className="text-lg font-extrabold text-slate-900">Laporan Penilaian</h3>
                      <p className="text-sm text-slate-500 mt-1">
                        {selectedEvent?.name} — {selectedCategory.name}
                      </p>
                      <div className="flex flex-wrap gap-4 mt-3 text-[11px] text-slate-400">
                        <span>Total Peserta: <strong className="text-slate-700">{leaderboard.length}</strong></span>
                        <span>Juri: <strong className="text-slate-700">{juryNames.join(", ") || "-"}</strong></span>
                        <span>Tanggal: <strong className="text-slate-700">{new Date().toLocaleDateString("id-ID")}</strong></span>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="border-b border-slate-100 bg-slate-50/50">
                            <th className="px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider w-12">#</th>
                            <th className="px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Peserta</th>
                            {criteriaInfo.map((c) => (
                              <th key={c.id} className="px-3 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider text-center">
                                <div>{c.name}</div>
                                <div className="text-[8px] text-slate-300">(bobot {c.weight}%)</div>
                              </th>
                            ))}
                            <th className="px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider text-center w-20">Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {leaderboard.map((entry: any) => (
                            <tr
                              key={entry.participantId}
                              className={`border-b border-slate-50 hover:bg-slate-50/50 transition ${
                                entry.rank === 1
                                  ? "bg-amber-50/50"
                                  : entry.rank === 2
                                    ? "bg-slate-50/30"
                                    : entry.rank === 3
                                      ? "bg-orange-50/30"
                                      : ""
                              }`}
                            >
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-1.5">
                                  {rankIcon(entry.rank)}
                                  <span className={`text-xs font-extrabold ${
                                    entry.rank === 1 ? "text-amber-500" : "text-slate-500"
                                  }`}>
                                    {entry.rank}
                                  </span>
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <p className="text-sm font-bold text-slate-900">{entry.name}</p>
                                {entry.groupName && (
                                  <p className="text-[10px] text-slate-400">{entry.groupName}</p>
                                )}
                              </td>
                              {criteriaInfo.map((c) => {
                                const cs = entry.criteriaScores.find((s: any) => s.criteriaId === c.id);
                                return (
                                  <td key={c.id} className="px-3 py-3 text-center">
                                    {cs ? (
                                      <div>
                                        <span className="text-xs font-bold text-slate-700">
                                          {cs.avgScore.toFixed(1)}
                                        </span>
                                        <span className="text-[9px] text-slate-300 ml-0.5">/{cs.maxScore}</span>
                                        <div className="text-[9px] font-bold text-blue-600">
                                          {cs.weighted.toFixed(1)}
                                        </div>
                                      </div>
                                    ) : (
                                      <span className="text-xs text-slate-300">-</span>
                                    )}
                                  </td>
                                );
                              })}
                              <td className="px-4 py-3 text-center">
                                <span className={`text-base font-extrabold ${
                                  entry.rank === 1 ? "text-amber-500" : "text-slate-800"
                                }`}>
                                  {entry.totalScore.toFixed(1)}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {previewMode && (
            <style>{`
              @media print {
                body { background: white; }
                .print-hidden { display: none !important; }
                #report-content { box-shadow: none; border: none; }
                table { page-break-inside: auto; }
                tr { page-break-inside: avoid; page-break-after: auto; }
              }
            `}</style>
          )}
        </>
      )}
    </div>
  );
}
