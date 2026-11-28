import { URL } from 'url';

interface RuntimeAppsScriptConfig {
  appsScriptUrl: string;
  appsScriptSecret: string;
  spreadsheetId: string;
  driveFolderId: string;
}

const runtimeConfig: RuntimeAppsScriptConfig = {
  appsScriptUrl: (process.env.APPS_SCRIPT_URL || '').trim(),
  appsScriptSecret: (process.env.APPS_SCRIPT_SECRET || '').trim(),
  spreadsheetId: (process.env.GOOGLE_SPREADSHEET_ID || '').trim(),
  driveFolderId: (process.env.GOOGLE_DRIVE_FOLDER_ID || '').trim(),
};

const ALLOWED_SCRIPT_HOSTS = new Set(['script.google.com', 'script.googleusercontent.com']);

export function validateAppsScriptUrl(rawUrl: string): { valid: boolean; reason?: string; normalized?: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { valid: false, reason: 'URL Web App không được để trống.' };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { valid: false, reason: 'Apps Script Web App URL bắt buộc phải dùng giao thức HTTPS.' };
    }
    if (!ALLOWED_SCRIPT_HOSTS.has(parsed.hostname.toLowerCase())) {
      return { valid: false, reason: 'URL chỉ được phép trỏ tới domain chính thức script.google.com.' };
    }
    if (!parsed.pathname.includes('/macros/s/') || !parsed.pathname.endsWith('/exec')) {
      return { valid: false, reason: 'URL Web App Google Apps Script phải có dạng .../macros/s/.../exec.' };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, reason: 'Định dạng URL không hợp lệ.' };
  }
}

export function getRuntimeConfigPublic() {
  return {
    appsScriptUrl: runtimeConfig.appsScriptUrl,
    hasAppsScriptUrl: Boolean(runtimeConfig.appsScriptUrl),
    hasAppsScriptSecret: Boolean(runtimeConfig.appsScriptSecret),
    spreadsheetId: runtimeConfig.spreadsheetId,
    driveFolderId: runtimeConfig.driveFolderId,
  };
}

export function isAppsScriptConfigured(): boolean {
  return Boolean(runtimeConfig.appsScriptUrl && runtimeConfig.appsScriptSecret);
}

export function updateRuntimeConfig(partial: {
  appsScriptUrl?: string;
  appsScriptSecret?: string;
  spreadsheetId?: string;
  driveFolderId?: string;
}) {
  if (partial.appsScriptUrl !== undefined && partial.appsScriptUrl.trim() !== '') {
    const check = validateAppsScriptUrl(partial.appsScriptUrl);
    if (!check.valid) {
      throw new Error(check.reason || 'URL Apps Script không hợp lệ.');
    }
    runtimeConfig.appsScriptUrl = check.normalized!;
  }
  if (partial.appsScriptSecret !== undefined && partial.appsScriptSecret.trim() !== '') {
    runtimeConfig.appsScriptSecret = partial.appsScriptSecret.trim();
  }
  if (partial.spreadsheetId !== undefined) {
    runtimeConfig.spreadsheetId = partial.spreadsheetId.trim();
  }
  if (partial.driveFolderId !== undefined) {
    runtimeConfig.driveFolderId = partial.driveFolderId.trim();
  }
}

export interface ActorInfo {
  email: string;
  name: string;
}

// In-memory idempotency cache for critical mutations (e.g., issueNumber, saveDocument)
const idempotencyCache = new Map<string, { expiresAt: number; resultPromise: Promise<any> }>();

function cleanupIdempotencyCache() {
  const now = Date.now();
  for (const [k, v] of idempotencyCache.entries()) {
    if (v.expiresAt < now) {
      idempotencyCache.delete(k);
    }
  }
}

export async function callAppsScript<T = any>(
  action: string,
  data: Record<string, any> = {},
  actor: ActorInfo = { email: 'system@local', name: 'Hệ thống' },
  idempotencyKey?: string
): Promise<T> {
  if (!runtimeConfig.appsScriptUrl || !runtimeConfig.appsScriptSecret) {
    throw new Error('Chưa cấu hình APPS_SCRIPT_URL hoặc APPS_SCRIPT_SECRET trên backend.');
  }

  const urlCheck = validateAppsScriptUrl(runtimeConfig.appsScriptUrl);
  if (!urlCheck.valid) {
    throw new Error(urlCheck.reason || 'APPS_SCRIPT_URL không hợp lệ.');
  }

  if (idempotencyKey) {
    cleanupIdempotencyCache();
    const cacheKey = `${actor.email}:${action}:${idempotencyKey}`;
    const cached = idempotencyCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.resultPromise as Promise<T>;
    }

    const promise = executeAppsScriptPost<T>(urlCheck.normalized!, action, data, actor);
    idempotencyCache.set(cacheKey, {
      expiresAt: Date.now() + 60_000,
      resultPromise: promise,
    });
    try {
      return await promise;
    } catch (err) {
      // Do not cache failed attempts so user can retry safely
      idempotencyCache.delete(cacheKey);
      throw err;
    }
  }

  return executeAppsScriptPost<T>(urlCheck.normalized!, action, data, actor);
}

async function executeAppsScriptPost<T>(
  url: string,
  action: string,
  data: Record<string, any>,
  actor: ActorInfo
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30_000);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      redirect: 'follow',
      signal: controller.signal,
      body: JSON.stringify({
        secret: runtimeConfig.appsScriptSecret,
        action,
        data,
        actor,
      }),
    });

    const text = await response.text();
    let parsed: any;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error(
        `Google Apps Script trả về định dạng không phải JSON (HTTP ${response.status}). Hãy kiểm tra lại quyền triển khai "Anyone" của Web App.`
      );
    }

    if (!response.ok || !parsed || parsed.ok === false) {
      throw new Error(parsed?.error || `Lỗi Google Apps Script (HTTP ${response.status}).`);
    }

    return parsed as T;
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error('Kết nối tới Google Apps Script bị quá thời gian (timeout 30s). Vui lòng thử lại.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}
