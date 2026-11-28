import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Upload,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
} from 'lucide-react';
import { apiDownloadBlob, apiFetch } from '../lib/api';
import { formatVnDateOnly } from '../lib/dateFormat';
import { ConfirmDialog } from './ConfirmDialog';
import type {
  CapSoRecord,
  DanhMucItem,
  ImportPreviewResult,
  UserRole,
  VanBanRecord,
} from '../types';

interface RegisterBookViewProps {
  catalogs: DanhMucItem[];
  userRole: UserRole;
  defaultYear: number;
  onResumeCapSo: (capSo: CapSoRecord) => void;
  onDataChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const RegisterBookView: React.FC<RegisterBookViewProps> = ({
  catalogs,
  userRole,
  defaultYear,
  onResumeCapSo,
  onDataChanged,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'register' | 'numbering' | 'import'>('register');

  // Register filter state
  const [year, setYear] = useState<number>(defaultYear);
  const [loaiSo, setLoaiSo] = useState<string>('');
  const [month, setMonth] = useState<string>('');
  const [status, setStatus] = useState<string>('');
  const [docs, setDocs] = useState<VanBanRecord[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);

  // Numbering (CAP_SO) state
  const [capSoList, setCapSoList] = useState<CapSoRecord[]>([]);
  const [capSoFilter, setCapSoFilter] = useState<string>('');
  const [loadingCapSo, setLoadingCapSo] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<CapSoRecord | null>(null);
  const [cancelling, setCancelling] = useState(false);

  // Excel import state
  const [importFile, setImportFile] = useState<{ name: string; base64: string } | null>(null);
  const [overrideYear, setOverrideYear] = useState<string>('');
  const [syncCapSo, setSyncCapSo] = useState(false);
  const [preview, setPreview] = useState<ImportPreviewResult | null>(null);
  const [parsingExcel, setParsingExcel] = useState(false);
  const [confirmingImport, setConfirmingImport] = useState(false);

  const bookOptions = useMemo(
    () => catalogs.filter((c) => c.nhom === 'LOAI_SO'),
    [catalogs]
  );

  useEffect(() => {
    if (!loaiSo && bookOptions.length > 0) {
      setLoaiSo(bookOptions[0].ma);
    }
  }, [bookOptions, loaiSo]);

  const loadRegisterDocs = async () => {
    if (!loaiSo) return;
    setLoadingDocs(true);
    try {
      const params = new URLSearchParams({
        year: String(year),
        loaiSo,
        page: '1',
        pageSize: '500',
        sort: 'official',
      });
      if (month) params.set('month', month);
      if (status) params.set('status', status);

      const res = await apiFetch<{ ok: boolean; items: VanBanRecord[] }>(`/api/documents?${params.toString()}`);
      setDocs(res.items || []);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được sổ theo dõi.');
    } finally {
      setLoadingDocs(false);
    }
  };

  const loadCapSo = async () => {
    setLoadingCapSo(true);
    try {
      const params = new URLSearchParams({ year: String(year) });
      if (capSoFilter) params.set('status', capSoFilter);
      const res = await apiFetch<{ ok: boolean; items: CapSoRecord[] }>(`/api/numbering/held?${params.toString()}`);
      setCapSoList(res.items || []);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được sổ cấp số.');
    } finally {
      setLoadingCapSo(false);
    }
  };

  useEffect(() => {
    if (subTab === 'register') loadRegisterDocs();
    if (subTab === 'numbering') loadCapSo();
  }, [subTab, year, loaiSo, month, status, capSoFilter]);

  const currentBookName = bookOptions.find((b) => b.ma === loaiSo)?.ten || 'Sổ văn bản';

  const handleExportExcel = async () => {
    try {
      await apiDownloadBlob(
        '/api/export/excel',
        { year, loaiSo, bookTitle: currentBookName.toUpperCase(), includeNotes: true },
        `SO_THEO_DOI_${loaiSo}_${year}.xlsx`
      );
      onNotify('success', 'Đã xuất file Excel sổ theo dõi.');
    } catch (err: any) {
      onNotify('error', err?.message || 'Xuất Excel thất bại.');
    }
  };

  const handleExportPdf = async () => {
    try {
      await apiDownloadBlob(
        '/api/export/pdf',
        { year, loaiSo, bookTitle: currentBookName.toUpperCase(), includeNotes: true },
        `SO_THEO_DOI_${loaiSo}_${year}.pdf`
      );
      onNotify('success', 'Đã xuất file PDF sổ theo dõi.');
    } catch (err: any) {
      onNotify('error', err?.message || 'Xuất PDF thất bại.');
    }
  };

  const handleConfirmCancel = async (reason?: string) => {
    if (!cancelTarget || !reason) return;
    setCancelling(true);
    try {
      await apiFetch('/api/numbering/cancel', {
        method: 'POST',
        body: JSON.stringify({ idCapSo: cancelTarget.idCapSo, lyDoHuy: reason }),
      });
      onNotify('success', `Đã hủy số ${cancelTarget.soVb} (lưu trạng thái DA_HUY).`);
      setCancelTarget(null);
      loadCapSo();
      onDataChanged();
    } catch (err: any) {
      onNotify('error', err?.message || 'Hủy số thất bại.');
    } finally {
      setCancelling(false);
    }
  };

  const handleExcelFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setImportFile({ name: file.name, base64 });
      setPreview(null);
    };
    reader.readAsDataURL(file);
  };

  const handlePreviewExcel = async () => {
    if (!importFile) {
      onNotify('error', 'Vui lòng chọn file Excel (.xlsx) trước.');
      return;
    }
    setParsingExcel(true);
    try {
      const res = await apiFetch<{ ok: boolean; preview: ImportPreviewResult }>('/api/import/preview', {
        method: 'POST',
        body: JSON.stringify({
          fileName: importFile.name,
          base64Data: importFile.base64,
          overrideYear: overrideYear ? Number(overrideYear) : undefined,
        }),
      });
      setPreview(res.preview);
      onNotify('info', `Đã phân tích ${res.preview.totalRows} dòng dữ liệu từ file ${importFile.name}.`);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không phân tích được file Excel.');
    } finally {
      setParsingExcel(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!preview) return;
    const validRows = preview.rows.filter((r) => r.status === 'VALID');
    if (validRows.length === 0) {
      onNotify('error', 'Không có dòng hợp lệ mới nào để nhập.');
      return;
    }
    setConfirmingImport(true);
    try {
      const res = await apiFetch<{ ok: boolean; importedCount: number; skippedCount: number }>('/api/import/confirm', {
        method: 'POST',
        body: JSON.stringify({
          rows: validRows,
          syncCapSo: userRole === 'ADMIN' ? syncCapSo : false,
        }),
      });
      onNotify(
        'success',
        `Đã nhập thành công ${res.importedCount} văn bản vào Google Sheets (bỏ qua ${res.skippedCount} dòng trùng).`
      );
      setPreview(null);
      setImportFile(null);
      onDataChanged();
      setSubTab('register');
    } catch (err: any) {
      onNotify('error', err?.message || 'Nhập dữ liệu Excel thất bại.');
    } finally {
      setConfirmingImport(false);
    }
  };

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from(new Set([currentYear - 1, currentYear, currentYear + 1, defaultYear])).sort((a, b) => b - a);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">Sổ theo dõi & Nhập dữ liệu</h2>
          <p className="mt-1 text-sm text-slate-600">
            Quản lý từng loại sổ theo năm, theo dõi số đang giữ/đã hủy và nhập dữ liệu từ file Excel cũ.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setSubTab('register')}
            className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
              subTab === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sổ theo dõi
          </button>
          <button
            type="button"
            onClick={() => setSubTab('numbering')}
            className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
              subTab === 'numbering' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Quản lý cấp số (CAP_SO)
          </button>
          {userRole !== 'NGUOI_DUNG' && (
            <button
              type="button"
              onClick={() => setSubTab('import')}
              className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
                subTab === 'import' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Nhập Excel cũ
            </button>
          )}
        </div>
      </div>

      {subTab === 'register' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    Năm {y}
                  </option>
                ))}
              </select>

              <select
                value={loaiSo}
                onChange={(e) => setLoaiSo(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                {bookOptions.map((b) => (
                  <option key={b.id} value={b.ma}>
                    {b.ten}
                  </option>
                ))}
              </select>

              <select
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                <option value="">Cả năm (12 tháng)</option>
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={String(m)}>
                    Tháng {m}
                  </option>
                ))}
              </select>

              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                <option value="">Tất cả trạng thái</option>
                <option value="DA_BAN_HANH">Đã ban hành</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                <span>Xuất Excel</span>
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-800"
              >
                <Download className="h-4 w-4" />
                <span>Xuất PDF</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 text-sm">
              <span className="font-semibold text-slate-900">
                {currentBookName} · Năm {year}
              </span>
              <span className="font-mono-tabular text-xs text-slate-500">
                Tổng {docs.length} văn bản (STT tự đánh lại từ 1)
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                    <th className="px-3 py-3 text-center">STT</th>
                    <th className="px-3 py-3 text-center">Số VB</th>
                    <th className="px-3 py-3">Ký hiệu VB</th>
                    <th className="px-3 py-3">Ngày/tháng VB</th>
                    <th className="min-w-[280px] px-3 py-3">Tên loại và trích yếu nội dung văn bản</th>
                    <th className="px-3 py-3">Người ký</th>
                    <th className="px-3 py-3">Nơi nhận văn bản</th>
                    <th className="px-3 py-3">Đơn vị lưu</th>
                    <th className="px-3 py-3 text-center">SL</th>
                    <th className="px-3 py-3">Ngày chuyển</th>
                    <th className="px-3 py-3">Ghi chú</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingDocs ? (
                    <tr>
                      <td colSpan={11} className="px-4 py-12 text-center text-slate-500">
                        Đang tải sổ theo dõi...
                      </td>
                    </tr>
                  ) : docs.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="px-4 py-12 text-center text-slate-500">
                        Chưa có văn bản nào trong {currentBookName} năm {year}.
                      </td>
                    </tr>
                  ) : (
                    docs.map((doc, idx) => (
                      <tr key={doc.id} className="hover:bg-slate-50">
                        <td className="font-mono-tabular px-3 py-2.5 text-center text-slate-500">{idx + 1}</td>
                        <td className="font-mono-tabular px-3 py-2.5 text-center font-bold text-blue-700">{doc.soVb}</td>
                        <td className="px-3 py-2.5 text-slate-700">{doc.kyHieuVb}</td>
                        <td className="font-mono-tabular px-3 py-2.5 text-slate-700">{formatVnDateOnly(doc.ngayVb)}</td>
                        <td className="px-3 py-2.5 font-medium text-slate-900">{doc.tenLoaiTrichYeu}</td>
                        <td className="px-3 py-2.5 text-slate-700">{doc.nguoiKy}</td>
                        <td className="px-3 py-2.5 text-slate-700">{doc.noiNhan}</td>
                        <td className="px-3 py-2.5 text-slate-700">{doc.donViNguoiNhanBanLuu}</td>
                        <td className="font-mono-tabular px-3 py-2.5 text-center text-slate-700">{doc.soLuongBan}</td>
                        <td className="font-mono-tabular px-3 py-2.5 text-slate-700">{formatVnDateOnly(doc.ngayChuyen)}</td>
                        <td className="px-3 py-2.5 text-slate-500">{doc.ghiChu}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'numbering' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    Năm {y}
                  </option>
                ))}
              </select>

              <select
                value={capSoFilter}
                onChange={(e) => setCapSoFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                <option value="">Tất cả trạng thái cấp số</option>
                <option value="DANG_GIU">Đang giữ số (DANG_GIU)</option>
                <option value="DA_BAN_HANH">Đã ban hành (DA_BAN_HANH)</option>
                <option value="DA_HUY">Đã hủy (DA_HUY)</option>
              </select>
            </div>
            <span className="font-mono-tabular text-xs text-slate-500">Tổng {capSoList.length} lượt cấp số</span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                    <th className="px-3 py-3">ID Cấp số</th>
                    <th className="px-3 py-3">Loại sổ</th>
                    <th className="px-3 py-3 text-center">Số VB</th>
                    <th className="px-3 py-3">Ngày dự kiến</th>
                    <th className="px-3 py-3">Người cấp</th>
                    <th className="px-3 py-3">Thời điểm cấp</th>
                    <th className="px-3 py-3">Trạng thái</th>
                    <th className="px-3 py-3">Lý do hủy / ID VB</th>
                    <th className="px-3 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingCapSo ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-10 text-center text-slate-500">Đang tải danh sách cấp số...</td>
                    </tr>
                  ) : capSoList.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-10 text-center text-slate-500">Không có bản ghi cấp số nào.</td>
                    </tr>
                  ) : (
                    capSoList.map((item) => (
                      <tr key={item.idCapSo} className="hover:bg-slate-50">
                        <td className="font-mono-tabular px-3 py-2.5 text-xs text-slate-600">{item.idCapSo}</td>
                        <td className="px-3 py-2.5 text-slate-800">{bookOptions.find((b) => b.ma === item.loaiSo)?.ten || item.loaiSo}</td>
                        <td className="font-mono-tabular px-3 py-2.5 text-center font-bold text-blue-700">{item.soVb}</td>
                        <td className="font-mono-tabular px-3 py-2.5 text-slate-700">{formatVnDateOnly(item.ngayDuKien)}</td>
                        <td className="px-3 py-2.5 text-slate-700">{item.nguoiCap}</td>
                        <td className="font-mono-tabular px-3 py-2.5 text-xs text-slate-500">{item.thoiDiemCap}</td>
                        <td className="px-3 py-2.5">
                          {item.trangThai === 'DANG_GIU' && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                              <Clock className="h-3.5 w-3.5" /> Đang giữ
                            </span>
                          )}
                          {item.trangThai === 'DA_BAN_HANH' && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Đã ban hành
                            </span>
                          )}
                          {item.trangThai === 'DA_HUY' && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                              <XCircle className="h-3.5 w-3.5" /> Đã hủy
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">
                          {item.trangThai === 'DA_HUY' ? item.lyDoHuy : item.idVanBan || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {item.trangThai === 'DANG_GIU' && userRole !== 'NGUOI_DUNG' && (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onResumeCapSo(item)}
                                className="text-xs font-semibold text-blue-700 hover:underline"
                              >
                                Nhập VB
                              </button>
                              <button
                                type="button"
                                onClick={() => setCancelTarget(item)}
                                className="text-xs font-semibold text-red-700 hover:underline"
                              >
                                Hủy số
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'import' && userRole !== 'NGUOI_DUNG' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Nhập dữ liệu cũ từ file Excel (.xlsx)
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Hỗ trợ file mẫu 4 sheet (Năm 2026 (TH&THCS BA VÌ), Văn bản Ban Kiểm tra nội bộ, Văn bản Đảng bộ trường, Văn bản Chi bộ 1). Hệ thống tự bỏ qua dòng trống/định dạng thừa, giữ nguyên số văn bản, ngày tháng và nội dung gốc.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700">Chọn file Excel (.xlsx, .xls)</label>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleExcelFileSelected}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-800 file:mr-3 file:rounded-md file:border-0 file:bg-blue-700 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Ghi đè năm ban hành (tùy chọn)
                </label>
                <input
                  type="number"
                  value={overrideYear}
                  onChange={(e) => setOverrideYear(e.target.value)}
                  placeholder="Tự nhận diện theo sheet/ngày"
                  className="font-mono-tabular mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {userRole === 'ADMIN' && (
              <label className="mt-4 flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={syncCapSo}
                  onChange={(e) => setSyncCapSo(e.target.checked)}
                />
                <span>
                  Đồng bộ số văn bản cũ vào sheet <strong>CAP_SO</strong> (trạng thái DA_BAN_HANH, không đổi số gốc)
                </span>
              </label>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handlePreviewExcel}
                disabled={!importFile || parsingExcel}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                <Upload className="h-4 w-4" />
                <span>{parsingExcel ? 'Đang phân tích...' : 'Xem trước'}</span>
              </button>

              {preview && (
                <>
                  <button
                    type="button"
                    onClick={handleConfirmImport}
                    disabled={confirmingImport || preview.validRows === 0}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{confirmingImport ? 'Đang nhập vào Google Sheets...' : `Xác nhận nhập (${preview.validRows} dòng)`}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreview(null);
                      setImportFile(null);
                    }}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Hủy nhập
                  </button>
                </>
              )}
            </div>
          </div>

          {preview && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-xs text-slate-500">Tổng số dòng dữ liệu</p>
                  <p className="font-mono-tabular mt-1 text-2xl font-bold text-slate-900">{preview.totalRows}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-xs text-slate-500">Số dòng hợp lệ</p>
                  <p className="font-mono-tabular mt-1 text-2xl font-bold text-emerald-700">{preview.validRows}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-xs text-slate-500">Số dòng trùng (bỏ qua)</p>
                  <p className="font-mono-tabular mt-1 text-2xl font-bold text-amber-700">{preview.duplicateRows}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-xs text-slate-500">Số dòng lỗi cần kiểm tra</p>
                  <p className="font-mono-tabular mt-1 text-2xl font-bold text-red-700">{preview.errorRows}</p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-700">
                      <th className="px-3 py-2.5">Sheet</th>
                      <th className="px-3 py-2.5">Loại sổ</th>
                      <th className="px-3 py-2.5 text-center">Năm</th>
                      <th className="px-3 py-2.5 text-center">Số VB</th>
                      <th className="px-3 py-2.5">Ký hiệu</th>
                      <th className="px-3 py-2.5">Ngày VB</th>
                      <th className="px-3 py-2.5">Trích yếu</th>
                      <th className="px-3 py-2.5">Trạng thái kiểm tra</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {preview.rows.slice(0, 300).map((r, i) => (
                      <tr key={`${r.sheetName}-${r.rowIndex}-${i}`}>
                        <td className="px-3 py-2 text-slate-600">{r.sheetName}</td>
                        <td className="px-3 py-2 font-medium text-slate-800">{r.loaiSo}</td>
                        <td className="font-mono-tabular px-3 py-2 text-center">{r.namBanHanh}</td>
                        <td className="font-mono-tabular px-3 py-2 text-center font-bold">{r.soVb}</td>
                        <td className="px-3 py-2">{r.kyHieuVb}</td>
                        <td className="font-mono-tabular px-3 py-2">{r.ngayVb}</td>
                        <td className="max-w-xs truncate px-3 py-2">{r.tenLoaiTrichYeu}</td>
                        <td className="px-3 py-2">
                          {r.status === 'VALID' && <span className="font-semibold text-emerald-700">Hợp lệ</span>}
                          {r.status === 'DUPLICATE' && <span className="font-semibold text-amber-700">Trùng: {r.reason}</span>}
                          {r.status === 'ERROR' && (
                            <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                              <AlertCircle className="h-3.5 w-3.5" /> {r.reason}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        danger
        requireReason
        title={`Xác nhận hủy số văn bản ${cancelTarget?.soVb || ''}`}
        description="Số đã hủy sẽ không thể khôi phục hoặc cấp lại cho văn bản khác."
        confirmLabel="Xác nhận hủy số"
        busy={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
};
