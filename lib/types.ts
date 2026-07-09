export type UserRole = 'admin_urtg' | 'bendahara_urtg' | 'ketua_urtg';

export interface Profile {
  id: string;
  name: string | null;
  email: string | null;
  role: UserRole | null;
  created_at: string;
  updated_at: string;
}

export interface AnggaranTahunan {
  id: number;
  tahun: number;
  keterangan: string | null;
  created_at: string;
  updated_at: string;
}

export interface Proyek {
  id: number;
  anggaran_tahunan_id: number;
  no_proyek: string;
  nama_proyek: string;
  sumber_dana_default: string;
  uang_sdh_diminta_sblm_sistem: number;
  status: 'berjalan' | 'selesai';
  catatan: string | null;
  created_at: string;
  updated_at: string;
  anggaran_tahunan?: AnggaranTahunan;
}

export interface ProyekPaguSumberDana {
  id: number;
  proyek_id: number;
  sumber_dana: string;
  nama_sumber_dana: string;
  nominal: number;
  catatan: string | null;
  created_at: string;
  updated_at: string;
}

export interface Pengajuan {
  id: number;
  proyek_id: number;
  dibuat_oleh_id: string;
  disetujui_ketua_id: string | null;
  dari: string;
  periode: string;
  nama_kegiatan: string;
  waktu_kegiatan_mulai: string | null;
  waktu_kegiatan_selesai: string | null;
  tempat_pelaksanaan: string | null;
  sumber_dana: string;
  uang_sdh_diminta: number;
  total_dana_diajukan: number;
  status: 'draft' | 'diajukan' | 'disetujui' | 'ditolak' | 'cair';
  sumber_input: 'sistem' | 'historis';
  tgl_diajukan: string | null;
  tgl_cair: string | null;
  jumlah_cair: number;
  created_at: string;
  updated_at: string;
  proyek?: Proyek;
  dibuat_oleh?: Profile;
  disetujui_ketua?: Profile | null;
  details?: PengajuanDetail[];
}

export interface PengajuanDetail {
  id: number;
  pengajuan_id: number;
  uraian_kegiatan: string;
  jumlah_diminta: number;
  keterangan: string | null;
  urutan: number;
  created_at: string;
  updated_at: string;
}

export interface LaporanPenggunaan {
  id: number;
  pengajuan_id: number;
  dibuat_oleh_id: string;
  tgl_laporan: string;
  total_realisasi: number;
  sisa_dana: number;
  status: 'draft' | 'diajukan' | 'disetujui' | 'revisi';
  catatan_revisi: string | null;
  created_at: string;
  updated_at: string;
  pengajuan?: Pengajuan;
  dibuat_oleh?: Profile;
  details?: LaporanDetail[];
}

export interface LaporanDetail {
  id: number;
  laporan_id: number;
  uraian_realisasi: string;
  jumlah: number;
  keterangan: string | null;
  urutan: number;
  created_at: string;
  updated_at: string;
}
