import React, { useState, useRef, useCallback } from "react";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import {
  Upload,
  FileSpreadsheet,
  ClipboardPaste,
  Download,
  X,
  AlertTriangle,
  Check,
  Loader2,
  Trash2,
  Table,
  Plus,
} from "lucide-react";

interface BulkImportModalProps<T extends Record<string, unknown>> {
  isOpen: boolean;
  onClose: () => void;
  onImport: (data: T[]) => Promise<{ success: number; errors: string[] }>;
  columns: { key: string; label: string; required?: boolean }[];
  templateHeaders: string[];
  templateRows?: string[][];
  title: string;
  parseRow: (row: Record<string, string>) => T | null;
}

interface ManualRow {
  name: string;
  group: string;
}

export default function BulkImportModal<T extends Record<string, unknown>>({
  isOpen,
  onClose,
  onImport,
  columns,
  templateHeaders,
  templateRows = [],
  title,
  parseRow,
}: BulkImportModalProps<T>) {
  const [activeTab, setActiveTab] = useState<"upload" | "paste" | "manual">("upload");
  const [pasteText, setPasteText] = useState("");
  const [manualRows, setManualRows] = useState<ManualRow[]>([{ name: "", group: "" }]);
  const [previewData, setPreviewData] = useState<
    { data: T; valid: boolean; error?: string }[]
  >([]);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{
    success: number;
    errors: string[];
  } | null>(null);
  const MAX_IMPORT_ROWS = 1000;
const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processRows = useCallback(
    (rows: Record<string, string>[]) => {
      if (rows.length > MAX_IMPORT_ROWS) {
        alert(`Maksimal ${MAX_IMPORT_ROWS} baris dalam sekali import (${rows.length} terdeteksi)`);
        return;
      }
      const processed = rows
        .filter((row) => {
          const vals = Object.values(row).map((v) => (v || "").trim());
          return vals.some((v) => v !== "");
        })
        .map((row) => {
          const parsed = parseRow(row);
          if (!parsed) {
            return {
              data: {} as T,
              valid: false,
              error: "Data tidak valid atau kolom tidak lengkap",
            };
          }
          return { data: parsed, valid: true };
        });
      setPreviewData(processed);
    },
    [parseRow]
  );

  function handleFile(file: File) {
    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      alert("Ukuran file maksimal 5MB");
      return;
    }
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext === "csv") {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          processRows(results.data as Record<string, string>[]);
        },
      });
    } else if (ext === "xlsx" || ext === "xls") {
      const reader = new FileReader();
      reader.onload = (e) => {
        const bytes = new Uint8Array(e.target?.result as ArrayBuffer);
        const wb = XLSX.read(bytes, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rowsData = XLSX.utils.sheet_to_json<any[]>(ws, {
          header: 1,
          defval: "",
        });
        if (rowsData.length > 0) {
          const headers = rowsData[0] as unknown as string[];
          const rows = rowsData.slice(1).map((row) => {
            const obj: Record<string, string> = {};
            headers.forEach((h, i) => {
              obj[h] = String(row[i] || "");
            });
            return obj;
          });
          processRows(rows);
        }
      };
      reader.readAsArrayBuffer(file);
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  function handlePasteProcess() {
    const lines = pasteText.trim().split("\n").filter((l) => l.trim());
    if (lines.length === 0) return;
    const rows = lines.map((line) => {
      const cells = line.split(/[,\t]/).map((c) => c.trim());
      const obj: Record<string, string> = {};
      templateHeaders.forEach((h, i) => {
        obj[h] = cells[i] || "";
      });
      return obj;
    });
    processRows(rows);
  }

  function handleTablePaste(e: React.ClipboardEvent<HTMLInputElement>, startIndex: number) {
    const text = e.clipboardData.getData("text/plain");
    if (!text.includes("\t") && !text.includes("\n")) return;
    e.preventDefault();
    const lines = text
      .trim()
      .split("\n")
      .map((line) => line.split("\t"));
    setManualRows((prev) => {
      const next = [...prev];
      lines.forEach((cells, rowOffset) => {
        const targetIndex = startIndex + rowOffset;
        while (targetIndex >= next.length) {
          next.push({ name: "", group: "" });
        }
        if (cells[0]?.trim()) next[targetIndex].name = cells[0].trim();
        if (cells[1]?.trim()) next[targetIndex].group = cells[1].trim();
      });
      return next;
    });
  }

  function addManualRow() {
    setManualRows((prev) => [...prev, { name: "", group: "" }]);
  }

  function updateManualRow(index: number, field: "name" | "group", value: string) {
    setManualRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  }

  function removeManualRow(index: number) {
    setManualRows((prev) => prev.filter((_, i) => i !== index));
  }

  function handleManualProcess() {
    const rows: Record<string, string>[] = manualRows
      .filter((r) => r.name.trim() !== "")
      .map((r) => ({
        name: r.name.trim(),
        group_name: r.group.trim(),
      }));
    if (rows.length === 0) return;
    processRows(rows);
  }

  function downloadTemplate() {
    const csv =
      templateHeaders.join(",") +
      "\n" +
      templateRows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `template_${title.toLowerCase().replace(/\s+/g, "_")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImport() {
    const validItems = previewData.filter((p) => p.valid).map((p) => p.data);
    if (validItems.length === 0) return;
    setImporting(true);
    try {
      const res = await onImport(validItems);
      setResult(res);
    } catch (err: any) {
      setResult({ success: 0, errors: [err.message || "Gagal import"] });
    } finally {
      setImporting(false);
    }
  }

  function handleClose() {
    setPreviewData([]);
    setPasteText("");
    setManualRows([{ name: "", group: "" }]);
    setResult(null);
    setActiveTab("upload");
    onClose();
  }

  if (!isOpen) return null;

  const validCount = previewData.filter((p) => p.valid).length;
  const invalidCount = previewData.filter((p) => !p.valid).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl mx-4 max-h-[90vh] flex flex-col animate-fade-in">
        <div className="flex items-center justify-between p-6 border-b border-slate-100 shrink-0">
          <h3 className="text-lg font-extrabold text-slate-900">{title}</h3>
          <button
            onClick={handleClose}
            className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-600 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-grow overflow-y-auto p-6 space-y-4">
          {result ? (
            <div className="text-center py-8 space-y-4">
              {result.errors.length === 0 ? (
                <>
                  <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto">
                    <Check className="w-8 h-8 text-emerald-600" />
                  </div>
                  <h4 className="text-lg font-bold text-slate-900">
                    Import Berhasil!
                  </h4>
                  <p className="text-sm text-slate-500">
                    {result.success} data berhasil diimport.
                  </p>
                </>
              ) : (
                <>
                  <div className="w-16 h-16 rounded-full bg-amber-100 flex items-center justify-center mx-auto">
                    <AlertTriangle className="w-8 h-8 text-amber-600" />
                  </div>
                  <h4 className="text-lg font-bold text-slate-900">
                    Import Selesai
                  </h4>
                  <p className="text-sm text-slate-500">
                    {result.success} berhasil, {result.errors.length} gagal.
                  </p>
                  <div className="text-left bg-rose-50 rounded-xl p-4 max-h-40 overflow-y-auto">
                    {result.errors.map((err, i) => (
                      <p key={i} className="text-xs text-rose-600">
                        {err}
                      </p>
                    ))}
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              {/* Template Download */}
              <div className="flex items-center justify-between bg-slate-50 rounded-xl p-3">
                <span className="text-xs text-slate-500">
                  Belum punya file? Download template kosong:
                </span>
                <button
                  onClick={downloadTemplate}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:border-blue-300 transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Template
                </button>
              </div>

              {/* Tabs */}
              <div className="flex gap-2">
                <button
                  onClick={() => setActiveTab("upload")}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    activeTab === "upload"
                      ? "bg-[#1E62D4] text-white shadow-lg shadow-blue-500/15"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <Upload className="w-4 h-4" />
                  Upload File
                </button>
                <button
                  onClick={() => setActiveTab("paste")}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    activeTab === "paste"
                      ? "bg-[#1E62D4] text-white shadow-lg shadow-blue-500/15"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <ClipboardPaste className="w-4 h-4" />
                  Paste Data
                </button>
                <button
                  onClick={() => setActiveTab("manual")}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    activeTab === "manual"
                      ? "bg-[#1E62D4] text-white shadow-lg shadow-blue-500/15"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <Table className="w-4 h-4" />
                  Input Manual
                </button>
              </div>

              {/* Upload Tab */}
              {activeTab === "upload" && (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition ${
                    dragOver
                      ? "border-blue-500 bg-blue-50"
                      : "border-slate-200 hover:border-blue-300"
                  }`}
                >
                  <FileSpreadsheet className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <p className="text-sm font-bold text-slate-600">
                    Seret file ke sini atau klik untuk pilih
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Format: .csv, .xlsx, .xls
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFile(file);
                    }}
                    className="hidden"
                  />
                </div>
              )}

              {/* Paste Tab */}
              {activeTab === "paste" && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500">
                    Paste data dari Excel/Notepad. Satu data per baris, pisah
                    kolom dengan <strong>tab</strong> atau <strong>koma</strong>.
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Header:{" "}
                    <span className="font-mono font-bold">
                      {templateHeaders.join(", ")}
                    </span>
                  </p>
                  <textarea
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    className="w-full h-48 px-4 py-3 rounded-xl border border-slate-200 text-xs font-mono focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition resize-none"
                    placeholder={`Contoh:\nBudi Santoso, Kelompok A\nSiti Rahayu, SDN 01`}
                  />
                  <button
                    onClick={handlePasteProcess}
                    disabled={!pasteText.trim()}
                    className="px-4 py-2 rounded-xl bg-[#1E62D4] hover:bg-[#1552BA] text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
                  >
                    Proses Data
                  </button>
                </div>
              )}

              {/* Manual Input Tab */}
              {activeTab === "manual" && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500">
                    Isi data peserta langsung di tabel di bawah.
                  </p>
                  <div className="border border-slate-200 rounded-xl overflow-auto max-h-72">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50">
                          <th className="px-3 py-2 text-center text-[10px] font-bold text-slate-400 uppercase w-10">No</th>
                          <th className="px-3 py-2 text-left text-[10px] font-bold text-slate-400 uppercase">
                            Nama *
                          </th>
                          <th className="px-3 py-2 text-left text-[10px] font-bold text-slate-400 uppercase">
                            Kelompok/Sekolah
                          </th>
                          <th className="px-3 py-2 text-center text-[10px] font-bold text-slate-400 uppercase w-14">Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {manualRows.map((row, idx) => (
                          <tr key={idx} className="border-b border-slate-50">
                            <td className="px-3 py-1.5 text-center text-slate-400 font-bold">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-1.5">
                              <input
                                type="text"
                                value={row.name}
                                onChange={(e) => updateManualRow(idx, "name", e.target.value)}
                                onPaste={(e) => handleTablePaste(e, idx)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                                placeholder="Nama peserta"
                                maxLength={100}
                              />
                            </td>
                            <td className="px-3 py-1.5">
                              <input
                                type="text"
                                value={row.group}
                                onChange={(e) => updateManualRow(idx, "group", e.target.value)}
                                onPaste={(e) => handleTablePaste(e, idx)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                                placeholder="Kelompok/Sekolah"
                                maxLength={100}
                              />
                            </td>
                            <td className="px-3 py-1.5 text-center">
                              <button
                                onClick={() => removeManualRow(idx)}
                                disabled={manualRows.length <= 1}
                                className="p-1.5 hover:bg-rose-50 rounded-lg text-slate-400 hover:text-rose-600 transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <button
                    onClick={addManualRow}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-600 transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Baris
                  </button>
                  <button
                    onClick={handleManualProcess}
                    className="px-4 py-2 rounded-xl bg-[#1E62D4] hover:bg-[#1552BA] text-white text-xs font-bold transition cursor-pointer"
                  >
                    Proses Data
                  </button>
                </div>
              )}

              {/* Preview Table */}
              {previewData.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-4">
                    <span className="text-xs font-bold text-slate-700">
                      Preview ({previewData.length} data)
                    </span>
                    {validCount > 0 && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {validCount} valid
                      </span>
                    )}
                    {invalidCount > 0 && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                        {invalidCount} invalid
                      </span>
                    )}
                    <button
                      onClick={() => setPreviewData([])}
                      className="ml-auto flex items-center gap-1 text-[10px] font-bold text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Clear
                    </button>
                  </div>
                  <div className="border border-slate-200 rounded-xl overflow-auto max-h-60">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50">
                          <th className="px-3 py-2 text-left text-[10px] font-bold text-slate-400 uppercase">
                            No
                          </th>
                          {columns.map((col) => (
                            <th
                              key={col.key}
                              className="px-3 py-2 text-left text-[10px] font-bold text-slate-400 uppercase"
                            >
                              {col.label}
                              {col.required && (
                                <span className="text-rose-500">*</span>
                              )}
                            </th>
                          ))}
                          <th className="px-3 py-2 text-center text-[10px] font-bold text-slate-400 uppercase">
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewData.slice(0, 100).map((item, idx) => (
                          <tr
                            key={idx}
                            className={`border-b border-slate-50 ${
                              !item.valid ? "bg-rose-50/50" : ""
                            }`}
                          >
                            <td className="px-3 py-2 text-slate-400">
                              {idx + 1}
                            </td>
                            {columns.map((col) => (
                              <td
                                key={col.key}
                                className="px-3 py-2 text-slate-700"
                              >
                                {String(
                                  (item.data as Record<string, unknown>)[
                                    col.key
                                  ] ?? ""
                                ) || "-"}
                              </td>
                            ))}
                            <td className="px-3 py-2 text-center">
                              {item.valid ? (
                                <Check className="w-3.5 h-3.5 text-emerald-500 mx-auto" />
                              ) : (
                                <span
                                  className="text-[9px] text-rose-500 font-bold"
                                  title={item.error}
                                >
                                  Error
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {previewData.length > 100 && (
                      <p className="text-center text-[10px] text-slate-400 py-2">
                        ...dan {previewData.length - 100} data lainnya
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 p-6 border-t border-slate-100 shrink-0">
          <button
            onClick={handleClose}
            className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-600 transition cursor-pointer"
          >
            {result ? "Tutup" : "Batal"}
          </button>
          {!result && previewData.length > 0 && validCount > 0 && (
            <button
              onClick={handleImport}
              disabled={importing}
              className="flex-1 py-2.5 rounded-xl bg-[#1E62D4] hover:bg-[#1552BA] text-white text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {importing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Importing...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  Import {validCount} Data
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
