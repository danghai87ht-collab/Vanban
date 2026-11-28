import React, { useEffect, useState } from 'react';
import {
  FilePlus2,
  Search,
  BookOpen,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatVnDateOnly } from '../lib/dateFormat';
import type { DashboardStats, SystemStatus, UserRole } from '../types';

interface DashboardViewProps {
  year: number;
  onYearChange: (year: number) => void;
  systemStatus: SystemStatus | null;
  userRole: UserRole;
  onNavigate: (tab: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  year,
  onYearChange,
  systemStatus,
  userRole,
  onNavigate,
  onNotify,
}) => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(false);

  const isConnectedAndInit = Boolean(systemStatus?.connected && systemStatus?.initialized);

  const loadDashboard = async () => {
    if (!isConnectedAndInit) {
      setStats(null);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ ok: boolean; stats: DashboardStats }>(`/api/dashboard?year=${year}`);
      setStats(res.stats);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được thống kê trang chủ.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [year, isConnectedAndInit]);

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from(new Set([currentYear - 1, currentYear, currentYear + 1, year])).sort((a, b) => b - a);
  const maxMonthCount = stats ? Math.max(1, ...stats.byMonth.map((m) => m.count)) : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-semibold tracking-wide text-blue-700">UBND XÃ BA VÌ · TRƯỜNG TH&THCS BA VÌ</p>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
            Tổng quan sổ văn bản năm {year}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={year}
            onChange={(e) => onYearChange(Number(e.target.value))}
            aria-label="Chọn năm thống kê"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                Năm {y}
              </option>
            ))}
          </select>

          {isConnectedAndInit && (
            <button
              type="button"
              onClick={loadDashboard}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>
          )}

          {userRole !== 'NGUOI_DUNG' && (
            <button
              type="button"
              onClick={() => onNavigate('nhap-van-ban')}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>Nhập văn bản nhanh</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('tra-cuu')}
            className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-100"
          >
            <Search className="h-4 w-4" />
            <span>Tra cứu nhanh</span>
          </button>
        </div>
      </div>

      {!isConnectedAndInit && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div className="flex-1">
              <h3 className="font-display text-base font-semibold text-amber-950">
                Chưa hoàn tất kết nối Google Sheets & Google Drive
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-amber-900">
                {systemStatus?.message ||
                  'Ứng dụng đang ở trạng thái chờ cấu hình thật. Dữ liệu chỉ hiển thị sau khi kết nối thành công Google Apps Script Web App và khởi tạo file CSDL_SO_THEO_DOI_CONG_VAN_BA_VI.'}
              </p>
              {userRole === 'ADMIN' && (
                <button
                  type="button"
                  onClick={() => onNavigate('cai-dat')}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-900"
                >
                  <span>Đi tới Cài đặt & Hướng dẫn triển khai</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {isConnectedAndInit && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Tổng số văn bản trong năm</p>
              <p className="mt-2 font-mono-tabular text-3xl font-bold text-slate-900">
                {loading && !stats ? '...' : stats?.totalInYear ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">Sổ năm {year}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Văn bản đã ban hành</p>
              <p className="mt-2 font-mono-tabular text-3xl font-bold text-blue-700">
                {loading && !stats ? '...' : stats?.issuedInYear ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">Trạng thái hợp lệ</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Số đang giữ chưa lưu VB</p>
              <p className="mt-2 font-mono-tabular text-3xl font-bold text-amber-700">
                {loading && !stats ? '...' : stats?.heldNumbers ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">Đang giữ trong CAP_SO</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Số đã hủy</p>
              <p className="mt-2 font-mono-tabular text-3xl font-bold text-red-700">
                {loading && !stats ? '...' : stats?.cancelledNumbers ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">Không cấp lại</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-2">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Số văn bản ban hành theo tháng ({year})
                </h3>
                <span className="text-xs text-slate-500">Đơn vị: văn bản</span>
              </div>
              <div className="mt-6 grid grid-cols-12 items-end gap-2 border-b border-slate-200 pb-3 pt-4" style={{ height: '210px' }}>
                {(stats?.byMonth || Array.from({ length: 12 }, (_, idx) => ({ month: idx + 1, count: 0 }))).map((item) => {
                  const pct = item.count === 0 ? 0 : Math.max(8, Math.round((item.count / maxMonthCount) * 100));
                  return (
                    <div key={item.month} className="flex h-full flex-col items-center justify-end gap-1.5">
                      <span className="font-mono-tabular text-xs font-medium text-slate-700">
                        {item.count > 0 ? item.count : ''}
                      </span>
                      <div className="flex w-full flex-1 items-end justify-center">
                        <div
                          className="w-full max-w-[28px] rounded-t-md bg-blue-700 transition-all"
                          style={{ height: `${pct}%`, minHeight: item.count > 0 ? '8px' : '2px', opacity: item.count > 0 ? 1 : 0.15 }}
                          title={`Tháng ${item.month}: ${item.count} văn bản`}
                        />
                      </div>
                      <span className="font-mono-tabular text-xs text-slate-500">T{item.month}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Phân bổ theo loại sổ
              </h3>
              <div className="mt-4 divide-y divide-slate-100">
                {(stats?.byBookType || []).length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">Chưa có dữ liệu loại sổ.</p>
                ) : (
                  stats?.byBookType.map((b) => (
                    <div key={b.loaiSo} className="flex items-center justify-between gap-3 py-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <BookOpen className="h-4 w-4 shrink-0 text-blue-700" />
                        <span className="truncate text-sm font-medium text-slate-800">{b.tenSo}</span>
                      </div>
                      <span className="font-mono-tabular shrink-0 text-sm font-semibold text-slate-900">
                        {b.count}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Văn bản mới nhất năm {year}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('so-theo-doi')}
                className="text-sm font-medium text-blue-700 hover:underline"
              >
                Xem toàn bộ sổ
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3">Số VB</th>
                    <th className="px-4 py-3">Ký hiệu</th>
                    <th className="px-4 py-3">Ngày VB</th>
                    <th className="px-4 py-3">Tên loại và trích yếu nội dung</th>
                    <th className="px-4 py-3">Người ký</th>
                    <th className="px-4 py-3">Loại sổ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(!stats || stats.recentDocuments.length === 0) ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                        Chưa có văn bản nào được ghi nhận trong năm {year}.
                      </td>
                    </tr>
                  ) : (
                    stats.recentDocuments.map((doc) => (
                      <tr key={doc.id} className="hover:bg-slate-50">
                        <td className="font-mono-tabular px-4 py-3 font-semibold text-blue-700">{doc.soVb}</td>
                        <td className="px-4 py-3 text-slate-700">{doc.kyHieuVb}</td>
                        <td className="font-mono-tabular px-4 py-3 text-slate-600">{formatVnDateOnly(doc.ngayVb)}</td>
                        <td className="max-w-md px-4 py-3 font-medium text-slate-900">{doc.tenLoaiTrichYeu}</td>
                        <td className="px-4 py-3 text-slate-700">{doc.nguoiKy}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {stats.byBookType.find((b) => b.loaiSo === doc.loaiSo)?.tenSo || doc.loaiSo}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
