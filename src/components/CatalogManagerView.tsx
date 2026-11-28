import React, { useMemo, useState } from 'react';
import { Plus, Edit3, EyeOff, Eye, Search, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { CatalogGroup, DanhMucItem, UserRole } from '../types';

interface CatalogManagerViewProps {
  catalogs: DanhMucItem[];
  userRole: UserRole;
  onChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const CATALOG_GROUPS: { key: CatalogGroup; label: string }[] = [
  { key: 'LOAI_SO', label: 'Loại sổ' },
  { key: 'KY_HIEU_VB', label: 'Ký hiệu văn bản' },
  { key: 'NGUOI_KY', label: 'Người ký' },
  { key: 'NOI_NHAN', label: 'Nơi nhận' },
  { key: 'DON_VI_LUU', label: 'Đơn vị lưu' },
  { key: 'NGUOI_LAP_SO', label: 'Người lập sổ' },
  { key: 'THU_TRUONG_DON_VI', label: 'Thủ trưởng đơn vị' },
];

export const CatalogManagerView: React.FC<CatalogManagerViewProps> = ({
  catalogs,
  userRole,
  onChanged,
  onNotify,
}) => {
  const [activeGroup, setActiveGroup] = useState<CatalogGroup>('LOAI_SO');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<DanhMucItem>>({});
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalogs
      .filter((c) => c.nhom === activeGroup)
      .filter((c) => !q || c.ten.toLowerCase().includes(q) || c.ma.toLowerCase().includes(q));
  }, [catalogs, activeGroup, search]);

  const openAdd = () => {
    setEditing({
      nhom: activeGroup,
      ten: '',
      ma: '',
      kyHieuMacDinh: '',
      nguoiKyMacDinh: '',
      trangThai: 'HOAT_DONG',
      thuTu: filtered.length + 1,
      ghiChu: '',
    });
    setModalOpen(true);
  };

  const openEdit = (item: DanhMucItem) => {
    setEditing({ ...item });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!editing.ten?.trim()) {
      onNotify('error', 'Tên danh mục là bắt buộc.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/catalogs', {
        method: 'POST',
        body: JSON.stringify(editing),
      });
      onNotify('success', 'Đã lưu danh mục vào Google Sheets.');
      setModalOpen(false);
      onChanged();
    } catch (err: any) {
      onNotify('error', err?.message || 'Lưu danh mục thất bại.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (item: DanhMucItem) => {
    const nextStatus = item.trangThai === 'HOAT_DONG' ? 'AN' : 'HOAT_DONG';
    try {
      await apiFetch(`/api/catalogs/${item.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ trangThai: nextStatus }),
      });
      onNotify('success', `Đã ${nextStatus === 'AN' ? 'ẩn' : 'kích hoạt lại'} danh mục "${item.ten}".`);
      onChanged();
    } catch (err: any) {
      onNotify('error', err?.message || 'Cập nhật trạng thái thất bại.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">Quản lý danh mục</h2>
          <p className="mt-1 text-sm text-slate-600">
            Quản lý loại sổ (mỗi sổ có dãy số riêng theo năm) và các danh mục dùng chung. Danh mục đang sử dụng chỉ ẩn, không xóa cứng.
          </p>
        </div>

        {userRole === 'ADMIN' && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm danh mục mới</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-2">
        {CATALOG_GROUPS.map((g) => (
          <button
            key={g.key}
            type="button"
            onClick={() => setActiveGroup(g.key)}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:text-sm ${
              activeGroup === g.key ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm trong danh mục..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <span className="font-mono-tabular text-xs text-slate-500">{filtered.length} mục</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                <th className="px-4 py-3">Tên hiển thị</th>
                <th className="px-4 py-3">Mã</th>
                {activeGroup === 'LOAI_SO' && (
                  <>
                    <th className="px-4 py-3">Ký hiệu mặc định</th>
                    <th className="px-4 py-3">Người ký mặc định</th>
                  </>
                )}
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Ghi chú</th>
                {userRole === 'ADMIN' && <th className="px-4 py-3 text-right">Thao tác</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Chưa có mục nào phù hợp.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{item.ten}</td>
                    <td className="font-mono-tabular px-4 py-3 text-xs text-slate-600">{item.ma}</td>
                    {activeGroup === 'LOAI_SO' && (
                      <>
                        <td className="px-4 py-3 text-slate-700">{item.kyHieuMacDinh || '—'}</td>
                        <td className="px-4 py-3 text-slate-700">{item.nguoiKyMacDinh || '—'}</td>
                      </>
                    )}
                    <td className="px-4 py-3 text-xs font-semibold">
                      {item.trangThai === 'HOAT_DONG' ? (
                        <span className="text-emerald-700">Đang sử dụng</span>
                      ) : (
                        <span className="text-slate-400">Đang ẩn</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{item.ghiChu}</td>
                    {userRole === 'ADMIN' && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggle(item)}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                          >
                            {item.trangThai === 'HOAT_DONG' ? (
                              <>
                                <EyeOff className="h-3.5 w-3.5" /> Ẩn
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5" /> Hiện
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-lg font-bold text-slate-900">
                {editing.id ? 'Cập nhật danh mục' : 'Thêm danh mục mới'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">Tên hiển thị *</label>
                <input
                  type="text"
                  value={editing.ten || ''}
                  onChange={(e) => setEditing({ ...editing, ten: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Mã định danh (không dấu, viết hoa)</label>
                <input
                  type="text"
                  value={editing.ma || ''}
                  onChange={(e) => setEditing({ ...editing, ma: e.target.value })}
                  placeholder="Tự tạo nếu để trống"
                  className="font-mono-tabular mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {editing.nhom === 'LOAI_SO' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-700">Ký hiệu mặc định</label>
                    <input
                      type="text"
                      value={editing.kyHieuMacDinh || ''}
                      onChange={(e) => setEditing({ ...editing, kyHieuMacDinh: e.target.value })}
                      placeholder="Ví dụ: /QĐ-TH&THCSBV"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700">Người ký mặc định</label>
                    <input
                      type="text"
                      value={editing.nguoiKyMacDinh || ''}
                      onChange={(e) => setEditing({ ...editing, nguoiKyMacDinh: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </>
              )}
              <div>
                <label className="block text-sm font-medium text-slate-700">Ghi chú</label>
                <input
                  type="text"
                  value={editing.ghiChu || ''}
                  onChange={(e) => setEditing({ ...editing, ghiChu: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {saving ? 'Đang lưu...' : 'Lưu danh mục'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
