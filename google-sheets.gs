/**
 * DECATELIA — приём заявок с лендинга в Google Таблицу.
 *
 * Как подключить:
 * 1. Создайте Google Таблицу.
 * 2. Расширения → Apps Script, удалите код-заглушку и вставьте этот файл.
 * 3. Сохраните проект.
 * 4. Развернуть → Новое развертывание → Веб-приложение:
 *    - запуск от имени: «Вы»;
 *    - доступ: «Все».
 * 5. Скопируйте URL веб-приложения и вставьте в script.js в константу LEADS_ENDPOINT.
 * 6. Отправьте тестовую заявку и проверьте лист «Decatelia».
 *
 * Если меняли код после развертывания, создайте новую версию:
 * Развернуть → Управление развертываниями → карандаш → Новая версия.
 */

const SHEET_NAME = 'Decatelia';
const DUPLICATE_WINDOW_SECONDS = 120;
const MAX_LEADS_PER_HOUR = 40;

function doPost(e) {
  const lock = LockService.getScriptLock();

  try {
    lock.waitLock(10000);

    const params = e.parameter || {};

    // Honeypot: скрытое поле заполняют только боты.
    if (String(params.website || '').trim()) {
      return json({ ok: true });
    }

    const phone = normalizePhone(params.phone);
    const source = String(params.source || 'site').slice(0, 40);

    if (!phone) {
      return json({ ok: false, error: 'phone' });
    }

    const cache = CacheService.getScriptCache();

    // Общий лимит заявок в час — защита от массового спама.
    const hourKey = 'leads:' + Math.floor(Date.now() / 3600000);
    const hourly = Number(cache.get(hourKey) || 0);
    if (hourly >= MAX_LEADS_PER_HOUR) {
      return json({ ok: false, error: 'limit' });
    }

    const cacheKey = 'lead:' + phone + ':' + source;
    if (cache.get(cacheKey)) {
      return json({ ok: true, duplicate: true });
    }

    const sheet = getSheet();
    sheet.appendRow([
      new Date(),
      String(params.name || '').slice(0, 120),
      '+' + phone,
      String(params.comment || '').slice(0, 500),
      source,
      String(params.page || '').slice(0, 300)
    ]);

    cache.put(cacheKey, '1', DUPLICATE_WINDOW_SECONDS);
    cache.put(hourKey, String(hourly + 1), 3600);

    return json({ ok: true });
  } catch (error) {
    return json({ ok: false, error: String(error) });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function doGet() {
  return json({ ok: true, service: 'decatelia-leads' });
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['Дата', 'Имя', 'Телефон', 'Комментарий', 'Источник', 'Страница']);
    sheet.getRange('A1:F1').setFontWeight('bold');
    sheet.setFrozenRows(1);
    sheet.setColumnWidth(1, 160);
    sheet.setColumnWidth(2, 160);
    sheet.setColumnWidth(3, 150);
    sheet.setColumnWidth(4, 360);
    sheet.setColumnWidth(5, 110);
    sheet.setColumnWidth(6, 320);
  }

  return sheet;
}

function normalizePhone(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 11 && digits[0] === '8') digits = '7' + digits.slice(1);
  if (digits.length === 11 && digits[0] === '7') return digits;
  return '';
}

function json(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
