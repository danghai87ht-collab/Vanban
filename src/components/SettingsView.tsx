import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  FolderPlus,
  Save,
  Copy,
  ExternalLink,
  Code2,
  ShieldCheck,
  Database,
  HardDrive,
  KeyRound,
  FileText,
  Clock,
  ServerCog,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { SystemConfig, SystemDiagnostics, SystemStatus } from '../types';

interface SettingsViewProps {
  systemStatus: SystemStatus | null;
  onStatusUpdated: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  systemStatus,
  onStatusUpdated,
  onNotify,
}) => {
  const [config, setConfig] = useState<SystemConfig>({
    tenTruong: 'TRƯỜNG TH&THCS BA VÌ',
    coQuanChuQuan: 'UBND XÃ BA VÌ',
    diaChiTruong: '',
    nguoiLapSo: 'Văn thư Trường TH&THCS Ba Vì',
    thuTruongDonVi: 'Nguyễn Đức Bình',
    spreadsheetId: '',
    driveFolderId: '',
    appsScriptUrl: '',
    quyTacDanhSo: 'SMALLEST_UNUSED',
    allowedEmails: '',
    hasAppsScriptSecret: false,
    hasAppsScriptUrl: false,
  });
  const [secretInput, setSecretInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [diagnostics, setDiagnostics] = useState<SystemDiagnostics | null>(null);
  const [initializing, setInitializing] = useState(false);
  const [appsScriptCode, setAppsScriptCode] = useState('');
  const [showCode, setShowCode] = useState(false);

  const loadConfig = async () => {
    try {
      const res = await apiFetch<{ ok: boolean; config: SystemConfig }>('/api/config');
      if (res.config) setConfig(res.config);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được cấu hình.');
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const handleSaveConfig = async () => {
    setSaving(true);
    try {
      await apiFetch('/api/config', {
        method: 'PUT',
        body: JSON.stringify({
          ...config,
          appsScriptSecret: secretInput.trim() || undefined,
        }),
      });
      setSecretInput('');
      await onStatusUpdated();
      await loadConfig();
      onNotify('success', 'Đã lưu cấu hình kết nối trên máy chủ backend.');
    } catch (err: any) {
      onNotify('error', err?.message || 'Lưu cấu hình thất bại.');
    } finally {
      setSaving(false);
    }
  };

  const handleCheckConnection = async () => {
    setChecking(true);
    try {
      const [diagRes] = await Promise.all([
        apiFetch<{ ok: boolean; diagnostics: SystemDiagnostics }>('/api/system/diagnose', {
          method: 'POST',
        }),
        onStatusUpdated(),
      ]);
      setDiagnostics(diagRes.diagnostics);
      await loadConfig();
      if (diagRes.diagnostics.overallOk) {
        onNotify('success', 'Kiểm tra thực tế hoàn tất: Tất cả thành phần đã kết nối và sẵn sàng.');
      } else {
        onNotify('info', 'Kiểm tra thực tế hoàn tất: Có thành phần chưa kết nối hoặc cần cấu hình thêm.');
      }
    } catch (err: any) {
      onNotify('error', err?.message || 'Kiểm tra kết nối từ backend thất bại.');
    } finally {
      setChecking(false);
    }
  };

  const handleInitDriveAndSheets = async () => {
    setInitializing(true);
    try {
      const res = await apiFetch<{
        ok: boolean;
        spreadsheetId: string;
        driveFolderId: string;
      }>('/api/system/init', {
        method: 'POST',
        body: JSON.stringify({
          spreadsheetId: config.spreadsheetId,
          driveFolderId: config.driveFolderId,
        }),
      });
      onNotify(
        'success',
        'Đã khởi tạo thư mục Google Drive (SO THEO DOI CONG VAN - TH&THCS BA VI) và 7 sheet trong CSDL_SO_THEO_DOI_CONG_VAN_BA_VI.'
      );
      setConfig((prev) => ({
        ...prev,
        spreadsheetId: res.spreadsheetId,
        driveFolderId: res.driveFolderId,
      }));
      await onStatusUpdated();
      const diagRes = await apiFetch<{ ok: boolean; diagnostics: SystemDiagnostics }>('/api/system/diagnose', {
        method: 'POST',
      });
      setDiagnostics(diagRes.diagnostics);
    } catch (err: any) {
      onNotify('error', err?.message || 'Khởi tạo Drive/Sheets thất bại.');
    } finally {
      setInitializing(false);
    }
  };

  const handleLoadAndCopyCode = async () => {
    try {
      let code = appsScriptCode;
      if (!code) {
        const res = await apiFetch<{ ok: boolean; code: string }>('/api/system/apps-script-code');
        code = res.code;
        setAppsScriptCode(code);
      }
      setShowCode(true);
      await navigator.clipboard.writeText(code);
      onNotify('success', 'Đã sao chép toàn bộ mã Google Apps Script (Code.gs) vào clipboard.');
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được mã Code.gs.');
    }
  };

  const renderStatusIcon = (ok?: boolean) => {
    if (ok === true) return <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />;
    if (ok === false) return <XCircle className="h-4 w-4 shrink-0 text-red-700" />;
    return <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />;
  };

  const renderStatusText = (ok?: boolean) => {
    if (ok === true) return <span className="font-semibold text-emerald-700">Kết nối thành công</span>;
    if (ok === false) return <span className="font-semibold text-red-700">Chưa kết nối / Lỗi</span>;
    return <span className="font-semibold text-amber-700">Chưa kiểm tra</span>;
  };

  const lastCheckedDisplay = diagnostics
    ? `${diagnostics.checkedAtVn} (${diagnostics.latencyMs} ms)`
    : systemStatus?.checkedAt
      ? new Intl.DateTimeFormat('vi-VN', {
          timeZone: 'Asia/Ho_Chi_Minh',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }).format(new Date(systemStatus.checkedAt))
      : 'Chưa kiểm tra';

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-wide text-blue-700">QUẢN TRỊ HỆ THỐNG (ADMIN)</p>
            <h2 className="mt-0.5 font-display text-2xl font-bold text-slate-900">
              Cài đặt hệ thống & Kiểm tra kết nối
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Kiểm tra thực tế từ backend trạng thái Firebase, Google Sheets, Google Drive, Apps Script, bộ cấp số và cấu hình kết nối.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCheckConnection}
              disabled={checking}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? 'Đang kiểm tra thực tế...' : 'KIỂM TRA KẾT NỐI'}</span>
            </button>

            <button
              type="button"
              onClick={handleInitDriveAndSheets}
              disabled={initializing || !systemStatus?.connected}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-700 bg-white px-3.5 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
            >
              <FolderPlus className="h-4 w-4" />
              <span>{initializing ? 'Đang khởi tạo...' : 'Khởi tạo Drive & Sheets'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bảng kiểm tra trạng thái thực tế từng thành phần (ADMIN ONLY) */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Trạng thái kiểm tra kết nối thực tế từ Backend
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Không hiển thị secret hoặc token. Chỉ báo kết nối thành công khi máy chủ backend kiểm tra thật và nhận phản hồi hợp lệ.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700">
            <Clock className="h-3.5 w-3.5 text-slate-500" />
            <span>Kiểm tra gần nhất:</span>
            <strong className="font-mono-tabular text-slate-900">{lastCheckedDisplay}</strong>
          </div>
        </div>

        {!diagnostics && (
          <div className="mt-4 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">
                Chưa chạy chẩn đoán chi tiết từng thành phần. Nhấn nút <strong>KIỂM TRA KẾT NỐI</strong> ở góc trên để backend kiểm tra thật Firebase, Google Sheets, Google Drive, Apps Script và LockService cấp số.
              </p>
              <p className="mt-1 text-amber-800">
                Trạng thái phiên hiện tại: {systemStatus?.message || 'Chưa xác định'}.
              </p>
            </div>
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {/* 1. Firebase */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-blue-700" />
                <span className="text-sm font-semibold text-slate-900">Firebase Auth & Token</span>
              </div>
              {renderStatusIcon(diagnostics?.firebase.ok)}
            </div>
            <p className="mt-2 text-xs">{renderStatusText(diagnostics?.firebase.ok)}</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {diagnostics?.firebase.detail || 'Nhấn KIỂM TRA KẾT NỐI để xác minh cấu hình Firebase và ID token trên backend.'}
            </p>
            {diagnostics?.firebase.actionHint && (
              <p className="mt-2 text-xs font-medium text-red-700">{diagnostics.firebase.actionHint}</p>
            )}
          </div>

          {/* 2. Apps Script */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ServerCog className="h-4 w-4 text-blue-700" />
                <span className="text-sm font-semibold text-slate-900">Google Apps Script</span>
              </div>
              {renderStatusIcon(diagnostics?.appsScript.ok)}
            </div>
            <p className="mt-2 text-xs">{renderStatusText(diagnostics?.appsScript.ok)}</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {diagnostics?.appsScript.detail || 'Nhấn KIỂM TRA KẾT NỐI để kiểm tra Web App URL và xác thực secret phía server.'}
            </p>
            {diagnostics?.appsScript.actionHint && (
              <p className="mt-2 text-xs font-medium text-amber-800">{diagnostics.appsScript.actionHint}</p>
            )}
          </div>

          {/* 3. Google Sheets */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-blue-700" />
                <span className="text-sm font-semibold text-slate-900">Google Sheets CSDL</span>
              </div>
              {renderStatusIcon(diagnostics?.googleSheets.ok)}
            </div>
            <p className="mt-2 text-xs">{renderStatusText(diagnostics?.googleSheets.ok)}</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {diagnostics?.googleSheets.detail || 'Nhấn KIỂM TRA KẾT NỐI để kiểm tra Spreadsheet ID và 7 sheet nghiệp vụ.'}
            </p>
            {diagnostics?.googleSheets.spreadsheetUrl && (
              <a
                href={diagnostics.googleSheets.spreadsheetUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 underline"
              >
                <span>Mở Google Sheets CSDL</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {diagnostics?.googleSheets.actionHint && (
              <p className="mt-2 text-xs font-medium text-amber-800">{diagnostics.googleSheets.actionHint}</p>
            )}
          </div>

          {/* 4. Google Drive */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HardDrive className="h-4 w-4 text-blue-700" />
                <span className="text-sm font-semibold text-slate-900">Google Drive Lưu trữ</span>
              </div>
              {renderStatusIcon(diagnostics?.googleDrive.ok)}
            </div>
            <p className="mt-2 text-xs">{renderStatusText(diagnostics?.googleDrive.ok)}</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {diagnostics?.googleDrive.detail || 'Nhấn KIỂM TRA KẾT NỐI để kiểm tra Folder ID và 5 thư mục con.'}
            </p>
            {diagnostics?.googleDrive.driveFolderUrl && (
              <a
                href={diagnostics.googleDrive.driveFolderUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 underline"
              >
                <span>Mở thư mục Drive</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {diagnostics?.googleDrive.actionHint && (
              <p className="mt-2 text-xs font-medium text-amber-800">{diagnostics.googleDrive.actionHint}</p>
            )}
          </div>

          {/* 5. Cấp số */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-blue-700" />
                <span className="text-sm font-semibold text-slate-900">Bộ cấp số (LockService)</span>
              </div>
              {renderStatusIcon(diagnostics?.numbering.ok)}
            </div>
            <p className="mt-2 text-xs">{renderStatusText(diagnostics?.numbering.ok)}</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {diagnostics?.numbering.detail || 'Nhấn KIỂM TRA KẾT NỐI để thử khóa LockService và kiểm tra gợi ý số.'}
            </p>
            {diagnostics?.numbering.actionHint && (
              <p className="mt-2 text-xs font-medium text-amber-800">{diagnostics.numbering.actionHint}</p>
            )}
          </div>

          {/* 6. Xuất PDF & Biến môi trường */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-blue-700" />
                <span className="text-sm font-semibold text-slate-900">Xuất PDF & Biến môi trường</span>
              </div>
              {renderStatusIcon(diagnostics?.pdfExport.ok)}
            </div>
            <p className="mt-2 text-xs">
              {diagnostics ? (
                <span className="text-slate-700">{diagnostics.pdfExport.detail}</span>
              ) : (
                <span className="font-semibold text-amber-700">Chưa kiểm tra</span>
              )}
            </p>
            {diagnostics && (
              <div className="mt-2 grid grid-cols-1 gap-1 border-t border-slate-200 pt-2 text-[11px] text-slate-700">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular">APPS_SCRIPT_URL</span>
                  <span className={diagnostics.envVars.APPS_SCRIPT_URL ? 'font-semibold text-emerald-700' : 'font-semibold text-red-700'}>
                    {diagnostics.envVars.APPS_SCRIPT_URL ? 'Đã cấu hình' : 'Thiếu'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular">APPS_SCRIPT_SECRET</span>
                  <span className={diagnostics.envVars.APPS_SCRIPT_SECRET ? 'font-semibold text-emerald-700' : 'font-semibold text-red-700'}>
                    {diagnostics.envVars.APPS_SCRIPT_SECRET ? 'Đã cấu hình (ẩn)' : 'Thiếu'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular">GOOGLE_SPREADSHEET_ID</span>
                  <span className={diagnostics.envVars.GOOGLE_SPREADSHEET_ID ? 'font-semibold text-emerald-700' : 'text-amber-700'}>
                    {diagnostics.envVars.GOOGLE_SPREADSHEET_ID ? 'Đã có' : 'Chưa có'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular">GOOGLE_DRIVE_FOLDER_ID</span>
                  <span className={diagnostics.envVars.GOOGLE_DRIVE_FOLDER_ID ? 'font-semibold text-emerald-700' : 'text-amber-700'}>
                    {diagnostics.envVars.GOOGLE_DRIVE_FOLDER_ID ? 'Đã có' : 'Chưa có'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Thông tin kết nối backend */}
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Kết nối Google Apps Script & Lưu trữ
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Mã bí mật kết nối được lưu riêng trên máy chủ backend (biến môi trường APPS_SCRIPT_SECRET), không bao giờ hiển thị lại trên trình duyệt.
          </p>

          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700">Apps Script Web App URL</label>
              <input
                type="url"
                value={config.appsScriptUrl}
                onChange={(e) => setConfig({ ...config, appsScriptUrl: e.target.value })}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="font-mono-tabular mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Secret kết nối backend{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({config.hasAppsScriptSecret ? 'Đã cấu hình trên server — nhập mới nếu muốn đổi' : 'Chưa cấu hình'})
                </span>
              </label>
              <input
                type="password"
                value={secretInput}
                onChange={(e) => setSecretInput(e.target.value)}
                placeholder={config.hasAppsScriptSecret ? '••••••••••••••••••••' : 'Nhập APPS_SCRIPT_SECRET khớp với Script Properties'}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Google Spreadsheet ID (CSDL_SO_THEO_DOI_CONG_VAN_BA_VI)
              </label>
              <input
                type="text"
                value={config.spreadsheetId}
                onChange={(e) => setConfig({ ...config, spreadsheetId: e.target.value })}
                placeholder="Tự động điền khi nhấn Khởi tạo Drive & Sheets"
                className="font-mono-tabular mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Google Drive Folder ID (SO THEO DOI CONG VAN - TH&THCS BA VI)
              </label>
              <input
                type="text"
                value={config.driveFolderId}
                onChange={(e) => setConfig({ ...config, driveFolderId: e.target.value })}
                placeholder="Tự động điền khi nhấn Khởi tạo Drive & Sheets"
                className="font-mono-tabular mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>
        </section>

        {/* Thông tin hành chính đơn vị */}
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Thông tin đơn vị & Quy tắc đánh số
          </h3>
          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700">Cơ quan chủ quản</label>
              <input
                type="text"
                value={config.coQuanChuQuan}
                onChange={(e) => setConfig({ ...config, coQuanChuQuan: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Tên trường</label>
              <input
                type="text"
                value={config.tenTruong}
                onChange={(e) => setConfig({ ...config, tenTruong: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-slate-700">Người lập sổ</label>
                <input
                  type="text"
                  value={config.nguoiLapSo}
                  onChange={(e) => setConfig({ ...config, nguoiLapSo: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Thủ trưởng đơn vị</label>
                <input
                  type="text"
                  value={config.thuTruongDonVi}
                  onChange={(e) => setConfig({ ...config, thuTruongDonVi: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Quy tắc gợi ý & cấp số tiếp theo</label>
              <select
                value={config.quyTacDanhSo}
                onChange={(e) =>
                  setConfig({ ...config, quyTacDanhSo: e.target.value as 'SMALLEST_UNUSED' | 'MAX_PLUS_ONE' })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="SMALLEST_UNUSED">
                  Số nhỏ nhất chưa từng cấp trong CAP_SO (không cấp lại số đã hủy)
                </option>
                <option value="MAX_PLUS_ONE">Số lớn nhất đã cấp + 1 (tăng tuần tự liên tục)</option>
              </select>
            </div>
          </div>
        </section>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSaveConfig}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? 'Đang lưu cấu hình...' : 'Lưu cấu hình hệ thống'}</span>
        </button>
      </div>

      {/* Hướng dẫn triển khai Google Apps Script Code.gs */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <Code2 className="h-5 w-5 text-blue-700" />
            <h3 className="font-display text-base font-semibold text-slate-900">
              Hướng dẫn triển khai Google Apps Script (Code.gs)
            </h3>
          </div>
          <button
            type="button"
            onClick={handleLoadAndCopyCode}
            className="inline-flex items-center gap-2 rounded-lg border border-blue-700 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Sao chép mã Code.gs</span>
          </button>
        </div>

        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-slate-700">
          <li>
            Mở <strong>https://script.google.com</strong> bằng tài khoản Google quản trị của nhà trường và tạo dự án mới.
          </li>
          <li>
            Nhấn nút <strong>Sao chép mã Code.gs</strong> ở trên và dán thay thế toàn bộ nội dung file <code className="rounded bg-slate-100 px-1 py-0.5 font-mono-tabular text-xs">Code.gs</code> (tương ứng file <code className="rounded bg-slate-100 px-1 py-0.5 font-mono-tabular text-xs">apps-script/Code.gs</code> trong mã nguồn), rồi nhấn Lưu.
          </li>
          <li>
            Vào <strong>Project Settings (Cài đặt dự án) → Script Properties (Thuộc tính tập lệnh)</strong>, thêm thuộc tính tên <code className="rounded bg-slate-100 px-1 py-0.5 font-mono-tabular text-xs">APPS_SCRIPT_SECRET</code> với một chuỗi bí mật dài (ví dụ 32 ký tự ngẫu nhiên).
          </li>
          <li>
            Nhấn <strong>Deploy (Triển khai) → New deployment (Tùy chọn triển khai mới)</strong> → Chọn loại <strong>Web app</strong>:
            <ul className="mt-1 list-disc pl-5 text-xs text-slate-600">
              <li>Execute as: <strong>Me (Tôi)</strong></li>
              <li>Who has access: <strong>Anyone (Bất kỳ ai)</strong> (Endpoint đã bảo vệ bằng xác thực APPS_SCRIPT_SECRET và chỉ nhận gọi từ backend Node.js).</li>
            </ul>
          </li>
          <li>
            Sao chép <strong>Web app URL</strong> (dạng <code className="font-mono-tabular text-xs">https://script.google.com/macros/s/.../exec</code>), dán vào mục <strong>Cài đặt → Apps Script Web App URL</strong> và nhập đúng <strong>Secret kết nối backend</strong> (hoặc lưu cố định vào Secrets <code className="font-mono-tabular text-xs">APPS_SCRIPT_URL</code> và <code className="font-mono-tabular text-xs">APPS_SCRIPT_SECRET</code> trong AI Studio), nhấn <strong>Lưu cấu hình hệ thống</strong>.
          </li>
          <li>
            Cuối cùng, nhấn nút <strong>Khởi tạo Drive & Sheets</strong> ở phía trên để hệ thống tự động tạo thư mục <code className="font-mono-tabular text-xs">SO THEO DOI CONG VAN - TH&THCS BA VI</code> (cùng 5 thư mục con) và file <code className="font-mono-tabular text-xs">CSDL_SO_THEO_DOI_CONG_VAN_BA_VI</code> gồm đủ 7 sheet.
          </li>
        </ol>

        {showCode && appsScriptCode && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>apps-script/Code.gs</span>
              <button type="button" onClick={() => setShowCode(false)} className="text-blue-700 hover:underline">
                Thu gọn
              </button>
            </div>
            <pre className="mt-1.5 max-h-80 overflow-auto rounded-lg border border-slate-200 bg-slate-900 p-4 font-mono-tabular text-xs text-slate-100">
              {appsScriptCode}
            </pre>
          </div>
        )}
      </section>
    </div>
  );
};
