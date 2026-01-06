// ===================================
// GOOGLE APPS SCRIPT - PIP AKTIVASI
// ===================================
// Copy semua kode ini ke Google Apps Script
// (Extensions > Apps Script di Google Sheets)

const SPREADSHEET_ID = '13o3BF34YcqYk-kaoZVwgbyH2ov6UMiwrTfOdFSWXqJI';
const SHEET_NAME = 'Data';

// Handle all requests
function doGet(e) {
  return handleRequest(e);
}

function doPost(e) {
  return handleRequest(e);
}

function handleRequest(e) {
  const action = e.parameter.action;
  let result;
  
  try {
    switch(action) {
      case 'getData':
        result = getData();
        break;
      case 'updateStudent':
        result = updateStudent(e.parameter);
        break;
      case 'initData':
        result = initializeData(JSON.parse(e.parameter.data));
        break;
      default:
        result = { error: 'Invalid action' };
    }
  } catch (error) {
    result = { error: error.toString() };
  }
  
  return ContentService
    .createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

// Get all data from sheet
function getData() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_NAME);
  
  if (!sheet || sheet.getLastRow() < 2) {
    return { students: [], schools: [] };
  }
  
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const students = [];
  const schoolsMap = {};
  
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const student = {};
    headers.forEach((header, index) => {
      student[header] = row[index];
    });
    students.push(student);
    
    // Collect unique schools
    if (student.npsn && student.sekolah) {
      schoolsMap[student.npsn] = student.sekolah;
    }
  }
  
  const schools = Object.entries(schoolsMap).map(([npsn, name]) => ({
    npsn: npsn,
    name: name
  })).sort((a, b) => a.name.localeCompare(b.name));
  
  return { 
    students: students, 
    schools: schools,
    lastUpdated: new Date().toISOString()
  };
}

// Update single student
function updateStudent(params) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_NAME);
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  
  const idCol = headers.indexOf('id');
  const statusCol = headers.indexOf('statusAktivasi');
  const hasilCol = headers.indexOf('hasilPengecekan');
  const updatedByCol = headers.indexOf('updatedBy');
  const updatedAtCol = headers.indexOf('updatedAt');
  
  for (let i = 1; i < data.length; i++) {
    if (data[i][idCol] === params.id) {
      sheet.getRange(i + 1, statusCol + 1).setValue(params.statusAktivasi || '');
      sheet.getRange(i + 1, hasilCol + 1).setValue(params.hasilPengecekan || '');
      sheet.getRange(i + 1, updatedByCol + 1).setValue(params.updatedBy || '');
      sheet.getRange(i + 1, updatedAtCol + 1).setValue(new Date().toISOString());
      return { success: true, message: 'Data updated successfully' };
    }
  }
  
  return { success: false, message: 'Student not found' };
}

// Initialize data from JSON (run once)
function initializeData(jsonData) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = ss.getSheetByName(SHEET_NAME);
  
  // Create sheet if not exists
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  } else {
    sheet.clear();
  }
  
  if (!jsonData.students || jsonData.students.length === 0) {
    return { success: false, message: 'No students data' };
  }
  
  // Headers
  const headers = ['id', 'npsn', 'sekolah', 'nama', 'nisn', 'kelas', 'namaIbu', 'statusAktivasi', 'hasilPengecekan', 'updatedBy', 'updatedAt'];
  sheet.appendRow(headers);
  
  // Data rows
  jsonData.students.forEach(student => {
    const row = headers.map(h => student[h] || '');
    sheet.appendRow(row);
  });
  
  // Format header
  sheet.getRange(1, 1, 1, headers.length)
    .setBackground('#4285f4')
    .setFontColor('white')
    .setFontWeight('bold');
  
  // Auto-resize columns
  headers.forEach((_, i) => sheet.autoResizeColumn(i + 1));
  
  // Freeze header row
  sheet.setFrozenRows(1);
  
  return { success: true, message: `Imported ${jsonData.students.length} students` };
}

// Menu untuk import data manual
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('PIP Tools')
    .addItem('Import Data dari JSON', 'showImportDialog')
    .addToUi();
}

function showImportDialog() {
  const html = HtmlService.createHtmlOutputFromFile('ImportDialog')
    .setWidth(400)
    .setHeight(300);
  SpreadsheetApp.getUi().showModalDialog(html, 'Import Data');
}
