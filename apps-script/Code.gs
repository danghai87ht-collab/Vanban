/**
 * GOOGLE APPS SCRIPT - CODE.GS
 * HỆ THỐNG SỔ THEO DÕI BAN HÀNH VĂN BẢN - TRƯỜNG TH&THCS BA VÌ
 *
 * HƯỚNG DẪN CÀI ĐẶT NHANH:
 * 1. Truy cập https://script.google.com và tạo dự án mới tên: "AppsScript_SoTheoDoiVanBan_BaVi".
 * 2. Dán toàn bộ mã nguồn file này vào Code.gs và nhấn Lưu.
 * 3. Vào Cài đặt dự án (biểu tượng bánh răng) -> Thuộc tính tập lệnh (Script Properties):
 *    - Thêm thuộc tính: APPS_SCRIPT_SECRET = <chuỗi bí mật mạnh của bạn>
 *    - (Tùy chọn) Thêm SPREADSHEET_ID nếu muốn dùng file Google Sheets có sẵn.
 *    - (Tùy chọn) Thêm DRIVE_FOLDER_ID nếu muốn dùng thư mục Drive có sẵn.
 * 4. Nhấn Triển khai (Deploy) -> Tùy chọn triển khai mới (New deployment) -> Loại: Ứng dụng web (Web app):
 *    - Thực thi dưới dạng (Execute as): Tôi (Me)
 *    - Ai có quyền truy cập (Who has access): Bất kỳ ai (Anyone) - lưu ý endpoint luôn kiểm tra APPS_SCRIPT_SECRET!
 * 5. Sao chép URL Ứng dụng web (/exec) và dán vào biến môi trường APPS_SCRIPT_URL trên backend Node.js (cùng với APPS_SCRIPT_SECRET).
 */

var ROOT_FOLDER_NAME = 'SO THEO DOI CONG VAN - TH&THCS BA VI';
var SPREADSHEET_NAME = 'CSDL_SO_THEO_DOI_CONG_VAN_BA_VI';
var SUBFOLDER_NAMES = [
  'DATABASE',
  'PDF_SO_THEO_DOI',
  'EXCEL_XUAT_DU_LIEU',
  'SAO_LUU',
  'FILE_DINH_KEM'
];

var SHEET_HEADERS = {
  VAN_BAN: [
    'ID', 'STT', 'SO_VB', 'KY_HIEU_VB', 'NGAY_VB', 'TEN_LOAI_TRICH_YEU',
    'NGUOI_KY', 'NOI_NHAN', 'DON_VI_NGUOI_NHAN_BAN_LUU', 'SO_LUONG_BAN',
    'NGAY_CHUYEN', 'GHI_CHU', 'LOAI_SO', 'NAM_BAN_HANH', 'NGAY_DU_KIEN',
    'TRANG_THAI', 'NGUOI_TAO', 'NGAY_TAO', 'NGUOI_CAP_NHAT', 'NGAY_CAP_NHAT', 'ID_CAP_SO'
  ],
  CAP_SO: [
    'ID_CAP_SO', 'LOAI_SO', 'NAM_BAN_HANH', 'SO_VB', 'KY_HIEU_VB',
    'NGAY_DU_KIEN', 'NGUOI_CAP', 'EMAIL_NGUOI_CAP', 'THOI_DIEM_CAP',
    'TRANG_THAI', 'ID_VAN_BAN', 'LY_DO_HUY', 'THOI_DIEM_HUY'
  ],
  DANH_MUC: [
    'ID', 'NHOM', 'TEN', 'MA', 'KY_HIEU_MAC_DINH', 'NGUOI_KY_MAC_DINH',
    'TRANG_THAI', 'THU_TU', 'GHI_CHU'
  ],
  NGUOI_DUNG: [
    'EMAIL', 'HO_TEN', 'VAI_TRO', 'TRANG_THAI', 'NGAY_TAO', 'NGUOI_TAO'
  ],
  NHAT_KY: [
    'ID', 'THOI_GIAN', 'EMAIL_NGUOI_DUNG', 'HO_TEN', 'HANH_DONG',
    'LOAI_DU_LIEU', 'ID_DU_LIEU', 'NOI_DUNG', 'DU_LIEU_TRUOC', 'DU_LIEU_SAU'
  ],
  CAU_HINH: [
    'KEY', 'VALUE', 'UPDATED_AT', 'UPDATED_BY'
  ],
  SAO_LUU: [
    'ID', 'THOI_GIAN', 'TEN_FILE', 'LOAI_SAO_LUU', 'NAM',
    'DRIVE_FILE_ID', 'DRIVE_URL', 'NGUOI_THUC_HIEN', 'GHI_CHU'
  ]
};

function doGet() {
  return jsonResponse_({
    ok: true,
    service: 'SO THEO DOI BAN HANH VAN BAN - TRUONG TH&THCS BA VI',
    status: 'READY'
  });
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, error: 'Thiếu nội dung yêu cầu (postData).' });
    }

    var payload = JSON.parse(e.postData.contents);
    var expectedSecret = PropertiesService.getScriptProperties().getProperty('APPS_SCRIPT_SECRET');
    if (!expectedSecret) {
      return jsonResponse_({
        ok: false,
        error: 'Chưa cấu hình APPS_SCRIPT_SECRET trong Script Properties của Google Apps Script.'
      });
    }
    if (!payload.secret || !safeEqual_(String(payload.secret), String(expectedSecret))) {
      return jsonResponse_({ ok: false, error: 'Xác thực secret không hợp lệ.' });
    }

    var action = payload.action;
    var data = payload.data || {};
    var actor = payload.actor || { email: 'system@local', name: 'Hệ thống' };

    switch (action) {
      case 'ping':
        return jsonResponse_(handlePing_(data));
      case 'diagnose':
        return jsonResponse_(handleDiagnose_(data));
      case 'initSystem':
        return jsonResponse_(handleInitSystem_(data, actor));
      case 'getUserByEmail':
        return jsonResponse_(handleGetUserByEmail_(data));
      case 'getDashboard':
        return jsonResponse_(handleGetDashboard_(data));
      case 'suggestNumber':
        return jsonResponse_(handleSuggestNumber_(data));
      case 'issueNumber':
        return jsonResponse_(handleIssueNumber_(data, actor));
      case 'cancelNumber':
        return jsonResponse_(handleCancelNumber_(data, actor));
      case 'listHeldNumbers':
        return jsonResponse_(handleListHeldNumbers_(data));
      case 'saveDocument':
        return jsonResponse_(handleSaveDocument_(data, actor));
      case 'updateDocument':
        return jsonResponse_(handleUpdateDocument_(data, actor));
      case 'listDocuments':
        return jsonResponse_(handleListDocuments_(data));
      case 'getDocumentHistory':
        return jsonResponse_(handleGetDocumentHistory_(data));
      case 'listCatalogs':
        return jsonResponse_(handleListCatalogs_());
      case 'saveCatalog':
        return jsonResponse_(handleSaveCatalog_(data, actor));
      case 'toggleCatalogStatus':
        return jsonResponse_(handleToggleCatalogStatus_(data, actor));
      case 'listUsers':
        return jsonResponse_(handleListUsers_());
      case 'saveUser':
        return jsonResponse_(handleSaveUser_(data, actor));
      case 'listLogs':
        return jsonResponse_(handleListLogs_(data));
      case 'appendLog':
        return jsonResponse_(handleAppendLog_(data, actor));
      case 'getConfig':
        return jsonResponse_(handleGetConfig_());
      case 'saveConfig':
        return jsonResponse_(handleSaveConfig_(data, actor));
      case 'importDocuments':
        return jsonResponse_(handleImportDocuments_(data, actor));
      case 'uploadDriveFile':
        return jsonResponse_(handleUploadDriveFile_(data, actor));
      case 'listBackups':
        return jsonResponse_(handleListBackups_());
      case 'createBackup':
        return jsonResponse_(handleCreateBackup_(data, actor));
      default:
        return jsonResponse_({ ok: false, error: 'Action không được hỗ trợ: ' + action });
    }
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  }
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function safeEqual_(a, b) {
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function nowIso_() {
  return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss');
}

function formatNumber2_(n) {
  var num = parseInt(n, 10);
  if (isNaN(num)) return String(n);
  return num < 10 ? '0' + num : String(num);
}

function normalizeText_(str) {
  return String(str || '').trim();
}

function formatSheetDateOnly_(val) {
  if (val === null || val === undefined || val === '') return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy');
  }
  var s = String(val).trim();
  if (!s) return '';
  var vnMatch = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+.*)?$/);
  if (vnMatch) {
    return formatNumber2_(vnMatch[1]) + '/' + formatNumber2_(vnMatch[2]) + '/' + vnMatch[3];
  }
  var isoDateOnly = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDateOnly) {
    return isoDateOnly[3] + '/' + isoDateOnly[2] + '/' + isoDateOnly[1];
  }
  if (/^\d{4}-\d{2}-\d{2}T/.test(s) || /GMT/i.test(s)) {
    var parsed = new Date(s);
    if (!isNaN(parsed.getTime())) {
      return Utilities.formatDate(parsed, 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy');
    }
  }
  var sqlDate = s.match(/^(\d{4})-(\d{2})-(\d{2})\s+\d{2}:\d{2}/);
  if (sqlDate) {
    return sqlDate[3] + '/' + sqlDate[2] + '/' + sqlDate[1];
  }
  return s;
}

function formatSheetInputDate_(val) {
  if (val === null || val === undefined || val === '') return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  }
  var s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{4}-\d{2}-\d{2}T/.test(s) || /GMT/i.test(s)) {
    var parsed = new Date(s);
    if (!isNaN(parsed.getTime())) {
      return Utilities.formatDate(parsed, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
    }
  }
  var vnMatch = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (vnMatch) {
    return vnMatch[3] + '-' + formatNumber2_(vnMatch[2]) + '-' + formatNumber2_(vnMatch[1]);
  }
  return s;
}

function getOrCreateFolder_(parentFolder, name) {
  var it = parentFolder.getFoldersByName(name);
  if (it.hasNext()) {
    return it.next();
  }
  return parentFolder.createFolder(name);
}

function ensureDriveFolders_(preferredRootId) {
  var props = PropertiesService.getScriptProperties();
  var rootId = preferredRootId || props.getProperty('DRIVE_FOLDER_ID');
  var rootFolder = null;

  if (rootId) {
    try {
      rootFolder = DriveApp.getFolderById(rootId);
      // Verify it's not trashed
      if (rootFolder.isTrashed()) {
        rootFolder = null;
      }
    } catch (e) {
      rootFolder = null;
    }
  }

  if (!rootFolder) {
    var existing = DriveApp.getFoldersByName(ROOT_FOLDER_NAME);
    if (existing.hasNext()) {
      rootFolder = existing.next();
    } else {
      rootFolder = DriveApp.createFolder(ROOT_FOLDER_NAME);
    }
  }

  props.setProperty('DRIVE_FOLDER_ID', rootFolder.getId());

  var subfolders = {};
  for (var i = 0; i < SUBFOLDER_NAMES.length; i++) {
    var subName = SUBFOLDER_NAMES[i];
    var sub = getOrCreateFolder_(rootFolder, subName);
    subfolders[subName] = sub.getId();
  }

  return {
    rootFolder: rootFolder,
    rootFolderId: rootFolder.getId(),
    rootFolderUrl: rootFolder.getUrl(),
    subfolders: subfolders
  };
}

function openSpreadsheet_(preferredSpreadsheetId, createIfMissing, driveInfo) {
  var props = PropertiesService.getScriptProperties();
  var ssId = preferredSpreadsheetId || props.getProperty('SPREADSHEET_ID');
  var ss = null;

  if (ssId) {
    try {
      ss = SpreadsheetApp.openById(ssId);
    } catch (e) {
      ss = null;
    }
  }

  if (!ss && driveInfo && driveInfo.subfolders && driveInfo.subfolders.DATABASE) {
    var dbFolder = DriveApp.getFolderById(driveInfo.subfolders.DATABASE);
    var files = dbFolder.getFilesByName(SPREADSHEET_NAME);
    if (files.hasNext()) {
      var file = files.next();
      ss = SpreadsheetApp.openById(file.getId());
    }
  }

  if (!ss && !createIfMissing) {
    return null;
  }

  if (!ss && createIfMissing) {
    ss = SpreadsheetApp.create(SPREADSHEET_NAME);
    var fileCreated = DriveApp.getFileById(ss.getId());
    var targetDbFolder = DriveApp.getFolderById(driveInfo.subfolders.DATABASE);
    fileCreated.moveTo(targetDbFolder);
  }

  if (ss) {
    props.setProperty('SPREADSHEET_ID', ss.getId());
  }
  return ss;
}

function ensureSheetsStructure_(ss, adminEmail, adminName, driveInfo, appsScriptUrl) {
  var sheetNames = Object.keys(SHEET_HEADERS);
  for (var i = 0; i < sheetNames.length; i++) {
    var name = sheetNames[i];
    var headers = SHEET_HEADERS[name];
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#e2e8f0');
      sheet.setFrozenRows(1);
    }
  }

  // Remove default Sheet1/Trang tính1 if unused and all 7 sheets exist
  var defaultNames = ['Sheet1', 'Trang tính1'];
  for (var d = 0; d < defaultNames.length; d++) {
    var defSheet = ss.getSheetByName(defaultNames[d]);
    if (defSheet && ss.getSheets().length > 1 && defSheet.getLastRow() <= 1) {
      try { ss.deleteSheet(defSheet); } catch (e) {}
    }
  }

  // Seed DANH_MUC if only header exists
  var dmSheet = ss.getSheetByName('DANH_MUC');
  if (dmSheet.getLastRow() <= 1) {
    var seedCatalogs = [
      ['DM-LS-01', 'LOAI_SO', 'Sổ văn bản nhà trường', 'VB_NHA_TRUONG', '/QĐ-TH&THCSBV', 'Nguyễn Đức Bình', 'HOAT_DONG', 1, 'Sổ văn bản hành chính chung của nhà trường'],
      ['DM-LS-02', 'LOAI_SO', 'Sổ văn bản kiểm tra nội bộ', 'VB_KTNB', '/BB-KTNB', 'Nguyễn Đức Bình', 'HOAT_DONG', 2, 'Sổ theo dõi văn bản Ban Kiểm tra nội bộ'],
      ['DM-LS-03', 'LOAI_SO', 'Sổ văn bản Đảng bộ trường', 'VB_DANG_BO', '/QĐ-ĐU', '', 'HOAT_DONG', 3, 'Sổ theo dõi văn bản Đảng bộ trường'],
      ['DM-LS-04', 'LOAI_SO', 'Sổ văn bản Chi bộ 1', 'VB_CHI_BO_1', '/NQ-CB1', '', 'HOAT_DONG', 4, 'Sổ theo dõi văn bản Chi bộ 1'],

      ['DM-KH-01', 'KY_HIEU_VB', '/QĐ-TH&THCSBV', 'QD', '', '', 'HOAT_DONG', 1, 'Quyết định'],
      ['DM-KH-02', 'KY_HIEU_VB', '/KH-TH&THCSBV', 'KH', '', '', 'HOAT_DONG', 2, 'Kế hoạch'],
      ['DM-KH-03', 'KY_HIEU_VB', '/CV-TH&THCSBV', 'CV', '', '', 'HOAT_DONG', 3, 'Công văn'],
      ['DM-KH-04', 'KY_HIEU_VB', '/BC-TH&THCSBV', 'BC', '', '', 'HOAT_DONG', 4, 'Báo cáo'],
      ['DM-KH-05', 'KY_HIEU_VB', '/TB-TH&THCSBV', 'TB', '', '', 'HOAT_DONG', 5, 'Thông báo'],
      ['DM-KH-06', 'KY_HIEU_VB', '/TTr-TH&THCSBV', 'TTr', '', '', 'HOAT_DONG', 6, 'Tờ trình'],
      ['DM-KH-07', 'KY_HIEU_VB', '/BB-KTNB', 'BB_KTNB', '', '', 'HOAT_DONG', 7, 'Biên bản KTNB'],
      ['DM-KH-08', 'KY_HIEU_VB', '/QĐ-ĐU', 'QD_DU', '', '', 'HOAT_DONG', 8, 'Quyết định Đảng ủy'],
      ['DM-KH-09', 'KY_HIEU_VB', '/NQ-CB1', 'NQ_CB1', '', '', 'HOAT_DONG', 9, 'Nghị quyết Chi bộ 1'],

      ['DM-NK-01', 'NGUOI_KY', 'Nguyễn Đức Bình', 'NDB', '', '', 'HOAT_DONG', 1, 'Hiệu trưởng'],
      ['DM-NN-01', 'NOI_NHAN', 'UBND xã Ba Vì', 'UBND_BV', '', '', 'HOAT_DONG', 1, ''],
      ['DM-NN-02', 'NOI_NHAN', 'Phòng GD&ĐT', 'PGD', '', '', 'HOAT_DONG', 2, ''],
      ['DM-NN-03', 'NOI_NHAN', 'Các tổ chuyên môn, bộ phận', 'TCM', '', '', 'HOAT_DONG', 3, ''],
      ['DM-NN-04', 'NOI_NHAN', 'Lưu VT', 'LUU_VT', '', '', 'HOAT_DONG', 4, ''],

      ['DM-DL-01', 'DON_VI_LUU', 'Văn thư nhà trường', 'VT', '', '', 'HOAT_DONG', 1, ''],
      ['DM-DL-02', 'DON_VI_LUU', 'Tổ Văn phòng', 'VP', '', '', 'HOAT_DONG', 2, ''],

      ['DM-NLS-01', 'NGUOI_LAP_SO', 'Văn thư Trường TH&THCS Ba Vì', 'VT_NLS', '', '', 'HOAT_DONG', 1, ''],
      ['DM-TT-01', 'THU_TRUONG_DON_VI', 'Nguyễn Đức Bình', 'TT_NDB', '', '', 'HOAT_DONG', 1, '']
    ];
    dmSheet.getRange(2, 1, seedCatalogs.length, 9).setValues(seedCatalogs);
  }

  // Seed NGUOI_DUNG if empty
  var userSheet = ss.getSheetByName('NGUOI_DUNG');
  if (userSheet.getLastRow() <= 1 && adminEmail) {
    userSheet.appendRow([
      String(adminEmail).toLowerCase().trim(),
      adminName || 'Quản trị viên hệ thống',
      'ADMIN',
      'HOAT_DONG',
      nowIso_(),
      'SYSTEM_INIT'
    ]);
  }

  // Seed CAU_HINH if empty
  var cfgSheet = ss.getSheetByName('CAU_HINH');
  if (cfgSheet.getLastRow() <= 1) {
    var now = nowIso_();
    var initialCfg = [
      ['TEN_TRUONG', 'TRƯỜNG TH&THCS BA VÌ', now, adminEmail || 'SYSTEM'],
      ['CO_QUAN_CHU_QUAN', 'UBND XÃ BA VÌ', now, adminEmail || 'SYSTEM'],
      ['DIA_CHI_TRUONG', 'Xã Ba Vì, Huyện Ba Vì, TP. Hà Nội', now, adminEmail || 'SYSTEM'],
      ['NGUOI_LAP_SO', 'Văn thư Trường TH&THCS Ba Vì', now, adminEmail || 'SYSTEM'],
      ['THU_TRUONG_DON_VI', 'Nguyễn Đức Bình', now, adminEmail || 'SYSTEM'],
      ['SPREADSHEET_ID', ss.getId(), now, adminEmail || 'SYSTEM'],
      ['DRIVE_FOLDER_ID', driveInfo ? driveInfo.rootFolderId : '', now, adminEmail || 'SYSTEM'],
      ['APPS_SCRIPT_URL', appsScriptUrl || '', now, adminEmail || 'SYSTEM'],
      ['QUY_TAC_DANH_SO', 'SMALLEST_UNUSED', now, adminEmail || 'SYSTEM'],
      ['ALLOWED_EMAILS', adminEmail || '', now, adminEmail || 'SYSTEM']
    ];
    cfgSheet.getRange(2, 1, initialCfg.length, 4).setValues(initialCfg);
  }
}

function getSpreadsheetOrThrow_() {
  var props = PropertiesService.getScriptProperties();
  var ssId = props.getProperty('SPREADSHEET_ID');
  var folderId = props.getProperty('DRIVE_FOLDER_ID');
  var ss = null;
  if (ssId) {
    try { ss = SpreadsheetApp.openById(ssId); } catch (e) { ss = null; }
  }
  if (!ss && folderId) {
    var driveInfo = ensureDriveFolders_(folderId);
    ss = openSpreadsheet_(null, false, driveInfo);
  }
  if (!ss) {
    throw new Error('Hệ thống Google Sheets chưa được khởi tạo. Quản trị viên vui lòng chạy Khởi tạo hệ thống trong mục Cài đặt.');
  }
  return ss;
}

function readSheetObjects_(sheet, keys) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, keys.length).getValues();
  var list = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var obj = { _rowIndex: i + 2 };
    for (var j = 0; j < keys.length; j++) {
      obj[keys[j]] = row[j] === undefined || row[j] === null ? '' : row[j];
    }
    list.push(obj);
  }
  return list;
}

function appendLogInternal_(ss, actor, hanhDong, loaiDuLieu, idDuLieu, noiDung, truoc, sau) {
  var sheet = ss.getSheetByName('NHAT_KY');
  if (!sheet) return;
  var id = 'LOG-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  sheet.appendRow([
    id,
    nowIso_(),
    actor.email || '',
    actor.name || '',
    hanhDong,
    loaiDuLieu,
    idDuLieu || '',
    noiDung || '',
    truoc ? (typeof truoc === 'string' ? truoc : JSON.stringify(truoc)) : '',
    sau ? (typeof sau === 'string' ? sau : JSON.stringify(sau)) : ''
  ]);
}

function handlePing_(data) {
  var props = PropertiesService.getScriptProperties();
  var ssId = (data && data.spreadsheetId) || props.getProperty('SPREADSHEET_ID') || '';
  var folderId = (data && data.driveFolderId) || props.getProperty('DRIVE_FOLDER_ID') || '';

  if (data && data.spreadsheetId) props.setProperty('SPREADSHEET_ID', data.spreadsheetId);
  if (data && data.driveFolderId) props.setProperty('DRIVE_FOLDER_ID', data.driveFolderId);

  var ss = null;
  if (ssId) {
    try { ss = SpreadsheetApp.openById(ssId); } catch (e) { ss = null; }
  }
  var rootFolder = null;
  if (folderId) {
    try { rootFolder = DriveApp.getFolderById(folderId); } catch (e) { rootFolder = null; }
  }

  var subfolders = {};
  if (rootFolder) {
    for (var i = 0; i < SUBFOLDER_NAMES.length; i++) {
      var it = rootFolder.getFoldersByName(SUBFOLDER_NAMES[i]);
      if (it.hasNext()) subfolders[SUBFOLDER_NAMES[i]] = it.next().getId();
    }
  }

  return {
    ok: true,
    initialized: !!(ss && rootFolder),
    spreadsheetId: ss ? ss.getId() : ssId,
    spreadsheetUrl: ss ? ss.getUrl() : '',
    driveFolderId: rootFolder ? rootFolder.getId() : folderId,
    driveFolderUrl: rootFolder ? rootFolder.getUrl() : '',
    subfolders: subfolders
  };
}

function handleInitSystem_(data, actor) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var driveInfo = ensureDriveFolders_(data.driveFolderId);
    var ss = openSpreadsheet_(data.spreadsheetId, true, driveInfo);
    ensureSheetsStructure_(ss, actor.email, actor.name, driveInfo, data.appsScriptUrl);

    // Update CAU_HINH with actual IDs
    saveConfigMap_(ss, {
      SPREADSHEET_ID: ss.getId(),
      DRIVE_FOLDER_ID: driveInfo.rootFolderId,
      APPS_SCRIPT_URL: data.appsScriptUrl || ''
    }, actor.email);

    appendLogInternal_(
      ss,
      actor,
      'KHOI_TAO_HE_THONG',
      'HE_THONG',
      ss.getId(),
      'Khởi tạo thư mục Google Drive và CSDL Google Sheets cho Trường TH&THCS Ba Vì',
      null,
      { spreadsheetId: ss.getId(), driveFolderId: driveInfo.rootFolderId }
    );

    SpreadsheetApp.flush();
    return {
      ok: true,
      initialized: true,
      spreadsheetId: ss.getId(),
      spreadsheetUrl: ss.getUrl(),
      driveFolderId: driveInfo.rootFolderId,
      driveFolderUrl: driveInfo.rootFolderUrl,
      subfolders: driveInfo.subfolders
    };
  } finally {
    lock.releaseLock();
  }
}

function handleGetUserByEmail_(data) {
  var email = String(data.email || '').toLowerCase().trim();
  if (!email) return { ok: false, error: 'Thiếu email.' };
  var ss = getSpreadsheetOrThrow_();
  var sheet = ss.getSheetByName('NGUOI_DUNG');
  var users = readSheetObjects_(sheet, ['email', 'hoTen', 'vaiTro', 'trangThai', 'ngayTao', 'nguoiTao']);
  for (var i = 0; i < users.length; i++) {
    if (String(users[i].email).toLowerCase().trim() === email) {
      return { ok: true, user: users[i], totalUsers: users.length };
    }
  }
  return { ok: true, user: null, totalUsers: users.length };
}

function getConfigMap_(ss) {
  var sheet = ss.getSheetByName('CAU_HINH');
  var rows = readSheetObjects_(sheet, ['key', 'value', 'updatedAt', 'updatedBy']);
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    map[rows[i].key] = String(rows[i].value || '');
  }
  return map;
}

function saveConfigMap_(ss, updates, updatedBy) {
  var sheet = ss.getSheetByName('CAU_HINH');
  var rows = readSheetObjects_(sheet, ['key', 'value', 'updatedAt', 'updatedBy']);
  var now = nowIso_();
  var keys = Object.keys(updates);
  for (var k = 0; k < keys.length; k++) {
    var key = keys[k];
    var val = updates[key] === undefined || updates[key] === null ? '' : String(updates[key]);
    var foundRow = -1;
    for (var r = 0; r < rows.length; r++) {
      if (rows[r].key === key) {
        foundRow = rows[r]._rowIndex;
        break;
      }
    }
    if (foundRow > 0) {
      sheet.getRange(foundRow, 2, 1, 3).setValues([[val, now, updatedBy || '']]);
    } else {
      sheet.appendRow([key, val, now, updatedBy || '']);
    }
  }
}

function parseYearFromDateStr_(dateStr) {
  var s = String(dateStr || '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    return parseInt(s.slice(0, 4), 10);
  }
  var m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return parseInt(m[3], 10);
  var d = new Date(s);
  if (!isNaN(d.getTime())) return d.getFullYear();
  return null;
}

function parseMonthFromDateStr_(dateStr) {
  var s = String(dateStr || '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    return parseInt(s.slice(5, 7), 10);
  }
  var m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return parseInt(m[2], 10);
  return null;
}

function computeNextNumber_(ss, loaiSo, namBanHanh, rule) {
  var capSheet = ss.getSheetByName('CAP_SO');
  var vbSheet = ss.getSheetByName('VAN_BAN');
  var capRows = readSheetObjects_(capSheet, [
    'idCapSo', 'loaiSo', 'namBanHanh', 'soVb', 'kyHieuVb', 'ngayDuKien',
    'nguoiCap', 'emailNguoiCap', 'thoiDiemCap', 'trangThai', 'idVanBan', 'lyDoHuy', 'thoiDiemHuy'
  ]);
  var vbRows = readSheetObjects_(vbSheet, SHEET_HEADERS.VAN_BAN);

  var usedSet = {};
  var maxNum = 0;

  for (var i = 0; i < capRows.length; i++) {
    var c = capRows[i];
    if (String(c.loaiSo) === String(loaiSo) && Number(c.namBanHanh) === Number(namBanHanh)) {
      var n = parseInt(String(c.soVb).replace(/^0+/, ''), 10);
      if (!isNaN(n) && n > 0) {
        usedSet[n] = true; // Bao gồm DANG_GIU, DA_BAN_HANH, và DA_HUY -> KHÔNG bao giờ cấp lại số đã hủy!
        if (n > maxNum) maxNum = n;
      }
    }
  }

  for (var j = 0; j < vbRows.length; j++) {
    var v = vbRows[j];
    if (String(v.LOAI_SO) === String(loaiSo) && Number(v.NAM_BAN_HANH) === Number(namBanHanh)) {
      var nv = parseInt(String(v.SO_VB).replace(/^0+/, ''), 10);
      if (!isNaN(nv) && nv > 0) {
        usedSet[nv] = true;
        if (nv > maxNum) maxNum = nv;
      }
    }
  }

  var nextNum = 1;
  if (rule === 'MAX_PLUS_ONE') {
    nextNum = maxNum + 1;
  } else {
    // SMALLEST_UNUSED: tìm số nguyên dương nhỏ nhất chưa từng xuất hiện trong CAP_SO hoặc VAN_BAN
    while (usedSet[nextNum]) {
      nextNum++;
    }
  }

  return {
    number: nextNum,
    formatted: formatNumber2_(nextNum),
    maxIssued: maxNum,
    totalAllocated: Object.keys(usedSet).length
  };
}

function handleSuggestNumber_(data) {
  var ss = getSpreadsheetOrThrow_();
  var cfg = getConfigMap_(ss);
  var loaiSo = String(data.loaiSo || '').trim();
  var namBanHanh = Number(data.namBanHanh);
  if (!loaiSo || !namBanHanh) {
    return { ok: false, error: 'Vui lòng chọn loại sổ và ngày dự kiến ban hành.' };
  }
  var result = computeNextNumber_(ss, loaiSo, namBanHanh, cfg.QUY_TAC_DANH_SO || 'SMALLEST_UNUSED');
  return {
    ok: true,
    loaiSo: loaiSo,
    namBanHanh: namBanHanh,
    suggestedNumber: result.formatted,
    numericValue: result.number,
    maxIssued: result.maxIssued,
    totalAllocated: result.totalAllocated
  };
}

function handleIssueNumber_(data, actor) {
  var loaiSo = String(data.loaiSo || '').trim();
  var ngayDuKien = String(data.ngayDuKien || '').trim();
  var kyHieuVb = String(data.kyHieuVb || '').trim();
  var namBanHanh = Number(data.namBanHanh) || parseYearFromDateStr_(ngayDuKien);

  if (!loaiSo) return { ok: false, error: 'Chưa chọn loại sổ.' };
  if (!ngayDuKien || !namBanHanh) return { ok: false, error: 'Ngày dự kiến ban hành là bắt buộc trước khi cấp số.' };

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch (e) {
    return {
      ok: false,
      error: 'Không thể lấy khóa cấp số đồng thời (LockService timeout). Vui lòng thử lại sau vài giây.'
    };
  }

  try {
    var ss = getSpreadsheetOrThrow_();
    SpreadsheetApp.flush();
    var cfg = getConfigMap_(ss);
    var nextInfo = computeNextNumber_(ss, loaiSo, namBanHanh, cfg.QUY_TAC_DANH_SO || 'SMALLEST_UNUSED');

    var idCapSo = 'CS-' + namBanHanh + '-' + Utilities.getUuid().slice(0, 8).toUpperCase();
    var thoiDiemCap = nowIso_();
    var capSheet = ss.getSheetByName('CAP_SO');

    capSheet.appendRow([
      idCapSo,
      loaiSo,
      namBanHanh,
      nextInfo.formatted,
      kyHieuVb,
      ngayDuKien,
      actor.name || actor.email,
      actor.email,
      thoiDiemCap,
      'DANG_GIU',
      '',
      '',
      ''
    ]);

    var record = {
      idCapSo: idCapSo,
      loaiSo: loaiSo,
      namBanHanh: namBanHanh,
      soVb: nextInfo.formatted,
      kyHieuVb: kyHieuVb,
      ngayDuKien: ngayDuKien,
      nguoiCap: actor.name || actor.email,
      emailNguoiCap: actor.email,
      thoiDiemCap: thoiDiemCap,
      trangThai: 'DANG_GIU',
      idVanBan: '',
      lyDoHuy: '',
      thoiDiemHuy: ''
    };

    appendLogInternal_(
      ss,
      actor,
      'CAP_SO',
      'CAP_SO',
      idCapSo,
      'Cấp số ' + nextInfo.formatted + ' (' + loaiSo + ' năm ' + namBanHanh + ')',
      null,
      record
    );

    SpreadsheetApp.flush();
    return { ok: true, capSo: record };
  } finally {
    lock.releaseLock();
  }
}

function handleCancelNumber_(data, actor) {
  var idCapSo = String(data.idCapSo || '').trim();
  var lyDoHuy = String(data.lyDoHuy || '').trim();
  if (!idCapSo) return { ok: false, error: 'Thiếu ID cấp số.' };
  if (!lyDoHuy) return { ok: false, error: 'Phải nhập lý do khi hủy số văn bản.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getSpreadsheetOrThrow_();
    var capSheet = ss.getSheetByName('CAP_SO');
    var rows = readSheetObjects_(capSheet, [
      'idCapSo', 'loaiSo', 'namBanHanh', 'soVb', 'kyHieuVb', 'ngayDuKien',
      'nguoiCap', 'emailNguoiCap', 'thoiDiemCap', 'trangThai', 'idVanBan', 'lyDoHuy', 'thoiDiemHuy'
    ]);

    var target = null;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].idCapSo === idCapSo) {
        target = rows[i];
        break;
      }
    }
    if (!target) return { ok: false, error: 'Không tìm thấy bản ghi cấp số: ' + idCapSo };
    if (target.trangThai === 'DA_HUY') return { ok: false, error: 'Số này đã bị hủy trước đó.' };
    if (target.trangThai === 'DA_BAN_HANH') {
      return { ok: false, error: 'Số này đã gắn với văn bản ban hành, không thể hủy trực tiếp tại đây.' };
    }

    var now = nowIso_();
    capSheet.getRange(target._rowIndex, 10).setValue('DA_HUY');
    capSheet.getRange(target._rowIndex, 12).setValue(lyDoHuy);
    capSheet.getRange(target._rowIndex, 13).setValue(now);

    appendLogInternal_(
      ss,
      actor,
      'HUY_SO',
      'CAP_SO',
      idCapSo,
      'Hủy số ' + target.soVb + ' (' + target.loaiSo + '/' + target.namBanHanh + '): ' + lyDoHuy,
      target,
      { idCapSo: idCapSo, trangThai: 'DA_HUY', lyDoHuy: lyDoHuy, thoiDiemHuy: now }
    );

    SpreadsheetApp.flush();
    return { ok: true, idCapSo: idCapSo, thoiDiemHuy: now };
  } finally {
    lock.releaseLock();
  }
}

function handleListHeldNumbers_(data) {
  var ss = getSpreadsheetOrThrow_();
  var capSheet = ss.getSheetByName('CAP_SO');
  var rows = readSheetObjects_(capSheet, [
    'idCapSo', 'loaiSo', 'namBanHanh', 'soVb', 'kyHieuVb', 'ngayDuKien',
    'nguoiCap', 'emailNguoiCap', 'thoiDiemCap', 'trangThai', 'idVanBan', 'lyDoHuy', 'thoiDiemHuy'
  ]);
  var filterYear = data.namBanHanh ? Number(data.namBanHanh) : null;
  var filterStatus = data.trangThai ? String(data.trangThai) : null;
  var result = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var r = rows[i];
    if (filterYear && Number(r.namBanHanh) !== filterYear) continue;
    if (filterStatus && r.trangThai !== filterStatus) continue;
    result.push({
      idCapSo: r.idCapSo,
      loaiSo: r.loaiSo,
      namBanHanh: Number(r.namBanHanh),
      soVb: formatNumber2_(r.soVb),
      kyHieuVb: r.kyHieuVb,
      ngayDuKien: formatSheetInputDate_(r.ngayDuKien),
      nguoiCap: r.nguoiCap,
      emailNguoiCap: r.emailNguoiCap,
      thoiDiemCap: String(r.thoiDiemCap),
      trangThai: r.trangThai,
      idVanBan: r.idVanBan,
      lyDoHuy: r.lyDoHuy,
      thoiDiemHuy: String(r.thoiDiemHuy)
    });
  }
  return { ok: true, items: result };
}

function mapVanBanRow_(r) {
  return {
    id: String(r.ID || ''),
    stt: Number(r.STT || 0),
    soVb: formatNumber2_(r.SO_VB || ''),
    kyHieuVb: String(r.KY_HIEU_VB || ''),
    ngayVb: formatSheetDateOnly_(r.NGAY_VB),
    tenLoaiTrichYeu: String(r.TEN_LOAI_TRICH_YEU || ''),
    nguoiKy: String(r.NGUOI_KY || ''),
    noiNhan: String(r.NOI_NHAN || ''),
    donViNguoiNhanBanLuu: String(r.DON_VI_NGUOI_NHAN_BAN_LUU || ''),
    soLuongBan: String(r.SO_LUONG_BAN || ''),
    ngayChuyen: formatSheetDateOnly_(r.NGAY_CHUYEN),
    ghiChu: String(r.GHI_CHU || ''),
    loaiSo: String(r.LOAI_SO || ''),
    namBanHanh: Number(r.NAM_BAN_HANH || 0),
    ngayDuKien: formatSheetInputDate_(r.NGAY_DU_KIEN),
    trangThai: String(r.TRANG_THAI || 'DA_BAN_HANH'),
    nguoiTao: String(r.NGUOI_TAO || ''),
    ngayTao: String(r.NGAY_TAO || ''),
    nguoiCapNhat: String(r.NGUOI_CAP_NHAT || ''),
    ngayCapNhat: String(r.NGAY_CAP_NHAT || ''),
    idCapSo: String(r.ID_CAP_SO || '')
  };
}

function handleSaveDocument_(data, actor) {
  var idCapSo = String(data.idCapSo || '').trim();
  var tenLoaiTrichYeu = normalizeText_(data.tenLoaiTrichYeu);
  var ngayVb = normalizeText_(data.ngayVb);
  var loaiSo = normalizeText_(data.loaiSo);

  if (!idCapSo) return { ok: false, error: 'Chưa lấy số văn bản. Vui lòng nhấn LẤY SỐ VĂN BẢN trước khi lưu.' };
  if (!tenLoaiTrichYeu) return { ok: false, error: 'Tên loại và trích yếu nội dung văn bản là bắt buộc.' };
  if (!ngayVb) return { ok: false, error: 'Ngày/tháng văn bản là bắt buộc.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getSpreadsheetOrThrow_();
    SpreadsheetApp.flush();
    var capSheet = ss.getSheetByName('CAP_SO');
    var vbSheet = ss.getSheetByName('VAN_BAN');

    var capRows = readSheetObjects_(capSheet, [
      'idCapSo', 'loaiSo', 'namBanHanh', 'soVb', 'kyHieuVb', 'ngayDuKien',
      'nguoiCap', 'emailNguoiCap', 'thoiDiemCap', 'trangThai', 'idVanBan', 'lyDoHuy', 'thoiDiemHuy'
    ]);
    var vbRows = readSheetObjects_(vbSheet, SHEET_HEADERS.VAN_BAN);

    // Chống gửi lặp theo clientId / id
    var docId = normalizeText_(data.id) || ('VB-' + Utilities.getUuid().slice(0, 10).toUpperCase());
    for (var k = 0; k < vbRows.length; k++) {
      if (String(vbRows[k].ID) === docId) {
        return { ok: true, document: mapVanBanRow_(vbRows[k]), deduplicated: true };
      }
    }

    var capTarget = null;
    for (var i = 0; i < capRows.length; i++) {
      if (capRows[i].idCapSo === idCapSo) {
        capTarget = capRows[i];
        break;
      }
    }
    if (!capTarget) return { ok: false, error: 'Mã cấp số không tồn tại trong hệ thống (CAP_SO).' };
    if (capTarget.trangThai === 'DA_HUY') return { ok: false, error: 'Số văn bản này đã bị hủy, không thể lưu.' };
    if (capTarget.trangThai !== 'DANG_GIU') {
      return { ok: false, error: 'Số văn bản này không ở trạng thái đang giữ (DANG_GIU).' };
    }
    if (loaiSo && String(capTarget.loaiSo) !== String(loaiSo)) {
      return { ok: false, error: 'Loại sổ không khớp với số đã cấp.' };
    }

    var namBanHanh = Number(capTarget.namBanHanh);
    var soVbFormatted = formatNumber2_(capTarget.soVb);

    // Kiểm tra năm ngày ban hành
    var docYear = parseYearFromDateStr_(ngayVb);
    if (docYear && docYear !== namBanHanh && !data.allowCrossYearOverride) {
      return {
        ok: false,
        error: 'Ngày ban hành (' + ngayVb + ') khác năm của số đã cấp (' + namBanHanh + '). Chỉ Quản trị viên mới được phép điều chỉnh có ghi nhật ký.'
      };
    }

    // Kiểm tra số chưa trùng trong VAN_BAN cùng loại sổ và năm
    for (var j = 0; j < vbRows.length; j++) {
      var existing = vbRows[j];
      if (
        String(existing.LOAI_SO) === String(capTarget.loaiSo) &&
        Number(existing.NAM_BAN_HANH) === namBanHanh &&
        formatNumber2_(existing.SO_VB) === soVbFormatted &&
        String(existing.TRANG_THAI) !== 'DA_HUY'
      ) {
        return {
          ok: false,
          error: 'Phát hiện trùng số ' + soVbFormatted + ' trong sổ ' + capTarget.loaiSo + ' năm ' + namBanHanh + '.'
        };
      }
    }

    var nextStt = 1;
    for (var s = 0; s < vbRows.length; s++) {
      if (String(vbRows[s].LOAI_SO) === String(capTarget.loaiSo) && Number(vbRows[s].NAM_BAN_HANH) === namBanHanh) {
        nextStt++;
      }
    }

    var now = nowIso_();
    var kyHieuFinal = normalizeText_(data.kyHieuVb) || String(capTarget.kyHieuVb || '');
    var ngayVbFormatted = formatSheetDateOnly_(ngayVb);
    var ngayChuyenFormatted = formatSheetDateOnly_(data.ngayChuyen);
    var rowArray = [
      docId,
      nextStt,
      soVbFormatted,
      kyHieuFinal,
      ngayVbFormatted,
      tenLoaiTrichYeu,
      normalizeText_(data.nguoiKy),
      normalizeText_(data.noiNhan),
      normalizeText_(data.donViNguoiNhanBanLuu),
      normalizeText_(data.soLuongBan),
      ngayChuyenFormatted,
      normalizeText_(data.ghiChu),
      String(capTarget.loaiSo),
      namBanHanh,
      String(capTarget.ngayDuKien || ''),
      'DA_BAN_HANH',
      actor.email,
      now,
      actor.email,
      now,
      idCapSo
    ];

    vbSheet.appendRow(rowArray);

    // Cập nhật CAP_SO sang DA_BAN_HANH
    capSheet.getRange(capTarget._rowIndex, 5).setValue(kyHieuFinal);
    capSheet.getRange(capTarget._rowIndex, 10).setValue('DA_BAN_HANH');
    capSheet.getRange(capTarget._rowIndex, 11).setValue(docId);

    var savedObj = {
      id: docId,
      stt: nextStt,
      soVb: soVbFormatted,
      kyHieuVb: kyHieuFinal,
      ngayVb: ngayVbFormatted,
      tenLoaiTrichYeu: tenLoaiTrichYeu,
      nguoiKy: normalizeText_(data.nguoiKy),
      noiNhan: normalizeText_(data.noiNhan),
      donViNguoiNhanBanLuu: normalizeText_(data.donViNguoiNhanBanLuu),
      soLuongBan: normalizeText_(data.soLuongBan),
      ngayChuyen: ngayChuyenFormatted,
      ghiChu: normalizeText_(data.ghiChu),
      loaiSo: String(capTarget.loaiSo),
      namBanHanh: namBanHanh,
      ngayDuKien: String(capTarget.ngayDuKien || ''),
      trangThai: 'DA_BAN_HANH',
      nguoiTao: actor.email,
      ngayTao: now,
      nguoiCapNhat: actor.email,
      ngayCapNhat: now,
      idCapSo: idCapSo
    };

    appendLogInternal_(
      ss,
      actor,
      'LUU_VAN_BAN',
      'VAN_BAN',
      docId,
      'Lưu văn bản số ' + soVbFormatted + kyHieuFinal + ': ' + tenLoaiTrichYeu,
      null,
      savedObj
    );

    SpreadsheetApp.flush();
    return { ok: true, document: savedObj };
  } finally {
    lock.releaseLock();
  }
}

function handleUpdateDocument_(data, actor) {
  var docId = normalizeText_(data.id);
  if (!docId) return { ok: false, error: 'Thiếu ID văn bản.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getSpreadsheetOrThrow_();
    var vbSheet = ss.getSheetByName('VAN_BAN');
    var capSheet = ss.getSheetByName('CAP_SO');
    var vbRows = readSheetObjects_(vbSheet, SHEET_HEADERS.VAN_BAN);

    var target = null;
    for (var i = 0; i < vbRows.length; i++) {
      if (String(vbRows[i].ID) === docId) {
        target = vbRows[i];
        break;
      }
    }
    if (!target) return { ok: false, error: 'Không tìm thấy văn bản cần sửa.' };

    var beforeObj = mapVanBanRow_(target);
    var newSoVb = data.soVb !== undefined ? formatNumber2_(data.soVb) : beforeObj.soVb;
    var numberChanged = newSoVb !== beforeObj.soVb;

    if (numberChanged) {
      if (!data.isAdmin) {
        return { ok: false, error: 'Không được sửa trực tiếp số văn bản đã ban hành nếu không có quyền Quản trị viên.' };
      }
      if (!normalizeText_(data.lyDoSua)) {
        return { ok: false, error: 'Quản trị viên sửa số văn bản phải nhập lý do cụ thể.' };
      }
      // Kiểm tra trùng số mới
      for (var j = 0; j < vbRows.length; j++) {
        if (
          String(vbRows[j].ID) !== docId &&
          String(vbRows[j].LOAI_SO) === beforeObj.loaiSo &&
          Number(vbRows[j].NAM_BAN_HANH) === beforeObj.namBanHanh &&
          formatNumber2_(vbRows[j].SO_VB) === newSoVb
        ) {
          return { ok: false, error: 'Số văn bản mới (' + newSoVb + ') đã tồn tại trong sổ này.' };
        }
      }
      // Cập nhật CAP_SO tương ứng nếu có
      if (beforeObj.idCapSo) {
        var capRows = readSheetObjects_(capSheet, [
          'idCapSo', 'loaiSo', 'namBanHanh', 'soVb', 'kyHieuVb', 'ngayDuKien',
          'nguoiCap', 'emailNguoiCap', 'thoiDiemCap', 'trangThai', 'idVanBan', 'lyDoHuy', 'thoiDiemHuy'
        ]);
        for (var c = 0; c < capRows.length; c++) {
          if (capRows[c].idCapSo === beforeObj.idCapSo) {
            capSheet.getRange(capRows[c]._rowIndex, 4).setValue(newSoVb);
            break;
          }
        }
      }
    }

    var now = nowIso_();
    var updated = {
      soVb: newSoVb,
      kyHieuVb: data.kyHieuVb !== undefined ? normalizeText_(data.kyHieuVb) : beforeObj.kyHieuVb,
      ngayVb: data.ngayVb !== undefined ? formatSheetDateOnly_(data.ngayVb) : beforeObj.ngayVb,
      tenLoaiTrichYeu: data.tenLoaiTrichYeu !== undefined ? normalizeText_(data.tenLoaiTrichYeu) : beforeObj.tenLoaiTrichYeu,
      nguoiKy: data.nguoiKy !== undefined ? normalizeText_(data.nguoiKy) : beforeObj.nguoiKy,
      noiNhan: data.noiNhan !== undefined ? normalizeText_(data.noiNhan) : beforeObj.noiNhan,
      donViNguoiNhanBanLuu: data.donViNguoiNhanBanLuu !== undefined ? normalizeText_(data.donViNguoiNhanBanLuu) : beforeObj.donViNguoiNhanBanLuu,
      soLuongBan: data.soLuongBan !== undefined ? normalizeText_(data.soLuongBan) : beforeObj.soLuongBan,
      ngayChuyen: data.ngayChuyen !== undefined ? formatSheetDateOnly_(data.ngayChuyen) : beforeObj.ngayChuyen,
      ghiChu: data.ghiChu !== undefined ? normalizeText_(data.ghiChu) : beforeObj.ghiChu
    };

    if (!updated.tenLoaiTrichYeu) return { ok: false, error: 'Tên loại và trích yếu không được để trống.' };

    vbSheet.getRange(target._rowIndex, 3, 1, 10).setValues([[
      updated.soVb,
      updated.kyHieuVb,
      updated.ngayVb,
      updated.tenLoaiTrichYeu,
      updated.nguoiKy,
      updated.noiNhan,
      updated.donViNguoiNhanBanLuu,
      updated.soLuongBan,
      updated.ngayChuyen,
      updated.ghiChu
    ]]);
    vbSheet.getRange(target._rowIndex, 19, 1, 2).setValues([[actor.email, now]]);

    appendLogInternal_(
      ss,
      actor,
      'SUA_VAN_BAN',
      'VAN_BAN',
      docId,
      'Cập nhật văn bản số ' + updated.soVb + (data.lyDoSua ? ' (Lý do: ' + data.lyDoSua + ')' : ''),
      beforeObj,
      updated
    );

    SpreadsheetApp.flush();
    return {
      ok: true,
      document: Object.assign({}, beforeObj, updated, { nguoiCapNhat: actor.email, ngayCapNhat: now })
    };
  } finally {
    lock.releaseLock();
  }
}

function handleListDocuments_(data) {
  var ss = getSpreadsheetOrThrow_();
  var vbSheet = ss.getSheetByName('VAN_BAN');
  var rows = readSheetObjects_(vbSheet, SHEET_HEADERS.VAN_BAN);
  var docs = [];
  for (var i = 0; i < rows.length; i++) {
    var d = mapVanBanRow_(rows[i]);
    if (data && data.namBanHanh && Number(d.namBanHanh) !== Number(data.namBanHanh)) continue;
    if (data && data.loaiSo && d.loaiSo !== String(data.loaiSo)) continue;
    if (data && data.trangThai && d.trangThai !== String(data.trangThai)) continue;
    if (data && data.thang) {
      var m = parseMonthFromDateStr_(d.ngayVb);
      if (m !== Number(data.thang)) continue;
    }
    docs.push(d);
  }
  return { ok: true, documents: docs };
}

function handleGetDocumentHistory_(data) {
  var ss = getSpreadsheetOrThrow_();
  var logSheet = ss.getSheetByName('NHAT_KY');
  var rows = readSheetObjects_(logSheet, SHEET_HEADERS.NHAT_KY);
  var targetId = String(data.id || '');
  var items = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i].ID_DU_LIEU) === targetId) {
      items.push({
        id: rows[i].ID,
        thoiGian: String(rows[i].THOI_GIAN),
        emailNguoiDung: rows[i].EMAIL_NGUOI_DUNG,
        hoTen: rows[i].HO_TEN,
        hanhDong: rows[i].HANH_DONG,
        loaiDuLieu: rows[i].LOAI_DU_LIEU,
        idDuLieu: rows[i].ID_DU_LIEU,
        noiDung: rows[i].NOI_DUNG,
        duLieuTruoc: String(rows[i].DU_LIEU_TRUOC || ''),
        duLieuSau: String(rows[i].DU_LIEU_SAU || '')
      });
    }
  }
  return { ok: true, items: items };
}

function handleGetDashboard_(data) {
  var ss = getSpreadsheetOrThrow_();
  var year = Number((data && data.year) || new Date().getFullYear());

  var vbRows = readSheetObjects_(ss.getSheetByName('VAN_BAN'), SHEET_HEADERS.VAN_BAN);
  var capRows = readSheetObjects_(ss.getSheetByName('CAP_SO'), [
    'idCapSo', 'loaiSo', 'namBanHanh', 'soVb', 'kyHieuVb', 'ngayDuKien',
    'nguoiCap', 'emailNguoiCap', 'thoiDiemCap', 'trangThai', 'idVanBan', 'lyDoHuy', 'thoiDiemHuy'
  ]);
  var dmRows = readSheetObjects_(ss.getSheetByName('DANH_MUC'), SHEET_HEADERS.DANH_MUC);

  var bookMap = {};
  for (var b = 0; b < dmRows.length; b++) {
    if (dmRows[b].NHOM === 'LOAI_SO') {
      bookMap[dmRows[b].MA] = dmRows[b].TEN;
    }
  }

  var totalInYear = 0;
  var issuedInYear = 0;
  var monthCounts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  var bookCounts = {};
  var allYearDocs = [];

  for (var i = 0; i < vbRows.length; i++) {
    var d = mapVanBanRow_(vbRows[i]);
    if (Number(d.namBanHanh) === year) {
      totalInYear++;
      if (d.trangThai !== 'DA_HUY') issuedInYear++;
      var m = parseMonthFromDateStr_(d.ngayVb);
      if (m && m >= 1 && m <= 12) {
        monthCounts[m - 1]++;
      }
      bookCounts[d.loaiSo] = (bookCounts[d.loaiSo] || 0) + 1;
      allYearDocs.push(d);
    }
  }

  var heldNumbers = 0;
  var cancelledNumbers = 0;
  for (var c = 0; c < capRows.length; c++) {
    if (Number(capRows[c].namBanHanh) === year) {
      if (capRows[c].trangThai === 'DANG_GIU') heldNumbers++;
      if (capRows[c].trangThai === 'DA_HUY') cancelledNumbers++;
    }
  }

  var byMonth = [];
  for (var mm = 0; mm < 12; mm++) {
    byMonth.push({ month: mm + 1, count: monthCounts[mm] });
  }

  var byBookType = [];
  var bookKeys = Object.keys(bookMap);
  for (var bk = 0; bk < bookKeys.length; bk++) {
    var code = bookKeys[bk];
    byBookType.push({ loaiSo: code, tenSo: bookMap[code], count: bookCounts[code] || 0 });
  }

  var recentDocuments = allYearDocs.slice(-8).reverse();

  return {
    ok: true,
    stats: {
      year: year,
      totalInYear: totalInYear,
      issuedInYear: issuedInYear,
      heldNumbers: heldNumbers,
      cancelledNumbers: cancelledNumbers,
      byMonth: byMonth,
      byBookType: byBookType,
      recentDocuments: recentDocuments
    }
  };
}

function handleListCatalogs_() {
  var ss = getSpreadsheetOrThrow_();
  var sheet = ss.getSheetByName('DANH_MUC');
  var rows = readSheetObjects_(sheet, SHEET_HEADERS.DANH_MUC);
  var items = [];
  for (var i = 0; i < rows.length; i++) {
    items.push({
      id: String(rows[i].ID),
      nhom: String(rows[i].NHOM),
      ten: String(rows[i].TEN),
      ma: String(rows[i].MA),
      kyHieuMacDinh: String(rows[i].KY_HIEU_MAC_DINH || ''),
      nguoiKyMacDinh: String(rows[i].NGUOI_KY_MAC_DINH || ''),
      trangThai: String(rows[i].TRANG_THAI || 'HOAT_DONG'),
      thuTu: Number(rows[i].THU_TU || i + 1),
      ghiChu: String(rows[i].GHI_CHU || '')
    });
  }
  return { ok: true, items: items };
}

function handleSaveCatalog_(data, actor) {
  var ss = getSpreadsheetOrThrow_();
  var sheet = ss.getSheetByName('DANH_MUC');
  var rows = readSheetObjects_(sheet, SHEET_HEADERS.DANH_MUC);

  var id = normalizeText_(data.id);
  var nhom = normalizeText_(data.nhom);
  var ten = normalizeText_(data.ten);
  var ma = normalizeText_(data.ma) || ten.toUpperCase().replace(/[^A-Z0-9]+/g, '_').slice(0, 24);
  if (!nhom || !ten) return { ok: false, error: 'Nhóm và tên danh mục là bắt buộc.' };

  if (id) {
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].ID) === id) {
        sheet.getRange(rows[i]._rowIndex, 2, 1, 8).setValues([[
          nhom, ten, ma,
          normalizeText_(data.kyHieuMacDinh),
          normalizeText_(data.nguoiKyMacDinh),
          normalizeText_(data.trangThai) || 'HOAT_DONG',
          Number(data.thuTu || rows[i].THU_TU || 1),
          normalizeText_(data.ghiChu)
        ]]);
        appendLogInternal_(ss, actor, 'SUA_DANH_MUC', 'DANH_MUC', id, 'Cập nhật danh mục: ' + ten, rows[i], data);
        return { ok: true, id: id };
      }
    }
    return { ok: false, error: 'Không tìm thấy danh mục.' };
  } else {
    var newId = 'DM-' + Utilities.getUuid().slice(0, 8).toUpperCase();
    sheet.appendRow([
      newId, nhom, ten, ma,
      normalizeText_(data.kyHieuMacDinh),
      normalizeText_(data.nguoiKyMacDinh),
      'HOAT_DONG',
      Number(data.thuTu || rows.length + 1),
      normalizeText_(data.ghiChu)
    ]);
    appendLogInternal_(ss, actor, 'THEM_DANH_MUC', 'DANH_MUC', newId, 'Thêm danh mục: ' + ten, null, data);
    return { ok: true, id: newId };
  }
}

function handleToggleCatalogStatus_(data, actor) {
  var ss = getSpreadsheetOrThrow_();
  var sheet = ss.getSheetByName('DANH_MUC');
  var rows = readSheetObjects_(sheet, SHEET_HEADERS.DANH_MUC);
  var id = normalizeText_(data.id);
  var newStatus = data.trangThai === 'AN' ? 'AN' : 'HOAT_DONG';

  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].ID) === id) {
      sheet.getRange(rows[i]._rowIndex, 7).setValue(newStatus);
      appendLogInternal_(ss, actor, newStatus === 'AN' ? 'AN_DANH_MUC' : 'HIEN_DANH_MUC', 'DANH_MUC', id, 'Đổi trạng thái danh mục ' + rows[i].TEN + ' -> ' + newStatus, rows[i], { trangThai: newStatus });
      return { ok: true };
    }
  }
  return { ok: false, error: 'Không tìm thấy danh mục.' };
}

function handleListUsers_() {
  var ss = getSpreadsheetOrThrow_();
  var sheet = ss.getSheetByName('NGUOI_DUNG');
  var rows = readSheetObjects_(sheet, ['email', 'hoTen', 'vaiTro', 'trangThai', 'ngayTao', 'nguoiTao']);
  var list = [];
  for (var i = 0; i < rows.length; i++) {
    list.push({
      email: String(rows[i].email).toLowerCase().trim(),
      hoTen: String(rows[i].hoTen || ''),
      vaiTro: String(rows[i].vaiTro || 'NGUOI_DUNG'),
      trangThai: String(rows[i].trangThai || 'HOAT_DONG'),
      ngayTao: String(rows[i].ngayTao || ''),
      nguoiTao: String(rows[i].nguoiTao || '')
    });
  }
  return { ok: true, users: list };
}

function handleSaveUser_(data, actor) {
  var email = String(data.email || '').toLowerCase().trim();
  var hoTen = normalizeText_(data.hoTen);
  var vaiTro = normalizeText_(data.vaiTro) || 'NGUOI_DUNG';
  var trangThai = normalizeText_(data.trangThai) || 'HOAT_DONG';

  if (!email || email.indexOf('@') === -1) return { ok: false, error: 'Email không hợp lệ.' };
  if (['ADMIN', 'VAN_THU', 'NGUOI_DUNG'].indexOf(vaiTro) === -1) return { ok: false, error: 'Vai trò không hợp lệ.' };

  var ss = getSpreadsheetOrThrow_();
  var sheet = ss.getSheetByName('NGUOI_DUNG');
  var rows = readSheetObjects_(sheet, ['email', 'hoTen', 'vaiTro', 'trangThai', 'ngayTao', 'nguoiTao']);

  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].email).toLowerCase().trim() === email) {
      sheet.getRange(rows[i]._rowIndex, 2, 1, 3).setValues([[hoTen || rows[i].hoTen, vaiTro, trangThai]]);
      appendLogInternal_(ss, actor, 'CAP_NHAT_NGUOI_DUNG', 'NGUOI_DUNG', email, 'Cập nhật phân quyền ' + email + ' -> ' + vaiTro + ' (' + trangThai + ')', rows[i], data);
      return { ok: true };
    }
  }

  sheet.appendRow([email, hoTen || email.split('@')[0], vaiTro, trangThai, nowIso_(), actor.email]);
  appendLogInternal_(ss, actor, 'THEM_NGUOI_DUNG', 'NGUOI_DUNG', email, 'Thêm người dùng ' + email + ' (' + vaiTro + ')', null, data);
  return { ok: true };
}

function handleListLogs_(data) {
  var ss = getSpreadsheetOrThrow_();
  var sheet = ss.getSheetByName('NHAT_KY');
  var rows = readSheetObjects_(sheet, SHEET_HEADERS.NHAT_KY);
  var limit = Number((data && data.limit) || 250);
  var result = [];
  for (var i = rows.length - 1; i >= 0 && result.length < limit; i--) {
    result.push({
      id: String(rows[i].ID),
      thoiGian: String(rows[i].THOI_GIAN),
      emailNguoiDung: String(rows[i].EMAIL_NGUOI_DUNG),
      hoTen: String(rows[i].HO_TEN),
      hanhDong: String(rows[i].HANH_DONG),
      loaiDuLieu: String(rows[i].LOAI_DU_LIEU),
      idDuLieu: String(rows[i].ID_DU_LIEU),
      noiDung: String(rows[i].NOI_DUNG),
      duLieuTruoc: String(rows[i].DU_LIEU_TRUOC || ''),
      duLieuSau: String(rows[i].DU_LIEU_SAU || '')
    });
  }
  return { ok: true, logs: result };
}

function handleAppendLog_(data, actor) {
  var ss = getSpreadsheetOrThrow_();
  appendLogInternal_(
    ss,
    actor,
    data.hanhDong || 'THAO_TAC',
    data.loaiDuLieu || 'HE_THONG',
    data.idDuLieu || '',
    data.noiDung || '',
    data.duLieuTruoc || null,
    data.duLieuSau || null
  );
  return { ok: true };
}

function handleGetConfig_() {
  var ss = getSpreadsheetOrThrow_();
  var map = getConfigMap_(ss);
  return {
    ok: true,
    config: {
      tenTruong: map.TEN_TRUONG || 'TRƯỜNG TH&THCS BA VÌ',
      coQuanChuQuan: map.CO_QUAN_CHU_QUAN || 'UBND XÃ BA VÌ',
      diaChiTruong: map.DIA_CHI_TRUONG || '',
      nguoiLapSo: map.NGUOI_LAP_SO || '',
      thuTruongDonVi: map.THU_TRUONG_DON_VI || '',
      spreadsheetId: map.SPREADSHEET_ID || ss.getId(),
      driveFolderId: map.DRIVE_FOLDER_ID || PropertiesService.getScriptProperties().getProperty('DRIVE_FOLDER_ID') || '',
      appsScriptUrl: map.APPS_SCRIPT_URL || '',
      quyTacDanhSo: map.QUY_TAC_DANH_SO || 'SMALLEST_UNUSED',
      allowedEmails: map.ALLOWED_EMAILS || ''
    }
  };
}

function handleSaveConfig_(data, actor) {
  var ss = getSpreadsheetOrThrow_();
  var props = PropertiesService.getScriptProperties();
  var before = getConfigMap_(ss);

  var updates = {
    TEN_TRUONG: data.tenTruong || 'TRƯỜNG TH&THCS BA VÌ',
    CO_QUAN_CHU_QUAN: data.coQuanChuQuan || 'UBND XÃ BA VÌ',
    DIA_CHI_TRUONG: data.diaChiTruong || '',
    NGUOI_LAP_SO: data.nguoiLapSo || '',
    THU_TRUONG_DON_VI: data.thuTruongDonVi || '',
    QUY_TAC_DANH_SO: data.quyTacDanhSo || 'SMALLEST_UNUSED',
    ALLOWED_EMAILS: data.allowedEmails || ''
  };
  if (data.spreadsheetId) {
    updates.SPREADSHEET_ID = data.spreadsheetId;
    props.setProperty('SPREADSHEET_ID', data.spreadsheetId);
  }
  if (data.driveFolderId) {
    updates.DRIVE_FOLDER_ID = data.driveFolderId;
    props.setProperty('DRIVE_FOLDER_ID', data.driveFolderId);
  }
  if (data.appsScriptUrl) {
    updates.APPS_SCRIPT_URL = data.appsScriptUrl;
  }

  // Tuyệt đối không lưu secret hoặc token vào sheet CAU_HINH
  saveConfigMap_(ss, updates, actor.email);
  appendLogInternal_(ss, actor, 'CAP_NHAT_CAU_HINH', 'CAU_HINH', 'CAU_HINH', 'Cập nhật cấu hình hệ thống', before, updates);
  return { ok: true };
}

function handleImportDocuments_(data, actor) {
  var rowsToImport = data.rows || [];
  var syncCapSo = !!data.syncCapSo;
  if (!rowsToImport.length) return { ok: false, error: 'Không có dòng dữ liệu hợp lệ để nhập.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var ss = getSpreadsheetOrThrow_();
    var vbSheet = ss.getSheetByName('VAN_BAN');
    var capSheet = ss.getSheetByName('CAP_SO');
    var existingVb = readSheetObjects_(vbSheet, SHEET_HEADERS.VAN_BAN);
    var existingCap = readSheetObjects_(capSheet, [
      'idCapSo', 'loaiSo', 'namBanHanh', 'soVb', 'kyHieuVb', 'ngayDuKien',
      'nguoiCap', 'emailNguoiCap', 'thoiDiemCap', 'trangThai', 'idVanBan', 'lyDoHuy', 'thoiDiemHuy'
    ]);

    var dupMap = {};
    for (var i = 0; i < existingVb.length; i++) {
      var key = String(existingVb[i].LOAI_SO) + '|' + Number(existingVb[i].NAM_BAN_HANH) + '|' + formatNumber2_(existingVb[i].SO_VB);
      dupMap[key] = true;
    }

    var capDupMap = {};
    for (var c = 0; c < existingCap.length; c++) {
      var ck = String(existingCap[c].loaiSo) + '|' + Number(existingCap[c].namBanHanh) + '|' + formatNumber2_(existingCap[c].soVb);
      capDupMap[ck] = true;
    }

    var now = nowIso_();
    var newVbRows = [];
    var newCapRows = [];
    var skipped = 0;

    for (var r = 0; r < rowsToImport.length; r++) {
      var item = rowsToImport[r];
      var soFmt = formatNumber2_(item.soVb);
      var keyItem = String(item.loaiSo) + '|' + Number(item.namBanHanh) + '|' + soFmt;
      if (dupMap[keyItem]) {
        skipped++;
        continue;
      }
      dupMap[keyItem] = true;

      var docId = 'VB-IMP-' + Utilities.getUuid().slice(0, 8).toUpperCase();
      var capId = '';

      if (syncCapSo && !capDupMap[keyItem]) {
        capId = 'CS-IMP-' + Utilities.getUuid().slice(0, 8).toUpperCase();
        capDupMap[keyItem] = true;
        newCapRows.push([
          capId,
          String(item.loaiSo),
          Number(item.namBanHanh),
          soFmt,
          String(item.kyHieuVb || ''),
          String(item.ngayVb || ''),
          'IMPORT_EXCEL',
          actor.email,
          now,
          'DA_BAN_HANH',
          docId,
          '',
          ''
        ]);
      }

      newVbRows.push([
        docId,
        Number(item.stt || newVbRows.length + 1),
        soFmt,
        String(item.kyHieuVb || ''),
        String(item.ngayVb || ''),
        String(item.tenLoaiTrichYeu || ''),
        String(item.nguoiKy || ''),
        String(item.noiNhan || ''),
        String(item.donViNguoiNhanBanLuu || ''),
        String(item.soLuongBan || ''),
        String(item.ngayChuyen || ''),
        String(item.ghiChu || ''),
        String(item.loaiSo),
        Number(item.namBanHanh),
        String(item.ngayVb || ''),
        'DA_BAN_HANH',
        'IMPORT_EXCEL (' + actor.email + ')',
        now,
        actor.email,
        now,
        capId
      ]);
    }

    if (newVbRows.length > 0) {
      vbSheet.getRange(vbSheet.getLastRow() + 1, 1, newVbRows.length, 21).setValues(newVbRows);
    }
    if (newCapRows.length > 0) {
      capSheet.getRange(capSheet.getLastRow() + 1, 1, newCapRows.length, 13).setValues(newCapRows);
    }

    appendLogInternal_(
      ss,
      actor,
      'IMPORT_EXCEL',
      'VAN_BAN',
      'BATCH_IMPORT',
      'Nhập ' + newVbRows.length + ' văn bản từ Excel (bỏ qua trùng: ' + skipped + ', đồng bộ CAP_SO: ' + (syncCapSo ? 'Có' : 'Không') + ')',
      null,
      { imported: newVbRows.length, skipped: skipped, syncCapSo: syncCapSo }
    );

    SpreadsheetApp.flush();
    return { ok: true, importedCount: newVbRows.length, skippedCount: skipped };
  } finally {
    lock.releaseLock();
  }
}

function handleUploadDriveFile_(data, actor) {
  var ss = getSpreadsheetOrThrow_();
  var driveInfo = ensureDriveFolders_();
  var folderKey = data.targetFolderKey || 'PDF_SO_THEO_DOI';
  var targetFolderId = driveInfo.subfolders[folderKey] || driveInfo.rootFolderId;
  var targetFolder = DriveApp.getFolderById(targetFolderId);

  var bytes = Utilities.base64Decode(data.base64Data);
  var blob = Utilities.newBlob(bytes, data.mimeType || 'application/pdf', data.fileName);
  var createdFile = targetFolder.createFile(blob);

  appendLogInternal_(
    ss,
    actor,
    data.logAction || 'LUU_FILE_DRIVE',
    folderKey,
    createdFile.getId(),
    'Lưu file lên Google Drive (' + folderKey + '): ' + data.fileName,
    null,
    { fileId: createdFile.getId(), url: createdFile.getUrl(), fileName: data.fileName }
  );

  return {
    ok: true,
    fileId: createdFile.getId(),
    fileName: createdFile.getName(),
    webViewLink: createdFile.getUrl()
  };
}

function handleListBackups_() {
  var ss = getSpreadsheetOrThrow_();
  var sheet = ss.getSheetByName('SAO_LUU');
  var rows = readSheetObjects_(sheet, SHEET_HEADERS.SAO_LUU);
  var items = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    items.push({
      id: String(rows[i].ID),
      thoiGian: String(rows[i].THOI_GIAN),
      tenFile: String(rows[i].TEN_FILE),
      loaiSaoLuu: String(rows[i].LOAI_SAO_LUU),
      nam: String(rows[i].NAM),
      driveFileId: String(rows[i].DRIVE_FILE_ID),
      driveUrl: String(rows[i].DRIVE_URL),
      nguoiThucHien: String(rows[i].NGUOI_THUC_HIEN),
      ghiChu: String(rows[i].GHI_CHU)
    });
  }
  return { ok: true, backups: items };
}

function handleCreateBackup_(data, actor) {
  var ss = getSpreadsheetOrThrow_();
  var driveInfo = ensureDriveFolders_();
  var backupFolder = DriveApp.getFolderById(driveInfo.subfolders.SAO_LUU);
  var yearFilter = data && data.year ? String(data.year) : 'TAT_CA';

  var stamp = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy_MM_dd_HHmm');
  var backupName = 'BACKUP_SO_VAN_BAN_NAM_' + (yearFilter === 'TAT_CA' ? stamp : yearFilter + '_' + stamp);

  var sourceFile = DriveApp.getFileById(ss.getId());
  var copiedFile = sourceFile.makeCopy(backupName, backupFolder);

  // Nếu sao lưu theo năm cụ thể, lọc sheet VAN_BAN và CAP_SO trong bản sao để chỉ giữ năm đó
  if (yearFilter !== 'TAT_CA') {
    var copiedSs = SpreadsheetApp.openById(copiedFile.getId());
    var vbCopy = copiedSs.getSheetByName('VAN_BAN');
    if (vbCopy && vbCopy.getLastRow() > 1) {
      var vbVals = vbCopy.getDataRange().getValues();
      var filteredVb = [vbVals[0]];
      for (var i = 1; i < vbVals.length; i++) {
        if (String(vbVals[i][13]) === yearFilter) {
          filteredVb.push(vbVals[i]);
        }
      }
      vbCopy.clearContents();
      vbCopy.getRange(1, 1, filteredVb.length, filteredVb[0].length).setValues(filteredVb);
    }
  }

  var backupId = 'BK-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  var now = nowIso_();
  var slSheet = ss.getSheetByName('SAO_LUU');
  slSheet.appendRow([
    backupId,
    now,
    backupName,
    data.type || 'GOOGLE_SHEETS_COPY',
    yearFilter,
    copiedFile.getId(),
    copiedFile.getUrl(),
    actor.email,
    data.ghiChu || 'Sao lưu thủ công từ hệ thống'
  ]);

  appendLogInternal_(
    ss,
    actor,
    'SAO_LUU_DU_LIEU',
    'SAO_LUU',
    backupId,
    'Tạo bản sao lưu Google Sheets: ' + backupName,
    null,
    { driveFileId: copiedFile.getId(), url: copiedFile.getUrl() }
  );

  return {
    ok: true,
    backup: {
      id: backupId,
      thoiGian: now,
      tenFile: backupName,
      loaiSaoLuu: data.type || 'GOOGLE_SHEETS_COPY',
      nam: yearFilter,
      driveFileId: copiedFile.getId(),
      driveUrl: copiedFile.getUrl(),
      nguoiThucHien: actor.email,
      ghiChu: data.ghiChu || ''
    }
  };
}

function handleDiagnose_(data) {
  var props = PropertiesService.getScriptProperties();
  var ssId = (data && data.spreadsheetId) || props.getProperty('SPREADSHEET_ID') || '';
  var folderId = (data && data.driveFolderId) || props.getProperty('DRIVE_FOLDER_ID') || '';

  if (data && data.spreadsheetId) props.setProperty('SPREADSHEET_ID', data.spreadsheetId);
  if (data && data.driveFolderId) props.setProperty('DRIVE_FOLDER_ID', data.driveFolderId);

  var driveOk = false;
  var driveError = '';
  var rootFolder = null;
  var subfoldersFound = [];
  var missingSubfolders = [];
  if (folderId) {
    try {
      rootFolder = DriveApp.getFolderById(folderId);
      if (rootFolder.isTrashed()) {
        driveError = 'Thư mục Google Drive hiện đang nằm trong Thùng rác.';
        rootFolder = null;
      } else {
        for (var i = 0; i < SUBFOLDER_NAMES.length; i++) {
          var subName = SUBFOLDER_NAMES[i];
          var it = rootFolder.getFoldersByName(subName);
          if (it.hasNext()) {
            subfoldersFound.push(subName);
          } else {
            missingSubfolders.push(subName);
          }
        }
        driveOk = missingSubfolders.length === 0;
        if (!driveOk) {
          driveError = 'Thiếu thư mục con trên Drive: ' + missingSubfolders.join(', ');
        }
      }
    } catch (e) {
      driveError = e && e.message ? e.message : String(e);
    }
  } else {
    driveError = 'Chưa có GOOGLE_DRIVE_FOLDER_ID (cần chạy Khởi tạo Drive & Sheets).';
  }

  var sheetsOk = false;
  var sheetsError = '';
  var ss = null;
  var expectedSheets = Object.keys(SHEET_HEADERS);
  var sheetsFound = [];
  var missingSheets = [];
  var vanBanRows = 0;
  var capSoRows = 0;
  var nguoiDungRows = 0;

  if (ssId) {
    try {
      ss = SpreadsheetApp.openById(ssId);
      for (var s = 0; s < expectedSheets.length; s++) {
        var sheetName = expectedSheets[s];
        var sh = ss.getSheetByName(sheetName);
        if (sh) {
          sheetsFound.push(sheetName);
        } else {
          missingSheets.push(sheetName);
        }
      }
      var vbSheet = ss.getSheetByName('VAN_BAN');
      var capSheet = ss.getSheetByName('CAP_SO');
      var userSheet = ss.getSheetByName('NGUOI_DUNG');
      vanBanRows = vbSheet ? Math.max(0, vbSheet.getLastRow() - 1) : 0;
      capSoRows = capSheet ? Math.max(0, capSheet.getLastRow() - 1) : 0;
      nguoiDungRows = userSheet ? Math.max(0, userSheet.getLastRow() - 1) : 0;
      sheetsOk = missingSheets.length === 0;
      if (!sheetsOk) {
        sheetsError = 'Thiếu sheet trong file CSDL: ' + missingSheets.join(', ');
      }
    } catch (e) {
      sheetsError = e && e.message ? e.message : String(e);
    }
  } else {
    sheetsError = 'Chưa có GOOGLE_SPREADSHEET_ID (cần chạy Khởi tạo Drive & Sheets).';
  }

  var lockServiceOk = false;
  var numberingOk = false;
  var numberingError = '';
  var sampleNextNumber = '';
  var lock = LockService.getScriptLock();
  try {
    if (lock.tryLock(3000)) {
      lockServiceOk = true;
      lock.releaseLock();
    } else {
      numberingError = 'Không thể lấy khóa LockService trong 3 giây.';
    }
  } catch (e) {
    numberingError = e && e.message ? e.message : String(e);
  }

  if (lockServiceOk && ss && sheetsOk) {
    try {
      var cfg = getConfigMap_(ss);
      var currentYear = new Date().getFullYear();
      var nextInfo = computeNextNumber_(ss, 'VB_NHA_TRUONG', currentYear, cfg.QUY_TAC_DANH_SO || 'SMALLEST_UNUSED');
      sampleNextNumber = nextInfo.formatted + ' (Sổ nhà trường ' + currentYear + ')';
      numberingOk = true;
    } catch (e) {
      numberingError = e && e.message ? e.message : String(e);
    }
  } else if (lockServiceOk && !sheetsOk) {
    numberingError = 'LockService sẵn sàng nhưng chưa có đủ cấu trúc Google Sheets để đọc CAP_SO.';
  }

  return {
    ok: true,
    appsScriptVersion: '1.1',
    googleSheets: {
      ok: sheetsOk,
      spreadsheetId: ss ? ss.getId() : ssId,
      spreadsheetUrl: ss ? ss.getUrl() : '',
      sheetsFound: sheetsFound,
      missingSheets: missingSheets,
      vanBanRows: vanBanRows,
      capSoRows: capSoRows,
      nguoiDungRows: nguoiDungRows,
      error: sheetsError
    },
    googleDrive: {
      ok: driveOk,
      driveFolderId: rootFolder ? rootFolder.getId() : folderId,
      driveFolderUrl: rootFolder ? rootFolder.getUrl() : '',
      subfoldersFound: subfoldersFound,
      missingSubfolders: missingSubfolders,
      error: driveError
    },
    numbering: {
      ok: numberingOk,
      lockServiceOk: lockServiceOk,
      sampleNextNumber: sampleNextNumber,
      error: numberingError
    }
  };
}

/**
 * Trigger tự động sao lưu hằng ngày / hằng tuần.
 * Cài đặt trong Apps Script: Triggers -> Add Trigger -> autoBackupTrigger -> Time-driven.
 */
function autoBackupTrigger() {
  handleCreateBackup_(
    { type: 'AUTO_TRIGGER', year: 'TAT_CA', ghiChu: 'Sao lưu tự động định kỳ Apps Script' },
    { email: 'auto-trigger@apps-script', name: 'Tự động định kỳ' }
  );
}
