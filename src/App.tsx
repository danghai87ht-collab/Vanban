import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Home,
  FilePlus2,
  Search,
  BookOpen,
  Printer,
  Tags,
  Users,
  History,
  HardDriveDownload,
  Settings,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { auth, signInWithGoogle, signOutGoogle, testFirestoreConnection } from './lib/firebase';
import { apiFetch } from './lib/api';
import { LoginScreen } from './components/LoginScreen';
import { ToastContainer, ToastMessage } from './components/Toast';
import { DashboardView } from './components/DashboardView';
import { DocumentFormView } from './components/DocumentFormView';
import { SearchView } from './components/SearchView';
import { RegisterBookView } from './components/RegisterBookView';
import { PrintRegisterView } from './components/PrintRegisterView';
import { CatalogManagerView } from './components/CatalogManagerView';
import { UserManagerView } from './components/UserManagerView';
import { AuditLogView } from './components/AuditLogView';
import { BackupView } from './components/BackupView';
import { SettingsView } from './components/SettingsView';
import type { CapSoRecord, DanhMucItem, SystemStatus, UserRole, VanBanRecord } from './types';

interface AuthMeResponse {
  ok: boolean;
  user: {
    uid: string;
    email: string;
    name: string;
    picture?: string;
    role: UserRole;
  };
  systemStatus: SystemStatus;
}

type NavKey =
  | 'trang-chu'
  | 'nhap-van-ban'
  | 'tra-cuu'
  | 'so-theo-doi'
  | 'in-dong-so'
  | 'danh-muc'
  | 'nguoi-dung'
  | 'nhat-ky'
  | 'sao-luu'
  | 'cai-dat';

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [sessionUser, setSessionUser] = useState<AuthMeResponse['user'] | null>(null);
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);

  const [activeTab, setActiveTab] = useState<NavKey>('trang-chu');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeYear, setActiveYear] = useState<number>(new Date().getFullYear());

  const [catalogs, setCatalogs] = useState<DanhMucItem[]>([]);
  const [recentDocs, setRecentDocs] = useState<VanBanRecord[]>([]);
  const [resumeCapSo, setResumeCapSo] = useState<CapSoRecord | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5500);
  }, []);

  const loadSharedData = useCallback(async (status: SystemStatus | null) => {
    if (!status?.connected || !status?.initialized) return;
    try {
      const [catRes, docRes] = await Promise.all([
        apiFetch<{ ok: boolean; items: DanhMucItem[] }>('/api/catalogs'),
        apiFetch<{ ok: boolean; items: VanBanRecord[] }>('/api/documents?page=1&pageSize=100&sort=newest'),
      ]);
      setCatalogs(catRes.items || []);
      setRecentDocs(docRes.items || []);
    } catch {
      // Handled per-view
    }
  }, []);

  const verifyBackendSession = useCallback(
    async (logSignIn = false) => {
      try {
        const res = await apiFetch<AuthMeResponse>(`/api/auth/me${logSignIn ? '?logSignIn=1' : ''}`);
        setSessionUser(res.user);
        setSystemStatus(res.systemStatus);
        setAuthError(null);
        await loadSharedData(res.systemStatus);
      } catch (err: any) {
        setSessionUser(null);
        setSystemStatus(null);
        setAuthError(err?.message || 'Tài khoản của bạn chưa được cấp quyền truy cập hệ thống.');
      }
    },
    [loadSharedData]
  );

  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await verifyBackendSession(false);
      } else {
        setSessionUser(null);
        setSystemStatus(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [verifyBackendSession]);

  const handleLogin = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
      await verifyBackendSession(true);
    } catch (err: any) {
      setAuthError(err?.message || 'Đăng nhập Google thất bại.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await signOutGoogle();
    setSessionUser(null);
    setSystemStatus(null);
    setAuthError(null);
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-blue-700 border-t-transparent" />
          <p className="mt-3 text-sm font-medium text-slate-600">Đang kiểm tra phiên đăng nhập...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser || !sessionUser) {
    return <LoginScreen loading={signingIn} error={authError} onSignIn={handleLogin} />;
  }

  const navItems: { key: NavKey; label: string; icon: React.ComponentType<{ className?: string }>; roles: UserRole[] }[] = [
    { key: 'trang-chu', label: 'Trang chủ', icon: Home, roles: ['ADMIN', 'VAN_THU', 'NGUOI_DUNG'] },
    { key: 'nhap-van-ban', label: 'Nhập văn bản', icon: FilePlus2, roles: ['ADMIN', 'VAN_THU'] },
    { key: 'tra-cuu', label: 'Tra cứu văn bản', icon: Search, roles: ['ADMIN', 'VAN_THU', 'NGUOI_DUNG'] },
    { key: 'so-theo-doi', label: 'Sổ theo dõi', icon: BookOpen, roles: ['ADMIN', 'VAN_THU', 'NGUOI_DUNG'] },
    { key: 'in-dong-so', label: 'In và đóng sổ', icon: Printer, roles: ['ADMIN', 'VAN_THU', 'NGUOI_DUNG'] },
    { key: 'danh-muc', label: 'Quản lý danh mục', icon: Tags, roles: ['ADMIN', 'VAN_THU'] },
    { key: 'nguoi-dung', label: 'Quản lý người dùng', icon: Users, roles: ['ADMIN'] },
    { key: 'nhat-ky', label: 'Nhật ký thao tác', icon: History, roles: ['ADMIN'] },
    { key: 'sao-luu', label: 'Sao lưu dữ liệu', icon: HardDriveDownload, roles: ['ADMIN'] },
    { key: 'cai-dat', label: 'Cài đặt', icon: Settings, roles: ['ADMIN'] },
  ];

  const visibleNav = navItems.filter((item) => item.roles.includes(sessionUser.role));
  const currentLabel = navItems.find((i) => i.key === activeTab)?.label || 'Trang chủ';
  const isDbReady = Boolean(systemStatus?.connected && systemStatus?.initialized);

  const handleSelectTab = (key: string) => {
    setActiveTab(key as NavKey);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Sidebar Desktop + Mobile Drawer */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <p className="text-[11px] font-bold tracking-wide text-blue-700">UBND XÃ BA VÌ</p>
            <h1 className="font-display text-sm font-bold text-slate-900">TRƯỜNG TH&THCS BA VÌ</h1>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Đóng menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelectTab(item.key)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  active
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-slate-500'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{sessionUser.name}</p>
            <p className="truncate text-xs text-slate-500">
              {sessionUser.email} · {sessionUser.role}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Main Content */}
      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm">
              <span className="hidden font-medium text-slate-500 sm:inline">
                Sổ theo dõi ban hành văn bản
              </span>
              <span className="hidden text-slate-400 sm:inline">/</span>
              <span className="font-semibold text-slate-900">{currentLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="hidden sm:inline">
              {isDbReady ? 'Google Sheets: Đã kết nối' : 'Google Sheets: Chưa kết nối'}
            </span>
          </div>
        </header>

        <main className="mx-auto max-w-[1360px] p-4 sm:p-6">
          {activeTab === 'trang-chu' && (
            <DashboardView
              year={activeYear}
              onYearChange={setActiveYear}
              systemStatus={systemStatus}
              userRole={sessionUser.role}
              onNavigate={handleSelectTab}
              onNotify={notify}
            />
          )}

          {activeTab === 'nhap-van-ban' && (
            <DocumentFormView
              catalogs={catalogs}
              recentDocs={recentDocs}
              userRole={sessionUser.role}
              resumeCapSo={resumeCapSo}
              onClearResume={() => setResumeCapSo(null)}
              onSavedSuccess={() => loadSharedData(systemStatus)}
              onNotify={notify}
            />
          )}

          {activeTab === 'tra-cuu' && (
            <SearchView
              catalogs={catalogs}
              userRole={sessionUser.role}
              defaultYear={activeYear}
              onNotify={notify}
              onDocUpdated={() => loadSharedData(systemStatus)}
            />
          )}

          {activeTab === 'so-theo-doi' && (
            <RegisterBookView
              catalogs={catalogs}
              userRole={sessionUser.role}
              defaultYear={activeYear}
              onResumeCapSo={(cap) => {
                setResumeCapSo(cap);
                setActiveTab('nhap-van-ban');
              }}
              onDataChanged={() => loadSharedData(systemStatus)}
              onNotify={notify}
            />
          )}

          {activeTab === 'in-dong-so' && (
            <PrintRegisterView
              catalogs={catalogs}
              defaultYear={activeYear}
              userRole={sessionUser.role}
              onNotify={notify}
            />
          )}

          {activeTab === 'danh-muc' && (
            <CatalogManagerView
              catalogs={catalogs}
              userRole={sessionUser.role}
              onChanged={() => loadSharedData(systemStatus)}
              onNotify={notify}
            />
          )}

          {activeTab === 'nguoi-dung' && sessionUser.role === 'ADMIN' && (
            <UserManagerView currentUserEmail={sessionUser.email} onNotify={notify} />
          )}

          {activeTab === 'nhat-ky' && sessionUser.role === 'ADMIN' && <AuditLogView onNotify={notify} />}

          {activeTab === 'sao-luu' && sessionUser.role === 'ADMIN' && (
            <BackupView defaultYear={activeYear} onNotify={notify} />
          )}

          {activeTab === 'cai-dat' && sessionUser.role === 'ADMIN' && (
            <SettingsView
              systemStatus={systemStatus}
              onStatusUpdated={() => verifyBackendSession(false)}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
