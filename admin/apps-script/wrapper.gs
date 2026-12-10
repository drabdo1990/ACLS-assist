// ---------------------------------------------------------------------------
// Apps Script glue. Container-bound: create the script from the admin's Google Sheet
// (Extensions → Apps Script), so SpreadsheetApp.getActiveSpreadsheet() is the sheet.
// Everything above this line is src/admin/sheetCore.js (pure, unit-tested).
// ---------------------------------------------------------------------------

const CODES_SHEET = 'Codes';
const UNITS_SHEET = 'Units';
const DASH_SHEET = 'Dashboard';
const CHECKBOX_ROWS = 5000; // pre-formatted data rows on the Codes sheet
const GROUP_ROWS = 600; // Dashboard unit/month rows that have formulas; a warning shows when more groups exist
const UNIT_ROWS = 100; // "Last upload" rows that have formulas

/** Opening the web-app URL in a browser answers "ok" (a quick deployment check). */
function doGet() {
  return ContentService.createTextOutput('ok');
}

function doPost(e) {
  let result;
  try {
    const sheet = makeAdapter_(SpreadsheetApp.getActiveSpreadsheet());
    // Bad requests are answered before the lock is taken, so a flood of them cannot queue real uploads behind it.
    const checked = checkUpload(e && e.postData ? e.postData.contents : '', sheet);
    if (!checked.ok) {
      result = checked;
    } else {
      const lock = LockService.getScriptLock();
      if (!lock.tryLock(25000)) {
        result = { ok: false, error: 'busy' };
      } else {
        try {
          result = applyUpload(checked.payload, checked.unit, sheet, Date.now());
        } finally {
          lock.releaseLock();
        }
      }
    }
  } catch (err) {
    console.error(err);
    result = { ok: false, error: 'server' };
  }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

function makeAdapter_(ss) {
  const codes = ss.getSheetByName(CODES_SHEET) || ss.insertSheet(CODES_SHEET);
  const units = ss.getSheetByName(UNITS_SHEET);

  function headers_() {
    const n = codes.getLastColumn();
    return n === 0 ? [] : codes.getRange(1, 1, 1, n).getValues()[0].map(String);
  }

  // Not getLastRow(): pre-inserted admin checkboxes make every row "used".
  function nextFreeRow_(h) {
    const c = h.indexOf('record_id') + 1;
    if (!c) return 2;
    const n = Math.max(1, codes.getMaxRows() - 1);
    const vals = codes.getRange(2, c, n, 1).getValues();
    for (let i = vals.length - 1; i >= 0; i--) if (vals[i][0] !== '') return i + 3;
    return 2;
  }

  return {
    readHeaders: headers_,
    addHeaders: function (names) {
      codes.getRange(1, headers_().length + 1, 1, names.length).setValues([names]);
    },
    findRow: function (name, value) {
      const c = headers_().indexOf(name) + 1;
      if (!c) return null;
      const n = Math.max(1, codes.getMaxRows() - 1);
      const vals = codes.getRange(2, c, n, 1).getValues();
      for (let i = 0; i < vals.length; i++) if (String(vals[i][0]) === value) return i + 2;
      return null;
    },
    readCell: function (row, name) {
      const c = headers_().indexOf(name) + 1;
      return c ? codes.getRange(row, c).getValue() : null;
    },
    appendRow: function (cells) {
      const h = headers_();
      const row = nextFreeRow_(h);
      if (row > codes.getMaxRows()) codes.insertRowsAfter(codes.getMaxRows(), 100);
      const range = codes.getRange(row, 1, 1, h.length);
      const current = range.getValues()[0];
      range.setValues([
        h.map(function (n, i) {
          return Object.prototype.hasOwnProperty.call(cells, n) ? cells[n] : current[i]; // admin cells keep their value
        }),
      ]);
    },
    updateCells: function (row, cells) {
      const h = headers_();
      const range = codes.getRange(row, 1, 1, h.length);
      const current = range.getValues()[0];
      range.setValues([
        h.map(function (n, i) {
          return Object.prototype.hasOwnProperty.call(cells, n) ? cells[n] : current[i];
        }),
      ]);
    },
    countUpload: function (unitName, hour) {
      // The script lock is held, so read-then-put cannot race; the key is bucketed per hour and expires after two.
      const cache = CacheService.getScriptCache();
      const k = 'up:' + hour + ':' + unitName.slice(0, 100);
      const n = Number(cache.get(k) || 0) + 1;
      cache.put(k, String(n), 7200);
      return n;
    },
    readUnits: function () {
      if (!units || units.getLastRow() < 2) return [];
      const v = units.getDataRange().getValues();
      const hd = v[0].map(String);
      const k = hd.indexOf('enrollment_key');
      const u = hd.indexOf('unit_name');
      const a = hd.indexOf('active');
      return v.slice(1).map(function (r) {
        return { key: k < 0 ? '' : r[k], unit: u < 0 ? '' : r[u], active: a < 0 ? false : r[a] };
      });
    },
  };
}

function letter_(n) {
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/**
 * Run once from the editor (Run → setupAdminSheet): creates the Codes / Units / Dashboard tabs,
 * headers, dropdowns, checkboxes and the Dashboard formulas. Safe to re-run: it never clears data.
 */
function setupAdminSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const codes = ss.getSheetByName(CODES_SHEET) || ss.insertSheet(CODES_SHEET);
  const units = ss.getSheetByName(UNITS_SHEET) || ss.insertSheet(UNITS_SHEET);
  const dash = ss.getSheetByName(DASH_SHEET) || ss.insertSheet(DASH_SHEET);
  const last = CHECKBOX_ROWS + 1;

  // --- Codes ---
  const all = DEVICE_COLUMNS.concat(ADMIN_COLUMNS);
  if (codes.getLastColumn() === 0) codes.getRange(1, 1, 1, all.length).setValues([all]);
  // Upgrade-safe: a sheet made by an older script lacks newer device columns (e.g. population).
  // Append them so the Dashboard formulas below can reference every column — existing columns and
  // rows are never moved or cleared.
  const existingHeader = codes.getRange(1, 1, 1, codes.getLastColumn()).getValues()[0].map(String);
  const missingCols = missingDeviceColumns(existingHeader);
  if (missingCols.length) codes.getRange(1, existingHeader.length + 1, 1, missingCols.length).setValues([missingCols]);
  codes.setFrozenRows(1);
  if (codes.getMaxRows() < last) codes.insertRowsAfter(codes.getMaxRows(), last - codes.getMaxRows());
  const header = codes.getRange(1, 1, 1, codes.getLastColumn()).getValues()[0].map(String);
  const col = function (name) {
    return header.indexOf(name) + 1;
  };
  ['record_id', 'device_id', 'start_iso', 'start_month'].forEach(function (n) {
    if (col(n)) codes.getRange(2, col(n), CHECKBOX_ROWS, 1).setNumberFormat('@'); // keep as text: no date parsing
  });
  const list = function (values) {
    return SpreadsheetApp.newDataValidation().requireValueInList(values, true).setAllowInvalid(false).build();
  };
  if (col('issue_category')) codes.getRange(2, col('issue_category'), CHECKBOX_ROWS, 1).setDataValidation(list(ISSUE_CATEGORIES));
  if (col('action_status')) codes.getRange(2, col('action_status'), CHECKBOX_ROWS, 1).setDataValidation(list(ACTION_STATUSES));
  ['reviewed', 'exclude'].forEach(function (n) {
    if (col(n)) codes.getRange(2, col(n), CHECKBOX_ROWS, 1).insertCheckboxes();
  });

  // --- Units ---
  if (units.getLastColumn() === 0) units.getRange(1, 1, 1, 3).setValues([['enrollment_key', 'unit_name', 'active']]);
  units.setFrozenRows(1);
  // Text, not number: Sheets turns a key like 00123456 or 12345e67 into a number that no longer matches the link's key.
  // Set before the admin types keys; re-running setup does not repair a key already converted (retype it).
  units.getRange(2, 1, 200, 1).setNumberFormat('@');
  units.getRange(2, 3, 200, 1).insertCheckboxes();

  // --- Dashboard (formulas; verify in Sheets after the first real upload) ---
  const R = function (name) {
    if (!col(name)) throw new Error('Codes sheet has no "' + name + '" column — re-run setupAdminSheet');
    const c = letter_(col(name));
    return 'Codes!$' + c + '$2:$' + c; // open-ended: rows past CHECKBOX_ROWS must still be counted
  };
  // A row the admin marked as a duplicate of another code is left out, like `exclude`. Guarded so a sheet
  // that somehow lacks the column still sets up.
  const noDup = col('duplicate_of') ? ',' + R('duplicate_of') + '=""' : '';
  const real =
    R('training') + '<>TRUE,' + R('void') + '<>TRUE,' + R('exclude') + '<>TRUE,' + R('outcome') + '<>"incomplete"' + noDup;
  // Population selector (C2/D2): all / adult / pediatric — like the month filter, it narrows every row.
  dash.getRange('C2').setValue('Population:');
  dash.getRange('D2').setDataValidation(list(['all', 'adult', 'pediatric']));
  dash.getRange('D2').setValue('all');
  const pop = 'IF($D$2="all",TRUE,IF(' + R('population') + '="",($D$2="adult"),' + R('population') + '=$D$2))';
  const grp = R('unit') + '=$A5,' + R('start_month') + '=$B5,' + pop + ',' + real;
  const med = function (name) {
    return '=IF($A5="","",IFERROR(MEDIAN(FILTER(' + R(name) + ',' + grp + ',' + R(name) + '<>""))/1000,"—"))';
  };
  dash.getRange('A1').setValue('ResusCode — admin dashboard');
  dash.getRange('A2').setValue(
    'Training, void, "exclude" and "duplicate_of" rows and incomplete codes are left out. ROSC = any ROSC (rosc or rosc_then_terminated). Times in seconds from activation, as logged.',
  );
  dash.getRange('A4:H4').setValues([['Unit', 'Month', 'Codes', 'Any ROSC', 'ROSC rate', 'Median first epi (s)', 'Median first shock (s)', 'Median arrest (s)']]);
  dash.getRange('A5').setFormula(
    '=IFERROR(SORT(UNIQUE(FILTER({' + R('unit') + ',' + R('start_month') + '},' + R('unit') + '<>"",' + pop + ',' + real + '))),"")',
  );
  const rows = GROUP_ROWS;
  dash.getRange('A3').setFormula('=IF(COUNTA($A$5:$A)>' + rows + ',"WARNING: more than ' + rows + ' unit/month groups — the rows past ' + rows + ' have no numbers. Raise GROUP_ROWS in the script and re-run setupAdminSheet.","")');
  const f = [];
  for (let i = 0; i < rows; i++) {
    const r = i + 5;
    const g = grp.replace(/\$A5/g, '$A' + r).replace(/\$B5/g, '$B' + r);
    const m = function (name) {
      return med(name).replace(/\$A5/g, '$A' + r).replace(/\$B5/g, '$B' + r);
    };
    f.push([
      '=IF($A' + r + '="","",IFERROR(ROWS(FILTER(' + R('record_id') + ',' + g + ')),0))',
      '=IF($A' + r + '="","",IFERROR(ROWS(FILTER(' + R('record_id') + ',' + g + ',((' + R('outcome') + '="rosc")+(' + R('outcome') + '="rosc_then_terminated"))>0)),0))',
      '=IF($A' + r + '="","",IF(C' + r + '=0,"",D' + r + '/C' + r + '))',
      m('first_epi_ms'),
      m('first_shock_ms'),
      m('arrest_ms'),
    ]);
  }
  dash.getRange(5, 3, rows, 6).setFormulas(f);
  dash.getRange(5, 5, rows, 1).setNumberFormat('0%');

  // issue categories (reviewed codes only)
  dash.getRange('J4:K4').setValues([['Issue category', 'Codes']]);
  dash.getRange(5, 10, ISSUE_CATEGORIES.length, 1).setValues(ISSUE_CATEGORIES.map(function (c) { return [c]; }));
  const issue = [];
  for (let i = 0; i < ISSUE_CATEGORIES.length; i++) {
    issue.push([
      '=COUNTIFS(' + R('issue_category') + ',$J' + (5 + i) + ',' + R('exclude') + ',"<>TRUE",' + R('training') + ',"<>TRUE",' + R('void') + ',"<>TRUE"' +
        (col('duplicate_of') ? ',' + R('duplicate_of') + ',""' : '') + ')',
    ]);
  }
  dash.getRange(5, 11, ISSUE_CATEGORIES.length, 1).setFormulas(issue);

  // last upload per unit (shows silent units, e.g. when replies are unreadable)
  dash.getRange('M4:N4').setValues([['Unit', 'Last upload']]);
  dash.getRange('M5').setFormula('=IFERROR(SORT(UNIQUE(FILTER(' + R('unit') + ',' + R('unit') + '<>""))),"")');
  const lastUp = [];
  for (let i = 0; i < UNIT_ROWS; i++) {
    const r = i + 5;
    lastUp.push(['=IF($M' + r + '="","",IFERROR(INDEX(SORT(FILTER(' + R('last_upload_iso') + ',' + R('unit') + '=$M' + r + '),1,FALSE),1),""))']);
  }
  dash.getRange('M3').setFormula('=IF(COUNTA($M$5:$M)>' + UNIT_ROWS + ',"WARNING: more than ' + UNIT_ROWS + ' units — raise UNIT_ROWS in the script and re-run setupAdminSheet.","")');
  dash.getRange(5, 14, UNIT_ROWS, 1).setFormulas(lastUp);
}
