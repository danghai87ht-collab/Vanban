import { getIdToken } from './firebase';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T = any>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getIdToken();
  if (!token) {
    throw new ApiError('Chưa đăng nhập tài khoản Google.', 401);
  }

  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(url, { ...options, headers });
  } catch {
    throw new ApiError('Mất kết nối tới máy chủ ứng dụng. Vui lòng kiểm tra mạng.', 0);
  }

  const text = await response.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new ApiError(`Máy chủ trả về lỗi không xác định (HTTP ${response.status}).`, response.status);
  }

  if (!response.ok || (data && data.ok === false)) {
    throw new ApiError(data?.error || `Lỗi máy chủ (HTTP ${response.status}).`, response.status);
  }

  return data as T;
}

export async function apiDownloadBlob(
  url: string,
  body: Record<string, any>,
  defaultFileName: string
): Promise<void> {
  const token = await getIdToken();
  if (!token) {
    throw new ApiError('Chưa đăng nhập tài khoản Google.', 401);
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errText = await response.text();
    let msg = `Tải file thất bại (HTTP ${response.status}).`;
    try {
      const parsed = JSON.parse(errText);
      if (parsed?.error) msg = parsed.error;
    } catch {}
    throw new ApiError(msg, response.status);
  }

  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/);
  const fileName = match ? match[1] : defaultFileName;

  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}
