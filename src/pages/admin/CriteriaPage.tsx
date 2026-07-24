import { useState, useEffect } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Sliders,
  X,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import {
  getEvents,
  getCategories,
  getCriteria,
  createCriteria,
  updateCriteria,
  deleteCriteria,
} from "../../lib/api";
import type { Event, Category, Criteria } from "../../types";

interface Toast {
  message: string;
  type: "success" | "error" | "info";
}

export default function CriteriaPage({ showToast }: { showToast: (msg: string, type: Toast["type"]) => void }) {
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [criteriaList, setCriteriaList] = useState<Criteria[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadingCriteria, setLoadingCriteria] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingCriteria, setEditingCriteria] = useState<Criteria | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<Criteria | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "",
    description: "",
    weight: 0,
    max_score: 100,
    sort_order: 0,
  });

  useEffect(() => {
    loadEvents();
  }, []);

  useEffect(() => {
    if (selectedEvent) loadCategories(selectedEvent.id);
  }, [selectedEvent]);

  useEffect(() => {
    if (selectedCategory) loadCriteria(selectedCategory.id);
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
      setCriteriaList([]);
      const data = await getCategories(eventId);
      setCategories(data);
      if (data.length > 0) setSelectedCategory(data[0]);
    } catch (e: any) {
      showToast(`Gagal memuat kategori: ${e?.message || e}`, "error");
    } finally {
      setLoadingCategories(false);
    }
  }

  async function loadCriteria(categoryId: string) {
    try {
      setLoadingCriteria(true);
      const data = await getCriteria(categoryId);
      setCriteriaList(data);
    } catch {
      showToast("Gagal memuat kriteria", "error");
    } finally {
      setLoadingCriteria(false);
    }
  }

  function openCreate() {
    setEditingCriteria(null);
    setForm({ name: "", description: "", weight: 0, max_score: 100, sort_order: criteriaList.length });
    setShowModal(true);
  }

  function openEdit(c: Criteria) {
    setEditingCriteria(c);
    setForm({
      name: c.name,
      description: c.description || "",
      weight: c.weight,
      max_score: c.max_score,
      sort_order: c.sort_order,
    });
    setShowModal(true);
  }

  async function handleSave() {
    if (!form.name.trim() || !selectedCategory) {
      showToast("Nama kriteria harus diisi", "error");
      return;
    }
    const duplicate = criteriaList.find(
      (c) => c.name.toLowerCase().trim() === form.name.toLowerCase().trim() && c.id !== editingCriteria?.id
    );
    if (duplicate) {
      showToast("Nama kriteria sudah ada dalam kategori ini", "error");
      return;
    }
    const existingTotal = criteriaList.reduce((sum, c) => sum + c.weight, 0);
    const otherTotal = editingCriteria
      ? existingTotal - editingCriteria.weight
      : existingTotal;
    const newTotal = otherTotal + form.weight;
    if (Math.abs(newTotal - 100) > 0.01) {
      showToast(`Total bobot harus 100% (saat ini ${newTotal}%)`, "error");
      return;
    }
    try {
      setSaving(true);
      if (editingCriteria) {
        await updateCriteria(editingCriteria.id, {
          name: form.name,
          description: form.description || undefined,
          weight: form.weight,
          max_score: form.max_score,
          sort_order: form.sort_order,
        });
        showToast("Kriteria berhasil diperbarui", "success");
      } else {
        await createCriteria({
          category_id: selectedCategory.id,
          name: form.name,
          description: form.description || undefined,
          weight: form.weight,
          max_score: form.max_score,
          sort_order: form.sort_order,
        });
        showToast("Kriteria baru berhasil dibuat", "success");
      }
      setShowModal(false);
      loadCriteria(selectedCategory.id);
    } catch {
      showToast("Gagal menyimpan kriteria", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!showDeleteConfirm || !selectedCategory) return;
    try {
      await deleteCriteria(showDeleteConfirm.id);
      showToast("Kriteria berhasil dihapus", "success");
      setShowDeleteConfirm(null);
      loadCriteria(selectedCategory.id);
    } catch {
      showToast("Gagal menghapus kriteria", "error");
    }
  }

  const totalWeight = criteriaList.reduce((sum, c) => sum + c.weight, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Kriteria & Bobot</h2>
          <p className="text-xs text-slate-500 mt-1">Kelola kriteria penilaian dan bobot per kategori</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
        </div>
      ) : events.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-slate-100 text-center">
          <Sliders className="w-16 h-16 text-slate-300 mx-auto mb-4" />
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

          {/* Category Tabs */}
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

          {/* Criteria Header */}
          {selectedCategory && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-500">
                  Kriteria untuk <strong>{selectedCategory.name}</strong>
                </span>
                {criteriaList.length > 0 && (
                  <span
                    className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                      totalWeight === 100
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : totalWeight > 100
                          ? "bg-rose-50 text-rose-700 border-rose-200"
                          : "bg-amber-50 text-amber-700 border-amber-200"
                    }`}
                  >
                    Total Bobot: {totalWeight}%
                  </span>
                )}
              </div>
              <button
                onClick={openCreate}
                className="bg-[#1E62D4] hover:bg-[#1552BA] text-white font-bold py-2.5 px-4 rounded-xl flex items-center gap-2 text-xs shadow-lg shadow-blue-500/15 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Kriteria</span>
              </button>
            </div>
          )}

          {/* Criteria List */}
          {selectedCategory && (
            <>
              {loadingCriteria ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-6 h-6 text-blue-500 animate-spin" />
                </div>
              ) : criteriaList.length === 0 ? (
                <div className="bg-white rounded-2xl p-12 border border-slate-100 text-center">
                  <Sliders className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <p className="text-sm text-slate-500">Belum ada kriteria dalam kategori ini</p>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-100">
                        <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">No</th>
                        <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Nama Kriteria</th>
                        <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Deskripsi</th>
                        <th className="text-center px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Bobot</th>
                        <th className="text-center px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Max Skor</th>
                        <th className="text-right px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {criteriaList.map((c, idx) => (
                        <tr key={c.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition">
                          <td className="px-5 py-3.5 text-xs font-bold text-slate-400">{idx + 1}</td>
                          <td className="px-5 py-3.5 text-sm font-bold text-slate-900">{c.name}</td>
                          <td className="px-5 py-3.5 text-xs text-slate-500 max-w-[200px] truncate">{c.description || "-"}</td>
                          <td className="px-5 py-3.5 text-center">
                            <span className="text-sm font-extrabold text-blue-600">{c.weight}%</span>
                          </td>
                          <td className="px-5 py-3.5 text-center text-xs text-slate-500">{c.max_score}</td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => openEdit(c)}
                                className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setShowDeleteConfirm(c)}
                                className="p-2 hover:bg-rose-50 rounded-lg text-slate-400 hover:text-rose-600 transition cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Modal Create/Edit */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 animate-fade-in">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h3 className="text-lg font-extrabold text-slate-900">
                {editingCriteria ? "Edit Kriteria" : "Tambah Kriteria"}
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
                <label className="text-xs font-bold text-slate-700 block mb-1.5">Nama Kriteria *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                  placeholder="Contoh: Kreativitas"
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
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5">Bobot (%) *</label>
                  <input
                    type="number"
                    value={form.weight}
                    onChange={(e) => setForm({ ...form, weight: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                    min={0}
                    max={100}
                    step={0.5}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5">Max Skor</label>
                  <input
                    type="number"
                    value={form.max_score}
                    onChange={(e) => setForm({ ...form, max_score: parseInt(e.target.value) || 100 })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                    min={1}
                  />
                </div>
              </div>
              <div className="col-span-2">
                <div className={`text-[10px] font-bold px-3 py-1.5 rounded-lg text-center ${
                  (() => {
                    const otherTotal = editingCriteria
                      ? criteriaList.reduce((s, c) => s + c.weight, 0) - editingCriteria.weight
                      : criteriaList.reduce((s, c) => s + c.weight, 0);
                    const preview = otherTotal + form.weight;
                    if (Math.abs(preview - 100) < 0.01) return "bg-emerald-50 text-emerald-700";
                    return "bg-amber-50 text-amber-700";
                  })()
                }`}>
                  Total bobot setelah disimpan: {
                    (() => {
                      const otherTotal = editingCriteria
                        ? criteriaList.reduce((s, c) => s + c.weight, 0) - editingCriteria.weight
                        : criteriaList.reduce((s, c) => s + c.weight, 0);
                      return otherTotal + form.weight;
                    })()
                  }%
                  {(() => {
                    const otherTotal = editingCriteria
                      ? criteriaList.reduce((s, c) => s + c.weight, 0) - editingCriteria.weight
                      : criteriaList.reduce((s, c) => s + c.weight, 0);
                    const preview = otherTotal + form.weight;
                    if (Math.abs(preview - 100) < 0.01) return " ✓";
                    return " (harus 100%)";
                  })()}
                </div>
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
                {editingCriteria ? "Simpan" : "Tambah"}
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
              <h3 className="text-lg font-extrabold text-slate-900">Hapus Kriteria?</h3>
            </div>
            <p className="text-sm text-slate-500 mb-6">
              Kriteria <strong>{showDeleteConfirm.name}</strong> akan dihapus permanen beserta semua skor terkait.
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
