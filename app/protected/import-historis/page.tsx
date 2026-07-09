"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Upload, FileSpreadsheet, CheckCircle } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import * as XLSX from "xlsx";
import { cn } from "@/lib/utils";

const normalizeSumberDana = (label: string): string => {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
};

const formatSumberDanaLabel = (key: string): string => {
  const mapping: Record<string, string> = {
    kas_jemaat: "Kas Jemaat",
    hibah_pokja_pembangunan: "Hibah Pokja Pembangunan",
    usaha_dana: "Usaha Dana",
  };
  if (mapping[key]) return mapping[key];
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const cleanNumber = (val: any): number => {
  if (typeof val === "number") return val;
  if (!val) return 0;
  const clean = String(val)
    .replace(/[^0-9,-]/g, "")
    .replace(/\./g, "")
    .replace(/,/g, ".");
  const num = parseFloat(clean);
  return isNaN(num) ? 0 : num;
};

export default function ImportHistorisPage() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [importSummary, setImportSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
      setError(null);
      setImportSummary(null);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      const validExtensions = [".xlsx", ".xls", ".csv"];
      const fileName = droppedFile.name.toLowerCase();
      const isValid = validExtensions.some((ext) => fileName.endsWith(ext));

      if (isValid) {
        setFile(droppedFile);
        setError(null);
        setImportSummary(null);
      } else {
        setError("Format file tidak didukung. Harap unggah file .xlsx, .xls, atau .csv.");
      }
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;

    setIsUploading(true);
    setError(null);
    setImportSummary(null);

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        if (!evt.target || !evt.target.result) {
          throw new Error("Gagal membaca file.");
        }

        const data = new Uint8Array(evt.target.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        
        // Convert sheet to 2D array
        const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });

        if (rows.length === 0) {
          throw new Error("File excel kosong atau tidak terbaca.");
        }

        // 1. Detect Year
        let tahun = new Date().getFullYear();
        let foundTahun = false;
        for (let r = 0; r < Math.min(rows.length, 10); r++) {
          const rowData = rows[r] || [];
          for (let c = 0; c < Math.min(rowData.length, 16); c++) {
            const val = String(rowData[c] || "");
            const match = val.match(/20\d{2}/);
            if (match) {
              tahun = parseInt(match[0]);
              foundTahun = true;
              break;
            }
          }
          if (foundTahun) break;
        }

        const supabase = createClient();

        // 2. Create or Update Anggaran Tahunan
        const { data: anggaran, error: anggaranErr } = await supabase
          .from("anggaran_tahunan")
          .upsert({ tahun, keterangan: "Import Program Kerja Tahunan" }, { onConflict: "tahun" })
          .select()
          .single();

        if (anggaranErr || !anggaran) {
          throw new Error("Gagal membuat data anggaran tahunan: " + (anggaranErr?.message || ""));
        }

        let projectCount = 0;
        let paguCount = 0;
        let currentProyekId: number | null = null;
        let firstSumberDana: string | null = null;

        // 3. Process rows sequentially
        for (let r = 0; r < rows.length; r++) {
          const rowData = rows[r] || [];
          const nomor = String(rowData[0] || "").trim();
          const noProyek = String(rowData[1] || "").trim();
          const uraian = String(rowData[2] || "").trim();
          const anggaranRp = cleanNumber(rowData[3]);

          const isProjectRow = /^\d+$/.test(nomor) && noProyek && noProyek !== "-" && uraian && anggaranRp > 0;
          const isSourceRow = !nomor && !noProyek && uraian && anggaranRp > 0;

          if (isProjectRow) {
            // Upsert Proyek
            const { data: proyek, error: proyekErr } = await supabase
              .from("proyek")
              .upsert(
                {
                  anggaran_tahunan_id: anggaran.id,
                  no_proyek: noProyek,
                  nama_proyek: uraian,
                  uang_sdh_diminta_sblm_sistem: 0,
                  status: "berjalan",
                },
                { onConflict: "no_proyek" }
              )
              .select()
              .single();

            if (proyekErr || !proyek) {
              console.error("Gagal menyimpan proyek:", noProyek, proyekErr);
              continue;
            }

            currentProyekId = proyek.id;
            firstSumberDana = null; // Reset first source tracker
            projectCount++;

            // Clean old pagus for this project before adding new ones
            await supabase
              .from("proyek_pagu_sumber_dana")
              .delete()
              .eq("proyek_id", currentProyekId);

            continue;
          }

          if (isSourceRow && currentProyekId) {
            const sumberDanaKey = normalizeSumberDana(uraian);
            const label = formatSumberDanaLabel(sumberDanaKey);

            const { error: paguErr } = await supabase
              .from("proyek_pagu_sumber_dana")
              .insert({
                proyek_id: currentProyekId,
                sumber_dana: sumberDanaKey,
                nama_sumber_dana: label,
                nominal: anggaranRp,
              });

            if (paguErr) {
              console.error("Gagal menyimpan pagu:", paguErr);
              continue;
            }

            if (!firstSumberDana) {
              firstSumberDana = sumberDanaKey;
              // Set default source fund for project
              await supabase
                .from("proyek")
                .update({ sumber_dana_default: sumberDanaKey })
                .eq("id", currentProyekId);
            }

            paguCount++;
          }
        }

        setImportSummary(
          `Import selesai: Berhasil mengimpor ${projectCount} proyek dan ${paguCount} pagu sumber dana untuk tahun anggaran ${tahun}.`
        );
        setFile(null);
      } catch (err: any) {
        setError(err.message || "Gagal mengimpor file Excel.");
      } finally {
        setIsUploading(false);
      }
    };

    reader.onerror = () => {
      setError("Gagal membaca file.");
      setIsUploading(false);
    };

    reader.readAsArrayBuffer(file);
  };

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/protected">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Kembali ke Dashboard
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Import Data Historis</CardTitle>
          <CardDescription>
            Unggah file spreadsheet (Excel/CSV) Program Kerja Tahunan dari Bendahara Umum untuk membuat proyek dan pagu per sumber dana secara otomatis.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isUploading ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent mb-4" />
              <h3 className="text-base font-bold text-foreground mb-1">Mengimpor Data Historis</h3>
              <p className="text-sm text-muted-foreground max-w-sm px-4">
                Mohon tunggu, kami sedang memproses berkas Excel Anda dan memasukkan proyek serta pagu anggaran ke Supabase...
              </p>
            </div>
          ) : (
            <form onSubmit={handleUpload} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="file_upload">File Spreadsheet (.xlsx, .xls, .csv)</Label>
                <div 
                  className="flex items-center justify-center w-full"
                  onDragEnter={handleDrag}
                  onDragOver={handleDrag}
                  onDragLeave={handleDrag}
                  onDrop={handleDrop}
                >
                  <label
                    htmlFor="file_upload"
                    className={cn(
                      "flex flex-col items-center justify-center w-full h-44 border-2 border-dashed rounded-xl cursor-pointer transition-all duration-300 ease-in-out select-none",
                      isDragActive
                        ? "border-primary bg-primary/10 scale-[0.99] shadow-inner"
                        : "border-muted-foreground/30 bg-muted/15 hover:bg-muted/30"
                    )}
                  >
                    <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center px-4">
                      <Upload className={cn(
                        "w-10 h-10 mb-3 transition-transform duration-300",
                        isDragActive ? "text-primary scale-110 animate-bounce" : "text-muted-foreground"
                      )} />
                      <p className="mb-2 text-sm text-muted-foreground">
                        <span className="font-semibold text-primary">Klik untuk memilih file</span> atau seret file ke sini
                      </p>
                      <p className="text-xs text-muted-foreground/75">
                        Format didukung: XLSX, XLS, atau CSV (Maksimal 5MB)
                      </p>
                    </div>
                    <Input
                      id="file_upload"
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      className="hidden"
                      onChange={handleFileChange}
                    />
                  </label>
                </div>
              </div>

              {file && (
                <div className="flex items-center gap-3 p-3 border rounded-xl bg-primary/5 border-primary/20 animate-fade-in">
                  <FileSpreadsheet className="h-6 w-6 text-primary shrink-0" />
                  <div className="flex-1 text-sm font-semibold truncate">
                    {file.name}
                    <div className="text-xs text-muted-foreground font-normal">
                      {(file.size / 1024 / 1024).toFixed(2)} MB
                    </div>
                  </div>
                </div>
              )}

              {importSummary && (
                <div className="flex items-start gap-3 p-4 border border-green-200 bg-green-500/5 rounded-xl animate-fade-in">
                  <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-green-800 dark:text-green-300">
                      Proses Import Berhasil
                    </div>
                    <p className="text-xs text-green-700 dark:text-green-400 mt-1">
                      {importSummary}
                    </p>
                  </div>
                </div>
              )}

              {error && <p className="text-sm text-red-500 font-semibold animate-shake">{error}</p>}

              <div className="flex justify-end gap-2">
                <Button type="submit" disabled={!file} className="w-full sm:w-auto">
                  Unggah & Import
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
