import { useState, useEffect } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Folder,
  X,
  AlertTriangle,
  Loader2,
  Upload,
  Users,
  CheckSquare,
  Search,
  Info,
} from "lucide-react";
import {
  getEvents,
  getCategories,
  getParticipants,
  getParticipantsByCategory,
  getCategoryParticipantCounts,
  getParticipantCategoriesByEvent,
  createCategory,
  updateCategory,
  deleteCategory,
  bulkCreateCategories,
  bulkAssignParticipantCategories,
  bulkRemoveParticipantCategories,
  getEventStats,
} from "../../lib/api";
import type { Event, Category, Participant } from "../../types";
import BulkImportModal from "../../components/BulkImportModal";

interface Toast {
  message: string;
  type: "success" | "error" | "info";
}

export default function CategoriesPage({ showToast }: { showToast: (msg: string, type: Toast["type"]) => void }) {
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<Category | null>(null);
  const [saving, setSaving] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showParticipantModal, setShowParticipantModal] = useState<Category | null>(null);
  const [categoryParticipantIds, setCategoryParticipantIds] = useState<Set<string>>(new Set());
  const [allParticipants, setAllParticipants] = useState<Participant[]>([]);
  const [participantSearch, setParticipantSearch] = useState("");
  const [loadingParticipants, setLoadingParticipants] = useState(false);
  const [participantCounts, setParticipantCounts] = useState<Record<string, number>>({});

  const [form, setForm] = useState({
    name: "",
    description: "",
    sort_order: 0,
  });

  useEffect(() => {
    loadEvents();
  }, []);

  useEffect(() => {
    if (selectedEvent) loadCategories(selectedEvent.id);
  }, [selectedEvent]);

  async function loadEvents() {
    try {
      setLoading(true);
      const data = await getEvents();
      setEvents(data);
      if (data.length > 0 && !selectedEvent) {
        setSelectedEvent(data[0]);
      }
    } catch {
      showToast("Gagal memuat data event", "error");
    } finally {
      setLoading(false);
    }
  }

  async function loadCategories(eventId: string) {
    try {
      setLoadingCategories(true);
      const data = await getCategories(eventId);
      const counts = await getCategoryParticipantCounts(data.map((c) => c.id));
      setCategories(data);
      setParticipantCounts(counts);
    } catch (e: any) {
      showToast(`Gagal memuat kategori: ${e?.message || e}`, "error");
    } finally {
      setLoadingCategories(false);
    }
  }

  function openCreate() {
    setEditingCategory(null);
    setForm({ name: "", description: "", sort_order: categories.length });
    setShowModal(true);
  }

  function openEdit(cat: Category) {
    setEditingCategory(cat);
    setForm({
      name: cat.name,
      description: cat.description || "",
      sort_order: cat.sort_order,
    });
    setShowModal(true);
  }

  async function handleSave() {
    if (!form.name.trim() || !selectedEvent) {
      showToast("Nama kategori harus diisi", "error");
      return;
    }
    const duplicate = categories.find(
      (c) => c.name.toLowerCase().trim() === form.name.toLowerCase().trim() && c.id !== editingCategory?.id
    );
    if (duplicate) {
      showToast("Nama kategori sudah ada dalam event ini", "error");
      return;
    }
    try {
      setSaving(true);
      if (editingCategory) {
        await updateCategory(editingCategory.id, {
          name: form.name,
          description: form.description || undefined,
          sort_order: form.sort_order,
        });
        showToast("Kategori berhasil diperbarui", "success");
      } else {
        await createCategory({
          event_id: selectedEvent.id,
          name: form.name,
          description: form.description || undefined,
          sort_order: form.sort_order,
        });
        showToast("Kategori baru berhasil dibuat", "success");
      }
      setShowModal(false);
      loadCategories(selectedEvent.id);
    } catch {
      showToast("Gagal menyimpan kategori", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!showDeleteConfirm || !selectedEvent) return;
    try {
      await deleteCategory(showDeleteConfirm.id);
      showToast("Kategori berhasil dihapus", "success");
      setShowDeleteConfirm(null);
      loadCategories(selectedEvent.id);
    } catch {
      showToast("Gagal menghapus kategori", "error");
    }
  }

  async function openParticipantModal(cat: Category) {
    if (!selectedEvent) return;
    setShowParticipantModal(cat);
    setParticipantSearch("");
    setLoadingParticipants(true);
    try {
      const [participants, assigned, allAssignments] = await Promise.all([
        getParticipants(selectedEvent.id),
        getParticipantsByCategory(cat.id),
        getParticipantCategoriesByEvent(selectedEvent.id),
      ]);
      let filtered = participants;
      if (selectedEvent.category_assignment_mode === "single") {
        const busyIds = new Set<string>();
        for (const [pid, catIds] of Object.entries(allAssignments)) {
          const hasOtherCategory = catIds.some((cid) => cid !== cat.id);
          if (hasOtherCategory) busyIds.add(pid);
        }
        filtered = participants.filter((p) => !busyIds.has(p.id));
      }
      setAllParticipants(filtered);
      setCategoryParticipantIds(new Set(assigned.map((a) => a.participant_id)));
    } catch {
      showToast("Gagal memuat data peserta", "error");
    } finally {
      setLoadingParticipants(false);
    }
  }

  function toggleCategoryParticipant(participantId: string) {
    setCategoryParticipantIds((prev) => {
      const next = new Set(prev);
      if (next.has(participantId)) next.delete(participantId);
      else next.add(participantId);
      return next;
    });
  }

  async function handleCategoryParticipantSave() {
    if (!showParticipantModal || !selectedEvent) return;
    setSaving(true);
    try {
      const current = await getParticipantsByCategory(showParticipantModal.id);
      const currentIds = new Set(current.map((a) => a.participant_id));
      const toAdd = Array.from(categoryParticipantIds).filter((id) => !currentIds.has(id));
      const toRemove = Array.from(currentIds).filter((id) => !categoryParticipantIds.has(id));
      if (toAdd.length > 0) await bulkAssignParticipantCategories(toAdd, showParticipantModal.id);
      if (toRemove.length > 0) await bulkRemoveParticipantCategories(toRemove, showParticipantModal.id);
      setParticipantCounts((prev) => ({ ...prev, [showParticipantModal.id]: categoryParticipantIds.size }));
      showToast("Peserta berhasil diperbarui", "success");
      setShowParticipantModal(null);
    } catch {
      showToast("Gagal memperbarui peserta", "error");
    } finally {
      setSaving(false);
    }
  }

  const filteredParticipants = allParticipants.filter(
    (p) =>
      p.name.toLowerCase().includes(participantSearch.toLowerCase()) ||
      (p.group_name || "").toLowerCase().includes(participantSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Event Selector */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Kategori</h2>
          <p className="text-xs text-slate-500 mt-1">Kelola kategori dalam setiap event</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
        </div>
      ) : events.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-slate-100 text-center">
          <Folder className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-900 mb-2">Belum Ada Event</h3>
          <p className="text-sm text-slate-500">Buat event terlebih dahulu di menu Event.</p>
        </div>
      ) : (
        <>
          {/* Event Tabs */}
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
                Kategori dalam <strong>{selectedEvent.name}</strong>
              </span>
              <button
                onClick={openCreate}
                className="bg-[#1E62D4] hover:bg-[#1552BA] text-white font-bold py-2.5 px-4 rounded-xl flex items-center gap-2 text-xs shadow-lg shadow-blue-500/15 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Kategori</span>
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

          {/* Categories List */}
          {loadingCategories ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 text-blue-500 animate-spin" />
            </div>
          ) : categories.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 border border-slate-100 text-center">
              <Folder className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-sm text-slate-500">Belum ada kategori dalam event ini</p>
            </div>
          ) : (
            <div className="space-y-3">
              {categories.map((cat, idx) => (
                <div
                  key={cat.id}
                  className="bg-white rounded-xl p-5 border border-slate-100 shadow-sm hover:shadow-md transition flex items-center gap-4"
                >
                  <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center text-blue-500 font-extrabold text-sm shrink-0">
                    {idx + 1}
                  </div>
                  <div className="flex-grow min-w-0">
                    <h4 className="text-sm font-extrabold text-slate-900">{cat.name}</h4>
                    {cat.description && (
                      <p className="text-[11px] text-slate-400 mt-0.5 truncate">{cat.description}</p>
                    )}
                    <div className="flex items-center gap-2 mt-1.5">
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-[10px] font-bold text-blue-600 border border-blue-200">
                        <Users className="w-3 h-3" />
                        {participantCounts[cat.id] || 0} peserta
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => openParticipantModal(cat)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[10px] font-bold text-blue-700 border border-blue-200 transition cursor-pointer"
                    >
                      <Users className="w-3 h-3" />
                      Atur Peserta
                    </button>
                    <button
                      onClick={() => openEdit(cat)}
                      className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setShowDeleteConfirm(cat)}
                      className="p-2 hover:bg-rose-50 rounded-lg text-slate-400 hover:text-rose-600 transition cursor-pointer"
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

      {/* Modal Create/Edit */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 animate-fade-in">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h3 className="text-lg font-extrabold text-slate-900">
                {editingCategory ? "Edit Kategori" : "Tambah Kategori"}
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
                <label className="text-xs font-bold text-slate-700 block mb-1.5">Nama Kategori *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                  placeholder="Contoh: Tari Tradisional"
                  maxLength={100}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">Deskripsi</label>
<textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition resize-none"
                  rows={2}
                  maxLength={500}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">Urutan</label>
                <input
                  type="number"
                  value={form.sort_order}
                  onChange={(e) => setForm({ ...form, sort_order: parseInt(e.target.value) || 0 })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                  min={0}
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
                onClick={handleSave}
                disabled={saving}
                className="flex-1 py-2.5 rounded-xl bg-[#1E62D4] hover:bg-[#1552BA] text-white text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingCategory ? "Simpan" : "Tambah"}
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
              <h3 className="text-lg font-extrabold text-slate-900">Hapus Kategori?</h3>
            </div>
            <p className="text-sm text-slate-500 mb-6">
              Kategori <strong>{showDeleteConfirm.name}</strong> dan semua data terkait akan dihapus permanen.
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

      {/* Participant Assignment Modal */}
      {showParticipantModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl mx-4 max-h-[85vh] flex flex-col animate-fade-in">
            <div className="flex items-center justify-between p-6 border-b border-slate-100 shrink-0">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">Atur Peserta</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {showParticipantModal.name} — {categoryParticipantIds.size} peserta terpilih
                </p>
              </div>
              <button
                onClick={() => setShowParticipantModal(null)}
                className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 border-b border-slate-100 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={participantSearch}
                  onChange={(e) => setParticipantSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                  placeholder="Cari peserta..."
                />
              </div>
            </div>
            {selectedEvent?.category_assignment_mode === "single" && (
              <div className="px-6 pb-3">
                <p className="text-[10px] text-amber-600 bg-amber-50 rounded-lg px-3 py-2">
                  <Info className="w-3 h-3 inline mr-1" />
                  Mode Satu Kategori aktif — peserta yang sudah terdaftar di kategori lain tidak ditampilkan.
                </p>
              </div>
            )}
            <div className="flex-grow overflow-y-auto p-6">
              {loadingParticipants ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-6 h-6 text-blue-500 animate-spin" />
                </div>
              ) : filteredParticipants.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8">
                  {participantSearch ? "Peserta tidak ditemukan" : "Belum ada peserta"}
                </p>
              ) : (
                <div className="space-y-1">
                  {filteredParticipants.map((p) => {
                    const checked = categoryParticipantIds.has(p.id);
                    return (
                      <label
                        key={p.id}
                        className={`flex items-center gap-3 px-4 py-3 rounded-xl border cursor-pointer transition text-xs font-semibold ${
                          checked
                            ? "bg-blue-50 border-blue-300 text-blue-700"
                            : "border-slate-200 text-slate-600 hover:border-blue-200"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCategoryParticipant(p.id)}
                          className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 accent-blue-600"
                        />
                        <div className="flex-1 min-w-0">
                          <span className="block truncate">{p.name}</span>
                          {p.group_name && (
                            <span className="block text-[10px] text-slate-400 truncate">{p.group_name}</span>
                          )}
                        </div>
                        {p.registration_number && (
                          <span className="text-[10px] text-slate-400 font-mono shrink-0">
                            {p.registration_number}
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="flex gap-3 p-6 border-t border-slate-100 shrink-0">
              <button
                onClick={() => setShowParticipantModal(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-600 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleCategoryParticipantSave}
                disabled={saving}
                className="flex-1 py-2.5 rounded-xl bg-[#1E62D4] hover:bg-[#1552BA] text-white text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}

      <BulkImportModal
        isOpen={showImport}
        onClose={() => setShowImport(false)}
        title="Import Kategori"
        columns={[
          { key: "name", label: "Nama Kategori", required: true },
          { key: "description", label: "Deskripsi" },
        ]}
        templateHeaders={["name", "description"]}
        templateRows={[
          ["Debat Bahasa Indonesia", "Lomba debat resmi"],
          ["Debat Bahasa Inggris", "English debate"],
        ]}
        parseRow={(row) => {
          const name = (row.name || "").trim();
          if (!name || !selectedEvent) return null;
          return {
            event_id: selectedEvent.id,
            name,
            description: (row.description || "").trim() || undefined,
          };
        }}
        onImport={async (data) => {
          if (!selectedEvent) return { success: 0, errors: ["Pilih event dulu"] };
          try {
            await bulkCreateCategories(
              data.map((d, i) => ({
                event_id: selectedEvent.id,
                name: d.name as string,
                description: (d.description as string) || undefined,
                sort_order: i + 1,
              }))
            );
            loadCategories(selectedEvent.id);
            return { success: data.length, errors: [] };
          } catch (err: any) {
            return { success: 0, errors: [err.message || "Gagal import"] };
          }
        }}
      />
    </div>
  );
}
