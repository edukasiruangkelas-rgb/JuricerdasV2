import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  Edit,
  Loader2,
  Check,
  Circle,
  AlertTriangle,
  Send,
  X,
  ClipboardCheck,
  Sparkles,
} from "lucide-react";
import {
  getEvents,
  getCategories,
  getCriteria,
  getParticipantsByCategory,
  getScoresByCategory,
  upsertScore,
  submitAllScores,
} from "../../lib/api";
import { useAuth } from "../../hooks/useAuth";
import { suggestScore } from "../../lib/ai";
import type { Event, Category, Participant, Criteria, Score } from "../../types";

interface Toast {
  message: string;
  type: "success" | "error" | "info";
}

interface ScoreRow {
  criteria_id: string;
  score: number | null;
  status: "draft" | "submitted";
}

interface ParticipantScores {
  participantId: string;
  scores: ScoreRow[];
  submitted: boolean;
}

export default function ScoringPage({
  showToast,
}: {
  showToast: (msg: string, type: Toast["type"]) => void;
}) {
  const { profile } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(
    null
  );
  const [criteriaList, setCriteriaList] = useState<Criteria[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [selectedParticipant, setSelectedParticipant] =
    useState<Participant | null>(null);
  const [scores, setScores] = useState<
    Record<string, ParticipantScores>
  >({});
  const [loading, setLoading] = useState(true);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadingCriteria, setLoadingCriteria] = useState(false);
  const [loadingParticipants, setLoadingParticipants] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [aiLoading, setAiLoading] = useState<string | null>(null);

  const debounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>(
    {}
  );

  const hasUnsaved = useMemo(() => {
    return (Object.values(scores) as ParticipantScores[]).some(
      (ps) => !ps.submitted && ps.scores.some((s) => s.score !== null)
    );
  }, [scores]);

  useEffect(() => {
    loadEvents();
    return () => {
      Object.values(debounceTimers.current).forEach(clearTimeout);
      debounceTimers.current = {};
    };
  }, []);

  useEffect(() => {
    if (hasUnsaved) {
      const handler = (e: BeforeUnloadEvent) => {
        e.preventDefault();
      };
      window.addEventListener("beforeunload", handler);
      return () => window.removeEventListener("beforeunload", handler);
    }
  }, [hasUnsaved]);

  useEffect(() => {
    if (selectedEvent) loadCategories(selectedEvent.id);
  }, [selectedEvent]);

  useEffect(() => {
    if (selectedCategory) {
      loadCriteria(selectedCategory.id);
      loadParticipants(selectedCategory.id);
    }
  }, [selectedCategory]);

  useEffect(() => {
    if (selectedCategory && selectedParticipant && criteriaList.length > 0) {
      loadScores(selectedCategory.id, selectedParticipant.id);
    }
  }, [selectedCategory, selectedParticipant, criteriaList.length]);

  async function loadEvents() {
    try {
      setLoading(true);
      const data = await getEvents();
      setEvents(data);
      if (data.length > 0 && !selectedEvent) setSelectedEvent(data[0]);
    } catch (e: any) {
      showToast(`Gagal memuat data event: ${e?.message || e}`, "error");
    } finally {
      setLoading(false);
    }
  }

  async function loadCategories(eventId: string) {
    try {
      setLoadingCategories(true);
      setSelectedCategory(null);
      setCriteriaList([]);
      setParticipants([]);
      setSelectedParticipant(null);
      setScores({});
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
    } catch (e: any) {
      showToast(`Gagal memuat kriteria: ${e?.message || e}`, "error");
    } finally {
      setLoadingCriteria(false);
    }
  }

  async function loadParticipants(categoryId: string) {
    try {
      setLoadingParticipants(true);
      setSelectedParticipant(null);
      setScores({});
      const data = await getParticipantsByCategory(categoryId);
      const participantList = data.map((d) => d.participants);
      setParticipants(participantList);
      if (participantList.length > 0) {
        setSelectedParticipant(participantList[0]);
      }
    } catch (e: any) {
      showToast(`Gagal memuat peserta: ${e?.message || e}`, "error");
    } finally {
      setLoadingParticipants(false);
    }
  }

  async function loadScores(categoryId: string, participantId: string) {
    if (!profile) return;
    try {
      const existingScores = await getScoresByCategory(categoryId);
      const participantScores = existingScores.filter(
        (s) => s.participant_id === participantId
      );

      const myScores = participantScores.filter(
        (s) => s.jury_user_id === profile.id
      );

      const scoreRows: ScoreRow[] = criteriaList.map((c) => {
        const found = myScores.find((s) => s.criteria_id === c.id);
        return {
          criteria_id: c.id,
          score: found?.score ?? null,
          status: (found?.status as "draft" | "submitted") || "draft",
        };
      });

      const allSubmitted = scoreRows.every((s) => s.status === "submitted");

      setScores((prev) => ({
        ...prev,
        [participantId]: {
          participantId,
          scores: scoreRows,
          submitted: allSubmitted,
        },
      }));
    } catch (e: any) {
      showToast(`Gagal memuat skor: ${e?.message || e}`, "error");
    }
  }

  const debouncedSave = useCallback(
    (
      categoryId: string,
      participantId: string,
      criteriaId: string,
      scoreValue: number
    ) => {
      const key = `${categoryId}-${participantId}-${criteriaId}`;
      if (debounceTimers.current[key]) {
        clearTimeout(debounceTimers.current[key]);
      }
      debounceTimers.current[key] = setTimeout(async () => {
        if (!profile) return;
        try {
          await upsertScore({
            category_id: categoryId,
            participant_id: participantId,
            criteria_id: criteriaId,
            jury_user_id: profile.id,
            score: scoreValue,
            status: "draft",
          });
        } catch (e: any) {
          showToast(`Gagal menyimpan skor: ${e?.message || e}`, "error");
        }
      }, 500);
    },
    [profile, showToast]
  );

  function handleScoreChange(
    participantId: string,
    criteriaId: string,
    value: string
  ) {
    if (!selectedCategory) return;

    const numVal = value === "" ? null : parseFloat(value);
    if (numVal !== null && (isNaN(numVal) || numVal < 0)) return;

    const criteria = criteriaList.find((c) => c.id === criteriaId);
    if (criteria && numVal !== null && numVal > criteria.max_score) return;

    setScores((prev) => {
      const current = prev[participantId] || {
        participantId,
        scores: criteriaList.map((c) => ({
          criteria_id: c.id,
          score: null,
          status: "draft" as const,
        })),
        submitted: false,
      };

      const hasEntry = current.scores.some((s) => s.criteria_id === criteriaId);
      let newScores: ScoreRow[];
      if (hasEntry) {
        newScores = current.scores.map((s) =>
          s.criteria_id === criteriaId ? { ...s, score: numVal } : s
        );
      } else {
        newScores = [
          ...current.scores,
          { criteria_id: criteriaId, score: numVal, status: "draft" as const },
        ];
      }

      return {
        ...prev,
        [participantId]: { ...current, scores: newScores },
      };
    });

    if (numVal !== null) {
      debouncedSave(selectedCategory.id, participantId, criteriaId, numVal);
    }
  }

  async function handleSubmit() {
    if (!selectedCategory || !selectedParticipant || !profile) return;

    const ps = scores[selectedParticipant.id];
    if (!ps) return;

    const hasEmpty = ps.scores.some((s) => s.score === null);
    if (hasEmpty) {
      showToast("Semua kriteria harus diisi sebelum submit", "error");
      return;
    }

    try {
      setSaving(selectedParticipant.id);
      await submitAllScores(
        selectedCategory.id,
        selectedParticipant.id,
        profile.id
      );

      setScores((prev) => ({
        ...prev,
        [selectedParticipant.id]: {
          ...prev[selectedParticipant.id],
          submitted: true,
          scores: prev[selectedParticipant.id].scores.map((s) => ({
            ...s,
            status: "submitted" as const,
          })),
        },
      }));

      showToast("Penilaian berhasil disubmit!", "success");
      setShowSubmitConfirm(false);
    } catch (e: any) {
      showToast(`Gagal submit penilaian: ${e?.message || e}`, "error");
    } finally {
      setSaving(null);
    }
  }

  async function handleAiSuggest(criteriaId: string) {
    if (!selectedParticipant || !selectedCategory || !selectedEvent) return;
    const c = criteriaList.find((c) => c.id === criteriaId);
    if (!c) return;
    try {
      setAiLoading(criteriaId);
      const score = await suggestScore(
        selectedParticipant.name,
        c.name,
        c.description,
        c.max_score,
        selectedCategory.name,
        selectedEvent.name
      );
      if (score !== null) {
        handleScoreChange(selectedParticipant.id, criteriaId, String(score));
        showToast(`Skor saran AI: ${score}`, "info");
      } else {
        showToast("AI tidak dapat memberikan saran (periksa API key)", "error");
      }
    } catch {
      showToast("Gagal mendapatkan saran AI", "error");
    } finally {
      setAiLoading(null);
    }
  }

  function calculateWeightedScore(participantId: string): number {
    const ps = scores[participantId];
    if (!ps) return 0;

    let total = 0;
    for (const s of ps.scores) {
      const criteria = criteriaList.find((c) => c.id === s.criteria_id);
      if (criteria && s.score !== null) {
        total += (s.score / criteria.max_score) * criteria.weight;
      }
    }
    return Math.round(total * 100) / 100;
  }

  function getParticipantStatus(participantId: string): "submitted" | "draft" | "empty" {
    const ps = scores[participantId];
    if (!ps) return "empty";
    if (ps.submitted) return "submitted";
    const hasAnyScore = ps.scores.some((s) => s.score !== null);
    return hasAnyScore ? "draft" : "empty";
  }

  const currentScores = selectedParticipant
    ? scores[selectedParticipant.id]
    : null;

  const totalWeight = criteriaList.reduce((sum, c) => sum + c.weight, 0);

  const filledCount =
    currentScores?.scores.filter((s) => s.score !== null).length || 0;
  const totalCriteria = criteriaList.length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Penilaian</h2>
          <p className="text-xs text-slate-500 mt-1">
            Input dan kelola penilaian juri untuk setiap peserta
          </p>
        </div>
        {selectedCategory && (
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

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
        </div>
      ) : events.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-slate-100 text-center">
          <Edit className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-900 mb-2">
            Belum Ada Event
          </h3>
          <p className="text-sm text-slate-500">
            Buat event terlebih dahulu di menu Event.
          </p>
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

          {/* Main Content: Split View */}
          {selectedCategory && (
            <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">
              {/* Left: Participant List */}
              <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100">
                  <span className="text-xs font-bold text-slate-700">
                    Daftar Peserta
                  </span>
                  <span className="text-[10px] text-slate-400 ml-2">
                    {selectedCategory.name}
                  </span>
                </div>
                <div className="max-h-[600px] overflow-y-auto">
                  {loadingParticipants ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
                    </div>
                  ) : participants.length === 0 ? (
                    <div className="p-6 text-center">
                      <p className="text-xs text-slate-400">
                        Belum ada peserta di kategori ini
                      </p>
                    </div>
                  ) : (
                    participants.map((p) => {
                      const status = getParticipantStatus(p.id);
                      const weightedScore = calculateWeightedScore(p.id);
                      return (
                        <button
                          key={p.id}
                          onClick={() => setSelectedParticipant(p)}
                          className={`w-full text-left px-4 py-3 border-b border-slate-50 hover:bg-slate-50/80 transition cursor-pointer ${
                            selectedParticipant?.id === p.id
                              ? "bg-blue-50/80 border-l-2 border-l-[#1E62D4]"
                              : ""
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className="flex-shrink-0">
                              {status === "submitted" ? (
                                <div className="w-7 h-7 rounded-full bg-emerald-100 flex items-center justify-center">
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                </div>
                              ) : status === "draft" ? (
                                <div className="w-7 h-7 rounded-full bg-amber-100 flex items-center justify-center">
                                  <Circle className="w-3.5 h-3.5 text-amber-600 fill-amber-600" />
                                </div>
                              ) : (
                                <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center">
                                  <Circle className="w-3.5 h-3.5 text-slate-300" />
                                </div>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold text-slate-800 truncate">
                                {p.name}
                              </p>
                              {p.group_name && (
                                <p className="text-[10px] text-slate-400 truncate">
                                  {p.group_name}
                                </p>
                              )}
                            </div>
                            {weightedScore > 0 && (
                              <span className="text-[10px] font-extrabold text-[#1E62D4]">
                                {weightedScore.toFixed(1)}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right: Scoring Form */}
              <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
                {loadingCriteria ? (
                  <div className="flex items-center justify-center py-20">
                    <Loader2 className="w-6 h-6 text-blue-500 animate-spin" />
                  </div>
                ) : !selectedParticipant ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center">
                    <ClipboardCheck className="w-16 h-16 text-slate-300 mb-4" />
                    <h3 className="text-lg font-bold text-slate-900 mb-2">
                      Pilih Peserta
                    </h3>
                    <p className="text-sm text-slate-500 max-w-sm">
                      Pilih peserta dari daftar di sebelah kiri untuk mulai
                      memberikan penilaian.
                    </p>
                  </div>
                ) : criteriaList.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center">
                    <Edit className="w-16 h-16 text-slate-300 mb-4" />
                    <h3 className="text-lg font-bold text-slate-900 mb-2">
                      Belum Ada Kriteria
                    </h3>
                    <p className="text-sm text-slate-500 max-w-sm">
                      Tambahkan kriteria penilaian terlebih dahulu di menu
                      Kriteria & Bobot.
                    </p>
                  </div>
                ) : (
                  <div className="p-6">
                    {/* Participant Header */}
                    <div className="flex items-center justify-between mb-6">
                      <div>
                        <h3 className="text-base font-extrabold text-slate-900">
                          {selectedParticipant.name}
                        </h3>
                        {selectedParticipant.group_name && (
                          <p className="text-xs text-slate-500 mt-0.5">
                            {selectedParticipant.group_name}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold">
                            Skor Tertimbang
                          </p>
                          <p className="text-lg font-extrabold text-[#1E62D4]">
                            {currentScores?.submitted ? "✓ " : ""}
                            {calculateWeightedScore(
                              selectedParticipant.id
                            ).toFixed(2)}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Progress */}
                    <div className="flex items-center gap-3 mb-6">
                      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1E62D4] rounded-full transition-all duration-300"
                          style={{
                            width: `${totalCriteria > 0 ? (filledCount / totalCriteria) * 100 : 0}%`,
                          }}
                        />
                      </div>
                      <span className="text-[10px] font-bold text-slate-500">
                        {filledCount}/{totalCriteria} terisi
                      </span>
                    </div>

                    {/* Criteria Inputs */}
                    <div className="space-y-4">
                      {criteriaList.map((c, idx) => {
                        const scoreRow = currentScores?.scores.find(
                          (s) => s.criteria_id === c.id
                        );
                        const isSubmitted = scoreRow?.status === "submitted";
                        const value = scoreRow?.score ?? "";

                        return (
                          <div
                            key={c.id}
                            className="p-4 rounded-xl bg-slate-50/80 border border-slate-100"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold text-slate-400">
                                  {idx + 1}.
                                </span>
                                <span className="text-sm font-bold text-slate-800">
                                  {c.name}
                                </span>
                              </div>
                              <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-100">
                                {c.weight}%
                              </span>
                            </div>
                            {c.description && (
                              <p className="text-[11px] text-slate-400 mb-2 ml-5">
                                {c.description}
                              </p>
                            )}
                            <div className="flex items-center gap-2 flex-wrap">
                              <input
                                type="number"
                                value={value}
                                onChange={(e) =>
                                  handleScoreChange(
                                    selectedParticipant.id,
                                    c.id,
                                    e.target.value
                                  )
                                }
                                disabled={isSubmitted}
                                min={0}
                                max={c.max_score}
                                step={0.1}
                                placeholder="0"
                                className="w-28 px-3 py-2 rounded-lg border border-slate-200 text-sm font-bold text-slate-900 focus:border-[#1E62D4] focus:ring-2 focus:ring-blue-500/20 outline-none transition disabled:bg-slate-100 disabled:text-slate-400"
                              />
                              <span className="text-xs text-slate-400">
                                / {c.max_score}
                              </span>
                              {!isSubmitted && (
                                <button
                                  onClick={() => handleAiSuggest(c.id)}
                                  disabled={aiLoading === c.id}
                                  className="text-[10px] font-bold text-purple-600 bg-purple-50 hover:bg-purple-100 border border-purple-200 px-2 py-1 rounded-lg transition cursor-pointer disabled:opacity-50 flex items-center gap-1"
                                  title="Saran AI"
                                >
                                  {aiLoading === c.id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Sparkles className="w-3 h-3" />
                                  )}
                                  AI
                                </button>
                              )}
                              {value !== "" && !isSubmitted && (
                                <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-100">
                                  draft
                                </span>
                              )}
                              {isSubmitted && (
                                <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                                  ✓ submitted
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Submit Button */}
                    {currentScores && !currentScores.submitted && (
                      <div className="mt-6 pt-4 border-t border-slate-100">
                        <button
                          onClick={() => setShowSubmitConfirm(true)}
                          disabled={
                            filledCount < totalCriteria || saving !== null
                          }
                          className="w-full py-3 rounded-xl bg-[#1E62D4] hover:bg-[#1552BA] text-white text-sm font-bold transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          {saving === selectedParticipant.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Send className="w-4 h-4" />
                          )}
                          <span>Submit Penilaian</span>
                        </button>
                        {filledCount < totalCriteria && (
                          <p className="text-[10px] text-amber-600 text-center mt-2">
                            Isi semua kriteria ({filledCount}/{totalCriteria}{" "}
                            terisi) untuk bisa submit
                          </p>
                        )}
                      </div>
                    )}

                    {currentScores?.submitted && (
                      <div className="mt-6 pt-4 border-t border-slate-100">
                        <div className="flex items-center justify-center gap-2 py-3 text-emerald-700 bg-emerald-50 rounded-xl border border-emerald-200">
                          <Check className="w-4 h-4" />
                          <span className="text-xs font-bold">
                            Penilaian sudah disubmit
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Submit Confirmation Modal */}
      {showSubmitConfirm && selectedParticipant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6 animate-fade-in">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900">
                Submit Penilaian?
              </h3>
            </div>
            <p className="text-sm text-slate-500 mb-2">
              Anda akan mengirim penilaian untuk{" "}
              <strong>{selectedParticipant.name}</strong> di kategori{" "}
              <strong>{selectedCategory?.name}</strong>.
            </p>
            <p className="text-sm text-rose-600 font-bold mb-6">
              Setelah disubmit, penilaian tidak bisa diubah.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowSubmitConfirm(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-600 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleSubmit}
                disabled={saving !== null}
                className="flex-1 py-2.5 rounded-xl bg-[#1E62D4] hover:bg-[#1552BA] text-white text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Ya, Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
