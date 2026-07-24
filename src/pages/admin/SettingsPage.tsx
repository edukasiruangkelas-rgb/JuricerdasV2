import { useState, useEffect } from "react";
import {
  User,
  Lock,
  Shield,
  Loader2,
  Check,
  Eye,
  EyeOff,
  Save,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { updateProfile, changePassword } from "../../lib/api";
import type { User as UserType } from "../../types";
import { supabase } from "../../lib/supabase";

interface Toast {
  message: string;
  type: "success" | "error" | "info";
}

const AVATAR_COLORS = [
  "#3B82F6", "#EF4444", "#10B981", "#F59E0B", "#8B5CF6",
  "#EC4899", "#06B6D4", "#F97316", "#6366F1", "#14B8A6",
];

export default function SettingsPage({ showToast }: { showToast: (msg: string, type: Toast["type"]) => void }) {
  const { profile, user } = useAuth();

  const [fullName, setFullName] = useState("");
  const [orgName, setOrgName] = useState("");
  const [avatarColor, setAvatarColor] = useState("#3B82F6");
  const [profileSaving, setProfileSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<string[]>([]);
  const [sessionUser, setSessionUser] = useState<{
    email?: string;
    created_at?: string;
    last_sign_in_at?: string;
  } | null>(null);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || "");
      setOrgName(profile.org_name || "");
      setAvatarColor(profile.avatar_color || "#3B82F6");
    }
  }, [profile]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        setSessionUser({
          email: data.session.user.email,
          created_at: data.session.user.created_at,
          last_sign_in_at: data.session.user.last_sign_in_at,
        });
      }
    });
  }, []);

  async function handleSaveProfile() {
    if (!fullName.trim()) {
      showToast("Nama lengkap harus diisi", "error");
      return;
    }
    if (!profile?.id) return;
    try {
      setProfileSaving(true);
      await updateProfile(profile.id, {
        full_name: fullName.trim(),
        org_name: orgName.trim() || undefined,
        avatar_color: avatarColor,
      });
      showToast("Profil berhasil diperbarui", "success");
    } catch {
      showToast("Gagal memperbarui profil", "error");
    } finally {
      setProfileSaving(false);
    }
  }

  function validatePassword() {
    const errors: string[] = [];
    if (newPassword.length < 6)
      errors.push("Kata sandi minimal 6 karakter");
    if (newPassword !== confirmPassword)
      errors.push("Konfirmasi kata sandi tidak cocok");
    setPasswordErrors(errors);
    return errors.length === 0;
  }

  async function handleChangePassword() {
    if (!validatePassword()) return;
    try {
      setPasswordSaving(true);
      await changePassword(newPassword);
      showToast("Kata sandi berhasil diubah", "success");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordErrors([]);
    } catch {
      showToast("Gagal mengubah kata sandi", "error");
    } finally {
      setPasswordSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-lg font-extrabold text-slate-900">Pengaturan</h2>
        <p className="text-xs text-slate-500 mt-1">Kelola profil akun dan pengaturan keamanan</p>
      </div>

      {/* Profile */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">Profil Akun</h3>
            <p className="text-[10px] text-slate-400">Informasi pribadi dan organisasi</p>
          </div>
        </div>
        <div className="p-6 space-y-5">
          <div className="flex items-center gap-4 mb-2">
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center text-white text-xl font-extrabold shadow-md"
              style={{ backgroundColor: avatarColor }}
            >
              {fullName
                ? fullName
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .toUpperCase()
                    .slice(0, 2)
                : "AD"}
            </div>
            <div className="flex flex-wrap gap-2">
              {AVATAR_COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => setAvatarColor(color)}
                  className={`w-7 h-7 rounded-full border-2 transition cursor-pointer ${
                    avatarColor === color
                      ? "border-slate-900 scale-110"
                      : "border-transparent hover:scale-105"
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1.5">Nama Lengkap *</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
              placeholder="Nama lengkap Anda"
              maxLength={100}
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1.5">Nama Organisasi / Institusi</label>
            <input
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
              placeholder="Contoh: Dinas Pendidikan"
              maxLength={100}
            />
          </div>

          <div className="pt-2">
            <button
              onClick={handleSaveProfile}
              disabled={profileSaving}
              className="bg-[#1E62D4] hover:bg-[#1552BA] text-white font-bold py-2.5 px-5 rounded-xl flex items-center gap-2 text-xs shadow-lg shadow-blue-500/15 transition cursor-pointer disabled:opacity-50"
            >
              {profileSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Simpan Profil
            </button>
          </div>
        </div>
      </div>

      {/* Security */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">Keamanan</h3>
            <p className="text-[10px] text-slate-400">Ubah kata sandi akun Anda</p>
          </div>
        </div>
        <div className="p-6 space-y-5">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1.5">Kata Sandi Baru</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-4 py-2.5 pr-10 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                placeholder="Minimal 6 karakter"
              />
              <button
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1.5">Konfirmasi Kata Sandi Baru</label>
            <input
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
              placeholder="Ulangi kata sandi baru"
            />
          </div>

          {passwordErrors.length > 0 && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 space-y-1">
              {passwordErrors.map((err, i) => (
                <p key={i} className="text-[11px] font-semibold text-rose-600">* {err}</p>
              ))}
            </div>
          )}

          <div className="pt-2">
            <button
              onClick={handleChangePassword}
              disabled={passwordSaving || !newPassword || !confirmPassword}
              className="bg-rose-600 hover:bg-rose-700 text-white font-bold py-2.5 px-5 rounded-xl flex items-center gap-2 text-xs shadow-lg shadow-rose-500/15 transition cursor-pointer disabled:opacity-50"
            >
              {passwordSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
              Ubah Kata Sandi
            </button>
          </div>
        </div>
      </div>

      {/* Account Info */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-50 flex items-center justify-center text-slate-600">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">Informasi Akun</h3>
            <p className="text-[10px] text-slate-400">Detail akun Anda</p>
          </div>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Email</span>
              <p className="text-sm font-bold text-slate-900 mt-1">{sessionUser?.email || user?.email || "-"}</p>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Role</span>
              <p className="text-sm font-bold text-slate-900 mt-1 capitalize">{profile?.role === "admin" ? "Administrator" : "Juri"}</p>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">ID Akun</span>
              <p className="text-sm font-bold text-slate-900 mt-1 font-mono text-[11px]">{profile?.id?.slice(0, 12)}...</p>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Bergabung Sejak</span>
              <p className="text-sm font-bold text-slate-900 mt-1">
                {sessionUser?.created_at
                  ? new Date(sessionUser.created_at).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })
                  : "-"}
              </p>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Terakhir Login</span>
              <p className="text-sm font-bold text-slate-900 mt-1">
                {sessionUser?.last_sign_in_at
                  ? new Date(sessionUser.last_sign_in_at).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "-"}
              </p>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Organisasi</span>
              <p className="text-sm font-bold text-slate-900 mt-1">{profile?.org_name || "-"}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
