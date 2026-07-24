import { useState, useEffect, useMemo } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Trophy,
  X,
  AlertTriangle,
  Check,
  Loader2,
  Timer,
  Search,
  ToggleLeft,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import {
  getEvents,
  createEvent,
  updateEvent,
  deleteEvent,
  getEventStats,
} from "../../lib/api";
import type { Event } from "../../types";

interface Toast {
  message: string;
  type: "success" | "error" | "info";
}

export default function EventsPage({ showToast }: { showToast: (msg: string, type: Toast["type"]) => void }) {
  const { user } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<Event | null>(null);
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState<Record<string, { participants: number; categories: number; jurors: number }>>({});
  const [searchQuery, setSearchQuery] = useState("");

  const filteredEvents = useMemo(() => {
    if (!searchQuery.trim()) return events;
    const q = searchQuery.toLowerCase();
    return events.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        (e.description && e.description.toLowerCase().includes(q))
    );
  }, [events, searchQuery]);

  const [form, setForm] = useState({
    name: "",
    description: "",
    timer_duration: 300,
    status: "draft" as "draft" | "active" | "closed",
    category_assignment_mode: "multiple" as "single" | "multiple",
  });

  useEffect(() => {
    loadEvents();
  }, []);

  async function loadEvents() {
    try {
      setLoading(true);
      const data = await getEvents();
      setEvents(data);

      const statsMap: Record<string, { participants: number; categories: number; jurors: number }> = {};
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
      showToast("Gagal memuat data event", "error");
    } finally {
      setLoading(false);
    }
  }

  function openCreate() {
    setEditingEvent(null);
    setForm({ name: "", description: "", timer_duration: 300, status: "draft", category_assignment_mode: "multiple" });
    setShowModal(true);
  }

  function openEdit(event: Event) {
    setEditingEvent(event);
    setForm({
      name: event.name,
      description: event.description || "",
      timer_duration: event.timer_duration,
      status: event.status,
      category_assignment_mode: event.category_assignment_mode || "multiple",
    });
    setShowModal(true);
  }

  async function handleSave() {
    if (!form.name.trim()) {
      showToast("Nama event harus diisi", "error");
      return;
    }
    if (!user?.id) {
      showToast("Sesi login tidak ditemukan", "error");
      return;
    }
    const duplicate = events.find(
      (e) => e.name.toLowerCase().trim() === form.name.toLowerCase().trim() && e.id !== editingEvent?.id
    );
    if (duplicate) {
      showToast("Nama event sudah digunakan", "error");
      return;
    }
    try {
      setSaving(true);
      if (editingEvent) {
        await updateEvent(editingEvent.id, {
          name: form.name,
          description: form.description || undefined,
          timer_duration: form.timer_duration,
          status: form.status,
          category_assignment_mode: form.category_assignment_mode,
        });
        showToast("Event berhasil diperbarui", "success");
      } else {
        await createEvent({
          name: form.name,
          description: form.description || undefined,
          timer_duration: form.timer_duration,
          status: form.status,
          slug: form.name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, ""),
          created_by: user.id,
        });
        showToast("Event baru berhasil dibuat", "success");
      }
      setShowModal(false);
      loadEvents();
    } catch {
      showToast("Gagal menyimpan event", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!showDeleteConfirm) return;
    try {
      await deleteEvent(showDeleteConfirm.id);
      showToast("Event berhasil dihapus", "success");
      setShowDeleteConfirm(null);
      loadEvents();
    } catch {
      showToast("Gagal menghapus event", "error");
    }
  }

  function formatTimer(seconds: number) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${s}s`;
  }

  const statusBadge = (status: string) => {
    const styles: Record<string, string> = {
      draft: "bg-slate-100 text-slate-600 border-slate-200",
      active: "bg-emerald-50 text-emerald-700 border-emerald-200",
      closed: "bg-rose-50 text-rose-700 border-rose-200",
    };
    const labels: Record<string, string> = {
      draft: "Draft",
      active: "Aktif",
      closed: "Selesai",
    };
    return (
      <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${styles[status] || styles.draft}`}>
        {labels[status] || status}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Daftar Event</h2>
          <p className="text-xs text-slate-500 mt-1">Kelola semua event lomba</p>
        </div>
        <button
          onClick={openCreate}
          className="bg-[#1E62D4] hover:bg-[#1552BA] text-white font-bold py-2.5 px-4 rounded-xl flex items-center gap-2 text-xs shadow-lg shadow-blue-500/15 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Buat Event</span>
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
        </div>
      ) : events.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-slate-100 text-center">
          <Trophy className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-900 mb-2">Belum Ada Event</h3>
          <p className="text-sm text-slate-500 mb-6">Mulai dengan membuat event baru untuk mengelola lomba.</p>
          <button
            onClick={openCreate}
            className="bg-[#1E62D4] hover:bg-[#1552BA] text-white font-bold py-3 px-6 rounded-xl text-sm shadow-lg shadow-blue-500/15 transition cursor-pointer"
          >
            + Buat Event Baru
          </button>
        </div>
      ) : (
        <>
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari event..."
              className="w-full max-w-xs pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition bg-white"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredEvents.map((event) => (
            <div
              key={event.id}
              className="bg-white rounded-2xl p-6 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] transition duration-300 flex flex-col"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#EBF3FF] flex items-center justify-center text-[#2F7CF6]">
                    <Trophy className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 leading-tight">{event.name}</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {new Date(event.created_at).toLocaleDateString("id-ID")}
                    </p>
                  </div>
                </div>
                {statusBadge(event.status)}
              </div>

              {event.description && (
                <p className="text-xs text-slate-500 mb-4 line-clamp-2">{event.description}</p>
              )}

              <div className="flex items-center gap-4 mb-4 text-[10px] text-slate-400">
                <div className="flex items-center gap-1">
                  <Timer className="w-3 h-3" />
                  <span>{formatTimer(event.timer_duration)}</span>
                </div>
                {stats[event.id] && (
                  <>
                    <span>{stats[event.id].categories} kategori</span>
                    <span>{stats[event.id].participants} peserta</span>
                  </>
                )}
              </div>

              <div className="mt-auto flex gap-2">
                <button
                  onClick={() => openEdit(event)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-600 transition cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  onClick={() => setShowDeleteConfirm(event)}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-600 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </>
      )}

      {/* Modal Create/Edit */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 animate-fade-in">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h3 className="text-lg font-extrabold text-slate-900">
                {editingEvent ? "Edit Event" : "Buat Event Baru"}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">Nama Event *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                  placeholder="Contoh: FTBI 2026"
                  maxLength={100}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">Deskripsi</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition resize-none"
                  rows={3}
                  placeholder="Deskripsi singkat event..."
                  maxLength={500}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5">Timer Default (detik)</label>
                  <input
                    type="number"
                    value={form.timer_duration}
                    onChange={(e) => setForm({ ...form, timer_duration: parseInt(e.target.value) || 300 })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                    min={30}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as Event["status"] })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition bg-white"
                  >
                    <option value="draft">Draft</option>
                    <option value="active">Aktif</option>
                    <option value="closed">Selesai</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  <ToggleLeft className="w-3.5 h-3.5 inline mr-1" />
                  Aturan Pendaftaran
                </label>
                <div className="space-y-2">
                  <label className={`flex items-center gap-3 px-4 py-3 rounded-xl border cursor-pointer transition text-xs font-semibold ${
                    form.category_assignment_mode === "multiple"
                      ? "bg-blue-50 border-blue-300 text-blue-700"
                      : "border-slate-200 text-slate-600 hover:border-blue-200"
                  }`}>
                    <input
                      type="radio"
                      name="category_assignment_mode"
                      value="multiple"
                      checked={form.category_assignment_mode === "multiple"}
                      onChange={() => setForm({ ...form, category_assignment_mode: "multiple" })}
                      className="w-4 h-4 border-slate-300 text-blue-600 focus:ring-blue-500 accent-blue-600"
                    />
                    <div>
                      <span className="block font-bold">Semua peserta boleh ikut semua kategori</span>
                      <span className="block text-[10px] text-slate-400 mt-0.5">Peserta bisa didaftarkan ke lebih dari satu kategori lomba</span>
                    </div>
                  </label>
                  <label className={`flex items-center gap-3 px-4 py-3 rounded-xl border cursor-pointer transition text-xs font-semibold ${
                    form.category_assignment_mode === "single"
                      ? "bg-blue-50 border-blue-300 text-blue-700"
                      : "border-slate-200 text-slate-600 hover:border-blue-200"
                  }`}>
                    <input
                      type="radio"
                      name="category_assignment_mode"
                      value="single"
                      checked={form.category_assignment_mode === "single"}
                      onChange={() => setForm({ ...form, category_assignment_mode: "single" })}
                      className="w-4 h-4 border-slate-300 text-blue-600 focus:ring-blue-500 accent-blue-600"
                    />
                    <div>
                      <span className="block font-bold">Satu peserta hanya boleh 1 kategori</span>
                      <span className="block text-[10px] text-slate-400 mt-0.5">Peserta yang sudah terdaftar tidak muncul sebagai pilihan di kategori lain</span>
                    </div>
                  </label>
                </div>
              </div>
            </div>
            <div className="flex gap-3 p-6 border-t border-slate-100">
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-600 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 py-2.5 rounded-xl bg-[#1E62D4] hover:bg-[#1552BA] text-white text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingEvent ? "Simpan Perubahan" : "Buat Event"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6 animate-fade-in">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900">Hapus Event?</h3>
            </div>
            <p className="text-sm text-slate-500 mb-6">
              Semua data terkait event <strong>{showDeleteConfirm.name}</strong> akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteConfirm(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-600 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleDelete}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
