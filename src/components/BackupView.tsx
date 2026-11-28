import React, { useEffect, useState } from 'react';
import { HardDriveDownload, Cloud, FileSpreadsheet, ExternalLink, Clock } from 'lucide-react';
import { apiDownloadBlob, apiFetch } from '../lib/api';
import type { SaoLuuItem } from '../types';

interface BackupViewProps {
  defaultYear: number;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const BackupView: React.FC<BackupViewProps> = ({ defaultYear, onNotify }) => {
  const [backups, setBackups] = useState<SaoLuuItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [scopeYear, setScopeYear] = useState<string>('TAT_CA');
  const [ghiChu, setGhiChu] = useState('');

  const loadBackups = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ ok: boolean; backups: SaoLuuItem[] }>('/api/backup');
      setBackups(res.backups || []);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được lịch sử sao lưu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBackups();
  }, []);

  const handleDriveBackup = async () => {
    setCreating(true);
    try {
      const res = await apiFetch<{ ok: boolean; backup: SaoLuuItem }>('/api/backup', {
        method: 'POST',
        body: JSON.stringify({ year: scopeYear, mode: 'DRIVE_COPY', ghiChu }),
      });
      onNotify('success', `Đã tạo bản sao lưu ${res.backup.tenFile} trong thư mục SAO_LUU trên Google Drive.`);
      setGhiChu('');
      loadBackups();
    } catch (err: any) {
      onNotify('error', err?.message || 'Sao lưu lên Google Drive thất bại.');
    } finally {
      setCreating(false);
    }
  };

  const handleDownloadExcelBackup = async () => {
    try {
      await apiDownloadBlob(
        '/api/backup',
        { year: scopeYear, mode: 'EXCEL_DOWNLOAD', ghiChu },
        `BACKUP_SO_VAN_BAN_${scopeYear}.xlsx`
      );
      onNotify('success', 'Đã tải về bản sao lưu Excel.');
    } catch (err: any) {
      onNotify('error', err?.message || 'Tải bản sao lưu Excel thất bại.');
    }
  };

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from(new Set([currentYear - 1, currentYear, currentYear + 1, defaultYear])).sort((a, b) => b - a);

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <h2 className="font-display text-2xl font-bold text-slate-900">Sao lưu dữ liệu</h2>
        <p className="mt-1 text-sm text-slate-600">
          Tạo bản sao toàn bộ CSDL Google Sheets vào thư mục SAO_LUU trên Google Drive theo định dạng BACKUP_SO_VAN_BAN_NAM_YYYY_MM_DD_HHMM hoặc tải về máy.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-2">
          <h3 className="font-display text-base font-semibold text-slate-900">Tạo bản sao lưu mới</h3>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">Phạm vi dữ liệu</label>
              <select
                value={scopeYear}
                onChange={(e) => setScopeYear(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="TAT_CA">Toàn bộ dữ liệu (tất cả các năm)</option>
                {yearOptions.map((y) => (
                  <option key={y} value={String(y)}>
                    Chỉ dữ liệu năm {y}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Ghi chú sao lưu</label>
              <input
                type="text"
                value={ghiChu}
                onChange={(e) => setGhiChu(e.target.value)}
                placeholder="Ví dụ: Sao lưu định kỳ cuối tháng"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={creating}
              onClick={handleDriveBackup}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              <Cloud className="h-4 w-4" />
              <span>{creating ? 'Đang sao lưu lên Drive...' : 'Sao lưu Google Sheets vào Drive'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadExcelBackup}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
              <span>Tải file Excel sao lưu</span>
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 text-blue-700">
            <Clock className="h-5 w-5" />
            <h3 className="font-display text-base font-semibold text-slate-900">Sao lưu tự động định kỳ</h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Trong dự án Google Apps Script, hàm <code className="rounded bg-slate-100 px-1 py-0.5 font-mono-tabular">autoBackupTrigger()</code> đã được viết sẵn để sao lưu vào thư mục <code className="rounded bg-slate-100 px-1 py-0.5">SAO_LUU</code>.
          </p>
          <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs text-slate-700">
            <li>Mở dự án Google Apps Script chứa file <strong>Code.gs</strong>.</li>
            <li>Chọn mục <strong>Triggers (Trình kích hoạt)</strong> ở thanh bên trái.</li>
            <li>Nhấn <strong>Add Trigger</strong> → Chọn hàm <strong>autoBackupTrigger</strong>.</li>
            <li>Nguồn sự kiện: <strong>Time-driven</strong> → Chọn <strong>Day timer</strong> (hằng ngày) hoặc <strong>Week timer</strong> (hằng tuần).</li>
          </ol>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <HardDriveDownload className="h-4 w-4 text-blue-700" />
            <h3 className="font-display text-sm font-semibold text-slate-900">Lịch sử bản sao lưu (SAO_LUU)</h3>
          </div>
          <span className="font-mono-tabular text-xs text-slate-500">{backups.length} bản sao</span>
        </div>
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
              <th className="px-4 py-3">Thời gian</th>
              <th className="px-4 py-3">Tên file sao lưu</th>
              <th className="px-4 py-3">Phạm vi năm</th>
              <th className="px-4 py-3">Người thực hiện</th>
              <th className="px-4 py-3">Ghi chú</th>
              <th className="px-4 py-3 text-right">Liên kết Drive</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">Đang tải lịch sử sao lưu...</td></tr>
            ) : backups.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">Chưa có bản sao lưu nào trên Google Drive.</td></tr>
            ) : (
              backups.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50">
                  <td className="font-mono-tabular px-4 py-3 text-xs text-slate-500">{b.thoiGian}</td>
                  <td className="font-mono-tabular px-4 py-3 text-xs font-semibold text-slate-900">{b.tenFile}</td>
                  <td className="font-mono-tabular px-4 py-3 text-xs text-slate-700">{b.nam}</td>
                  <td className="px-4 py-3 text-xs text-slate-700">{b.nguoiThucHien}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{b.ghiChu}</td>
                  <td className="px-4 py-3 text-right">
                    {b.driveUrl && (
                      <a
                        href={b.driveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                      >
                        <span>Mở trên Drive</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
