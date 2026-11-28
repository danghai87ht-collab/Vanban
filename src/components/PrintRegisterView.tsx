import React, { useEffect, useMemo, useState } from 'react';
import { Printer, Download, FileSpreadsheet, CloudUpload, ExternalLink } from 'lucide-react';
import { apiDownloadBlob, apiFetch } from '../lib/api';
import { formatVnDateOnly } from '../lib/dateFormat';
import type { DanhMucItem, SystemConfig, UserRole, VanBanRecord } from '../types';

interface PrintRegisterViewProps {
  catalogs: DanhMucItem[];
  defaultYear: number;
  userRole: UserRole;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

function getBookPrintHeading(bookName: string): string {
  const lower = bookName.toLowerCase();
  if (lower.includes('nhà trường')) return 'SỔ THEO DÕI BAN HÀNH VĂN BẢN TRƯỜNG';
  if (lower.includes('kiểm tra nội bộ')) return 'SỔ THEO DÕI BAN HÀNH VĂN BẢN KIỂM TRA NỘI BỘ';
  if (lower.includes('đảng bộ')) return 'SỔ THEO DÕI BAN HÀNH VĂN BẢN ĐẢNG BỘ TRƯỜNG';
  if (lower.includes('chi bộ')) return 'SỔ THEO DÕI BAN HÀNH VĂN BẢN CHI BỘ 1';
  return `SỔ THEO DÕI ${bookName.toUpperCase()}`;
}

export const PrintRegisterView: React.FC<PrintRegisterViewProps> = ({
  catalogs,
  defaultYear,
  userRole,
  onNotify,
}) => {
  const [year, setYear] = useState<number>(defaultYear);
  const [loaiSo, setLoaiSo] = useState<string>('');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [includeNotes, setIncludeNotes] = useState<boolean>(true);
  const [docs, setDocs] = useState<VanBanRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploadingDrive, setUploadingDrive] = useState(false);
  const [drivePdfUrl, setDrivePdfUrl] = useState<string | null>(null);
  const [schoolInfo, setSchoolInfo] = useState<{
    coQuanChuQuan: string;
    tenTruong: string;
    nguoiLapSo: string;
    thuTruongDonVi: string;
  }>({
    coQuanChuQuan: 'UBND XÃ BA VÌ',
    tenTruong: 'TRƯỜNG TH&THCS BA VÌ',
    nguoiLapSo: 'Văn thư Trường TH&THCS Ba Vì',
    thuTruongDonVi: 'Nguyễn Đức Bình',
  });

  const bookOptions = useMemo(() => catalogs.filter((c) => c.nhom === 'LOAI_SO'), [catalogs]);

  useEffect(() => {
    if (!loaiSo && bookOptions.length > 0) {
      setLoaiSo(bookOptions[0].ma);
    }
  }, [bookOptions, loaiSo]);

  useEffect(() => {
    const nls = catalogs.find((c) => c.nhom === 'NGUOI_LAP_SO' && c.trangThai === 'HOAT_DONG')?.ten;
    const tt = catalogs.find((c) => c.nhom === 'THU_TRUONG_DON_VI' && c.trangThai === 'HOAT_DONG')?.ten;
    if (nls || tt) {
      setSchoolInfo((prev) => ({
        ...prev,
        nguoiLapSo: nls || prev.nguoiLapSo,
        thuTruongDonVi: tt || prev.thuTruongDonVi,
      }));
    }
    if (userRole === 'ADMIN') {
      apiFetch<{ ok: boolean; config: SystemConfig }>('/api/config')
        .then((res) => {
          if (res.config) {
            setSchoolInfo({
              coQuanChuQuan: res.config.coQuanChuQuan || 'UBND XÃ BA VÌ',
              tenTruong: res.config.tenTruong || 'TRƯỜNG TH&THCS BA VÌ',
              nguoiLapSo: res.config.nguoiLapSo || nls || 'Văn thư Trường TH&THCS Ba Vì',
              thuTruongDonVi: res.config.thuTruongDonVi || tt || 'Nguyễn Đức Bình',
            });
          }
        })
        .catch(() => {});
    }
  }, [catalogs, userRole]);

  const loadDocs = async () => {
    if (!loaiSo) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        year: String(year),
        loaiSo,
        page: '1',
        pageSize: '500',
        sort: 'official',
      });
      const res = await apiFetch<{ ok: boolean; items: VanBanRecord[] }>(`/api/documents?${params.toString()}`);
      setDocs(res.items || []);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được dữ liệu sổ in.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocs();
    setDrivePdfUrl(null);
  }, [year, loaiSo]);

  const filteredDocs = useMemo(() => {
    const parseTs = (s: string) => {
      const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getTime();
      const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])).getTime();
      return 0;
    };
    let list = [...docs];
    if (fromDate) {
      const ts = parseTs(fromDate);
      if (ts) list = list.filter((d) => parseTs(d.ngayVb) >= ts);
    }
    if (toDate) {
      const ts = parseTs(toDate);
      if (ts) list = list.filter((d) => parseTs(d.ngayVb) <= ts);
    }
    return list;
  }, [docs, fromDate, toDate]);

  const bookName = bookOptions.find((b) => b.ma === loaiSo)?.ten || 'Sổ văn bản nhà trường';
  const printHeading = getBookPrintHeading(bookName);

  const handlePrintDirect = () => {
    apiFetch('/api/print/log', {
      method: 'POST',
      body: JSON.stringify({ year, loaiSo }),
    }).catch(() => {});
    window.print();
  };

  const handleDownloadPdf = async () => {
    try {
      await apiDownloadBlob(
        '/api/export/pdf',
        { year, loaiSo, bookTitle: printHeading, fromDate, toDate, includeNotes, saveToDrive: false },
        `SO_THEO_DOI_${loaiSo}_NAM_${year}.pdf`
      );
      onNotify('success', 'Đã xuất file PDF khổ A4 ngang thành công.');
    } catch (err: any) {
      onNotify('error', err?.message || 'Xuất PDF thất bại.');
    }
  };

  const handleDownloadExcel = async () => {
    try {
      await apiDownloadBlob(
        '/api/export/excel',
        { year, loaiSo, bookTitle: printHeading, includeNotes, saveToDrive: false },
        `SO_THEO_DOI_${loaiSo}_NAM_${year}.xlsx`
      );
      onNotify('success', 'Đã xuất file Excel thành công.');
    } catch (err: any) {
      onNotify('error', err?.message || 'Xuất Excel thất bại.');
    }
  };

  const handleSavePdfToDrive = async () => {
    setUploadingDrive(true);
    try {
      const res = await apiFetch<{ ok: boolean; webViewLink: string; fileName: string }>('/api/export/pdf', {
        method: 'POST',
        body: JSON.stringify({
          year,
          loaiSo,
          bookTitle: printHeading,
          fromDate,
          toDate,
          includeNotes,
          saveToDrive: true,
        }),
      });
      setDrivePdfUrl(res.webViewLink);
      onNotify('success', `Đã lưu file ${res.fileName} vào thư mục PDF_SO_THEO_DOI trên Google Drive.`);
    } catch (err: any) {
      onNotify('error', err?.message || 'Lưu PDF vào Google Drive thất bại.');
    } finally {
      setUploadingDrive(false);
    }
  };

  const now = new Date();
  const currentYear = now.getFullYear();
  const yearOptions = Array.from(new Set([currentYear - 1, currentYear, currentYear + 1, defaultYear])).sort((a, b) => b - a);

  return (
    <div className="space-y-6">
      <div className="no-print space-y-5">
        <div className="border-b border-slate-200 pb-4">
          <h2 className="font-display text-2xl font-bold text-slate-900">In và đóng sổ theo năm</h2>
          <p className="mt-1 text-sm text-slate-600">
            Xem trước sổ khổ A4 ngang chuẩn hành chính 11 cột, lặp lại tiêu đề mỗi trang khi in và lưu PDF lên Google Drive.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="block text-xs font-medium text-slate-700">Năm ban hành</label>
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    Năm {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Loại sổ</label>
              <select
                value={loaiSo}
                onChange={(e) => setLoaiSo(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {bookOptions.map((b) => (
                  <option key={b.id} value={b.ma}>
                    {b.ten}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Từ ngày (tùy chọn)</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="font-mono-tabular mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Đến ngày (tùy chọn)</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="font-mono-tabular mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={includeNotes}
                onChange={(e) => setIncludeNotes(e.target.checked)}
              />
              <span>In cột Ghi chú</span>
            </label>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handlePrintDirect}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
              >
                <Printer className="h-4 w-4" />
                <span>In trực tiếp</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-2 rounded-lg border border-blue-700 bg-white px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50"
              >
                <Download className="h-4 w-4" />
                <span>Lưu PDF</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadExcel}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                <span>Xuất Excel</span>
              </button>

              {userRole !== 'NGUOI_DUNG' && (
                <button
                  type="button"
                  onClick={handleSavePdfToDrive}
                  disabled={uploadingDrive}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  <CloudUpload className="h-4 w-4" />
                  <span>{uploadingDrive ? 'Đang lưu Drive...' : 'Lưu PDF vào Google Drive'}</span>
                </button>
              )}
            </div>
          </div>

          {drivePdfUrl && (
            <div className="mt-3 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900">
              <span>Đã lưu thành công bản PDF vào thư mục PDF_SO_THEO_DOI trên Google Drive.</span>
              <a
                href={drivePdfUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-emerald-800 underline"
              >
                <span>Mở trên Drive</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>
      </div>

      {/* BẢN XEM TRƯỚC & IN CHÍNH THỨC (A4 NGANG) */}
      <div
        className="print-only-container mx-auto rounded-xl border border-slate-300 bg-white p-6 shadow-sm"
        style={{ fontFamily: '"Times New Roman", "Noto Serif", Georgia, serif' }}
      >
        <div className="flex items-start justify-between">
          <div className="w-64 text-center">
            <p className="text-xs uppercase">{schoolInfo.coQuanChuQuan}</p>
            <p className="text-sm font-bold uppercase">{schoolInfo.tenTruong}</p>
            <div className="mx-auto mt-1 h-px w-28 bg-slate-900" />
          </div>
          <div className="no-print text-right text-xs text-slate-500">
            Khổ giấy: A4 Ngang · {filteredDocs.length} văn bản
          </div>
        </div>

        <div className="mt-4 text-center">
          <h1 className="text-base font-bold uppercase tracking-wide text-slate-950">{printHeading}</h1>
          <p className="mt-0.5 text-sm font-bold text-slate-950">NĂM {year}</p>
          {(fromDate || toDate) && (
            <p className="mt-0.5 text-xs italic text-slate-700">
              (Từ ngày {fromDate ? formatVnDateOnly(fromDate) : '...'} đến ngày {toDate ? formatVnDateOnly(toDate) : '...'})
            </p>
          )}
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="print-table w-full border-collapse border border-slate-900 text-[11px] text-slate-950">
            <thead>
              <tr className="bg-amber-300/80 text-center font-bold">
                <th className="w-9 border border-slate-900 px-1 py-2">STT</th>
                <th className="w-12 border border-slate-900 px-1 py-2">Số VB</th>
                <th className="w-28 border border-slate-900 px-1.5 py-2">Ký hiệu VB</th>
                <th className="w-20 border border-slate-900 px-1 py-2">Ngày/ tháng VB</th>
                <th className="min-w-[260px] border border-slate-900 px-2 py-2">
                  Tên loại và trích yếu nội dung văn bản
                </th>
                <th className="w-28 border border-slate-900 px-1.5 py-2">Người ký</th>
                <th className="w-32 border border-slate-900 px-1.5 py-2">Nơi nhận văn bản</th>
                <th className="w-28 border border-slate-900 px-1.5 py-2">
                  Đơn vị hoặc người nhận bản lưu
                </th>
                <th className="w-14 border border-slate-900 px-1 py-2">Số lượng bản</th>
                <th className="w-20 border border-slate-900 px-1 py-2">Ngày chuyển</th>
                {includeNotes && <th className="w-24 border border-slate-900 px-1.5 py-2">Ghi chú</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={includeNotes ? 11 : 10} className="border border-slate-900 py-8 text-center italic">
                    Đang tải dữ liệu sổ...
                  </td>
                </tr>
              ) : filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={includeNotes ? 11 : 10} className="border border-slate-900 py-8 text-center italic">
                    Chưa có văn bản nào trong kỳ đã chọn.
                  </td>
                </tr>
              ) : (
                filteredDocs.map((doc, idx) => (
                  <tr key={doc.id} className={idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'}>
                    <td className="border border-slate-900 px-1 py-1.5 text-center tabular-nums">{idx + 1}</td>
                    <td className="border border-slate-900 px-1 py-1.5 text-center font-semibold tabular-nums">
                      {doc.soVb}
                    </td>
                    <td className="border border-slate-900 px-1.5 py-1.5">{doc.kyHieuVb}</td>
                    <td className="border border-slate-900 px-1 py-1.5 text-center tabular-nums">
                      {formatVnDateOnly(doc.ngayVb)}
                    </td>
                    <td className="border border-slate-900 px-2 py-1.5">{doc.tenLoaiTrichYeu}</td>
                    <td className="border border-slate-900 px-1.5 py-1.5">{doc.nguoiKy}</td>
                    <td className="border border-slate-900 px-1.5 py-1.5">{doc.noiNhan}</td>
                    <td className="border border-slate-900 px-1.5 py-1.5">{doc.donViNguoiNhanBanLuu}</td>
                    <td className="border border-slate-900 px-1 py-1.5 text-center tabular-nums">
                      {doc.soLuongBan}
                    </td>
                    <td className="border border-slate-900 px-1 py-1.5 text-center tabular-nums">
                      {formatVnDateOnly(doc.ngayChuyen)}
                    </td>
                    {includeNotes && (
                      <td className="border border-slate-900 px-1.5 py-1.5">{doc.ghiChu}</td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="print-signature-block mt-8 grid grid-cols-2 gap-8 text-center text-xs text-slate-950">
          <div className="pt-5">
            <p className="font-bold uppercase">NGƯỜI LẬP SỔ</p>
            <p className="mt-0.5 italic">(Ký, ghi rõ họ tên)</p>
            <p className="mt-14 font-bold">{schoolInfo.nguoiLapSo}</p>
          </div>
          <div>
            <p className="italic">
              Ba Vì, ngày {String(now.getDate()).padStart(2, '0')} tháng{' '}
              {String(now.getMonth() + 1).padStart(2, '0')} năm {now.getFullYear()}
            </p>
            <p className="mt-1 font-bold uppercase">THỦ TRƯỞNG ĐƠN VỊ</p>
            <p className="mt-0.5 italic">(Ký tên, đóng dấu)</p>
            <p className="mt-14 font-bold">{schoolInfo.thuTruongDonVi}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
