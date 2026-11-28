import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, Eye, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { NhatKyItem } from '../types';

interface AuditLogViewProps {
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const AuditLogView: React.FC<AuditLogViewProps> = ({ onNotify }) => {
  const [logs, setLogs] = useState<NhatKyItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [selected, setSelected] = useState<NhatKyItem | null>(null);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ ok: boolean; logs: NhatKyItem[] }>('/api/logs?limit=300');
      setLogs(res.logs || []);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được nhật ký thao tác.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const actionTypes = useMemo(
    () => Array.from(new Set(logs.map((l) => l.hanhDong).filter(Boolean))),
    [logs]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((l) => {
      if (actionFilter && l.hanhDong !== actionFilter) return false;
      if (!q) return true;
      return [l.emailNguoiDung, l.hoTen, l.hanhDong, l.idDuLieu, l.noiDung].some((v) =>
        String(v || '').toLowerCase().includes(q)
      );
    });
  }, [logs, query, actionFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">Nhật ký thao tác</h2>
          <p className="mt-1 text-sm text-slate-600">
            Theo dõi toàn bộ hoạt động đăng nhập, cấp số, lưu/sửa văn bản, hủy số, nhập Excel, in sổ và sao lưu. Chỉ Quản trị viên được xem.
          </p>
        </div>
        <button
          type="button"
          onClick={loadLogs}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Tải lại</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo người dùng, email, nội dung..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">Tất cả hành động</option>
          {actionTypes.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <span className="font-mono-tabular text-xs text-slate-500">{filtered.length} dòng</span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full border-collapse text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
              <th className="px-3 py-3">Thời gian</th>
              <th className="px-3 py-3">Người thực hiện</th>
              <th className="px-3 py-3">Hành động</th>
              <th className="px-3 py-3">ID dữ liệu</th>
              <th className="px-3 py-3">Nội dung</th>
              <th className="px-3 py-3 text-right">Chi tiết</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">Đang tải nhật ký...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">Chưa có bản ghi nhật ký phù hợp.</td></tr>
            ) : (
              filtered.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50">
                  <td className="font-mono-tabular whitespace-nowrap px-3 py-2.5 text-xs text-slate-500">{l.thoiGian}</td>
                  <td className="px-3 py-2.5">
                    <div className="font-medium text-slate-900">{l.hoTen}</div>
                    <div className="text-xs text-slate-500">{l.emailNguoiDung}</div>
                  </td>
                  <td className="font-mono-tabular px-3 py-2.5 text-xs font-semibold text-blue-700">{l.hanhDong}</td>
                  <td className="font-mono-tabular px-3 py-2.5 text-xs text-slate-600">{l.idDuLieu}</td>
                  <td className="max-w-md px-3 py-2.5 text-slate-800">{l.noiDung}</td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => setSelected(l)}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                    >
                      <Eye className="h-3.5 w-3.5" /> Xem
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-base font-bold text-slate-900">
                Chi tiết nhật ký {selected.id} ({selected.hanhDong})
              </h3>
              <button type="button" onClick={() => setSelected(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <p><strong>Thời gian:</strong> {selected.thoiGian}</p>
              <p><strong>Người thực hiện:</strong> {selected.hoTen} ({selected.emailNguoiDung})</p>
              <p><strong>Nội dung:</strong> {selected.noiDung}</p>
              {selected.duLieuTruoc && (
                <div>
                  <p className="font-semibold text-slate-700">Dữ liệu trước:</p>
                  <pre className="mt-1 overflow-x-auto rounded-lg bg-slate-100 p-3 font-mono-tabular text-[11px]">
                    {selected.duLieuTruoc}
                  </pre>
                </div>
              )}
              {selected.duLieuSau && (
                <div>
                  <p className="font-semibold text-slate-700">Dữ liệu sau:</p>
                  <pre className="mt-1 overflow-x-auto rounded-lg bg-slate-100 p-3 font-mono-tabular text-[11px]">
                    {selected.duLieuSau}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
