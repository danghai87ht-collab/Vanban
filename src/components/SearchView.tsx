import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Eye,
  Edit3,
  Printer,
  Copy,
  History,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatVnDateOnly } from '../lib/dateFormat';
import type { DanhMucItem, NhatKyItem, UserRole, VanBanRecord } from '../types';

interface SearchViewProps {
  catalogs: DanhMucItem[];
  userRole: UserRole;
  defaultYear: number;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
  onDocUpdated: () => void;
}

export const SearchView: React.FC<SearchViewProps> = ({
  catalogs,
  userRole,
  defaultYear,
  onNotify,
  onDocUpdated,
}) => {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [year, setYear] = useState<string>(String(defaultYear));
  const [loaiSo, setLoaiSo] = useState<string>('');
  const [nguoiKy, setNguoiKy] = useState('');
  const [noiNhan, setNoiNhan] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [items, setItems] = useState<VanBanRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  const [detailDoc, setDetailDoc] = useState<VanBanRecord | null>(null);
  const [editDoc, setEditDoc] = useState<VanBanRecord | null>(null);
  const [editForm, setEditForm] = useState<Partial<VanBanRecord> & { lyDoSua?: string }>({});
  const [savingEdit, setSavingEdit] = useState(false);

  const [historyDoc, setHistoryDoc] = useState<VanBanRecord | null>(null);
  const [historyItems, setHistoryItems] = useState<NhatKyItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [printSingleDoc, setPrintSingleDoc] = useState<VanBanRecord | null>(null);

  const bookOptions = useMemo(
    () => catalogs.filter((c) => c.nhom === 'LOAI_SO'),
    [catalogs]
  );

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(query);
      setPage(1);
    }, 280);
    return () => clearTimeout(t);
  }, [query]);

  const fetchResults = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedQuery) params.set('q', debouncedQuery);
      if (year) params.set('year', year);
      if (loaiSo) params.set('loaiSo', loaiSo);
      if (nguoiKy) params.set('nguoiKy', nguoiKy);
      if (noiNhan) params.set('noiNhan', noiNhan);
      params.set('page', String(page));
      params.set('pageSize', String(pageSize));

      const res = await apiFetch<{
        ok: boolean;
        items: VanBanRecord[];
        total: number;
        totalPages: number;
      }>(`/api/documents?${params.toString()}`);

      setItems(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err: any) {
      onNotify('error', err?.message || 'Lỗi khi tra cứu văn bản.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResults();
  }, [debouncedQuery, year, loaiSo, nguoiKy, noiNhan, page]);

  const handleCopyNumber = async (doc: VanBanRecord) => {
    const text = `${doc.soVb}${doc.kyHieuVb}`;
    try {
      await navigator.clipboard.writeText(text);
      onNotify('success', `Đã sao chép số văn bản: ${text}`);
    } catch {
      onNotify('info', `Số văn bản: ${text}`);
    }
  };

  const handleOpenHistory = async (doc: VanBanRecord) => {
    setHistoryDoc(doc);
    setHistoryLoading(true);
    try {
      const res = await apiFetch<{ ok: boolean; items: NhatKyItem[] }>(`/api/documents/${doc.id}/history`);
      setHistoryItems(res.items || []);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được lịch sử văn bản.');
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleOpenEdit = (doc: VanBanRecord) => {
    setEditDoc(doc);
    setEditForm({ ...doc, lyDoSua: '' });
  };

  const handleSaveEdit = async () => {
    if (!editDoc) return;
    const numberChanged = editForm.soVb !== editDoc.soVb;
    if (numberChanged && userRole !== 'ADMIN') {
      onNotify('error', 'Chỉ Quản trị viên mới được sửa số văn bản đã ban hành.');
      return;
    }
    if (numberChanged && !editForm.lyDoSua?.trim()) {
      onNotify('error', 'Phải nhập lý do khi thay đổi số văn bản.');
      return;
    }
    setSavingEdit(true);
    try {
      await apiFetch(`/api/documents/${editDoc.id}`, {
        method: 'PUT',
        body: JSON.stringify(editForm),
      });
      onNotify('success', 'Đã cập nhật thông tin văn bản.');
      setEditDoc(null);
      fetchResults();
      onDocUpdated();
    } catch (err: any) {
      onNotify('error', err?.message || 'Cập nhật thất bại.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handlePrintSingle = (doc: VanBanRecord) => {
    setPrintSingleDoc(doc);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const currentYear = new Date().getFullYear();
  const yearOptions = [currentYear - 1, currentYear, currentYear + 1, defaultYear].filter(
    (v, i, arr) => arr.indexOf(v) === i
  );

  return (
    <div className="space-y-6">
      <div className="no-print space-y-6">
        <div className="border-b border-slate-200 pb-4">
          <h2 className="font-display text-2xl font-bold text-slate-900">Tra cứu văn bản</h2>
          <p className="mt-1 text-sm text-slate-600">
            Tìm kiếm không phân biệt chữ hoa/thường và hỗ trợ tiếng Việt có dấu hoặc không dấu.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nhập số văn bản, ký hiệu, tên loại và trích yếu, người ký, nơi nhận để tìm..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-3.5 pl-12 pr-4 text-base text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select
              value={year}
              onChange={(e) => {
                setYear(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            >
              <option value="">Tất cả các năm</option>
              {yearOptions.sort((a, b) => b - a).map((y) => (
                <option key={y} value={String(y)}>
                  Năm {y}
                </option>
              ))}
            </select>

            <select
              value={loaiSo}
              onChange={(e) => {
                setLoaiSo(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            >
              <option value="">Tất cả loại sổ</option>
              {bookOptions.map((b) => (
                <option key={b.id} value={b.ma}>
                  {b.ten}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={nguoiKy}
              onChange={(e) => {
                setNguoiKy(e.target.value);
                setPage(1);
              }}
              placeholder="Lọc theo người ký..."
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />

            <input
              type="text"
              value={noiNhan}
              onChange={(e) => {
                setNoiNhan(e.target.value);
                setPage(1);
              }}
              placeholder="Lọc theo nơi nhận..."
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 text-sm">
            <span className="font-medium text-slate-700">
              Tìm thấy <strong className="font-mono-tabular text-slate-900">{total}</strong> văn bản
            </span>
            <span className="font-mono-tabular text-xs text-slate-500">
              Trang {page} / {totalPages}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                  <th className="px-3 py-3 text-center">STT</th>
                  <th className="px-3 py-3 text-center">Số VB</th>
                  <th className="px-3 py-3">Ký hiệu VB</th>
                  <th className="px-3 py-3">Ngày VB</th>
                  <th className="min-w-[260px] px-3 py-3">Tên loại và trích yếu</th>
                  <th className="px-3 py-3">Người ký</th>
                  <th className="px-3 py-3">Nơi nhận</th>
                  <th className="px-3 py-3">Đơn vị lưu</th>
                  <th className="px-3 py-3 text-center">SL</th>
                  <th className="px-3 py-3">Ngày chuyển</th>
                  <th className="px-3 py-3">Ghi chú</th>
                  <th className="px-3 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={12} className="px-4 py-12 text-center text-slate-500">
                      Đang tìm kiếm dữ liệu...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="px-4 py-12 text-center text-slate-500">
                      Không tìm thấy văn bản phù hợp với điều kiện lọc.
                    </td>
                  </tr>
                ) : (
                  items.map((doc) => (
                    <tr key={doc.id} className="hover:bg-slate-50">
                      <td className="font-mono-tabular px-3 py-2.5 text-center text-slate-500">{doc.stt}</td>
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
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailDoc(doc)}
                            title="Xem chi tiết"
                            className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-blue-700"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {userRole !== 'NGUOI_DUNG' && (
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(doc)}
                              title="Sửa văn bản"
                              className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-blue-700"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handlePrintSingle(doc)}
                            title="In phiếu văn bản"
                            className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-blue-700"
                          >
                            <Printer className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyNumber(doc)}
                            title="Sao chép số văn bản"
                            className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-blue-700"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenHistory(doc)}
                            title="Xem lịch sử"
                            className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-blue-700"
                          >
                            <History className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Trang trước</span>
            </button>
            <span className="font-mono-tabular text-xs text-slate-600">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <span>Trang sau</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Modal Xem chi tiết */}
      {detailDoc && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-semibold text-blue-700">CHI TIẾT VĂN BẢN</p>
                <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
                  Số {detailDoc.soVb}{detailDoc.kyHieuVb} · Năm {detailDoc.namBanHanh}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailDoc(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-slate-500">Ngày ban hành</dt><dd className="font-medium text-slate-900">{formatVnDateOnly(detailDoc.ngayVb)}</dd></div>
              <div><dt className="text-xs text-slate-500">Loại sổ</dt><dd className="font-medium text-slate-900">{bookOptions.find((b) => b.ma === detailDoc.loaiSo)?.ten || detailDoc.loaiSo}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Tên loại và trích yếu nội dung</dt><dd className="mt-0.5 font-medium text-slate-900">{detailDoc.tenLoaiTrichYeu}</dd></div>
              <div><dt className="text-xs text-slate-500">Người ký</dt><dd className="text-slate-800">{detailDoc.nguoiKy || '—'}</dd></div>
              <div><dt className="text-xs text-slate-500">Nơi nhận</dt><dd className="text-slate-800">{detailDoc.noiNhan || '—'}</dd></div>
              <div><dt className="text-xs text-slate-500">Đơn vị/người nhận bản lưu</dt><dd className="text-slate-800">{detailDoc.donViNguoiNhanBanLuu || '—'}</dd></div>
              <div><dt className="text-xs text-slate-500">Số lượng bản · Ngày chuyển</dt><dd className="text-slate-800">{detailDoc.soLuongBan || '—'} · {formatVnDateOnly(detailDoc.ngayChuyen) || '—'}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Ghi chú</dt><dd className="text-slate-800">{detailDoc.ghiChu || '—'}</dd></div>
              <div><dt className="text-xs text-slate-500">Mã ID / ID Cấp số</dt><dd className="font-mono-tabular text-xs text-slate-600">{detailDoc.id} · {detailDoc.idCapSo || '—'}</dd></div>
              <div><dt className="text-xs text-slate-500">Người tạo / Cập nhật</dt><dd className="text-xs text-slate-600">{detailDoc.nguoiTao} ({detailDoc.ngayTao})</dd></div>
            </dl>
          </div>
        </div>
      )}

      {/* Modal Sửa văn bản */}
      {editDoc && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Chỉnh sửa văn bản ({editDoc.soVb}{editDoc.kyHieuVb})
              </h3>
              <button type="button" onClick={() => setEditDoc(null)} className="rounded p-1.5 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Số VB {userRole !== 'ADMIN' && '(Khóa - chỉ Admin được sửa)'}
                </label>
                <input
                  type="text"
                  disabled={userRole !== 'ADMIN'}
                  value={editForm.soVb || ''}
                  onChange={(e) => setEditForm({ ...editForm, soVb: e.target.value })}
                  className="font-mono-tabular mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Ký hiệu VB</label>
                <input
                  type="text"
                  value={editForm.kyHieuVb || ''}
                  onChange={(e) => setEditForm({ ...editForm, kyHieuVb: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Ngày/tháng VB</label>
                <input
                  type="text"
                  value={editForm.ngayVb || ''}
                  onChange={(e) => setEditForm({ ...editForm, ngayVb: e.target.value })}
                  className="font-mono-tabular mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Người ký</label>
                <input
                  type="text"
                  value={editForm.nguoiKy || ''}
                  onChange={(e) => setEditForm({ ...editForm, nguoiKy: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700">Tên loại và trích yếu *</label>
                <textarea
                  rows={3}
                  value={editForm.tenLoaiTrichYeu || ''}
                  onChange={(e) => setEditForm({ ...editForm, tenLoaiTrichYeu: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Nơi nhận</label>
                <input
                  type="text"
                  value={editForm.noiNhan || ''}
                  onChange={(e) => setEditForm({ ...editForm, noiNhan: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Đơn vị / người nhận bản lưu</label>
                <input
                  type="text"
                  value={editForm.donViNguoiNhanBanLuu || ''}
                  onChange={(e) => setEditForm({ ...editForm, donViNguoiNhanBanLuu: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Số lượng bản</label>
                <input
                  type="text"
                  value={editForm.soLuongBan || ''}
                  onChange={(e) => setEditForm({ ...editForm, soLuongBan: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Ngày chuyển</label>
                <input
                  type="text"
                  value={editForm.ngayChuyen || ''}
                  onChange={(e) => setEditForm({ ...editForm, ngayChuyen: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700">Ghi chú</label>
                <input
                  type="text"
                  value={editForm.ghiChu || ''}
                  onChange={(e) => setEditForm({ ...editForm, ghiChu: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {editForm.soVb !== editDoc.soVb && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-red-700">
                    Lý do thay đổi số văn bản (bắt buộc) *
                  </label>
                  <input
                    type="text"
                    value={editForm.lyDoSua || ''}
                    onChange={(e) => setEditForm({ ...editForm, lyDoSua: e.target.value })}
                    placeholder="Ghi rõ lý do điều chỉnh số văn bản..."
                    className="mt-1 w-full rounded-lg border border-red-300 px-3 py-2 text-sm"
                  />
                </div>
              )}
            </div>
            <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setEditDoc(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={savingEdit}
                onClick={handleSaveEdit}
                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {savingEdit ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Lịch sử văn bản */}
      {historyDoc && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Lịch sử thao tác văn bản {historyDoc.soVb}{historyDoc.kyHieuVb}
              </h3>
              <button type="button" onClick={() => setHistoryDoc(null)} className="rounded p-1.5 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              {historyLoading ? (
                <p className="py-6 text-center text-sm text-slate-500">Đang tải nhật ký...</p>
              ) : historyItems.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">Chưa có lịch sử chỉnh sửa cho văn bản này.</p>
              ) : (
                historyItems.map((h) => (
                  <div key={h.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                    <div className="flex items-center justify-between font-semibold text-slate-800">
                      <span>{h.hanhDong} · {h.hoTen} ({h.emailNguoiDung})</span>
                      <span className="font-mono-tabular text-slate-500">{h.thoiGian}</span>
                    </div>
                    <p className="mt-1 text-slate-700">{h.noiDung}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Phiếu in đơn lẻ (chỉ hiện khi bấm In văn bản) */}
      {printSingleDoc && (
        <div className="hidden print-only-container p-8">
          <div className="text-center">
            <p className="text-sm">UBND XÃ BA VÌ</p>
            <p className="text-base font-bold">TRƯỜNG TH&THCS BA VÌ</p>
            <h1 className="mt-4 text-lg font-bold">PHIẾU THÔNG TIN VĂN BẢN BAN HÀNH</h1>
          </div>
          <div className="mt-6 space-y-2 text-sm">
            <p><strong>Số và ký hiệu văn bản:</strong> {printSingleDoc.soVb}{printSingleDoc.kyHieuVb}</p>
            <p><strong>Ngày/tháng văn bản:</strong> {formatVnDateOnly(printSingleDoc.ngayVb)}</p>
            <p><strong>Tên loại và trích yếu:</strong> {printSingleDoc.tenLoaiTrichYeu}</p>
            <p><strong>Người ký:</strong> {printSingleDoc.nguoiKy}</p>
            <p><strong>Nơi nhận:</strong> {printSingleDoc.noiNhan}</p>
            <p><strong>Đơn vị / người nhận bản lưu:</strong> {printSingleDoc.donViNguoiNhanBanLuu}</p>
            <p><strong>Số lượng bản:</strong> {printSingleDoc.soLuongBan} · <strong>Ngày chuyển:</strong> {formatVnDateOnly(printSingleDoc.ngayChuyen)}</p>
            <p><strong>Ghi chú:</strong> {printSingleDoc.ghiChu}</p>
          </div>
        </div>
      )}
    </div>
  );
};
