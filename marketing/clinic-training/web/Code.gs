// Attendance logger for the "Going paperless" training page.
// Paste into the attendance sheet: Extensions → Apps Script, replace everything, save,
// then Deploy → New deployment → Web app, Execute as: Me, Who has access: Anyone.
// One row per person (matched on email). Columns:
// A Signed in | B Last activity | C First name | D Last name | E Role | F Practice | G Email
// H Watched | I Completed | J Completed on | K Visits | L Quiz score | M Certificate ID
// "Completed" means the whole video was watched and the 10 questions were answered.

var TAB = 'Attendance';
var SHEET_ID = '1OfH01xu_HtWuO1oqMx29jB9KqGvmoxmmo6sRYHG2WMY';

// Run this one from the editor (pick "checkSetup" next to Debug, then Run) to grant access
// and confirm the script can see the sheet. Don't run doPost: it only works when the page calls it.
function checkSetup() {
  var sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName(TAB);
  if (!sh) throw new Error('No tab called "' + TAB + '" in the sheet');
  Logger.log('OK: can see "' + TAB + '" with ' + (sh.getLastRow() - 1) + ' people signed in.');
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (!e || !e.postData) return reply('doPost runs when the training page sends data. To test, run checkSetup instead.');
    var d = JSON.parse(e.postData.contents);
    var email = clean(d.email).toLowerCase();
    if (!email || email.indexOf('@') < 1) return reply('bad email');
    var sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName(TAB);
    var now = new Date();
    var row = findRow(sh, email);

    if (d.type === 'signin') {
      if (row) {
        sh.getRange(row, 2, 1, 5).setValues([[now, clean(d.firstname), clean(d.lastname), clean(d.role), clean(d.company)]]);
        var visits = sh.getRange(row, 11);
        visits.setValue((Number(visits.getValue()) || 0) + 1);
      } else {
        sh.appendRow([now, now, clean(d.firstname), clean(d.lastname), clean(d.role), clean(d.company), email, 0, 'No', '', 1]);
      }
    } else if (d.type === 'progress') {
      var pct = Math.max(0, Math.min(100, Number(d.pct) || 0)) / 100;
      if (!row) {
        sh.appendRow([now, now, '', '', '', '', email, 0, 'No', '', 1]);
        row = sh.getLastRow();
      }
      var watched = sh.getRange(row, 8);
      if (pct > (Number(watched.getValue()) || 0)) watched.setValue(pct);
      sh.getRange(row, 2).setValue(now);
    } else if (d.type === 'quiz') {
      if (!row) {
        sh.appendRow([now, now, '', '', '', '', email, 1, 'No', '', 1]);
        row = sh.getLastRow();
      }
      var total = Number(d.total) || 10;
      var score = Math.max(0, Math.min(total, Number(d.score) || 0));
      sh.getRange(row, 2).setValue(now);
      sh.getRange(row, 8).setValue(1); // the quiz only opens after the whole video
      if (sh.getRange(row, 9).getValue() !== 'Yes') sh.getRange(row, 9, 1, 2).setValues([['Yes', now]]);
      sh.getRange(row, 12, 1, 2).setValues([[score + '/' + total, clean(d.certId)]]);
    }
    return reply('ok');
  } finally {
    lock.releaseLock();
  }
}

function doGet() { return reply('Attendance logger is running.'); }

function findRow(sh, email) {
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var emails = sh.getRange(2, 7, last - 1, 1).getValues();
  for (var i = 0; i < emails.length; i++) {
    if (String(emails[i][0]).toLowerCase() === email) return i + 2;
  }
  return 0;
}

// Plain text only, capped, and never read as a formula.
function clean(v) {
  var s = String(v == null ? '' : v).trim().slice(0, 200);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function reply(text) { return ContentService.createTextOutput(text); }
