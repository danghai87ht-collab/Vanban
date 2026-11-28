export type UserRole = 'ADMIN' | 'VAN_THU' | 'NGUOI_DUNG';
export type UserStatus = 'HOAT_DONG' | 'KHOA';
export type CapSoStatus = 'DANG_GIU' | 'DA_BAN_HANH' | 'DA_HUY';
export type CatalogGroup =
  | 'LOAI_SO'
  | 'KY_HIEU_VB'
  | 'NGUOI_KY'
  | 'NOI_NHAN'
  | 'DON_VI_LUU'
  | 'NGUOI_LAP_SO'
  | 'THU_TRUONG_DON_VI';

export interface AppUser {
  email: string;
  hoTen: string;
  vaiTro: UserRole;
  trangThai: UserStatus;
  ngayTao: string;
  nguoiTao: string;
}

export interface VanBanRecord {
  id: string;
  stt: number;
  soVb: string;
  kyHieuVb: string;
  ngayVb: string; // DD/MM/YYYY
  tenLoaiTrichYeu: string;
  nguoiKy: string;
  noiNhan: string;
  donViNguoiNhanBanLuu: string;
  soLuongBan: string;
  ngayChuyen: string;
  ghiChu: string;
  loaiSo: string; // Mã loại sổ or Tên loại sổ (we store Mã loại sổ for consistency and map display name)
  namBanHanh: number;
  ngayDuKien: string; // YYYY-MM-DD or DD/MM/YYYY
  trangThai: string; // 'DA_BAN_HANH' | 'IMPORT_EXCEL' | 'DA_HUY'
  nguoiTao: string;
  ngayTao: string;
  nguoiCapNhat: string;
  ngayCapNhat: string;
  idCapSo: string;
}

export interface CapSoRecord {
  idCapSo: string;
  loaiSo: string;
  namBanHanh: number;
  soVb: string;
  kyHieuVb: string;
  ngayDuKien: string;
  nguoiCap: string;
  emailNguoiCap: string;
  thoiDiemCap: string;
  trangThai: CapSoStatus;
  idVanBan: string;
  lyDoHuy: string;
  thoiDiemHuy: string;
}

export interface DanhMucItem {
  id: string;
  nhom: CatalogGroup;
  ten: string;
  ma: string;
  kyHieuMacDinh: string;
  nguoiKyMacDinh: string;
  trangThai: 'HOAT_DONG' | 'AN';
  thuTu: number;
  ghiChu: string;
}

export interface NhatKyItem {
  id: string;
  thoiGian: string;
  emailNguoiDung: string;
  hoTen: string;
  hanhDong: string;
  loaiDuLieu: string;
  idDuLieu: string;
  noiDung: string;
  duLieuTruoc: string;
  duLieuSau: string;
}

export interface SaoLuuItem {
  id: string;
  thoiGian: string;
  tenFile: string;
  loaiSaoLuu: string;
  nam: string;
  driveFileId: string;
  driveUrl: string;
  nguoiThucHien: string;
  ghiChu: string;
}

export interface SystemConfig {
  tenTruong: string;
  coQuanChuQuan: string;
  diaChiTruong: string;
  nguoiLapSo: string;
  thuTruongDonVi: string;
  spreadsheetId: string;
  driveFolderId: string;
  appsScriptUrl: string;
  quyTacDanhSo: 'SMALLEST_UNUSED' | 'MAX_PLUS_ONE';
  allowedEmails: string;
  hasAppsScriptSecret?: boolean;
  hasAppsScriptUrl?: boolean;
}

export interface SystemStatus {
  connected: boolean;
  configured: boolean;
  initialized: boolean;
  spreadsheetId: string;
  spreadsheetUrl: string;
  driveFolderId: string;
  driveFolderUrl: string;
  subfolders: Record<string, string>;
  message: string;
  checkedAt: string;
}

export interface DiagnosticCheckItem {
  ok: boolean;
  label: string;
  detail: string;
  actionHint?: string;
}

export interface SystemDiagnostics {
  overallOk: boolean;
  checkedAt: string;
  checkedAtVn: string;
  latencyMs: number;
  firebase: DiagnosticCheckItem & {
    projectId: string;
    tokenVerified: boolean;
    verifiedEmail: string;
  };
  appsScript: DiagnosticCheckItem & {
    urlConfigured: boolean;
    urlValid: boolean;
    secretConfigured: boolean;
    reachable: boolean;
  };
  googleSheets: DiagnosticCheckItem & {
    spreadsheetId: string;
    spreadsheetUrl: string;
    sheetsFound: string[];
    missingSheets: string[];
    vanBanRows: number;
    capSoRows: number;
    nguoiDungRows: number;
  };
  googleDrive: DiagnosticCheckItem & {
    driveFolderId: string;
    driveFolderUrl: string;
    subfoldersFound: string[];
    missingSubfolders: string[];
  };
  numbering: DiagnosticCheckItem & {
    lockServiceOk: boolean;
    sampleNextNumber: string;
  };
  pdfExport: DiagnosticCheckItem;
  envVars: {
    APPS_SCRIPT_URL: boolean;
    APPS_SCRIPT_SECRET: boolean;
    BOOTSTRAP_ADMIN_EMAIL: boolean;
    GOOGLE_SPREADSHEET_ID: boolean;
    GOOGLE_DRIVE_FOLDER_ID: boolean;
  };
}

export interface DashboardStats {
  year: number;
  totalInYear: number;
  issuedInYear: number;
  heldNumbers: number;
  cancelledNumbers: number;
  byMonth: { month: number; count: number }[];
  byBookType: { loaiSo: string; tenSo: string; count: number }[];
  recentDocuments: VanBanRecord[];
}

export interface ImportRowPreview {
  rowIndex: number;
  sheetName: string;
  loaiSo: string;
  namBanHanh: number;
  stt: string;
  soVb: string;
  kyHieuVb: string;
  ngayVb: string;
  tenLoaiTrichYeu: string;
  nguoiKy: string;
  noiNhan: string;
  donViNguoiNhanBanLuu: string;
  soLuongBan: string;
  ngayChuyen: string;
  ghiChu: string;
  status: 'VALID' | 'DUPLICATE' | 'ERROR';
  reason?: string;
}

export interface ImportPreviewResult {
  fileName: string;
  totalRows: number;
  validRows: number;
  duplicateRows: number;
  errorRows: number;
  rows: ImportRowPreview[];
}
