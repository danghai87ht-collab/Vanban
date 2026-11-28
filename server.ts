import 'dotenv/config';
import express, { Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import * as XLSX from 'xlsx';
import {
  callAppsScript,
  getRuntimeConfigPublic,
  isAppsScriptConfigured,
  updateRuntimeConfig,
  validateAppsScriptUrl,
} from './server/appsScriptClient.ts';
import {
  AuthenticatedRequest,
  getBootstrapAdminEmail,
  requireRole,
  verifyRequestAuth,
} from './server/auth.ts';
import { buildExcelRegisterBuffer, parseUploadedExcelBuffer } from './server/excelService.ts';
import { generateRegisterPdfBuffer } from './server/pdfGenerator.ts';
import { formatVnDateOnly } from './server/dateFormat.ts';
import type {
  CapSoRecord,
  DanhMucItem,
  DashboardStats,
  NhatKyItem,
  SaoLuuItem,
  SystemConfig,
  SystemDiagnostics,
  SystemStatus,
  VanBanRecord,
} from './src/types.ts';

function normalizeDocumentDates(doc: VanBanRecord): VanBanRecord {
  return {
    ...doc,
    ngayVb: formatVnDateOnly(doc.ngayVb),
    ngayChuyen: formatVnDateOnly(doc.ngayChuyen),
  };
}

function sanitizeString(val: unknown, maxLen = 1000): string {
  return String(val ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function normalizeSearchVi(str: string): string {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function parseDocDateForSort(dateStr: string): number {
  const s = String(dateStr || '').trim();
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getTime();
  }
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])).getTime();
  }
  return 0;
}

function sortDocumentsOfficial(docs: VanBanRecord[]): VanBanRecord[] {
  return [...docs].sort((a, b) => {
    const tA = parseDocDateForSort(a.ngayVb);
    const tB = parseDocDateForSort(b.ngayVb);
    if (tA !== tB) return tA - tB;
    const nA = parseInt(String(a.soVb).replace(/\D/g, ''), 10) || 0;
    const nB = parseInt(String(b.soVb).replace(/\D/g, ''), 10) || 0;
    return nA - nB;
  });
}

async function getSystemStatusObject(actorEmail = 'system@local', actorName = 'Hệ thống'): Promise<SystemStatus> {
  const pub = getRuntimeConfigPublic();
  const checkedAt = new Date().toISOString();

  if (!isAppsScriptConfigured()) {
    return {
      connected: false,
      configured: false,
      initialized: false,
      spreadsheetId: pub.spreadsheetId,
      spreadsheetUrl: '',
      driveFolderId: pub.driveFolderId,
      driveFolderUrl: '',
      subfolders: {},
      message: 'Chưa cấu hình APPS_SCRIPT_URL hoặc APPS_SCRIPT_SECRET.',
      checkedAt,
    };
  }

  try {
    const ping = await callAppsScript<{
      ok: boolean;
      initialized: boolean;
      spreadsheetId: string;
      spreadsheetUrl: string;
      driveFolderId: string;
      driveFolderUrl: string;
      subfolders: Record<string, string>;
    }>(
      'ping',
      {
        spreadsheetId: pub.spreadsheetId || undefined,
        driveFolderId: pub.driveFolderId || undefined,
      },
      { email: actorEmail, name: actorName }
    );

    if (ping.spreadsheetId || ping.driveFolderId) {
      updateRuntimeConfig({
        spreadsheetId: ping.spreadsheetId,
        driveFolderId: ping.driveFolderId,
      });
    }

    return {
      connected: true,
      configured: true,
      initialized: Boolean(ping.initialized),
      spreadsheetId: ping.spreadsheetId || '',
      spreadsheetUrl: ping.spreadsheetUrl || '',
      driveFolderId: ping.driveFolderId || '',
      driveFolderUrl: ping.driveFolderUrl || '',
      subfolders: ping.subfolders || {},
      message: ping.initialized
        ? 'Đã kết nối Google Apps Script, Google Sheets và Google Drive.'
        : 'Đã kết nối Google Apps Script, nhưng chưa khởi tạo thư mục Google Drive và file CSDL Google Sheets.',
      checkedAt,
    };
  } catch (err: any) {
    return {
      connected: false,
      configured: true,
      initialized: false,
      spreadsheetId: pub.spreadsheetId,
      spreadsheetUrl: '',
      driveFolderId: pub.driveFolderId,
      driveFolderUrl: '',
      subfolders: {},
      message: err?.message || 'Không thể kết nối tới Google Apps Script.',
      checkedAt,
    };
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);

  app.use(express.json({ limit: '15mb' }));
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public minimal health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'so-theo-doi-van-ban-ba-vi', timestamp: new Date().toISOString() });
  });

  // All other /api/* routes require Firebase Authentication ID token verification
  app.use('/api', verifyRequestAuth);

  // Current authenticated user + real connection status (never exposes secrets)
  app.get('/api/auth/me', async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const status = await getSystemStatusObject(user.email, user.name);

    // Log sign-in event asynchronously when database is initialized
    if (status.connected && status.initialized && req.query.logSignIn === '1') {
      callAppsScript(
        'appendLog',
        {
          hanhDong: 'DANG_NHAP',
          loaiDuLieu: 'PHIEN_LAM_VIEC',
          idDuLieu: user.email,
          noiDung: `Đăng nhập hệ thống với vai trò ${user.role}`,
        },
        { email: user.email, name: user.name }
      ).catch(() => {});
    }

    res.json({
      ok: true,
      user,
      systemStatus: status,
      bootstrapAdminEmail: getBootstrapAdminEmail(),
    });
  });

  app.get('/api/system/status', async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const status = await getSystemStatusObject(user.email, user.name);
    res.json({ ok: true, status });
  });

  // Real end-to-end backend diagnostic check (ADMIN only, never returns secrets/tokens)
  app.post('/api/system/diagnose', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    const startedAt = Date.now();
    const user = req.authUser!;
    const now = new Date();
    const checkedAt = now.toISOString();
    const checkedAtVn = new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(now);

    const runtime = getRuntimeConfigPublic();

    // 1. Firebase Authentication & ID token verification (already verified by verifyRequestAuth)
    let firebaseProjectId = '';
    let firebaseConfigValid = false;
    try {
      const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
        firebaseProjectId = String(parsed.projectId || '');
        firebaseConfigValid = Boolean(firebaseProjectId && firebaseProjectId !== 'remixed-project-id');
      }
    } catch {
      firebaseConfigValid = false;
    }

    const firebaseDiag: SystemDiagnostics['firebase'] = {
      ok: firebaseConfigValid && Boolean(user.uid && user.email),
      label: 'Firebase Authentication & ID Token',
      detail: firebaseConfigValid
        ? `Project ${firebaseProjectId} · Đã xác minh ID token (${user.email}, vai trò ${user.role}).`
        : 'Thiếu hoặc sai cấu hình firebase-applet-config.json.',
      actionHint: firebaseConfigValid
        ? undefined
        : 'Kiểm tra lại file firebase-applet-config.json và bật Google Sign-In trong Firebase Console.',
      projectId: firebaseProjectId,
      tokenVerified: Boolean(user.uid && user.email),
      verifiedEmail: user.email,
    };

    // 2. PDF Noto Serif font availability
    const hasPdfFonts =
      fs.existsSync('/usr/share/fonts/truetype/noto/NotoSerif-Regular.ttf') &&
      fs.existsSync('/usr/share/fonts/truetype/noto/NotoSerif-Bold.ttf');
    const pdfDiag: SystemDiagnostics['pdfExport'] = {
      ok: hasPdfFonts,
      label: 'Module xuất PDF Tiếng Việt (A4 ngang)',
      detail: hasPdfFonts
        ? 'Sẵn sàng (Font Unicode Noto Serif + PDFKit A4 ngang).'
        : 'Thiếu font NotoSerif trên máy chủ; PDF sẽ dùng font fallback.',
      actionHint: hasPdfFonts ? undefined : 'Cài đặt fonts-noto-core trên hệ thống.',
    };

    // 3. Environment variables presence (boolean only - never leak values of secrets/tokens)
    const envVars: SystemDiagnostics['envVars'] = {
      APPS_SCRIPT_URL: runtime.hasAppsScriptUrl,
      APPS_SCRIPT_SECRET: runtime.hasAppsScriptSecret,
      BOOTSTRAP_ADMIN_EMAIL: Boolean(process.env.BOOTSTRAP_ADMIN_EMAIL || getBootstrapAdminEmail()),
      GOOGLE_SPREADSHEET_ID: Boolean(runtime.spreadsheetId),
      GOOGLE_DRIVE_FOLDER_ID: Boolean(runtime.driveFolderId),
    };

    const urlValidation = runtime.appsScriptUrl
      ? validateAppsScriptUrl(runtime.appsScriptUrl)
      : { valid: false, reason: 'Chưa nhập Apps Script Web App URL.' };

    // If Apps Script URL or Secret is missing/invalid, return real negative diagnostic immediately
    if (!runtime.hasAppsScriptUrl || !urlValidation.valid || !runtime.hasAppsScriptSecret) {
      const missingParts: string[] = [];
      if (!runtime.hasAppsScriptUrl) missingParts.push('APPS_SCRIPT_URL');
      else if (!urlValidation.valid) missingParts.push(`APPS_SCRIPT_URL không hợp lệ (${urlValidation.reason})`);
      if (!runtime.hasAppsScriptSecret) missingParts.push('APPS_SCRIPT_SECRET');

      const diagnostics: SystemDiagnostics = {
        overallOk: false,
        checkedAt,
        checkedAtVn,
        latencyMs: Date.now() - startedAt,
        firebase: firebaseDiag,
        appsScript: {
          ok: false,
          label: 'Google Apps Script Web App & Secret',
          detail: `Chưa sẵn sàng: thiếu hoặc sai ${missingParts.join(', ')}.`,
          actionHint:
            'Triển khai apps-script/Code.gs thành Web App (Execute as: Me, Who has access: Anyone), cấu hình APPS_SCRIPT_SECRET trong Script Properties và nhập URL + Secret vào phần Cài đặt bên dưới.',
          urlConfigured: runtime.hasAppsScriptUrl,
          urlValid: urlValidation.valid,
          secretConfigured: runtime.hasAppsScriptSecret,
          reachable: false,
        },
        googleSheets: {
          ok: false,
          label: 'Cơ sở dữ liệu Google Sheets',
          detail: 'Chưa thể kiểm tra vì Google Apps Script chưa được kết nối.',
          actionHint: 'Kết nối Apps Script trước, sau đó nhấn Khởi tạo Drive & Sheets.',
          spreadsheetId: runtime.spreadsheetId,
          spreadsheetUrl: '',
          sheetsFound: [],
          missingSheets: ['VAN_BAN', 'CAP_SO', 'DANH_MUC', 'NGUOI_DUNG', 'NHAT_KY', 'CAU_HINH', 'SAO_LUU'],
          vanBanRows: 0,
          capSoRows: 0,
          nguoiDungRows: 0,
        },
        googleDrive: {
          ok: false,
          label: 'Lưu trữ Google Drive',
          detail: 'Chưa thể kiểm tra vì Google Apps Script chưa được kết nối.',
          actionHint: 'Kết nối Apps Script trước, sau đó nhấn Khởi tạo Drive & Sheets.',
          driveFolderId: runtime.driveFolderId,
          driveFolderUrl: '',
          subfoldersFound: [],
          missingSubfolders: ['DATABASE', 'PDF_SO_THEO_DOI', 'EXCEL_XUAT_DU_LIEU', 'SAO_LUU', 'FILE_DINH_KEM'],
        },
        numbering: {
          ok: false,
          label: 'Bộ cấp số chống trùng (LockService)',
          detail: 'Chưa thể kiểm tra vì Google Apps Script chưa được kết nối.',
          actionHint: 'Hoàn tất kết nối Apps Script và khởi tạo sheet CAP_SO.',
          lockServiceOk: false,
          sampleNextNumber: '',
        },
        pdfExport: pdfDiag,
        envVars,
      };
      return res.json({ ok: true, diagnostics });
    }

    // 4. Perform real HTTP POST to Google Apps Script 'diagnose'
    try {
      const remote = await callAppsScript<{
        ok: boolean;
        appsScriptVersion?: string;
        googleSheets: {
          ok: boolean;
          spreadsheetId: string;
          spreadsheetUrl: string;
          sheetsFound: string[];
          missingSheets: string[];
          vanBanRows: number;
          capSoRows: number;
          nguoiDungRows: number;
          error?: string;
        };
        googleDrive: {
          ok: boolean;
          driveFolderId: string;
          driveFolderUrl: string;
          subfoldersFound: string[];
          missingSubfolders: string[];
          error?: string;
        };
        numbering: {
          ok: boolean;
          lockServiceOk: boolean;
          sampleNextNumber: string;
          error?: string;
        };
      }>(
        'diagnose',
        {
          spreadsheetId: runtime.spreadsheetId || undefined,
          driveFolderId: runtime.driveFolderId || undefined,
        },
        { email: user.email, name: user.name }
      );

      if (remote.googleSheets?.spreadsheetId || remote.googleDrive?.driveFolderId) {
        updateRuntimeConfig({
          spreadsheetId: remote.googleSheets?.spreadsheetId || undefined,
          driveFolderId: remote.googleDrive?.driveFolderId || undefined,
        });
      }

      const sheetsOk = Boolean(remote.googleSheets?.ok);
      const driveOk = Boolean(remote.googleDrive?.ok);
      const numberingOk = Boolean(remote.numbering?.ok);
      const overallOk = firebaseDiag.ok && sheetsOk && driveOk && numberingOk && pdfDiag.ok;

      const diagnostics: SystemDiagnostics = {
        overallOk,
        checkedAt,
        checkedAtVn,
        latencyMs: Date.now() - startedAt,
        firebase: firebaseDiag,
        appsScript: {
          ok: true,
          label: 'Google Apps Script Web App & Secret',
          detail: `Đã kết nối & xác thực secret thành công (phiên bản Code.gs ${remote.appsScriptVersion || '1.x'}, độ trễ ${Date.now() - startedAt} ms).`,
          urlConfigured: true,
          urlValid: true,
          secretConfigured: true,
          reachable: true,
        },
        googleSheets: {
          ok: sheetsOk,
          label: 'Cơ sở dữ liệu Google Sheets',
          detail: sheetsOk
            ? `Đọc/ghi sẵn sàng (${remote.googleSheets.sheetsFound.length}/7 sheet) · ${remote.googleSheets.vanBanRows} văn bản, ${remote.googleSheets.capSoRows} lượt cấp số, ${remote.googleSheets.nguoiDungRows} người dùng.`
            : remote.googleSheets?.error || 'Chưa khởi tạo đủ 7 sheet trong CSDL_SO_THEO_DOI_CONG_VAN_BA_VI.',
          actionHint: sheetsOk
            ? undefined
            : 'Nhấn nút "Khởi tạo Drive & Sheets" hoặc kiểm tra quyền chỉnh sửa file Google Sheets của tài khoản chạy Apps Script.',
          spreadsheetId: remote.googleSheets?.spreadsheetId || '',
          spreadsheetUrl: remote.googleSheets?.spreadsheetUrl || '',
          sheetsFound: remote.googleSheets?.sheetsFound || [],
          missingSheets: remote.googleSheets?.missingSheets || [],
          vanBanRows: remote.googleSheets?.vanBanRows || 0,
          capSoRows: remote.googleSheets?.capSoRows || 0,
          nguoiDungRows: remote.googleSheets?.nguoiDungRows || 0,
        },
        googleDrive: {
          ok: driveOk,
          label: 'Lưu trữ Google Drive',
          detail: driveOk
            ? `Thư mục gốc & đủ ${remote.googleDrive.subfoldersFound.length}/5 thư mục con đang hoạt động.`
            : remote.googleDrive?.error || 'Thiếu thư mục Google Drive hoặc chưa cấp quyền DriveApp.',
          actionHint: driveOk
            ? undefined
            : 'Nhấn nút "Khởi tạo Drive & Sheets" hoặc cấp quyền Google Drive khi Deploy Web App.',
          driveFolderId: remote.googleDrive?.driveFolderId || '',
          driveFolderUrl: remote.googleDrive?.driveFolderUrl || '',
          subfoldersFound: remote.googleDrive?.subfoldersFound || [],
          missingSubfolders: remote.googleDrive?.missingSubfolders || [],
        },
        numbering: {
          ok: numberingOk,
          label: 'Bộ cấp số chống trùng (LockService)',
          detail: numberingOk
            ? `LockService hoạt động bình thường · Số gợi ý tiếp theo: ${remote.numbering.sampleNextNumber}.`
            : remote.numbering?.error || 'Bộ cấp số chưa sẵn sàng.',
          actionHint: numberingOk
            ? undefined
            : 'Đảm bảo sheet CAP_SO và VAN_BAN đã được khởi tạo và Code.gs không bị lỗi.',
          lockServiceOk: Boolean(remote.numbering?.lockServiceOk),
          sampleNextNumber: remote.numbering?.sampleNextNumber || '',
        },
        pdfExport: pdfDiag,
        envVars: {
          ...envVars,
          GOOGLE_SPREADSHEET_ID: Boolean(remote.googleSheets?.spreadsheetId),
          GOOGLE_DRIVE_FOLDER_ID: Boolean(remote.googleDrive?.driveFolderId),
        },
      };

      return res.json({ ok: true, diagnostics });
    } catch (err: any) {
      const errMsg = err?.message || 'Không thể kết nối tới Google Apps Script.';
      const diagnostics: SystemDiagnostics = {
        overallOk: false,
        checkedAt,
        checkedAtVn,
        latencyMs: Date.now() - startedAt,
        firebase: firebaseDiag,
        appsScript: {
          ok: false,
          label: 'Google Apps Script Web App & Secret',
          detail: errMsg,
          actionHint:
            'Kiểm tra lại: (1) Đã dán Code.gs bản mới nhất và nhấn Deploy → New deployment chưa? (2) Quyền truy cập Web App là "Anyone"? (3) APPS_SCRIPT_SECRET trên backend khớp với Script Properties?',
          urlConfigured: runtime.hasAppsScriptUrl,
          urlValid: urlValidation.valid,
          secretConfigured: runtime.hasAppsScriptSecret,
          reachable: false,
        },
        googleSheets: {
          ok: false,
          label: 'Cơ sở dữ liệu Google Sheets',
          detail: 'Không kiểm tra được do Apps Script phản hồi lỗi.',
          spreadsheetId: runtime.spreadsheetId,
          spreadsheetUrl: '',
          sheetsFound: [],
          missingSheets: [],
          vanBanRows: 0,
          capSoRows: 0,
          nguoiDungRows: 0,
        },
        googleDrive: {
          ok: false,
          label: 'Lưu trữ Google Drive',
          detail: 'Không kiểm tra được do Apps Script phản hồi lỗi.',
          driveFolderId: runtime.driveFolderId,
          driveFolderUrl: '',
          subfoldersFound: [],
          missingSubfolders: [],
        },
        numbering: {
          ok: false,
          label: 'Bộ cấp số chống trùng (LockService)',
          detail: 'Không kiểm tra được do Apps Script phản hồi lỗi.',
          lockServiceOk: false,
          sampleNextNumber: '',
        },
        pdfExport: pdfDiag,
        envVars,
      };
      return res.json({ ok: true, diagnostics });
    }
  });

  // Return Code.gs content for Admin deployment instructions
  app.get('/api/system/apps-script-code', requireRole('ADMIN'), (_req, res) => {
    const codePath = path.resolve(process.cwd(), 'apps-script', 'Code.gs');
    if (!fs.existsSync(codePath)) {
      return res.status(404).json({ ok: false, error: 'Không tìm thấy file apps-script/Code.gs.' });
    }
    const code = fs.readFileSync(codePath, 'utf-8');
    return res.json({ ok: true, code });
  });

  // Initialize Google Drive folder tree & CSDL_SO_THEO_DOI_CONG_VAN_BA_VI
  app.post('/api/system/init', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const pub = getRuntimeConfigPublic();
      const result = await callAppsScript(
        'initSystem',
        {
          spreadsheetId: sanitizeString(req.body?.spreadsheetId || pub.spreadsheetId, 128),
          driveFolderId: sanitizeString(req.body?.driveFolderId || pub.driveFolderId, 128),
          appsScriptUrl: pub.appsScriptUrl,
        },
        { email: user.email, name: user.name }
      );
      if (result.spreadsheetId || result.driveFolderId) {
        updateRuntimeConfig({
          spreadsheetId: result.spreadsheetId,
          driveFolderId: result.driveFolderId,
        });
      }
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Khởi tạo hệ thống thất bại.' });
    }
  });

  // Dashboard statistics
  app.get('/api/dashboard', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const year = Number(req.query.year) || new Date().getFullYear();
      const result = await callAppsScript<{ ok: boolean; stats: DashboardStats }>(
        'getDashboard',
        { year },
        { email: user.email, name: user.name }
      );
      if (result.stats?.recentDocuments) {
        result.stats.recentDocuments = result.stats.recentDocuments.map(normalizeDocumentDates);
      }
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không tải được dữ liệu trang chủ.' });
    }
  });

  // Suggest next unused document number
  app.get('/api/numbering/suggest', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const loaiSo = sanitizeString(req.query.loaiSo, 80);
      const namBanHanh = Number(req.query.namBanHanh);
      if (!loaiSo || !namBanHanh) {
        return res.status(400).json({ ok: false, error: 'Thiếu loại sổ hoặc năm ban hành.' });
      }
      const result = await callAppsScript(
        'suggestNumber',
        { loaiSo, namBanHanh },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không gợi ý được số văn bản.' });
    }
  });

  // Issue number atomically via Apps Script LockService
  app.post('/api/numbering/issue', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const loaiSo = sanitizeString(req.body?.loaiSo, 80);
      const ngayDuKien = sanitizeString(req.body?.ngayDuKien, 32);
      const kyHieuVb = sanitizeString(req.body?.kyHieuVb, 80);
      const namBanHanh = Number(req.body?.namBanHanh);
      const clientRequestId = sanitizeString(req.body?.clientRequestId, 128);

      if (!loaiSo) return res.status(400).json({ ok: false, error: 'Vui lòng chọn loại sổ.' });
      if (!ngayDuKien || !namBanHanh) {
        return res.status(400).json({ ok: false, error: 'Ngày dự kiến ban hành là bắt buộc trước khi cấp số.' });
      }

      const result = await callAppsScript<{ ok: boolean; capSo: CapSoRecord }>(
        'issueNumber',
        { loaiSo, ngayDuKien, kyHieuVb, namBanHanh },
        { email: user.email, name: user.name },
        clientRequestId || undefined
      );
      res.json(result);
    } catch (err: any) {
      res.status(409).json({ ok: false, error: err?.message || 'Cấp số thất bại.' });
    }
  });

  // List held / cancelled / issued numbers from CAP_SO
  app.get('/api/numbering/held', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const namBanHanh = req.query.year ? Number(req.query.year) : undefined;
      const trangThai = req.query.status ? sanitizeString(req.query.status, 32) : undefined;
      const result = await callAppsScript<{ ok: boolean; items: CapSoRecord[] }>(
        'listHeldNumbers',
        { namBanHanh, trangThai },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không tải được danh sách cấp số.' });
    }
  });

  // Cancel held number with required reason
  app.post('/api/numbering/cancel', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const idCapSo = sanitizeString(req.body?.idCapSo, 80);
      const lyDoHuy = sanitizeString(req.body?.lyDoHuy, 500);
      if (!idCapSo) return res.status(400).json({ ok: false, error: 'Thiếu ID cấp số.' });
      if (!lyDoHuy) return res.status(400).json({ ok: false, error: 'Phải nhập lý do hủy số.' });

      const result = await callAppsScript(
        'cancelNumber',
        { idCapSo, lyDoHuy },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Hủy số thất bại.' });
    }
  });

  // List & search documents (supports Vietnamese accent-insensitive partial match + pagination)
  app.get('/api/documents', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const year = req.query.year ? Number(req.query.year) : undefined;
      const loaiSo = req.query.loaiSo ? sanitizeString(req.query.loaiSo, 80) : undefined;
      const thang = req.query.month ? Number(req.query.month) : undefined;
      const trangThai = req.query.status ? sanitizeString(req.query.status, 32) : undefined;
      const q = sanitizeString(req.query.q, 200);
      const nguoiKyFilter = sanitizeString(req.query.nguoiKy, 120);
      const noiNhanFilter = sanitizeString(req.query.noiNhan, 120);
      const sortMode = sanitizeString(req.query.sort, 32); // 'official' | 'newest'
      const page = Math.max(1, Number(req.query.page) || 1);
      const pageSize = Math.min(500, Math.max(1, Number(req.query.pageSize) || 25));

      const raw = await callAppsScript<{ ok: boolean; documents: VanBanRecord[] }>(
        'listDocuments',
        { namBanHanh: year, loaiSo, thang, trangThai },
        { email: user.email, name: user.name }
      );

      let filtered = (raw.documents || []).map(normalizeDocumentDates);

      if (q) {
        const qNorm = normalizeSearchVi(q);
        filtered = filtered.filter((doc) => {
          const hay = normalizeSearchVi(
            [
              doc.soVb,
              doc.kyHieuVb,
              `${doc.soVb}${doc.kyHieuVb}`,
              doc.ngayVb,
              doc.tenLoaiTrichYeu,
              doc.nguoiKy,
              doc.noiNhan,
              doc.donViNguoiNhanBanLuu,
              doc.ghiChu,
              doc.loaiSo,
              String(doc.namBanHanh),
            ].join(' ')
          );
          return hay.includes(qNorm);
        });
      }

      if (nguoiKyFilter) {
        const nkNorm = normalizeSearchVi(nguoiKyFilter);
        filtered = filtered.filter((d) => normalizeSearchVi(d.nguoiKy).includes(nkNorm));
      }
      if (noiNhanFilter) {
        const nnNorm = normalizeSearchVi(noiNhanFilter);
        filtered = filtered.filter((d) => normalizeSearchVi(d.noiNhan).includes(nnNorm));
      }

      if (sortMode === 'newest') {
        filtered = [...filtered].reverse();
      } else {
        filtered = sortDocumentsOfficial(filtered);
      }

      // Re-index STT sequentially starting from 1 for display
      const renumbered = filtered.map((d, idx) => ({ ...d, stt: idx + 1 }));
      const total = renumbered.length;
      const start = (page - 1) * pageSize;
      const items = renumbered.slice(start, start + pageSize);

      res.json({
        ok: true,
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
        items,
      });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không tải được danh sách văn bản.' });
    }
  });

  // Save new document (requires issued idCapSo & deduplicates repeated clicks)
  app.post('/api/documents', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const body = req.body || {};
      const idCapSo = sanitizeString(body.idCapSo, 80);
      const tenLoaiTrichYeu = sanitizeString(body.tenLoaiTrichYeu, 1000);
      const ngayVb = sanitizeString(body.ngayVb, 32);
      const loaiSo = sanitizeString(body.loaiSo, 80);
      const clientRequestId = sanitizeString(body.clientRequestId || body.id, 128);

      if (!idCapSo) {
        return res.status(400).json({ ok: false, error: 'Chưa lấy số văn bản. Không thể lưu khi chưa có ID cấp số.' });
      }
      if (!tenLoaiTrichYeu) {
        return res.status(400).json({ ok: false, error: 'Tên loại và trích yếu nội dung văn bản là bắt buộc.' });
      }
      if (!ngayVb) {
        return res.status(400).json({ ok: false, error: 'Ngày/tháng văn bản là bắt buộc.' });
      }

      const allowCrossYearOverride = Boolean(body.allowCrossYearOverride) && user.role === 'ADMIN';

      const ngayVbFormatted = formatVnDateOnly(ngayVb);
      const ngayChuyenFormatted = formatVnDateOnly(sanitizeString(body.ngayChuyen, 32));

      const result = await callAppsScript<{ ok: boolean; document: VanBanRecord }>(
        'saveDocument',
        {
          id: clientRequestId || undefined,
          idCapSo,
          loaiSo,
          kyHieuVb: sanitizeString(body.kyHieuVb, 100),
          ngayVb: ngayVbFormatted,
          tenLoaiTrichYeu,
          nguoiKy: sanitizeString(body.nguoiKy, 160),
          noiNhan: sanitizeString(body.noiNhan, 300),
          donViNguoiNhanBanLuu: sanitizeString(body.donViNguoiNhanBanLuu, 200),
          soLuongBan: sanitizeString(body.soLuongBan, 32),
          ngayChuyen: ngayChuyenFormatted,
          ghiChu: sanitizeString(body.ghiChu, 500),
          allowCrossYearOverride,
        },
        { email: user.email, name: user.name },
        clientRequestId || idCapSo
      );

      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Lưu văn bản thất bại.' });
    }
  });

  // Update existing document
  app.put('/api/documents/:id', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const id = sanitizeString(req.params.id, 80);
      const body = req.body || {};

      const result = await callAppsScript(
        'updateDocument',
        {
          id,
          soVb: body.soVb !== undefined ? sanitizeString(body.soVb, 32) : undefined,
          kyHieuVb: body.kyHieuVb !== undefined ? sanitizeString(body.kyHieuVb, 100) : undefined,
          ngayVb: body.ngayVb !== undefined ? formatVnDateOnly(sanitizeString(body.ngayVb, 32)) : undefined,
          tenLoaiTrichYeu: body.tenLoaiTrichYeu !== undefined ? sanitizeString(body.tenLoaiTrichYeu, 1000) : undefined,
          nguoiKy: body.nguoiKy !== undefined ? sanitizeString(body.nguoiKy, 160) : undefined,
          noiNhan: body.noiNhan !== undefined ? sanitizeString(body.noiNhan, 300) : undefined,
          donViNguoiNhanBanLuu: body.donViNguoiNhanBanLuu !== undefined ? sanitizeString(body.donViNguoiNhanBanLuu, 200) : undefined,
          soLuongBan: body.soLuongBan !== undefined ? sanitizeString(body.soLuongBan, 32) : undefined,
          ngayChuyen: body.ngayChuyen !== undefined ? formatVnDateOnly(sanitizeString(body.ngayChuyen, 32)) : undefined,
          ghiChu: body.ghiChu !== undefined ? sanitizeString(body.ghiChu, 500) : undefined,
          lyDoSua: sanitizeString(body.lyDoSua, 500),
          isAdmin: user.role === 'ADMIN',
        },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Cập nhật văn bản thất bại.' });
    }
  });

  app.get('/api/documents/:id/history', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const id = sanitizeString(req.params.id, 80);
      const result = await callAppsScript('getDocumentHistory', { id }, { email: user.email, name: user.name });
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không tải được lịch sử văn bản.' });
    }
  });

  // Catalogs (DANH_MUC)
  app.get('/api/catalogs', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const result = await callAppsScript<{ ok: boolean; items: DanhMucItem[] }>(
        'listCatalogs',
        {},
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không tải được danh mục.' });
    }
  });

  app.post('/api/catalogs', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const body = req.body || {};
      const result = await callAppsScript(
        'saveCatalog',
        {
          id: sanitizeString(body.id, 64),
          nhom: sanitizeString(body.nhom, 40),
          ten: sanitizeString(body.ten, 200),
          ma: sanitizeString(body.ma, 64),
          kyHieuMacDinh: sanitizeString(body.kyHieuMacDinh, 80),
          nguoiKyMacDinh: sanitizeString(body.nguoiKyMacDinh, 160),
          trangThai: sanitizeString(body.trangThai || 'HOAT_DONG', 20),
          thuTu: Number(body.thuTu) || 1,
          ghiChu: sanitizeString(body.ghiChu, 300),
        },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Lưu danh mục thất bại.' });
    }
  });

  app.patch('/api/catalogs/:id/status', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const id = sanitizeString(req.params.id, 64);
      const trangThai = req.body?.trangThai === 'AN' ? 'AN' : 'HOAT_DONG';
      const result = await callAppsScript(
        'toggleCatalogStatus',
        { id, trangThai },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Cập nhật trạng thái danh mục thất bại.' });
    }
  });

  // Users & RBAC (ADMIN only)
  app.get('/api/users', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const result = await callAppsScript('listUsers', {}, { email: user.email, name: user.name });
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không tải được danh sách người dùng.' });
    }
  });

  app.post('/api/users', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const email = sanitizeString(req.body?.email, 160).toLowerCase();
      const hoTen = sanitizeString(req.body?.hoTen, 160);
      const vaiTro = sanitizeString(req.body?.vaiTro, 32);
      const trangThai = sanitizeString(req.body?.trangThai || 'HOAT_DONG', 32);

      if (!email || !email.includes('@')) {
        return res.status(400).json({ ok: false, error: 'Email không hợp lệ.' });
      }
      // Prevent admin from accidentally locking/demoting themselves
      if (email === user.email && (vaiTro !== 'ADMIN' || trangThai !== 'HOAT_DONG')) {
        return res.status(400).json({ ok: false, error: 'Không thể tự hạ quyền hoặc khóa chính tài khoản quản trị của bạn.' });
      }

      const result = await callAppsScript(
        'saveUser',
        { email, hoTen, vaiTro, trangThai },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Lưu người dùng thất bại.' });
    }
  });

  // Audit logs (ADMIN only)
  app.get('/api/logs', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const limit = Math.min(1000, Math.max(10, Number(req.query.limit) || 300));
      const result = await callAppsScript<{ ok: boolean; logs: NhatKyItem[] }>(
        'listLogs',
        { limit },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không tải được nhật ký thao tác.' });
    }
  });

  // Excel import preview & confirm
  app.post('/api/import/preview', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const fileName = sanitizeString(req.body?.fileName || 'import.xlsx', 200);
      const base64Data = String(req.body?.base64Data || '');
      const overrideYear = req.body?.overrideYear ? Number(req.body.overrideYear) : undefined;
      if (!base64Data) {
        return res.status(400).json({ ok: false, error: 'Thiếu dữ liệu file Excel.' });
      }

      const existing = await callAppsScript<{ ok: boolean; documents: VanBanRecord[] }>(
        'listDocuments',
        {},
        { email: user.email, name: user.name }
      );
      const buffer = Buffer.from(base64Data, 'base64');
      const preview = parseUploadedExcelBuffer(buffer, fileName, existing.documents || [], overrideYear);
      res.json({ ok: true, preview });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không đọc được file Excel.' });
    }
  });

  app.post('/api/import/confirm', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
      const syncCapSo = Boolean(req.body?.syncCapSo) && user.role === 'ADMIN';
      if (rows.length === 0) {
        return res.status(400).json({ ok: false, error: 'Không có dòng hợp lệ để nhập.' });
      }

      const result = await callAppsScript(
        'importDocuments',
        { rows, syncCapSo },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Nhập dữ liệu Excel thất bại.' });
    }
  });

  // PDF generation (download OR save directly to Google Drive PDF_SO_THEO_DOI)
  app.post('/api/export/pdf', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const year = Number(req.body?.year) || new Date().getFullYear();
      const loaiSo = sanitizeString(req.body?.loaiSo || 'VB_NHA_TRUONG', 80);
      const bookTitle = sanitizeString(req.body?.bookTitle || 'SỔ THEO DÕI BAN HÀNH VĂN BẢN', 200);
      const fromDate = sanitizeString(req.body?.fromDate, 20);
      const toDate = sanitizeString(req.body?.toDate, 20);
      const includeNotes = req.body?.includeNotes !== false;
      const saveToDrive = Boolean(req.body?.saveToDrive);

      const [docsRes, cfgRes] = await Promise.all([
        callAppsScript<{ ok: boolean; documents: VanBanRecord[] }>(
          'listDocuments',
          { namBanHanh: year, loaiSo },
          { email: user.email, name: user.name }
        ),
        callAppsScript<{ ok: boolean; config: SystemConfig }>('getConfig', {}, { email: user.email, name: user.name }),
      ]);

      let docs = sortDocumentsOfficial((docsRes.documents || []).map(normalizeDocumentDates));
      if (fromDate) {
        const minTs = parseDocDateForSort(fromDate);
        if (minTs) docs = docs.filter((d) => parseDocDateForSort(d.ngayVb) >= minTs);
      }
      if (toDate) {
        const maxTs = parseDocDateForSort(toDate);
        if (maxTs) docs = docs.filter((d) => parseDocDateForSort(d.ngayVb) <= maxTs);
      }

      const cfg = cfgRes.config;
      const dateRangeLabel =
        fromDate || toDate
          ? `Từ ngày ${fromDate ? formatVnDateOnly(fromDate) : '...'} đến ngày ${toDate ? formatVnDateOnly(toDate) : '...'}`
          : undefined;

      const pdfBuffer = await generateRegisterPdfBuffer({
        coQuanChuQuan: cfg.coQuanChuQuan || 'UBND XÃ BA VÌ',
        tenTruong: cfg.tenTruong || 'TRƯỜNG TH&THCS BA VÌ',
        bookTitle,
        year,
        dateRangeLabel,
        includeNotes,
        nguoiLapSo: cfg.nguoiLapSo || '',
        thuTruongDonVi: cfg.thuTruongDonVi || '',
        documents: docs,
      });

      const safeFileName = `SO_THEO_DOI_${loaiSo}_NAM_${year}.pdf`;

      if (saveToDrive) {
        if (!['ADMIN', 'VAN_THU'].includes(user.role)) {
          return res.status(403).json({ ok: false, error: 'Chỉ Admin hoặc Văn thư mới được lưu PDF vào Google Drive.' });
        }
        const uploadRes = await callAppsScript(
          'uploadDriveFile',
          {
            fileName: safeFileName,
            mimeType: 'application/pdf',
            targetFolderKey: 'PDF_SO_THEO_DOI',
            base64Data: pdfBuffer.toString('base64'),
            logAction: 'XUAT_PDF_DRIVE',
          },
          { email: user.email, name: user.name }
        );
        return res.json(uploadRes);
      }

      callAppsScript(
        'appendLog',
        {
          hanhDong: 'XUAT_PDF',
          loaiDuLieu: 'SO_THEO_DOI',
          idDuLieu: `${loaiSo}_${year}`,
          noiDung: `Xuất PDF ${bookTitle} năm ${year} (${docs.length} văn bản)`,
        },
        { email: user.email, name: user.name }
      ).catch(() => {});

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
      return res.send(pdfBuffer);
    } catch (err: any) {
      return res.status(400).json({ ok: false, error: err?.message || 'Xuất PDF thất bại.' });
    }
  });

  // Excel export (download OR save directly to Google Drive EXCEL_XUAT_DU_LIEU)
  app.post('/api/export/excel', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const year = Number(req.body?.year) || new Date().getFullYear();
      const loaiSo = sanitizeString(req.body?.loaiSo || 'VB_NHA_TRUONG', 80);
      const bookTitle = sanitizeString(req.body?.bookTitle || 'SỔ THEO DÕI BAN HÀNH VĂN BẢN', 200);
      const includeNotes = req.body?.includeNotes !== false;
      const saveToDrive = Boolean(req.body?.saveToDrive);

      const [docsRes, cfgRes] = await Promise.all([
        callAppsScript<{ ok: boolean; documents: VanBanRecord[] }>(
          'listDocuments',
          { namBanHanh: year, loaiSo },
          { email: user.email, name: user.name }
        ),
        callAppsScript<{ ok: boolean; config: SystemConfig }>('getConfig', {}, { email: user.email, name: user.name }),
      ]);

      const docs = sortDocumentsOfficial((docsRes.documents || []).map(normalizeDocumentDates));
      const cfg = cfgRes.config;

      const excelBuffer = buildExcelRegisterBuffer({
        coQuanChuQuan: cfg.coQuanChuQuan || 'UBND XÃ BA VÌ',
        tenTruong: cfg.tenTruong || 'TRƯỜNG TH&THCS BA VÌ',
        bookTitle,
        year,
        includeNotes,
        documents: docs,
      });

      const safeFileName = `SO_THEO_DOI_${loaiSo}_NAM_${year}.xlsx`;

      if (saveToDrive) {
        if (!['ADMIN', 'VAN_THU'].includes(user.role)) {
          return res.status(403).json({ ok: false, error: 'Chỉ Admin hoặc Văn thư mới được lưu Excel vào Google Drive.' });
        }
        const uploadRes = await callAppsScript(
          'uploadDriveFile',
          {
            fileName: safeFileName,
            mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            targetFolderKey: 'EXCEL_XUAT_DU_LIEU',
            base64Data: excelBuffer.toString('base64'),
            logAction: 'XUAT_EXCEL_DRIVE',
          },
          { email: user.email, name: user.name }
        );
        return res.json(uploadRes);
      }

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
      return res.send(excelBuffer);
    } catch (err: any) {
      return res.status(400).json({ ok: false, error: err?.message || 'Xuất Excel thất bại.' });
    }
  });

  // Log direct browser print event
  app.post('/api/print/log', async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const year = Number(req.body?.year) || new Date().getFullYear();
    const loaiSo = sanitizeString(req.body?.loaiSo, 80);
    await callAppsScript(
      'appendLog',
      {
        hanhDong: 'IN_SO',
        loaiDuLieu: 'SO_THEO_DOI',
        idDuLieu: `${loaiSo}_${year}`,
        noiDung: `In trực tiếp sổ ${loaiSo} năm ${year}`,
      },
      { email: user.email, name: user.name }
    ).catch(() => {});
    res.json({ ok: true });
  });

  // Backups (ADMIN only)
  app.get('/api/backup', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const result = await callAppsScript<{ ok: boolean; backups: SaoLuuItem[] }>(
        'listBackups',
        {},
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không tải được lịch sử sao lưu.' });
    }
  });

  app.post('/api/backup', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const year = req.body?.year ? String(req.body.year) : 'TAT_CA';
      const mode = sanitizeString(req.body?.mode || 'DRIVE_COPY', 32); // 'DRIVE_COPY' | 'EXCEL_DOWNLOAD'
      const ghiChu = sanitizeString(req.body?.ghiChu, 300);

      if (mode === 'EXCEL_DOWNLOAD') {
        const docsRes = await callAppsScript<{ ok: boolean; documents: VanBanRecord[] }>(
          'listDocuments',
          year !== 'TAT_CA' ? { namBanHanh: Number(year) } : {},
          { email: user.email, name: user.name }
        );
        const capRes = await callAppsScript<{ ok: boolean; items: CapSoRecord[] }>(
          'listHeldNumbers',
          year !== 'TAT_CA' ? { namBanHanh: Number(year) } : {},
          { email: user.email, name: user.name }
        );

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(docsRes.documents || []), 'VAN_BAN');
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(capRes.items || []), 'CAP_SO');
        const buf = Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));

        const now = new Date();
        const stamp = `${now.getFullYear()}_${String(now.getMonth() + 1).padStart(2, '0')}_${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
        const fileName = `BACKUP_SO_VAN_BAN_NAM_${year}_${stamp}.xlsx`;

        await callAppsScript(
          'appendLog',
          {
            hanhDong: 'SAO_LUU_EXCEL',
            loaiDuLieu: 'SAO_LUU',
            idDuLieu: fileName,
            noiDung: `Tải file Excel sao lưu (${year})`,
          },
          { email: user.email, name: user.name }
        ).catch(() => {});

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        return res.send(buf);
      }

      const result = await callAppsScript(
        'createBackup',
        { year, type: 'GOOGLE_SHEETS_COPY', ghiChu },
        { email: user.email, name: user.name }
      );
      return res.json(result);
    } catch (err: any) {
      return res.status(400).json({ ok: false, error: err?.message || 'Sao lưu dữ liệu thất bại.' });
    }
  });

  // Configuration (ADMIN only, never returns secret value!)
  app.get('/api/config', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const runtime = getRuntimeConfigPublic();

    if (!isAppsScriptConfigured()) {
      return res.json({
        ok: true,
        config: {
          tenTruong: 'TRƯỜNG TH&THCS BA VÌ',
          coQuanChuQuan: 'UBND XÃ BA VÌ',
          diaChiTruong: '',
          nguoiLapSo: 'Văn thư Trường TH&THCS Ba Vì',
          thuTruongDonVi: 'Nguyễn Đức Bình',
          spreadsheetId: runtime.spreadsheetId,
          driveFolderId: runtime.driveFolderId,
          appsScriptUrl: runtime.appsScriptUrl,
          quyTacDanhSo: 'SMALLEST_UNUSED',
          allowedEmails: getBootstrapAdminEmail(),
          hasAppsScriptSecret: runtime.hasAppsScriptSecret,
          hasAppsScriptUrl: runtime.hasAppsScriptUrl,
        },
      });
    }

    try {
      const sheetCfg = await callAppsScript<{ ok: boolean; config: SystemConfig }>(
        'getConfig',
        {},
        { email: user.email, name: user.name }
      );
      return res.json({
        ok: true,
        config: {
          ...sheetCfg.config,
          appsScriptUrl: runtime.appsScriptUrl || sheetCfg.config.appsScriptUrl,
          spreadsheetId: runtime.spreadsheetId || sheetCfg.config.spreadsheetId,
          driveFolderId: runtime.driveFolderId || sheetCfg.config.driveFolderId,
          hasAppsScriptSecret: runtime.hasAppsScriptSecret,
          hasAppsScriptUrl: runtime.hasAppsScriptUrl,
        },
      });
    } catch {
      return res.json({
        ok: true,
        config: {
          tenTruong: 'TRƯỜNG TH&THCS BA VÌ',
          coQuanChuQuan: 'UBND XÃ BA VÌ',
          diaChiTruong: '',
          nguoiLapSo: 'Văn thư Trường TH&THCS Ba Vì',
          thuTruongDonVi: 'Nguyễn Đức Bình',
          spreadsheetId: runtime.spreadsheetId,
          driveFolderId: runtime.driveFolderId,
          appsScriptUrl: runtime.appsScriptUrl,
          quyTacDanhSo: 'SMALLEST_UNUSED',
          allowedEmails: getBootstrapAdminEmail(),
          hasAppsScriptSecret: runtime.hasAppsScriptSecret,
          hasAppsScriptUrl: runtime.hasAppsScriptUrl,
        },
      });
    }
  });

  app.put('/api/config', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const body = req.body || {};

      if (body.appsScriptUrl) {
        const check = validateAppsScriptUrl(body.appsScriptUrl);
        if (!check.valid) {
          return res.status(400).json({ ok: false, error: check.reason });
        }
      }

      // Update server-side runtime connection values (secret stays strictly in Node.js memory/env)
      updateRuntimeConfig({
        appsScriptUrl: body.appsScriptUrl !== undefined ? sanitizeString(body.appsScriptUrl, 500) : undefined,
        appsScriptSecret: body.appsScriptSecret ? sanitizeString(body.appsScriptSecret, 256) : undefined,
        spreadsheetId: body.spreadsheetId !== undefined ? sanitizeString(body.spreadsheetId, 128) : undefined,
        driveFolderId: body.driveFolderId !== undefined ? sanitizeString(body.driveFolderId, 128) : undefined,
      });

      const status = await getSystemStatusObject(user.email, user.name);
      if (status.connected && status.initialized) {
        await callAppsScript(
          'saveConfig',
          {
            tenTruong: sanitizeString(body.tenTruong || 'TRƯỜNG TH&THCS BA VÌ', 200),
            coQuanChuQuan: sanitizeString(body.coQuanChuQuan || 'UBND XÃ BA VÌ', 200),
            diaChiTruong: sanitizeString(body.diaChiTruong, 300),
            nguoiLapSo: sanitizeString(body.nguoiLapSo, 160),
            thuTruongDonVi: sanitizeString(body.thuTruongDonVi, 160),
            spreadsheetId: sanitizeString(body.spreadsheetId || status.spreadsheetId, 128),
            driveFolderId: sanitizeString(body.driveFolderId || status.driveFolderId, 128),
            appsScriptUrl: sanitizeString(body.appsScriptUrl, 500),
            quyTacDanhSo: body.quyTacDanhSo === 'MAX_PLUS_ONE' ? 'MAX_PLUS_ONE' : 'SMALLEST_UNUSED',
            allowedEmails: sanitizeString(body.allowedEmails, 1000),
          },
          { email: user.email, name: user.name }
        );
      }

      res.json({ ok: true, status });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Lưu cấu hình thất bại.' });
    }
  });

  // Vite middleware in dev, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
