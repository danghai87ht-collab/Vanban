import React from 'react';
import { BookOpen, ShieldCheck, AlertCircle } from 'lucide-react';

interface LoginScreenProps {
  loading: boolean;
  error: string | null;
  onSignIn: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ loading, error, onSignIn }) => {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-50 px-4 py-10">
      <div className="mx-auto my-auto w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-6">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white">
            <BookOpen className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold tracking-wide text-blue-700">UBND XÃ BA VÌ</p>
            <h1 className="font-display text-lg font-bold text-slate-900">TRƯỜNG TH&THCS BA VÌ</h1>
          </div>
        </div>

        <div className="mt-6">
          <h2 className="font-display text-xl font-bold text-slate-900">
            Sổ theo dõi ban hành văn bản
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Hệ thống quản lý văn bản đi, cấp số tự động chống trùng lặp, tra cứu nhanh, in sổ theo năm và sao lưu trực tuyến trên Google Drive.
          </p>
        </div>

        {error && (
          <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-6">
          <button
            type="button"
            onClick={onSignIn}
            disabled={loading}
            className="flex w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-xs transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
            </svg>
            <span>{loading ? 'Đang xác thực tài khoản...' : 'Đăng nhập bằng Google'}</span>
          </button>
        </div>

        <div className="mt-6 flex items-start gap-2.5 border-t border-slate-100 pt-5 text-xs text-slate-500">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
          <p>
            Chỉ các tài khoản Google được Quản trị viên cấp quyền trong danh sách người dùng của Trường TH&THCS Ba Vì mới được phép truy cập hệ thống.
          </p>
        </div>
      </div>

      <p className="text-center text-xs text-slate-500">
        UBND Xã Ba Vì · Trường TH&THCS Ba Vì · Phần mềm quản lý sổ văn bản hành chính
      </p>
    </div>
  );
};
