import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Users,
  X,
  AlertTriangle,
  Loader2,
  UserPlus,
  Check,
  Upload,
  Folder,
  CheckSquare,
  Layers,
  Info,
  Search,
} from "lucide-react";
import {
  getEvents,
  getParticipants,
  getCategories,
  createParticipant,
  updateParticipant,
  deleteParticipant,
  deleteAllParticipants,
  assignParticipantToCategory,
  removeParticipantFromCategory,
  getParticipantCategories,
  getParticipantCategoriesByEvent,
  bulkCreateParticipants,
  bulkAssignParticipantCategories,
  bulkRemoveParticipantCategories,
} from "../../lib/api";
import type { Event, Participant, Category, ParticipantCategory } from "../../types";
import BulkImportModal from "../../components/BulkImportModal";
import GuidePopup from "../../components/GuidePopup";

interface Toast {
  message: string;
  type: "success" | "error" | "info";
}

export default function ParticipantsPage({ showToast }: { showToast: (msg: string, type: Toast["type"]) => void }) {
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingParticipants, setLoadingParticipants] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingParticipant, setEditingParticipant] = useState<Participant | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<Participant | null>(null);
  const [showClearAllConfirm, setShowClearAllConfirm] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState<Participant | null>(null);
  const [participantCategories, setParticipantCategories] = useState<(ParticipantCategory & { categories: Category })[]>([]);
  const [saving, setSaving] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<Set<string>>(new Set());
  const [showBulkCategoryModal, setShowBulkCategoryModal] = useState(false);
  const [bulkCategoryState, setBulkCategoryState] = useState<{
    catId: string;
    assigned: number;
    total: number;
    apply: boolean | null; // null=batal, true=assign, false=remove
  }[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 20;
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategoryId, setFilterCategoryId] = useState<string>("");
  const [participantCategoryMap, setParticipantCategoryMap] = useState<Record<string, string[]>>({});

  const generateRegistrationNumber = useCallback(() => {
    if (!selectedEvent || participants.length === 0) return "REG-001";
    const existingNumbers = participants
      .map((p) => p.registration_number)
      .filter((n): n is string => !!n);
    let maxNum = 0;
    for (const num of existingNumbers) {
      const match = num.match(/REG-(\d+)/i);
      if (match) {
        const n = parseInt(match[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    return `REG-${String(maxNum + 1).padStart(3, "0")}`;
  }, [selectedEvent, participants]);

  const [form, setForm] = useState({
    name: "",
    group_name: "",
    registration_number: "",
  });

  useEffect(() => {
    loadEvents();
  }, []);

  useEffect(() => {
    if (selectedEvent) {
      setCurrentPage(1);
      setSearchQuery("");
      setFilterCategoryId("");
      loadParticipants(selectedEvent.id);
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

  async function loadParticipants(eventId: string) {
    try {
      setLoadingParticipants(true);
      const [data, catMap] = await Promise.all([
        getParticipants(eventId),
        getParticipantCategoriesByEvent(eventId),
      ]);
      setParticipants(data);
      setParticipantCategoryMap(catMap);
    } catch {
      showToast("Gagal memuat peserta", "error");
    } finally {
      setLoadingParticipants(false);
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

  async function loadParticipantCategories(participantId: string) {
    try {
      const data = await getParticipantCategories(participantId);
      setParticipantCategories(data);
    } catch (e: any) {
      showToast(`Gagal memuat kategori peserta: ${e?.message || e}`, "error");
    }
  }

  function openCreate() {
    setEditingParticipant(null);
    setForm({ name: "", group_name: "", registration_number: generateRegistrationNumber() });
    setSelectedCategories([]);
    if (selectedEvent) loadCategories(selectedEvent.id);
    setShowModal(true);
  }

  async function openEdit(p: Participant) {
    setEditingParticipant(p);
    setForm({
      name: p.name,
      group_name: p.group_name || "",
      registration_number: p.registration_number || "",
    });
    if (selectedEvent) loadCategories(selectedEvent.id);
    try {
      const cats = await getParticipantCategories(p.id);
      setSelectedCategories(cats.map((pc) => pc.category_id));
    } catch {
      setSelectedCategories([]);
    }
    setShowModal(true);
  }

  async function handleSave() {
    if (!form.name.trim() || !selectedEvent) {
      showToast("Nama peserta harus diisi", "error");
      return;
    }
    const duplicate = participants.find(
      (p) =>
        p.name.toLowerCase().trim() === form.name.toLowerCase().trim() &&
        p.id !== editingParticipant?.id
    );
    if (duplicate) {
      showToast(`Nama "${form.name}" sudah ada dalam event ini`, "error");
      return;
    }
    try {
      setSaving(true);
      if (editingParticipant) {
        await updateParticipant(editingParticipant.id, {
          name: form.name,
          group_name: form.group_name || undefined,
          registration_number: form.registration_number || undefined,
        });
        const currentCats = await getParticipantCategories(editingParticipant.id);
        const currentIds = currentCats.map((c) => c.category_id);
        const toAdd = selectedCategories.filter((id) => !currentIds.includes(id));
        const toRemove = currentIds.filter((id) => !selectedCategories.includes(id));
        for (const catId of toAdd) await assignParticipantToCategory(editingParticipant.id, catId);
        for (const catId of toRemove) await removeParticipantFromCategory(editingParticipant.id, catId);
        showToast("Peserta berhasil diperbarui", "success");
      } else {
        const created = await createParticipant({
          event_id: selectedEvent.id,
          name: form.name,
          group_name: form.group_name || undefined,
          registration_number: form.registration_number || undefined,
        });
        for (const catId of selectedCategories) {
          await assignParticipantToCategory(created.id, catId);
        }
        showToast("Peserta baru berhasil ditambahkan", "success");
      }
      setShowModal(false);
      loadParticipants(selectedEvent.id);
    } catch {
      showToast("Gagal menyimpan peserta", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!showDeleteConfirm || !selectedEvent) return;
    try {
      await deleteParticipant(showDeleteConfirm.id);
      showToast("Peserta berhasil dihapus", "success");
      setShowDeleteConfirm(null);
      loadParticipants(selectedEvent.id);
    } catch {
      showToast("Gagal menghapus peserta", "error");
    }
  }

  async function openCategoryModal(p: Participant) {
    setShowCategoryModal(p);
    await loadParticipantCategories(p.id);
  }

  async function toggleCategoryAssignment(categoryId: string) {
    if (!showCategoryModal) return;
    const isAssigned = participantCategories.some((pc) => pc.category_id === categoryId);
    try {
      if (isAssigned) {
        await removeParticipantFromCategory(showCategoryModal.id, categoryId);
        showToast("Peserta dihapus dari kategori", "success");
      } else {
        await assignParticipantToCategory(showCategoryModal.id, categoryId);
        showToast("Peserta ditambahkan ke kategori", "success");
      }
      await loadParticipantCategories(showCategoryModal.id);
    } catch {
      showToast("Gagal mengubah kategori", "error");
    }
  }

  function toggleSelectAll() {
    if (selectedParticipantIds.size === participants.length) {
      setSelectedParticipantIds(new Set());
    } else {
      setSelectedParticipantIds(new Set(participants.map((p) => p.id)));
    }
  }

  function toggleSelectParticipant(id: string) {
    setSelectedParticipantIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function openBulkCategoryModal() {
    if (!selectedEvent) return;
    await loadCategories(selectedEvent.id);
    let ids = Array.from(selectedParticipantIds);
    if (selectedEvent.category_assignment_mode === "single") {
      const allAssignments = await getParticipantCategoriesByEvent(selectedEvent.id);
      ids = ids.filter((pid) => !allAssignments[pid] || allAssignments[pid].length === 0);
      if (ids.length === 0) {
        showToast("Tidak ada peserta yang bisa diatur — semua sudah terdaftar di kategori lain (mode Single)", "info");
        return;
      }
    }
    const results = await Promise.all(ids.map((pid) => getParticipantCategories(pid)));
    const catCount: Record<string, number> = {};
    for (const r of results) {
      for (const pc of r) {
        catCount[pc.category_id] = (catCount[pc.category_id] || 0) + 1;
      }
    }
    setBulkCategoryState(
      categories.map((cat) => ({
        catId: cat.id,
        assigned: catCount[cat.id] || 0,
        total: ids.length,
        apply: null,
      }))
    );
    setShowBulkCategoryModal(true);
  }

  function toggleBulkCategory(catId: string) {
    setBulkCategoryState((prev) =>
      prev.map((c) => {
        if (c.catId !== catId) return c;
        if (c.apply === null) {
          return { ...c, apply: c.assigned < c.total };
        }
        return { ...c, apply: null };
      })
    );
  }

  async function handleBulkCategorySave() {
    if (!selectedEvent) return;
    const ids = Array.from(selectedParticipantIds);
    setSaving(true);
    try {
      for (const cat of bulkCategoryState) {
        if (cat.apply === true) {
          await bulkAssignParticipantCategories(ids, cat.catId);
        } else if (cat.apply === false) {
          await bulkRemoveParticipantCategories(ids, cat.catId);
        }
      }
      showToast("Kategori berhasil diperbarui", "success");
      setShowBulkCategoryModal(false);
      setSelectedParticipantIds(new Set());
    } catch {
      showToast("Gagal memperbarui kategori", "error");
    } finally {
      setSaving(false);
    }
  }

  const filteredParticipants = useMemo(() => {
    let result = participants;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.group_name || "").toLowerCase().includes(q) ||
          (p.registration_number || "").toLowerCase().includes(q)
      );
    }
    if (filterCategoryId) {
      result = result.filter((p) =>
        (participantCategoryMap[p.id] || []).includes(filterCategoryId)
      );
    }
    return result;
  }, [participants, searchQuery, filterCategoryId, participantCategoryMap]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterCategoryId]);

  const totalPages = Math.ceil(filteredParticipants.length / PAGE_SIZE);
  const paginatedParticipants = filteredParticipants.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Peserta</h2>
          <p className="text-xs text-slate-500 mt-1">Kelola peserta dalam setiap event</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
        </div>
      ) : events.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-slate-100 text-center">
          <Users className="w-16 h-16 text-slate-300 mx-auto mb-4" />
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

          <GuidePopup id="participants-page" title="Panduan Peserta">
            <p>
              <strong>Tambah Peserta:</strong> Isi nama, kelompok/asal (opsional),
              dan no registrasi otomatis terisi. Centang kategori lomba langsung
              dari form.
            </p>
            <p>
              <strong>No. Registrasi:</strong> Terisi otomatis dengan format{" "}
              <span className="font-mono">REG-001</span>. Bisa diedit manual.
            </p>
            <p>
              <strong>Import Data:</strong> Gunakan tombol <strong>Import</strong>{" "}
              untuk upload file, paste dari Excel, atau input manual lewat tabel.
            </p>
            <p>
              <strong>Kategori:</strong> Klik <strong>Atur Kategori</strong> untuk
              mengubah kategori peserta yang sudah tersimpan.
            </p>
          </GuidePopup>

          {selectedEvent && (
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs text-slate-500">
                Peserta dalam <strong>{selectedEvent.name}</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowClearAllConfirm(true)}
                  className="bg-rose-600 hover:bg-rose-700 text-white font-bold py-2.5 px-4 rounded-xl flex items-center gap-2 text-xs shadow-lg shadow-rose-500/15 transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Hapus Semua</span>
                </button>
                <button
                  onClick={openCreate}
                  className="bg-[#1E62D4] hover:bg-[#1552BA] text-white font-bold py-2.5 px-4 rounded-xl flex items-center gap-2 text-xs shadow-lg shadow-blue-500/15 transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Peserta</span>
                </button>
                <button
                  onClick={() => setShowImport(true)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 px-4 rounded-xl flex items-center gap-2 text-xs shadow-lg shadow-emerald-500/15 transition cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Import</span>
                </button>
              </div>
            </div>
          )}

          {selectedEvent && participants.length > 0 && (
            <div className="flex items-center gap-3">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                  placeholder="Cari nama, kelompok, atau no registrasi..."
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <select
                value={filterCategoryId}
                onChange={(e) => setFilterCategoryId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition cursor-pointer bg-white"
              >
                <option value="">Semua Kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
              {(searchQuery || filterCategoryId) && (
                <span className="text-[10px] font-bold text-slate-400">
                  {filteredParticipants.length} dari {participants.length} data
                </span>
              )}
            </div>
          )}

          {loadingParticipants ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 text-blue-500 animate-spin" />
            </div>
          ) : participants.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 border border-slate-100 text-center">
              <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-sm text-slate-500">Belum ada peserta dalam event ini</p>
            </div>
          ) : (
            <>
              {selectedParticipantIds.size > 0 && (
                <div className="flex items-center gap-3 px-4 py-3 bg-blue-50 rounded-2xl border border-blue-200">
                  <div className="flex items-center gap-2">
                    <CheckSquare className="w-4 h-4 text-blue-600" />
                    <span className="text-xs font-bold text-blue-700">
                      {selectedParticipantIds.size} peserta dipilih
                    </span>
                  </div>
                  <button
                    onClick={openBulkCategoryModal}
                    className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold transition cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    Atur Kategori Massal
                  </button>
                  <button
                    onClick={() => setSelectedParticipantIds(new Set())}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-500 hover:text-rose-600 transition cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                    Batal Pilih
                  </button>
                </div>
              )}
              <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-slate-100">
                    <th className="px-5 py-3 w-12">
                      <input
                        type="checkbox"
                        checked={selectedParticipantIds.size === filteredParticipants.length && filteredParticipants.length > 0}
                        onChange={toggleSelectAll}
                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 accent-blue-600 cursor-pointer"
                      />
                    </th>
                    <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">No</th>
                    <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Nama</th>
                    <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Kelompok</th>
                    <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">No. Registrasi</th>
                    <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Kategori</th>
                    <th className="text-right px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedParticipants.map((p, idx) => (
                    <tr key={p.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition">
                      <td className="px-5 py-3.5">
                        <input
                          type="checkbox"
                          checked={selectedParticipantIds.has(p.id)}
                          onChange={() => toggleSelectParticipant(p.id)}
                          className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 accent-blue-600 cursor-pointer"
                        />
                      </td>
                      <td className="px-5 py-3.5 text-xs font-bold text-slate-400">{(currentPage - 1) * PAGE_SIZE + idx + 1}</td>
                      <td className="px-5 py-3.5 text-sm font-bold text-slate-900">{p.name}</td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">{p.group_name || "-"}</td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 font-mono">{p.registration_number || "-"}</td>
                      <td className="px-5 py-3.5">
                        <button
                          onClick={() => openCategoryModal(p)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[10px] font-bold text-blue-700 border border-blue-200 transition cursor-pointer"
                        >
                          <Folder className="w-3 h-3" />
                          Atur Kategori
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openEdit(p)}
                            className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setShowDeleteConfirm(p)}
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
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-3">
                  <span className="text-[10px] font-bold text-slate-400">
                    Halaman {currentPage} dari {totalPages} ({filteredParticipants.length} data)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="px-3 py-1.5 rounded-lg text-[10px] font-bold border border-slate-200 text-slate-600 hover:bg-slate-50 transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      Sebelumnya
                    </button>
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let page: number;
                      if (totalPages <= 5) {
                        page = i + 1;
                      } else if (currentPage <= 3) {
                        page = i + 1;
                      } else if (currentPage >= totalPages - 2) {
                        page = totalPages - 4 + i;
                      } else {
                        page = currentPage - 2 + i;
                      }
                      return (
                        <button
                          key={page}
                          onClick={() => setCurrentPage(page)}
                          className={`w-7 h-7 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                            currentPage === page
                              ? "bg-blue-600 text-white"
                              : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          {page}
                        </button>
                      );
                    })}
                    <button
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="px-3 py-1.5 rounded-lg text-[10px] font-bold border border-slate-200 text-slate-600 hover:bg-slate-50 transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      Selanjutnya
                    </button>
                  </div>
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
                {editingParticipant ? "Edit Peserta" : "Tambah Peserta"}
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
                <label className="text-xs font-bold text-slate-700 block mb-1.5">Nama Peserta *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                  placeholder="Nama peserta/lomba"
                  maxLength={100}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">Kelompok / Asal</label>
                <input
                  type="text"
                  value={form.group_name}
                  onChange={(e) => setForm({ ...form, group_name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                  placeholder="Contoh: Kelompok A, SDN 1"
                  maxLength={100}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">No. Registrasi</label>
                <input
                  type="text"
                  value={form.registration_number}
                  onChange={(e) => setForm({ ...form, registration_number: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                  placeholder="Contoh: REG-001"
                  maxLength={50}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  <CheckSquare className="w-3.5 h-3.5 inline mr-1" />
                  Kategori Lomba
                </label>
                {categories.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-2">Belum ada kategori. Buat kategori terlebih dahulu.</p>
                ) : (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {categories.map((cat) => {
                      const checked = selectedCategories.includes(cat.id);

  return (
                        <label
                          key={cat.id}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border cursor-pointer transition text-xs font-semibold ${
                            checked
                              ? "bg-blue-50 border-blue-300 text-blue-700"
                              : "border-slate-200 text-slate-600 hover:border-blue-200"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setSelectedCategories((prev) =>
                                checked ? prev.filter((id) => id !== cat.id) : [...prev, cat.id]
                              );
                            }}
                            className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 accent-blue-600"
                          />
                          <span>{cat.name}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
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
                {editingParticipant ? "Simpan" : "Tambah"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Category Assignment Modal */}
      {showCategoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 animate-fade-in">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">Atur Kategori</h3>
                <p className="text-xs text-slate-500 mt-0.5">{showCategoryModal.name}</p>
              </div>
              <button
                onClick={() => setShowCategoryModal(null)}
                className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-2">
              {categories.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">Belum ada kategori</p>
              ) : (
                categories.map((cat) => {
                  const isAssigned = participantCategories.some((pc) => pc.category_id === cat.id);
                  return (
                    <button
                      key={cat.id}
                      onClick={() => toggleCategoryAssignment(cat.id)}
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
                onClick={() => setShowCategoryModal(null)}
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
              <h3 className="text-lg font-extrabold text-slate-900">Hapus Peserta?</h3>
            </div>
            <p className="text-sm text-slate-500 mb-6">
              Peserta <strong>{showDeleteConfirm.name}</strong> akan dihapus permanen beserta semua penilaiannya.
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

      {/* Clear All Confirmation */}
      {showClearAllConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6 animate-fade-in">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900">Hapus Semua Peserta?</h3>
            </div>
            <p className="text-sm text-slate-500 mb-6">
              Semua peserta dalam <strong>{selectedEvent?.name}</strong> akan dihapus permanen beserta semua penilaiannya. Tindakan ini tidak bisa dibatalkan.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowClearAllConfirm(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-600 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={async () => {
                  if (!selectedEvent) return;
                  try {
                    setSaving(true);
                    await deleteAllParticipants(selectedEvent.id);
                    showToast("Semua peserta berhasil dihapus", "success");
                    setShowClearAllConfirm(false);
                    loadParticipants(selectedEvent.id);
                  } catch {
                    showToast("Gagal menghapus peserta", "error");
                  } finally {
                    setSaving(false);
                  }
                }}
                disabled={saving}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Ya, Hapus Semua
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Category Modal */}
      {showBulkCategoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 animate-fade-in">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">Atur Kategori Massal</h3>
                <p className="text-xs text-slate-500 mt-0.5">{selectedParticipantIds.size} peserta dipilih</p>
              </div>
              <button
                onClick={() => setShowBulkCategoryModal(false)}
                className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {selectedEvent?.category_assignment_mode === "single" && (
              <div className="px-6 pb-3">
                <p className="text-[10px] text-amber-600 bg-amber-50 rounded-lg px-3 py-2">
                  <Info className="w-3 h-3 inline mr-1" />
                  Mode Satu Kategori aktif — peserta yang sudah terdaftar di kategori lain tidak akan terpengaruh.
                </p>
              </div>
            )}
            <div className="p-6 space-y-2">
              {bulkCategoryState.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">Belum ada kategori</p>
              ) : (
                bulkCategoryState.map((cat) => {
                  const catData = categories.find((c) => c.id === cat.catId);
                  const isChecked = cat.apply === true || (cat.apply === null && cat.assigned === cat.total);
                  const isPartial = cat.apply === null && cat.assigned > 0 && cat.assigned < cat.total;
                  return (
                    <label
                      key={cat.catId}
                      className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border cursor-pointer transition text-xs font-semibold ${
                        isChecked
                          ? "bg-blue-50 text-blue-700 border-blue-200"
                          : isPartial
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : "bg-white text-slate-600 border-slate-200 hover:border-blue-300"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleBulkCategory(cat.catId)}
                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 accent-blue-600"
                      />
                      <div className="flex-1 flex items-center justify-between">
                        <span>{catData?.name || "Unknown"}</span>
                        <span className={`text-[10px] font-bold ${isPartial ? "text-amber-600" : "text-slate-400"}`}>
                          {isPartial
                            ? `${cat.assigned}/${cat.total} terisi`
                            : isChecked
                            ? "Semua"
                            : `${cat.assigned}/${cat.total} terisi`}
                        </span>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
            <div className="flex gap-3 p-6 border-t border-slate-100">
              <button
                onClick={() => setShowBulkCategoryModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-600 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleBulkCategorySave}
                disabled={saving || bulkCategoryState.every((c) => c.apply === null)}
                className="flex-1 py-2.5 rounded-xl bg-[#1E62D4] hover:bg-[#1552BA] text-white text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Import Modal */}
      <BulkImportModal
        isOpen={showImport}
        onClose={() => setShowImport(false)}
        title="Import Peserta"
        columns={[
          { key: "name", label: "Nama", required: true },
          { key: "group_name", label: "Kelompok/Sekolah" },
        ]}
        templateHeaders={["name", "group_name"]}
        templateRows={[
          ["Budi Santoso", "Kelompok A"],
          ["Siti Rahayu", "SDN 01"],
        ]}
        parseRow={(row) => {
          const name = (row.name || "").trim();
          if (!name || !selectedEvent) return null;
          return {
            event_id: selectedEvent.id,
            name,
            group_name: (row.group_name || "").trim() || undefined,
          };
        }}
        onImport={async (data) => {
          if (!selectedEvent) return { success: 0, errors: ["Pilih event dulu"] };
          const existingNames = new Set(participants.map((p) => p.name.toLowerCase().trim()));
          const seen = new Set<string>();
          const errors: string[] = [];
          const valid: typeof data = [];
          for (const d of data) {
            const name = (d.name as string || "").toLowerCase().trim();
            if (!name) { errors.push("Ada baris dengan nama kosong"); continue; }
            if (existingNames.has(name)) { errors.push(`Nama "${d.name}" sudah ada di database`); continue; }
            if (seen.has(name)) { errors.push(`Nama "${d.name}" duplikat dalam data import`); continue; }
            seen.add(name);
            valid.push(d);
          }
          if (valid.length === 0) return { success: 0, errors };
          try {
            await bulkCreateParticipants(
              valid.map((d) => ({
                event_id: selectedEvent.id,
                name: d.name as string,
                group_name: (d.group_name as string) || undefined,
              }))
            );
            loadParticipants(selectedEvent.id);
            return { success: valid.length, errors };
          } catch (err: any) {
            return { success: 0, errors: [err.message || "Gagal import"] };
          }
        }}
      />
    </div>
  );
}
