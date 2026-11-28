import * as XLSX from 'xlsx';
import type { ImportPreviewResult, ImportRowPreview, VanBanRecord } from '../src/types.ts';
import { formatVnDateOnly } from './dateFormat.ts';

export function buildExcelRegisterBuffer(options: {
  coQuanChuQuan: string;
  tenTruong: string;
  bookTitle: string;
  year: number;
  includeNotes: boolean;
  documents: VanBanRecord[];
}): Buffer {
  const wb = XLSX.utils.book_new();

  const headerRows: any[][] = [
    [options.coQuanChuQuan.toUpperCase()],
    [options.tenTruong.toUpperCase()],
    [`${options.bookTitle.toUpperCase()} NĂM ${options.year}`],
    [],
    [
      'STT',
      'Số VB',
      'Ký hiệu VB',
      'Ngày/ tháng VB',
      'Tên loại và trích yếu nội dung văn bản',
      'Người ký',
      'Nơi nhận văn bản',
      'Đơn vị hoặc người nhận bản lưu',
      'Số lượng bản',
      'Ngày chuyển',
      ...(options.includeNotes ? ['Ghi chú'] : []),
    ],
  ];

  const dataRows = options.documents.map((doc, idx) => [
    idx + 1,
    doc.soVb,
    doc.kyHieuVb,
    formatVnDateOnly(doc.ngayVb),
    doc.tenLoaiTrichYeu,
    doc.nguoiKy,
    doc.noiNhan,
    doc.donViNguoiNhanBanLuu,
    doc.soLuongBan,
    formatVnDateOnly(doc.ngayChuyen),
    ...(options.includeNotes ? [doc.ghiChu] : []),
  ]);

  const ws = XLSX.utils.aoa_to_sheet([...headerRows, ...dataRows]);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 10 },
    { wch: 20 },
    { wch: 14 },
    { wch: 48 },
    { wch: 20 },
    { wch: 24 },
    { wch: 22 },
    { wch: 12 },
    { wch: 14 },
    ...(options.includeNotes ? [{ wch: 20 }] : []),
  ];

  XLSX.utils.book_append_sheet(wb, ws, `So_VB_${options.year}`.slice(0, 31));
  return Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
}

function normalizeHeaderText(val: unknown): string {
  return String(val || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function mapSheetToBookCode(sheetName: string): { loaiSo: string; defaultYear: number } {
  const norm = normalizeHeaderText(sheetName);
  const yearMatch = sheetName.match(/20\d{2}/);
  const defaultYear = yearMatch ? parseInt(yearMatch[0], 10) : new Date().getFullYear();

  if (norm.includes('kiem tra noi bo') || norm.includes('ktnb')) {
    return { loaiSo: 'VB_KTNB', defaultYear };
  }
  if (norm.includes('dang bo')) {
    return { loaiSo: 'VB_DANG_BO', defaultYear };
  }
  if (norm.includes('chi bo 1') || norm.includes('chi bo')) {
    return { loaiSo: 'VB_CHI_BO_1', defaultYear };
  }
  return { loaiSo: 'VB_NHA_TRUONG', defaultYear };
}

function formatExcelCellDate(cellValue: unknown): string {
  if (cellValue === null || cellValue === undefined || cellValue === '') return '';
  if (typeof cellValue === 'number' && cellValue > 20000 && cellValue < 80000) {
    const parsed = XLSX.SSF.parse_date_code(cellValue);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${String(parsed.d).padStart(2, '0')}/${String(parsed.m).padStart(2, '0')}/${parsed.y}`;
    }
  }
  if (cellValue instanceof Date && !isNaN(cellValue.getTime())) {
    return `${String(cellValue.getDate()).padStart(2, '0')}/${String(cellValue.getMonth() + 1).padStart(2, '0')}/${cellValue.getFullYear()}`;
  }
  return String(cellValue).trim();
}

function extractYearFromDateText(text: string, fallbackYear: number): number {
  const m = text.match(/(20\d{2})/);
  return m ? parseInt(m[1], 10) : fallbackYear;
}

export function parseUploadedExcelBuffer(
  buffer: Buffer,
  fileName: string,
  existingDocs: VanBanRecord[],
  overrideYear?: number
): ImportPreviewResult {
  const wb = XLSX.read(buffer, { type: 'buffer', cellDates: true });

  const existingKeys = new Set(
    existingDocs.map(
      (d) => `${d.loaiSo}|${d.namBanHanh}|${String(d.soVb).replace(/^0+/, '').padStart(2, '0')}`
    )
  );
  const seenInUpload = new Set<string>();

  const rows: ImportRowPreview[] = [];

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    if (!ws || !ws['!ref']) continue;

    // Restrict range to actual non-empty area, never loop infinitely over 1000+ blank formatted rows
    const range = XLSX.utils.decode_range(ws['!ref']);
    const maxRow = Math.min(range.e.r, 5000);
    const maxCol = Math.min(range.e.c, 25);

    const matrix: any[][] = [];
    for (let r = range.s.r; r <= maxRow; r++) {
      const rowArr: any[] = [];
      let hasAnyValue = false;
      for (let c = range.s.c; c <= maxCol; c++) {
        const cell = ws[XLSX.utils.encode_cell({ r, c })];
        const val = cell ? (cell.w !== undefined && typeof cell.v === 'number' && !cell.t?.includes('d') ? cell.w : cell.v) : '';
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          hasAnyValue = true;
        }
        rowArr.push(val ?? '');
      }
      if (hasAnyValue) {
        matrix.push({ rIndex: r + 1, cells: rowArr } as any);
      }
    }

    if (matrix.length === 0) continue;

    // Find header row containing STT / So VB / Trich yeu
    let headerIdx = -1;
    const colMap: Record<string, number> = {};
    for (let i = 0; i < Math.min(matrix.length, 20); i++) {
      const cells = (matrix[i] as any).cells as any[];
      const norms = cells.map(normalizeHeaderText);
      const hasSoVb = norms.some((h) => h === 'so vb' || h.includes('so van ban'));
      const hasTrichYeu = norms.some((h) => h.includes('trich yeu') || h.includes('ten loai'));
      if (hasSoVb || hasTrichYeu) {
        headerIdx = i;
        norms.forEach((h, idx) => {
          if (h === 'stt') colMap.stt = idx;
          else if (h === 'so vb' || h.includes('so van ban')) colMap.soVb = idx;
          else if (h.includes('ky hieu')) colMap.kyHieuVb = idx;
          else if (h.includes('ngay') && h.includes('vb')) colMap.ngayVb = idx;
          else if (h.includes('trich yeu') || h.includes('ten loai')) colMap.tenLoaiTrichYeu = idx;
          else if (h.includes('nguoi ky')) colMap.nguoiKy = idx;
          else if (h.includes('noi nhan')) colMap.noiNhan = idx;
          else if (h.includes('don vi') || h.includes('ban luu')) colMap.donViLuu = idx;
          else if (h.includes('so luong')) colMap.soLuongBan = idx;
          else if (h.includes('ngay chuyen')) colMap.ngayChuyen = idx;
          else if (h.includes('ghi chu')) colMap.ghiChu = idx;
        });
        break;
      }
    }

    if (headerIdx === -1) continue;

    const { loaiSo, defaultYear } = mapSheetToBookCode(sheetName);
    const targetYear = overrideYear || defaultYear;

    for (let i = headerIdx + 1; i < matrix.length; i++) {
      const entry = matrix[i] as any;
      const cells = entry.cells as any[];
      const getVal = (key: string, fallbackIdx: number) =>
        String(cells[colMap[key] !== undefined ? colMap[key] : fallbackIdx] ?? '').trim();

      const rawSoVb = getVal('soVb', 1);
      const rawTen = getVal('tenLoaiTrichYeu', 4);
      const rawKyHieu = getVal('kyHieuVb', 2);
      const rawNgayVb = formatExcelCellDate(cells[colMap.ngayVb !== undefined ? colMap.ngayVb : 3]);

      // Skip blank/formatting rows or repeated subheader rows
      if (!rawSoVb && !rawTen) continue;
      if (normalizeHeaderText(rawSoVb) === 'so vb' || normalizeHeaderText(rawTen).includes('ten loai va trich yeu')) {
        continue;
      }

      const numDigits = rawSoVb.replace(/\D/g, '');
      const soVbFmt = numDigits ? numDigits.padStart(2, '0') : rawSoVb;
      const namBanHanh = extractYearFromDateText(rawNgayVb, targetYear);

      let status: 'VALID' | 'DUPLICATE' | 'ERROR' = 'VALID';
      let reason = '';

      if (!soVbFmt || !rawTen) {
        status = 'ERROR';
        reason = !soVbFmt ? 'Thiếu Số VB' : 'Thiếu Tên loại và trích yếu';
      } else {
        const dupKey = `${loaiSo}|${namBanHanh}|${soVbFmt.replace(/^0+/, '').padStart(2, '0')}`;
        if (existingKeys.has(dupKey)) {
          status = 'DUPLICATE';
          reason = `Đã tồn tại số ${soVbFmt} trong ${loaiSo} năm ${namBanHanh}`;
        } else if (seenInUpload.has(dupKey)) {
          status = 'DUPLICATE';
          reason = `Trùng lặp ngay trong file Excel (${soVbFmt})`;
        } else {
          seenInUpload.add(dupKey);
        }
      }

      rows.push({
        rowIndex: entry.rIndex,
        sheetName,
        loaiSo,
        namBanHanh,
        stt: getVal('stt', 0),
        soVb: soVbFmt,
        kyHieuVb: rawKyHieu,
        ngayVb: rawNgayVb,
        tenLoaiTrichYeu: rawTen,
        nguoiKy: getVal('nguoiKy', 5),
        noiNhan: getVal('noiNhan', 6),
        donViNguoiNhanBanLuu: getVal('donViLuu', 7),
        soLuongBan: getVal('soLuongBan', 8),
        ngayChuyen: formatExcelCellDate(cells[colMap.ngayChuyen !== undefined ? colMap.ngayChuyen : 9]),
        ghiChu: getVal('ghiChu', 10),
        status,
        reason,
      });
    }
  }

  return {
    fileName,
    totalRows: rows.length,
    validRows: rows.filter((r) => r.status === 'VALID').length,
    duplicateRows: rows.filter((r) => r.status === 'DUPLICATE').length,
    errorRows: rows.filter((r) => r.status === 'ERROR').length,
    rows,
  };
}
