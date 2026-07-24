import { useState, useEffect, type ReactNode } from "react";
import { X, Lightbulb, CheckSquare } from "lucide-react";

interface GuidePopupProps {
  id: string;
  title: string;
  children: ReactNode;
}

export default function GuidePopup({ id, title, children }: GuidePopupProps) {
  const [visible, setVisible] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);

  useEffect(() => {
    const dismissed = localStorage.getItem(`guide_dismissed_${id}`);
    if (dismissed !== "true") setVisible(true);
  }, [id]);

  function handleClose() {
    if (dontShowAgain) localStorage.setItem(`guide_dismissed_${id}`, "true");
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 animate-fade-in">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center">
              <Lightbulb className="w-4 h-4 text-amber-600" />
            </div>
            <h3 className="text-base font-extrabold text-slate-900">{title}</h3>
          </div>
          <button
            onClick={() => setVisible(false)}
            className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 text-sm text-slate-600 leading-relaxed space-y-2">
          {children}
        </div>
        <div className="px-5 pb-4 flex items-center justify-between">
          <label className="flex items-center gap-2 text-xs text-slate-500 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 accent-blue-600"
            />
            <CheckSquare className="w-3.5 h-3.5" />
            Jangan tampilkan lagi
          </label>
          <button
            onClick={handleClose}
            className="px-5 py-2 rounded-xl bg-[#1E62D4] hover:bg-[#1552BA] text-white text-xs font-bold transition cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
