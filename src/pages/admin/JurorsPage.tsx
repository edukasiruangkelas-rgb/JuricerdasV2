import { useState, useEffect } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  User,
  X,
  AlertTriangle,
  Loader2,
  Check,
  Mail,
  Upload,
} from "lucide-react";
import {
  getEvents,
  getJurors,
  getCategories,
  getJuryAssignmentsByEvent,
  assignJuryToCategory,
  removeJuryFromCategory,
  deleteJuror,
} from "../../lib/api";
import type { Event, User as UserType, Category, JuryAssignment } from "../../types";
import { supabase } from "../../lib/supabase";
import BulkImportModal from "../../components/BulkImportModal";

interface Toast {
  message: string;
  type: "success" | "error" | "info";
}

interface JurorWithAssignments extends UserType {
  assignments: (JuryAssignment & { categories: Category })[];
}

export default function JurorsPage({ showToast }: { showToast: (msg: string, type: Toast["type"]) => void }) {
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [jurors, setJurors] = useState<JurorWithAssignments[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingJurors, setLoadingJurors] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState<JurorWithAssignments | null>(null);
  const [saving, setSaving] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<JurorWithAssignments | null>(null);

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
  });

  useEffect(() => {
    loadEvents();
  }, []);

  useEffect(() => {
    if (selectedEvent) {
      loadJurorsAndAssignments(selectedEvent.id);
      loadCategories(selectedEvent.id);
    }
  }, [selectedEvent]);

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

  async function loadJurorsAndAssignments(eventId: string) {
    try {
      setLoadingJurors(true);
      const [allJurors, assignments] = await Promise.all([
        getJurors(),
        getJuryAssignmentsByEvent(eventId),
      ]);

      const jurorsMap = new Map<string, JurorWithAssignments>();
      allJurors.forEach((j) => {
        jurorsMap.set(j.id, { ...j, assignments: [] });
      });

      assignments.forEach((a) => {
        const juror = jurorsMap.get(a.user_id);
        if (juror) {
          juror.assignments.push({
            id: a.id,
            user_id: a.user_id,
            category_id: a.category_id,
            created_at: a.created_at,
            categories: categories.find((c) => c.id === a.category_id) || (a as any).categories,
          });
        }
      });

      setJurors(Array.from(jurorsMap.values()));
    } catch {
      showToast("Gagal memuat data juri", "error");
    } finally {
      setLoadingJurors(false);
    }
  }

  async function loadCategories(eventId: string) {
    try {
      const data = await getCategories(eventId);
      setCategories(data);
    } catch (e: any) {
      showToast(`Gagal memuat kategori: ${e?.message || e}`, "error");
    }
  }

  async function handleCreateJuror() {
    if (!form.full_name.trim() || !form.email.trim() || !form.password.trim()) {
      showToast("Semua field harus diisi", "error");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email.trim())) {
      showToast("Format email tidak valid", "error");
      return;
    }
    try {
      setSaving(true);
      const { error: authError } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          data: { full_name: form.full_name, role: "juri" },
        },
      });
      if (authError) throw authError;

      showToast("Juri baru berhasil didaftarkan", "success");
      setShowModal(false);
      setForm({ full_name: "", email: "", password: "" });
      if (selectedEvent) loadJurorsAndAssignments(selectedEvent.id);
    } catch (err: any) {
      showToast(err.message || "Gagal mendaftarkan juri", "error");
    } finally {
      setSaving(false);
    }
  }

  async function toggleAssignment(categoryId: string) {
    if (!showAssignModal || !selectedEvent) return;
    const existing = showAssignModal.assignments.find((a) => a.category_id === categoryId);
    try {
      if (existing) {
        await removeJuryFromCategory(showAssignModal.id, categoryId);
        showToast("Juri dihapus dari kategori", "success");
      } else {
        await assignJuryToCategory(showAssignModal.id, categoryId);
        showToast("Juri ditugaskan ke kategori", "success");
      }
      loadJurorsAndAssignments(selectedEvent.id);
      // Refresh the modal data
      const updated = jurors.map((j) => {
        if (j.id !== showAssignModal.id) return j;
        if (existing) {
          return { ...j, assignments: j.assignments.filter((a) => a.category_id !== categoryId) };
        }
        const cat = categories.find((c) => c.id === categoryId);
        return {
          ...j,
          assignments: [
            ...j.assignments,
            {
              id: "",
              user_id: j.id,
              category_id: categoryId,
              created_at: "",
              categories: cat!,
            },
          ],
        };
      }) as JurorWithAssignments[];
      const refreshed = updated.find((j) => j.id === showAssignModal.id);
      if (refreshed) setShowAssignModal(refreshed);
    } catch {
      showToast("Gagal mengubah penugasan", "error");
    }
  }

  async function handleDeleteJuror() {
    if (!showDeleteConfirm) return;
    try {
      setSaving(true);
      await deleteJuror(showDeleteConfirm.id);
      showToast("Juri berhasil dihapus", "success");
      setShowDeleteConfirm(null);
      if (selectedEvent) loadJurorsAndAssignments(selectedEvent.id);
    } catch (err: any) {
      showToast(err.message || "Gagal menghapus juri", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Juri</h2>
          <p className="text-xs text-slate-500 mt-1">Kelola juri dan penugasan mereka ke kategori</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
        </div>
      ) : events.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-slate-100 text-center">
          <User className="w-16 h-16 text-slate-300 mx-auto mb-4" />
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
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Juri untuk <strong>{selectedEvent.name}</strong>
              </span>
              <button
                onClick={() => {
                  setForm({ full_name: "", email: "", password: "" });
                  setShowModal(true);
                }}
                className="bg-[#1E62D4] hover:bg-[#1552BA] text-white font-bold py-2.5 px-4 rounded-xl flex items-center gap-2 text-xs shadow-lg shadow-blue-500/15 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Juri</span>
              </button>
              <button
                onClick={() => setShowImport(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 px-4 rounded-xl flex items-center gap-2 text-xs shadow-lg shadow-emerald-500/15 transition cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Import</span>
              </button>
            </div>
          )}

          {loadingJurors ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 text-blue-500 animate-spin" />
            </div>
          ) : jurors.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 border border-slate-100 text-center">
              <User className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-sm text-slate-500">Belum ada juri terdaftar</p>
            </div>
          ) : (
            <div className="space-y-3">
              {jurors.map((juror) => (
                <div
                  key={juror.id}
                  className="bg-white rounded-xl p-5 border border-slate-100 shadow-sm hover:shadow-md transition flex items-center gap-4"
                >
                  <div className="w-11 h-11 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-500 shrink-0">
                    <User className="w-6 h-6" />
                  </div>
                  <div className="flex-grow min-w-0">
                    <h4 className="text-sm font-extrabold text-slate-900">{juror.full_name}</h4>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <Mail className="w-3 h-3 text-slate-400" />
                      <span className="text-[11px] text-slate-400">{juror.email}</span>
                    </div>
                    {juror.assignments.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {juror.assignments.map((a) => (
                          <span
                            key={a.category_id}
                            className="text-[9px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-600 border border-blue-100"
                          >
                            {categories.find((c) => c.id === a.category_id)?.name || "Kategori"}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => setShowAssignModal(juror)}
                      className="px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-[10px] font-bold text-slate-600 transition cursor-pointer"
                    >
                      Atur Penugasan
                    </button>
                    <button
                      onClick={() => setShowDeleteConfirm(juror)}
                      className="p-2 hover:bg-rose-50 rounded-xl text-slate-400 hover:text-rose-600 transition cursor-pointer"
                      title="Hapus juri"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Modal Create Juror */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 animate-fade-in">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h3 className="text-lg font-extrabold text-slate-900">Tambah Juri Baru</h3>
              <button
                onClick={() => setShowModal(false)}
                className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">Nama Lengkap *</label>
                <input
                  type="text"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                  placeholder="Nama juri"
                  maxLength={100}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">Email *</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                  placeholder="email@example.com"
                  maxLength={255}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">Password *</label>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                  placeholder="Minimal 6 karakter"
                  maxLength={100}
                />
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
                onClick={handleCreateJuror}
                disabled={saving}
                className="flex-1 py-2.5 rounded-xl bg-[#1E62D4] hover:bg-[#1552BA] text-white text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Daftarkan Juri
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assignment Modal */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 animate-fade-in">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">Atur Penugasan</h3>
                <p className="text-xs text-slate-500 mt-0.5">{showAssignModal.full_name}</p>
              </div>
              <button
                onClick={() => setShowAssignModal(null)}
                className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-2">
              {categories.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">Buat kategori terlebih dahulu</p>
              ) : (
                categories.map((cat) => {
                  const isAssigned = showAssignModal.assignments.some((a) => a.category_id === cat.id);
                  return (
                    <button
                      key={cat.id}
                      onClick={() => toggleAssignment(cat.id)}
                      className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                        isAssigned
                          ? "bg-blue-50 text-blue-700 border border-blue-200"
                          : "bg-white text-slate-600 border border-slate-200 hover:border-blue-300"
                      }`}
                    >
                      <span>{cat.name}</span>
                      {isAssigned && <Check className="w-4 h-4 text-blue-600" />}
                    </button>
                  );
                })
              )}
            </div>
            <div className="p-6 border-t border-slate-100">
              <button
                onClick={() => setShowAssignModal(null)}
                className="w-full py-2.5 rounded-xl bg-[#1E62D4] hover:bg-[#1552BA] text-white text-xs font-bold transition cursor-pointer"
              >
                Selesai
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
              <h3 className="text-lg font-extrabold text-slate-900">Hapus Juri?</h3>
            </div>
            <p className="text-sm text-slate-500 mb-6">
              Juri <strong>{showDeleteConfirm.full_name}</strong> ({showDeleteConfirm.email}) akan dihapus permanen beserta semua penugasan dan skor terkait.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteConfirm(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-600 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleDeleteJuror}
                disabled={saving}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      <BulkImportModal
        isOpen={showImport}
        onClose={() => setShowImport(false)}
        title="Import Juri"
        columns={[
          { key: "full_name", label: "Nama Lengkap", required: true },
          { key: "email", label: "Email", required: true },
          { key: "password", label: "Password", required: true },
        ]}
        templateHeaders={["full_name", "email", "password"]}
        templateRows={[
          ["Juri A", "juria@email.com", "password123"],
          ["Juri B", "jurib@email.com", "password123"],
        ]}
        parseRow={(row) => {
          const full_name = (row.full_name || "").trim();
          const email = (row.email || "").trim();
          const password = (row.password || "").trim();
          if (!full_name || !email || !password) return null;
          return { full_name, email, password };
        }}
        onImport={async (data) => {
          const errors: string[] = [];
          let success = 0;
          for (const item of data) {
            try {
              const { error } = await supabase.auth.signUp({
                email: item.email as string,
                password: item.password as string,
                options: { data: { full_name: item.full_name, role: "juri" } },
              });
              if (error) {
                errors.push(`${item.email}: ${error.message}`);
              } else {
                success++;
              }
            } catch (err: any) {
              errors.push(`${item.email}: ${err.message || "Unknown error"}`);
            }
          }
          if (selectedEvent) loadJurorsAndAssignments(selectedEvent.id);
          return { success, errors };
        }}
      />
    </div>
  );
}
