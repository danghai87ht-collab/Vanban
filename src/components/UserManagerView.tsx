import React, { useEffect, useState } from 'react';
import { UserPlus, Edit3, Shield, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { AppUser, UserRole, UserStatus } from '../types';

interface UserManagerViewProps {
  currentUserEmail: string;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const UserManagerView: React.FC<UserManagerViewProps> = ({ currentUserEmail, onNotify }) => {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<{ email: string; hoTen: string; vaiTro: UserRole; trangThai: UserStatus }>({
    email: '',
    hoTen: '',
    vaiTro: 'VAN_THU',
    trangThai: 'HOAT_DONG',
  });
  const [saving, setSaving] = useState(false);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ ok: boolean; users: AppUser[] }>('/api/users');
      setUsers(res.users || []);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được danh sách người dùng.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleSave = async () => {
    if (!form.email.trim() || !form.email.includes('@')) {
      onNotify('error', 'Email Google không hợp lệ.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/users', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      onNotify('success', `Đã lưu phân quyền cho ${form.email}.`);
      setModalOpen(false);
      loadUsers();
    } catch (err: any) {
      onNotify('error', err?.message || 'Lưu người dùng thất bại.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">Quản lý người dùng & Phân quyền</h2>
          <p className="mt-1 text-sm text-slate-600">
            Chỉ tài khoản Google có trong danh sách NGUOI_DUNG và đang hoạt động mới được đăng nhập vào hệ thống.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm({ email: '', hoTen: '', vaiTro: 'VAN_THU', trangThai: 'HOAT_DONG' });
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
        >
          <UserPlus className="h-4 w-4" />
          <span>Thêm người dùng</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs">
          <p className="font-bold text-blue-800">ADMIN (Quản trị viên)</p>
          <p className="mt-1 text-slate-600">Toàn quyền: cấu hình, người dùng, danh mục, cấp số, sửa số, hủy số, in sổ, sao lưu, xem nhật ký.</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs">
          <p className="font-bold text-emerald-800">VAN_THU (Văn thư)</p>
          <p className="mt-1 text-slate-600">Lấy số, nhập và lưu văn bản, sửa nội dung văn bản, hủy số đang giữ, tra cứu, in sổ, xuất PDF.</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs">
          <p className="font-bold text-slate-800">NGUOI_DUNG (Tra cứu)</p>
          <p className="mt-1 text-slate-600">Chỉ tra cứu và xem văn bản được phép; không được cấp số hay chỉnh sửa dữ liệu.</p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
              <th className="px-4 py-3">Email Google</th>
              <th className="px-4 py-3">Họ và tên</th>
              <th className="px-4 py-3">Vai trò</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3">Ngày tạo</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">Đang tải danh sách...</td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">Chưa có người dùng nào.</td></tr>
            ) : (
              users.map((u) => (
                <tr key={u.email} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {u.email} {u.email === currentUserEmail && <span className="text-xs text-blue-700">(Bạn)</span>}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{u.hoTen}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-800">
                      <Shield className="h-3.5 w-3.5" /> {u.vaiTro}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold">
                    {u.trangThai === 'HOAT_DONG' ? (
                      <span className="text-emerald-700">Hoạt động</span>
                    ) : (
                      <span className="text-red-700">Đã khóa</span>
                    )}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-xs text-slate-500">{u.ngayTao}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setForm({
                          email: u.email,
                          hoTen: u.hoTen,
                          vaiTro: u.vaiTro,
                          trangThai: u.trangThai,
                        });
                        setModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Phân quyền
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-lg font-bold text-slate-900">Cập nhật người dùng</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">Email tài khoản Google *</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="example@gmail.com"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Họ và tên</label>
                <input
                  type="text"
                  value={form.hoTen}
                  onChange={(e) => setForm({ ...form, hoTen: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Vai trò</label>
                <select
                  value={form.vaiTro}
                  onChange={(e) => setForm({ ...form, vaiTro: e.target.value as UserRole })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="ADMIN">ADMIN (Quản trị viên)</option>
                  <option value="VAN_THU">VAN_THU (Văn thư)</option>
                  <option value="NGUOI_DUNG">NGUOI_DUNG (Tra cứu)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Trạng thái</label>
                <select
                  value={form.trangThai}
                  onChange={(e) => setForm({ ...form, trangThai: e.target.value as UserStatus })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="HOAT_DONG">Hoạt động</option>
                  <option value="KHOA">Khóa truy cập</option>
                </select>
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
                {saving ? 'Đang lưu...' : 'Lưu phân quyền'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
