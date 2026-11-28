import fs from 'fs';
import path from 'path';
import { Request, Response, NextFunction } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { callAppsScript, isAppsScriptConfigured } from './appsScriptClient.ts';
import type { UserRole } from '../src/types.ts';

function loadFirebaseProjectId(): string {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    throw new Error('Thiếu file firebase-applet-config.json.');
  }
  const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  if (!raw.projectId || raw.projectId === 'remixed-project-id') {
    throw new Error('Firebase chưa được cấu hình hợp lệ.');
  }
  return raw.projectId;
}

let firebaseAdminAuthInitialized = false;
function ensureFirebaseAdminAuth() {
  if (!firebaseAdminAuthInitialized) {
    const projectId = loadFirebaseProjectId();
    if (!getApps().length) {
      initializeApp({ projectId });
    } else {
      getApp();
    }
    firebaseAdminAuthInitialized = true;
  }
  return getAuth();
}

export function getBootstrapAdminEmail(): string {
  return (process.env.BOOTSTRAP_ADMIN_EMAIL || 'danghai87ht@gmail.com').toLowerCase().trim();
}

export interface AuthenticatedUser {
  uid: string;
  email: string;
  name: string;
  picture?: string;
  role: UserRole;
  status: 'HOAT_DONG' | 'KHOA';
  source: 'GOOGLE_SHEETS' | 'BOOTSTRAP';
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthenticatedUser;
}

export async function verifyRequestAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ ok: false, error: 'Chưa đăng nhập. Thiếu Bearer ID token.' });
    }
    const idToken = authHeader.slice(7).trim();
    if (!idToken) {
      return res.status(401).json({ ok: false, error: 'Token xác thực trống.' });
    }

    const adminAuth = ensureFirebaseAdminAuth();
    const decoded = await adminAuth.verifyIdToken(idToken);
    if (!decoded.email || decoded.email_verified === false) {
      return res.status(403).json({ ok: false, error: 'Tài khoản Google chưa xác minh email.' });
    }

    const email = decoded.email.toLowerCase().trim();
    const displayName = decoded.name || email.split('@')[0];
    const bootstrapEmail = getBootstrapAdminEmail();

    // If Apps Script is configured, look up user in Google Sheets NGUOI_DUNG
    if (isAppsScriptConfigured()) {
      try {
        const resUser = await callAppsScript<{
          ok: boolean;
          user: { email: string; hoTen: string; vaiTro: UserRole; trangThai: 'HOAT_DONG' | 'KHOA' } | null;
          totalUsers: number;
        }>('getUserByEmail', { email }, { email, name: displayName });

        if (resUser.user) {
          if (resUser.user.trangThai === 'KHOA') {
            return res.status(403).json({
              ok: false,
              error: `Tài khoản ${email} đang bị khóa quyền truy cập trong danh sách NGUOI_DUNG.`,
            });
          }
          req.authUser = {
            uid: decoded.uid,
            email,
            name: resUser.user.hoTen || displayName,
            picture: decoded.picture,
            role: resUser.user.vaiTro,
            status: resUser.user.trangThai,
            source: 'GOOGLE_SHEETS',
          };
          return next();
        }

        // If NGUOI_DUNG is empty or bootstrap admin needs initial setup access
        if (email === bootstrapEmail && resUser.totalUsers === 0) {
          req.authUser = {
            uid: decoded.uid,
            email,
            name: displayName,
            picture: decoded.picture,
            role: 'ADMIN',
            status: 'HOAT_DONG',
            source: 'BOOTSTRAP',
          };
          return next();
        }

        return res.status(403).json({
          ok: false,
          error: `Email ${email} chưa được quản trị viên cấp quyền trong sheet NGUOI_DUNG.`,
        });
      } catch (err: any) {
        // If Google Sheets hasn't been initialized yet via initSystem, allow ONLY bootstrap admin to reach setup routes
        if (email === bootstrapEmail) {
          req.authUser = {
            uid: decoded.uid,
            email,
            name: displayName,
            picture: decoded.picture,
            role: 'ADMIN',
            status: 'HOAT_DONG',
            source: 'BOOTSTRAP',
          };
          return next();
        }
        return res.status(503).json({
          ok: false,
          error: err?.message || 'Hệ thống CSDL Google Sheets chưa được khởi tạo.',
        });
      }
    }

    // Apps Script not configured yet: ONLY bootstrap admin may sign in to configure system
    if (email === bootstrapEmail) {
      req.authUser = {
        uid: decoded.uid,
        email,
        name: displayName,
        picture: decoded.picture,
        role: 'ADMIN',
        status: 'HOAT_DONG',
        source: 'BOOTSTRAP',
      };
      return next();
    }

    return res.status(403).json({
      ok: false,
      error: `Tài khoản ${email} không có quyền truy cập khi hệ thống chưa được quản trị viên (${bootstrapEmail}) cấu hình kết nối Google Sheets.`,
    });
  } catch (err: any) {
    return res.status(401).json({
      ok: false,
      error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.',
    });
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const user = req.authUser;
    if (!user) {
      return res.status(401).json({ ok: false, error: 'Chưa xác thực.' });
    }
    if (!allowedRoles.includes(user.role)) {
      return res.status(403).json({
        ok: false,
        error: `Bạn không có quyền thực hiện thao tác này. Yêu cầu vai trò: ${allowedRoles.join(' hoặc ')}.`,
      });
    }
    return next();
  };
}
