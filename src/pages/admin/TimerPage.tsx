import { useState, useEffect, useRef, useCallback } from "react";
import {
  Clock,
  Play,
  Pause,
  Square,
  RotateCcw,
  Loader2,
  Timer,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { getEvents, getCategories, getParticipantsByCategory, getTimerState, saveTimerState } from "../../lib/api";
import type { Event, Category, Participant, TimerState } from "../../types";

interface Toast {
  message: string;
  type: "success" | "error" | "info";
}

export default function TimerPage({ showToast }: { showToast: (msg: string, type: Toast["type"]) => void }) {
  const { profile } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [selectedParticipant, setSelectedParticipant] = useState<Participant | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadingParticipants, setLoadingParticipants] = useState(false);

  const [timerId, setTimerId] = useState<string | null>(null);
  const [status, setStatus] = useState<TimerState["status"]>("stopped");
  const [elapsed, setElapsed] = useState(0);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [pausedAt, setPausedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const maxTime = selectedEvent?.timer_duration || 300;
  const remaining = Math.max(0, maxTime - elapsed);
  const isOvertime = elapsed > maxTime;

  useEffect(() => {
    loadEvents();
    return () => { if (tickRef.current) clearInterval(tickRef.current); };
  }, []);

  useEffect(() => {
    if (selectedEvent) loadCategories(selectedEvent.id);
  }, [selectedEvent]);

  useEffect(() => {
    if (selectedCategory) {
      loadParticipants(selectedCategory.id);
      resetTimer();
    }
  }, [selectedCategory]);

  useEffect(() => {
    if (selectedParticipant && selectedCategory) {
      loadTimerState(selectedCategory.id, selectedParticipant.id);
    }
  }, [selectedParticipant, selectedCategory]);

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
      setParticipants([]);
      setSelectedParticipant(null);
      const data = await getCategories(eventId);
      setCategories(data);
      if (data.length > 0) setSelectedCategory(data[0]);
    } catch {
      showToast("Gagal memuat kategori", "error");
    } finally {
      setLoadingCategories(false);
    }
  }

  async function loadParticipants(categoryId: string) {
    try {
      setLoadingParticipants(true);
      setSelectedParticipant(null);
      const data = await getParticipantsByCategory(categoryId);
      setParticipants(data.map((d) => d.participants));
    } catch {
      showToast("Gagal memuat peserta", "error");
    } finally {
      setLoadingParticipants(false);
    }
  }

  async function loadTimerState(categoryId: string, participantId: string) {
    if (tickRef.current) clearInterval(tickRef.current);
    try {
      const data = await getTimerState(categoryId, participantId);
      if (data) {
        setTimerId(data.id);
        setStatus(data.status);
        setStartedAt(data.started_at);
        setPausedAt(data.paused_at);
        if (data.status === "running" && data.started_at) {
          const additional = Math.floor((Date.now() - new Date(data.started_at).getTime()) / 1000);
          setElapsed((data.elapsed_seconds || 0) + additional);
          startTicking();
        } else {
          setElapsed(data.elapsed_seconds || 0);
        }
      } else {
        resetTimer();
      }
    } catch {
      resetTimer();
    }
  }

  const startTicking = useCallback(() => {
    if (tickRef.current) clearInterval(tickRef.current);
    tickRef.current = setInterval(() => {
      setElapsed((prev) => prev + 1);
    }, 1000);
  }, []);

  function resetTimer() {
    if (tickRef.current) clearInterval(tickRef.current);
    setTimerId(null);
    setStatus("stopped");
    setElapsed(0);
    setStartedAt(null);
    setPausedAt(null);
  }

  function formatTime(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  async function handleStart() {
    if (!selectedCategory || !selectedParticipant || !profile) return;
    try {
      setSaving(true);
      const now = new Date().toISOString();
      const timer = await saveTimerState({
        id: timerId || undefined,
        category_id: selectedCategory.id,
        participant_id: selectedParticipant.id,
        started_by: profile.id,
        started_at: now,
        paused_at: null,
        elapsed_seconds: 0,
        status: "running",
      });
      setTimerId(timer.id);
      setStatus("running");
      setStartedAt(now);
      setPausedAt(null);
      setElapsed(0);
      startTicking();
    } catch {
      showToast("Gagal memulai timer", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handlePause() {
    if (!selectedCategory || !selectedParticipant || !profile || !timerId || !startedAt) return;
    try {
      setSaving(true);
      const now = new Date().toISOString();
      await saveTimerState({
        id: timerId,
        category_id: selectedCategory.id,
        participant_id: selectedParticipant.id,
        started_by: profile.id,
        started_at: startedAt,
        paused_at: now,
        elapsed_seconds: elapsed,
        status: "paused",
      });
      setStatus("paused");
      setPausedAt(now);
      if (tickRef.current) clearInterval(tickRef.current);
    } catch {
      showToast("Gagal menjeda timer", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleResume() {
    if (!selectedCategory || !selectedParticipant || !profile || !timerId) return;
    try {
      setSaving(true);
      const now = new Date().toISOString();
      await saveTimerState({
        id: timerId,
        started_at: now,
        paused_at: null,
        elapsed_seconds: elapsed,
        status: "running",
      });
      setStartedAt(now);
      setPausedAt(null);
      setStatus("running");
      startTicking();
    } catch {
      showToast("Gagal melanjutkan timer", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleStop() {
    if (!selectedCategory || !selectedParticipant || !profile || !timerId) return;
    try {
      setSaving(true);
      await saveTimerState({
        id: timerId,
        started_at: null,
        paused_at: null,
        elapsed_seconds: elapsed,
        status: "stopped",
      });
      setStatus("stopped");
      setStartedAt(null);
      setPausedAt(null);
      if (tickRef.current) clearInterval(tickRef.current);
    } catch {
      showToast("Gagal menghentikan timer", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    if (!selectedCategory || !selectedParticipant) return;
    if (timerId) {
      try {
        setSaving(true);
        if (tickRef.current) clearInterval(tickRef.current);
        await saveTimerState({
          id: timerId,
          started_at: null,
          paused_at: null,
          elapsed_seconds: 0,
          status: "stopped",
        });
        resetTimer();
      } catch {
        showToast("Gagal mereset timer", "error");
      } finally {
        setSaving(false);
      }
    } else {
      resetTimer();
    }
  }

  const progressPercent = maxTime > 0 ? Math.min(100, (elapsed / maxTime) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Timer Lomba</h2>
          <p className="text-xs text-slate-500 mt-1">Atur waktu presentasi peserta</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
        </div>
      ) : events.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-slate-100 text-center">
          <Clock className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-900 mb-2">Belum Ada Event</h3>
          <p className="text-sm text-slate-500">Buat event terlebih dahulu.</p>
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

          {/* Timer Content */}
          {selectedCategory && (
            <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">
              {/* Left: Participant List */}
              <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100">
                  <span className="text-xs font-bold text-slate-700">Daftar Peserta</span>
                </div>
                <div className="max-h-[500px] overflow-y-auto">
                  {loadingParticipants ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
                    </div>
                  ) : participants.length === 0 ? (
                    <div className="p-6 text-center">
                      <p className="text-xs text-slate-400">Belum ada peserta</p>
                    </div>
                  ) : (
                    participants.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => setSelectedParticipant(p)}
                        className={`w-full text-left px-4 py-3 border-b border-slate-50 hover:bg-slate-50/80 transition cursor-pointer ${
                          selectedParticipant?.id === p.id
                            ? "bg-blue-50/80 border-l-2 border-l-[#1E62D4]"
                            : ""
                        }`}
                      >
                        <p className="text-xs font-bold text-slate-800 truncate">{p.name}</p>
                        {p.group_name && (
                          <p className="text-[10px] text-slate-400 truncate">{p.group_name}</p>
                        )}
                      </button>
                    ))
                  )}
                </div>
              </div>

              {/* Right: Timer Display */}
              <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden p-8 flex flex-col items-center">
                {!selectedParticipant ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <Timer className="w-16 h-16 text-slate-300 mb-4" />
                    <h3 className="text-lg font-bold text-slate-900 mb-2">Pilih Peserta</h3>
                    <p className="text-sm text-slate-500">Pilih peserta dari daftar di sebelah kiri untuk memulai timer.</p>
                  </div>
                ) : (
                  <>
                    {/* Participant Name */}
                    <h3 className="text-lg font-extrabold text-slate-900 mb-1">{selectedParticipant.name}</h3>
                    {selectedParticipant.group_name && (
                      <p className="text-xs text-slate-400 mb-6">{selectedParticipant.group_name}</p>
                    )}

                    {/* Timer Display */}
                    <div className="relative mb-6">
                      <svg className="w-64 h-64 -rotate-90" viewBox="0 0 100 100">
                        <circle cx="50" cy="50" r="42" fill="none" stroke="#F1F5F9" strokeWidth="6" />
                        <circle
                          cx="50" cy="50" r="42"
                          fill="none"
                          stroke={isOvertime ? "#EF4444" : progressPercent > 80 ? "#F59E0B" : "#1E62D4"}
                          strokeWidth="6"
                          strokeLinecap="round"
                          strokeDasharray={`${2 * Math.PI * 42}`}
                          strokeDashoffset={`${2 * Math.PI * 42 * (1 - Math.min(1, progressPercent / 100))}`}
                          className="transition-all duration-1000"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className={`text-5xl font-extrabold tabular-nums tracking-tight ${
                          status === "running"
                            ? isOvertime
                              ? "text-red-500"
                              : "text-slate-900"
                            : "text-slate-700"
                        }`}>
                          {formatTime(elapsed)}
                        </span>
                        <span className="text-xs text-slate-400 mt-1">
                          {status === "running" ? "Berjalan" : status === "paused" ? "Dijeda" : "Berhenti"}
                        </span>
                      </div>
                    </div>

                    {/* Remaining Time */}
                    <div className="text-center mb-6">
                      <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        {isOvertime ? "Kelebihan Waktu" : "Sisa Waktu"}
                      </span>
                      <p className={`text-lg font-extrabold ${isOvertime ? "text-red-500" : "text-slate-700"}`}>
                        {isOvertime ? `+${formatTime(elapsed - maxTime)}` : formatTime(remaining)}
                      </p>
                      <p className="text-[10px] text-slate-400">Batas: {formatTime(maxTime)}</p>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full max-w-xs h-2 bg-slate-100 rounded-full overflow-hidden mb-6">
                      <div
                        className={`h-full rounded-full transition-all duration-1000 ${
                          isOvertime ? "bg-red-500" : progressPercent > 80 ? "bg-amber-500" : "bg-blue-500"
                        }`}
                        style={{ width: `${Math.min(100, progressPercent)}%` }}
                      />
                    </div>

                    {/* Controls */}
                    <div className="flex items-center gap-3">
                      {status === "stopped" && (
                        <button
                          onClick={handleStart}
                          disabled={saving}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-6 rounded-xl flex items-center gap-2 text-sm shadow-lg shadow-emerald-500/15 transition cursor-pointer disabled:opacity-50"
                        >
                          {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5" />}
                          Mulai
                        </button>
                      )}
                      {status === "running" && (
                        <>
                          <button
                            onClick={handlePause}
                            disabled={saving}
                            className="bg-amber-500 hover:bg-amber-600 text-white font-bold py-3 px-6 rounded-xl flex items-center gap-2 text-sm shadow-lg shadow-amber-500/15 transition cursor-pointer disabled:opacity-50"
                          >
                            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Pause className="w-5 h-5" />}
                            Jeda
                          </button>
                          <button
                            onClick={handleStop}
                            disabled={saving}
                            className="bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-6 rounded-xl flex items-center gap-2 text-sm shadow-lg shadow-red-500/15 transition cursor-pointer disabled:opacity-50"
                          >
                            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Square className="w-5 h-5" />}
                            Stop
                          </button>
                        </>
                      )}
                      {status === "paused" && (
                        <>
                          <button
                            onClick={handleResume}
                            disabled={saving}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-6 rounded-xl flex items-center gap-2 text-sm shadow-lg shadow-emerald-500/15 transition cursor-pointer disabled:opacity-50"
                          >
                            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5" />}
                            Lanjutkan
                          </button>
                          <button
                            onClick={handleStop}
                            disabled={saving}
                            className="bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-6 rounded-xl flex items-center gap-2 text-sm shadow-lg shadow-red-500/15 transition cursor-pointer disabled:opacity-50"
                          >
                            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Square className="w-5 h-5" />}
                            Stop
                          </button>
                        </>
                      )}
                      {(status === "paused" || status === "stopped") && elapsed > 0 && (
                        <button
                          onClick={handleReset}
                          disabled={saving}
                          className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-3 px-4 rounded-xl flex items-center gap-2 text-sm transition cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
