import fs from 'fs';
import PDFDocument from 'pdfkit';
import type { VanBanRecord } from '../src/types.ts';
import { formatVnDateOnly } from './dateFormat.ts';

const FONT_REGULAR = '/usr/share/fonts/truetype/noto/NotoSerif-Regular.ttf';
const FONT_BOLD = '/usr/share/fonts/truetype/noto/NotoSerif-Bold.ttf';
const FONT_ITALIC = '/usr/share/fonts/truetype/noto/NotoSerif-Italic.ttf';

export interface PdfBookOptions {
  coQuanChuQuan: string;
  tenTruong: string;
  bookTitle: string;
  year: number;
  dateRangeLabel?: string;
  includeNotes: boolean;
  nguoiLapSo: string;
  thuTruongDonVi: string;
  documents: VanBanRecord[];
}

export async function generateRegisterPdfBuffer(options: PdfBookOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margins: { top: 28, bottom: 32, left: 26, right: 26 },
      bufferPages: true,
      info: {
        Title: `${options.bookTitle} - NĂM ${options.year}`,
        Author: options.tenTruong,
        Creator: 'Hệ thống Sổ theo dõi ban hành văn bản - Trường TH&THCS Ba Vì',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const hasNoto = fs.existsSync(FONT_REGULAR) && fs.existsSync(FONT_BOLD);
    if (hasNoto) {
      doc.registerFont('SerifRegular', FONT_REGULAR);
      doc.registerFont('SerifBold', FONT_BOLD);
      doc.registerFont('SerifItalic', fs.existsSync(FONT_ITALIC) ? FONT_ITALIC : FONT_REGULAR);
    }
    const fRegular = hasNoto ? 'SerifRegular' : 'Times-Roman';
    const fBold = hasNoto ? 'SerifBold' : 'Times-Bold';
    const fItalic = hasNoto ? 'SerifItalic' : 'Times-Italic';

    const pageWidth = doc.page.width; // ~841.89
    const pageHeight = doc.page.height; // ~595.28
    const left = doc.page.margins.left;
    const right = pageWidth - doc.page.margins.right;
    const contentWidth = right - left; // ~789.89
    const bottomLimit = pageHeight - doc.page.margins.bottom - 18;

    // 11 Columns strictly matching administrative layout; Tên loại & trích yếu is widest
    const baseColumns = [
      { key: 'stt', label: 'STT', width: 28, align: 'center' as const },
      { key: 'soVb', label: 'Số VB', width: 38, align: 'center' as const },
      { key: 'kyHieuVb', label: 'Ký hiệu VB', width: 80, align: 'left' as const },
      { key: 'ngayVb', label: 'Ngày/ tháng VB', width: 62, align: 'center' as const },
      { key: 'tenLoaiTrichYeu', label: 'Tên loại và trích yếu nội dung văn bản', width: options.includeNotes ? 210 : 254, align: 'left' as const },
      { key: 'nguoiKy', label: 'Người ký', width: 78, align: 'left' as const },
      { key: 'noiNhan', label: 'Nơi nhận văn bản', width: 92, align: 'left' as const },
      { key: 'donViNguoiNhanBanLuu', label: 'Đơn vị hoặc người nhận bản lưu', width: 82, align: 'left' as const },
      { key: 'soLuongBan', label: 'Số lượng bản', width: 34, align: 'center' as const },
      { key: 'ngayChuyen', label: 'Ngày chuyển', width: 52, align: 'center' as const },
      { key: 'ghiChu', label: 'Ghi chú', width: options.includeNotes ? 34 : 0, align: 'left' as const },
    ];

    // Normalize column widths to match exact contentWidth
    const totalW = baseColumns.reduce((acc, c) => acc + c.width, 0);
    const scale = contentWidth / totalW;
    const columns = baseColumns.map((c) => ({ ...c, width: c.width * scale }));

    // Draw Page 1 Header
    doc.font(fRegular).fontSize(10).text(options.coQuanChuQuan.toUpperCase(), left, 26, { width: 220, align: 'center' });
    doc.font(fBold).fontSize(10.5).text(options.tenTruong.toUpperCase(), left, 40, { width: 220, align: 'center' });
    doc.moveTo(left + 55, 55).lineTo(left + 165, 55).lineWidth(0.7).stroke();

    doc.font(fBold).fontSize(13).text(options.bookTitle.toUpperCase(), left, 64, { width: contentWidth, align: 'center' });
    doc.font(fBold).fontSize(11).text(`NĂM ${options.year}`, left, 82, { width: contentWidth, align: 'center' });
    if (options.dateRangeLabel) {
      doc.font(fItalic).fontSize(9).text(options.dateRangeLabel, left, 98, { width: contentWidth, align: 'center' });
    }

    let y = options.dateRangeLabel ? 116 : 104;

    const drawTableHeader = (startY: number): number => {
      doc.font(fBold).fontSize(8.2);
      let headerH = 26;
      for (const col of columns) {
        if (col.width <= 0) continue;
        const h = doc.heightOfString(col.label, { width: col.width - 6, align: 'center' }) + 10;
        if (h > headerH) headerH = h;
      }

      let x = left;
      for (const col of columns) {
        if (col.width <= 0) continue;
        doc.rect(x, startY, col.width, headerH).fillAndStroke('#e2e8f0', '#0f172a');
        doc.fillColor('#0f172a');
        const textH = doc.heightOfString(col.label, { width: col.width - 6, align: 'center' });
        doc.text(col.label, x + 3, startY + (headerH - textH) / 2, {
          width: col.width - 6,
          align: 'center',
        });
        x += col.width;
      }
      return startY + headerH;
    };

    y = drawTableHeader(y);

    if (options.documents.length === 0) {
      doc.rect(left, y, contentWidth, 28).stroke('#0f172a');
      doc.font(fItalic).fontSize(9).fillColor('#475569').text('Không có văn bản nào trong kỳ đã chọn.', left, y + 8, {
        width: contentWidth,
        align: 'center',
      });
      y += 28;
    } else {
      for (let i = 0; i < options.documents.length; i++) {
        const item = options.documents[i];
        const rowValues: Record<string, string> = {
          stt: String(i + 1),
          soVb: item.soVb || '',
          kyHieuVb: item.kyHieuVb || '',
          ngayVb: formatVnDateOnly(item.ngayVb),
          tenLoaiTrichYeu: item.tenLoaiTrichYeu || '',
          nguoiKy: item.nguoiKy || '',
          noiNhan: item.noiNhan || '',
          donViNguoiNhanBanLuu: item.donViNguoiNhanBanLuu || '',
          soLuongBan: item.soLuongBan || '',
          ngayChuyen: formatVnDateOnly(item.ngayChuyen),
          ghiChu: options.includeNotes ? (item.ghiChu || '') : '',
        };

        doc.font(fRegular).fontSize(8.2);
        let rowH = 20;
        for (const col of columns) {
          if (col.width <= 0) continue;
          const h = doc.heightOfString(rowValues[col.key] || '', { width: col.width - 6 }) + 8;
          if (h > rowH) rowH = h;
        }

        if (y + rowH > bottomLimit) {
          doc.addPage();
          y = doc.page.margins.top;
          y = drawTableHeader(y);
        }

        let x = left;
        const fill = i % 2 === 1 ? '#f8fafc' : '#ffffff';
        for (const col of columns) {
          if (col.width <= 0) continue;
          doc.rect(x, y, col.width, rowH).fillAndStroke(fill, '#0f172a');
          doc.fillColor('#0f172a').font(fRegular).fontSize(8.2);
          const val = rowValues[col.key] || '';
          const textH = doc.heightOfString(val, { width: col.width - 6, align: col.align });
          const offsetY = y + Math.max(4, (rowH - textH) / 2);
          doc.text(val, x + 3, offsetY, {
            width: col.width - 6,
            align: col.align,
          });
          x += col.width;
        }
        y += rowH;
      }
    }

    // Signature block at end (keep intact, never orphan)
    const sigHeight = 105;
    if (y + sigHeight + 16 > bottomLimit) {
      doc.addPage();
      y = doc.page.margins.top + 10;
    } else {
      y += 18;
    }

    const now = new Date();
    const dateLine = `Ba Vì, ngày ${String(now.getDate()).padStart(2, '0')} tháng ${String(now.getMonth() + 1).padStart(2, '0')} năm ${now.getFullYear()}`;
    const colLeftX = left + 50;
    const colRightX = right - 260;

    doc.font(fItalic).fontSize(9.5).fillColor('#0f172a').text(dateLine, colRightX, y, { width: 220, align: 'center' });
    y += 16;
    doc.font(fBold).fontSize(10).text('NGƯỜI LẬP SỔ', colLeftX, y, { width: 220, align: 'center' });
    doc.font(fBold).fontSize(10).text('THỦ TRƯỞNG ĐƠN VỊ', colRightX, y, { width: 220, align: 'center' });
    y += 14;
    doc.font(fItalic).fontSize(8.5).text('(Ký, ghi rõ họ tên)', colLeftX, y, { width: 220, align: 'center' });
    doc.font(fItalic).fontSize(8.5).text('(Ký tên, đóng dấu)', colRightX, y, { width: 220, align: 'center' });
    y += 52;
    doc.font(fBold).fontSize(10).text(options.nguoiLapSo || '', colLeftX, y, { width: 220, align: 'center' });
    doc.font(fBold).fontSize(10).text(options.thuTruongDonVi || '', colRightX, y, { width: 220, align: 'center' });

    // Page numbers and print date on every page (date only, no time)
    const range = doc.bufferedPageRange();
    const printStamp = `Ngày in: ${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      doc.font(fItalic).fontSize(8).fillColor('#475569');
      doc.text(printStamp, left, pageHeight - 24, { width: 250, align: 'left' });
      doc.text(`Trang ${i + 1} / ${range.count}`, right - 150, pageHeight - 24, { width: 150, align: 'right' });
    }

    doc.end();
  });
}
