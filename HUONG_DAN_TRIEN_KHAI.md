# HƯỚNG DẪN CẤU HÌNH, TRIỂN KHAI & KIỂM THỬ
## SỔ THEO DÕI BAN HÀNH VĂN BẢN — TRƯỜNG TH&THCS BA VÌ

---

## 1. Cấu trúc mã nguồn chính

| Thành phần | Đường dẫn | Vai trò |
|---|---|---|
| Frontend React + TypeScript | `src/App.tsx`, `src/components/*` | Giao diện 10 phân hệ hành chính, responsive, in sổ A4 ngang |
| Xác thực Firebase (Client) | `src/lib/firebase.ts` | Đăng nhập Google (`signInWithPopup`), cung cấp ID token |
| Backend Node.js (Express + Vite) | `server.ts` | API gateway toàn bộ nghiệp vụ, xác thực, kiểm tra quyền |
| Module xác thực Backend | `server/auth.ts` | Xác minh Firebase ID Token (`verifyIdToken`) & RBAC từ `NGUOI_DUNG` |
| Module kết nối Apps Script | `server/appsScriptClient.ts` | Gọi Web App Apps Script với `APPS_SCRIPT_SECRET`, chống SSRF & chống gửi lặp |
| Module xuất PDF A4 ngang | `server/pdfGenerator.ts` | Tạo PDF Unicode (`Noto Serif`) lặp tiêu đề bảng 11 cột, đánh số trang |
| Module nhập/xuất Excel | `server/excelService.ts` | Đọc file Excel cũ (bỏ qua dòng trống), xuất file `.xlsx` theo mẫu chuẩn |
| Google Apps Script | `apps-script/Code.gs` | Tạo cây thư mục Drive, CSDL Google Sheets 7 sheet, `LockService` cấp số, sao lưu |

---

## 2. Biến môi trường cần cấu hình trên Server (AI Studio Secrets / `.env`)

**Tuyệt đối không đặt các biến bí mật với tiền tố `VITE_` hoặc đưa xuống trình duyệt.**

| Biến môi trường | Bắt buộc | Mô tả |
|---|---|---|
| `APPS_SCRIPT_URL` | Có | URL Web App sau khi triển khai `apps-script/Code.gs` (`https://script.google.com/macros/s/.../exec`) |
| `APPS_SCRIPT_SECRET` | Có | Chuỗi bí mật khớp với `APPS_SCRIPT_SECRET` trong Script Properties của Apps Script |
| `BOOTSTRAP_ADMIN_EMAIL` | Khuyến nghị | Email Google quản trị viên đầu tiên (mặc định `danghai87ht@gmail.com`) |
| `GOOGLE_SPREADSHEET_ID` | Tùy chọn | ID file `CSDL_SO_THEO_DOI_CONG_VAN_BA_VI` (tự động tạo nếu để trống) |
| `GOOGLE_DRIVE_FOLDER_ID` | Tùy chọn | ID thư mục `SO THEO DOI CONG VAN - TH&THCS BA VI` (tự động tạo nếu để trống) |

---

## 3. Hướng dẫn triển khai Google Apps Script (`apps-script/Code.gs`)

1. Truy cập **https://script.google.com** bằng tài khoản Google quản trị của nhà trường → Nhấn **Dự án mới**.
2. Mở file `apps-script/Code.gs` trong dự án này (hoặc nhấn **Sao chép mã Code.gs** ngay trong mục **Cài đặt** của ứng dụng web) → Dán toàn bộ vào trình soạn thảo `Code.gs` và nhấn Lưu.
3. Vào **Project Settings (biểu tượng bánh răng)** → **Script Properties (Thuộc tính tập lệnh)** → **Add script property**:
   - Property: `APPS_SCRIPT_SECRET`
   - Value: Chuỗi bí mật mạnh (ví dụ 32 ký tự ngẫu nhiên).
4. Nhấn **Deploy (Triển khai)** → **New deployment (Tùy chọn triển khai mới)** → Chọn loại **Web app (Ứng dụng web)**:
   - Description: `API So theo doi van ban TH&THCS Ba Vi`
   - Execute as: **Me (Tôi)**
   - Who has access: **Anyone (Bất kỳ ai)** *(bảo vệ bằng `APPS_SCRIPT_SECRET` và chỉ backend Node.js được phép gọi)*.
5. Nhấn **Deploy**, cấp quyền truy cập Google Drive và Google Sheets cho tài khoản của bạn.
6. Sao chép **Web app URL** (`/exec`) → Cấu hình `APPS_SCRIPT_URL` và `APPS_SCRIPT_SECRET` trong AI Studio Secrets (hoặc nhập trực tiếp ở trang **Cài đặt** khi đăng nhập bằng email Admin).
7. Nhấn **Khởi tạo Drive & Sheets** trong trang **Cài đặt** để tự động tạo:
   - Thư mục gốc: `SO THEO DOI CONG VAN - TH&THCS BA VI`
   - 5 thư mục con: `DATABASE`, `PDF_SO_THEO_DOI`, `EXCEL_XUAT_DU_LIEU`, `SAO_LUU`, `FILE_DINH_KEM`
   - 01 file Google Sheets duy nhất trong `DATABASE`: `CSDL_SO_THEO_DOI_CONG_VAN_BA_VI` với đủ 7 sheet (`VAN_BAN`, `CAP_SO`, `DANH_MUC`, `NGUOI_DUNG`, `NHAT_KY`, `CAU_HINH`, `SAO_LUU`).

---

## 4. Hướng dẫn kích hoạt sao lưu tự động định kỳ

1. Trong dự án Google Apps Script, chọn mục **Triggers (Trình kích hoạt)** ở thanh bên trái.
2. Nhấn **+ Add Trigger**.
3. Chọn hàm: `autoBackupTrigger`.
4. Chọn nguồn sự kiện: `Time-driven` → Chọn **Day timer** (hằng ngày) hoặc **Week timer** (hằng tuần).

---

## 5. Quyền cần cấp và kiểm tra trước khi vận hành

1. **Firebase Authentication**:
   - Đã bật **Google** trong *Authentication → Sign-in method*.
   - Đã thêm tên miền triển khai (Cloud Run / AI Studio preview URL) vào *Authorized domains*.
2. **Google Apps Script (`apps-script/Code.gs`)**:
   - Khi nhấn **Deploy → Web app**, cấp đủ 2 quyền cho tài khoản Google quản trị:
     - **Google Sheets** (`SpreadsheetApp`): đọc/ghi toàn bộ 7 sheet trong `CSDL_SO_THEO_DOI_CONG_VAN_BA_VI`.
     - **Google Drive** (`DriveApp`): tạo/đọc thư mục `SO THEO DOI CONG VAN - TH&THCS BA VI`, xuất PDF/Backup.
   - Thiết lập **Execute as: Me (Tôi)** và **Who has access: Anyone (Bất kỳ ai)** để backend Node.js gọi được qua HTTPS với `APPS_SCRIPT_SECRET`.
3. **Trang CÀI ĐẶT HỆ THỐNG (chỉ ADMIN)**:
   - Sau khi lưu `APPS_SCRIPT_URL` và `APPS_SCRIPT_SECRET`, nhấn **KIỂM TRA KẾT NỐI** để backend thực hiện kiểm tra thật Firebase, Apps Script, Google Sheets, Google Drive, `LockService` cấp số và module PDF.

---

## 6. Bảng kiểm thử xác minh hệ thống

| STT | Chức năng | Dữ liệu / Kịch bản kiểm thử | Kết quả mong đợi | Kết quả thực tế | Trạng thái |
|---|---|---|---|---|---|
| 1 | API chưa đăng nhập | `GET /api/documents`, `POST /api/numbering/issue`, `POST /api/system/diagnose` không có token | Trả về `401 Unauthorized` | Trả về HTTP 401 với thông báo thiếu Bearer ID token | **PASS** |
| 2 | Chống SSRF cấu hình URL | Nhập `http://...` hoặc `https://127.0.0.1/...` vào `APPS_SCRIPT_URL` | Từ chối URL không hợp lệ | `validateAppsScriptUrl` trả `valid: false`, chỉ cho phép `https://script.google.com/.../exec` | **PASS** |
| 3 | Xuất PDF A4 ngang & Ngày/tháng VB | Tạo PDF mẫu với dữ liệu ISO/Date/VN date | Chỉ hiển thị `DD/MM/YYYY` (không kèm giờ), sinh PDF Unicode chuẩn | Sinh file PDF hợp lệ, `Ngày/ tháng VB`, `Ngày chuyển`, `Ngày in` chỉ hiển thị ngày/tháng/năm | **PASS** |
| 4 | Nhập Excel cũ & lọc dòng trống | File Excel có 3 dòng dữ liệu + 1.000 dòng trống | Bỏ qua 1.000 dòng trống, tách Hợp lệ / Trùng / Lỗi | `total: 3, valid: 1, dup: 1, err: 1` | **PASS** |
| 5 | Xuất file Excel mẫu sổ | Xuất dữ liệu mẫu `TRƯỜNG TH&THCS BA VÌ` | Sinh buffer `.xlsx` chuẩn 11 cột | Sinh file `.xlsx` hợp lệ | **PASS** |
| 6 | Thống nhất tên đơn vị | Quét toàn bộ mã nguồn tìm tên cũ | 0 lần xuất hiện tên cũ | Kết quả quét sạch tên cũ | **PASS** |
| 7 | Biên dịch TypeScript & ESLint | Chạy `tsc --noEmit`, `vite build`, `npm run lint` | Không lỗi kiểu dữ liệu hay cú pháp | Tất cả kiểm tra đều đạt | **PASS** |
| 8–22 | Kiểm thử tương tác E2E trên Google Sheets thật | Yêu cầu cấu hình `APPS_SCRIPT_URL` & `APPS_SCRIPT_SECRET` thực tế | Nút **KIỂM TRA KẾT NỐI** xác nhận thành công toàn bộ 6 thành phần | Chờ cấu hình URL/Secret thực tế (không báo kết nối ảo khi chưa kiểm tra) | **CHỜ CẤU HÌNH THẬT** |

