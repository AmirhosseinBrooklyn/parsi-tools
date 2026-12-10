import test from 'node:test';
import assert from 'node:assert/strict';
import {digits, normalize, clean, halfSpace, format, count} from '../site/text.mjs';
import {addDays, convertDate, dateString, daysBetween, monthInfo, parseDate, today} from '../site/calendar.mjs';
import {money} from '../site/money.mjs';
import {mobile, nationalId, formatJson, urlCodec, compareLines, password, passwordSets} from '../site/utilities.mjs';

test('digits accept Latin, Persian and Arabic-Indic forms and preserve punctuation', () => {
  assert.equal(digits('0-١٢۳۴.۵۶۷۸۹', 'fa'), '۰-۱۲۳۴.۵۶۷۸۹');
  assert.equal(digits('سال ۱۴۰۳ و ١٢'), 'سال 1403 و 12');
});

test('common Arabic letter variants and canonical Unicode are normalized', () => {
  assert.equal(normalize('يكى و كيان'), 'یکی و کیان');
  assert.equal(normalize('e\u0301'), 'é');
});

test('spaces, control characters, empty lines and kashida are cleaned', () => {
  assert.equal(clean('\uFEFF  \tسلامــ  دنیا \r\n\r\n\r\n \u202Eخوبم \u200B\t'), 'سلام دنیا\n\nخوبم');
  assert.equal(clean('می\u200Cروم 👩‍💻'), 'می\u200Cروم 👩‍💻');
});

test('half-space correction respects line boundaries and ambiguous nouns', () => {
  assert.equal(halfSpace('می روم و نمی دانم؛ كتاب های من. می ناب. می\nروم.'), 'می‌روم و نمی‌دانم؛ کتاب‌های من. می ناب. می\nروم.');
  assert.equal(halfSpace('می ‌‌ رود'), 'می‌رود');
  assert.equal(halfSpace('کودک بهترین دوست من است.'), 'کودک بهترین دوست من است.');
});

test('formatting fixes Persian punctuation and quotes without changing a decimal', () => {
  assert.equal(format('  "كتاب ها"  ،خوب‌اند!عالی است. 3.14 '), '«کتاب‌ها»، خوب‌اند! عالی است. 3.14');
});

test('counts grapheme clusters, word segments and source lines', () => {
  assert.deepEqual(count('می‌روم 👩‍💻\r\nخانه'), {words: 2, characters: 12, nonSpace: 10, lines: 2});
  assert.deepEqual(count(''), {words: 0, characters: 0, nonSpace: 0, lines: 0});
});

test('date conversion matches Nowruz and leap days in both directions', () => {
  assert.deepEqual(convertDate('۱۴۰۳/۱/۱', 'fa'), {jalali: [1403, 1, 1], gregorian: [2024, 3, 20], weekday: 4});
  assert.deepEqual(convertDate('2025-03-20', 'en').jalali, [1403, 12, 30]);
  assert.deepEqual(convertDate('2024/2/29', 'en').jalali, [1402, 12, 10]);
  assert.equal(dateString([1403, 1, 2], 'fa'), '۱۴۰۳/۰۱/۰۲');
});

test('invalid dates, invalid ranges, and mixed separators are rejected', () => {
  for (const date of ['1402/12/30', '1403/07/31', '1403/01/00', '1199/01/01', '1601/01/01']) {
    assert.throws(() => convertDate(date, 'fa'));
  }
  for (const date of ['2023/02/29', '2100/02/29', '2024/13/01', '1821/01/01', '2223/12/31']) {
    assert.throws(() => convertDate(date, 'en'));
  }
  assert.throws(() => parseDate('1403/1-1'));
});

test('sampled months start at the right boundary and round-trips', () => {
  for (let year = 1200; year <= 1600; year += 8) {
    for (let month = 1; month <= 12; month++) {
      const {days, firstWeekday} = monthInfo(year, month);
      const gregorian = convertDate(dateString([year, month, 1]), 'fa');
      assert.equal(firstWeekday, gregorian.weekday);
      assert.deepEqual(convertDate(dateString(gregorian.gregorian), 'en').jalali, [year, month, 1]);
      assert.equal(days, month <= 6 ? 31 : month < 12 ? 30 : monthInfo(year, month).leap ? 30 : 29);
    }
  }
  assert.equal(monthInfo(1403, 12).days, 30);
  assert.equal(monthInfo(1402, 12).days, 29);
  assert.throws(() => monthInfo(1403, 0));
});

test('today is resolved across the Tehran midnight boundary', () => {
  assert.equal(today(true, new Date('2024-03-19T21:00:00Z')), '2024/03/20');
});

test('Iran mobile formats accept both local and +98 forms', () => {
  const result = {local: '09120000000', international: '+989120000000'};
  assert.deepEqual(mobile('۰۹۱۲-۰۰۰-۰۰۰۰'), result);
  assert.deepEqual(mobile('(+۹۸) ۹۱۲ ۰۰۰ ۰۰۰۰'), result);
  assert.deepEqual(mobile('00989120000000'), result);
  for (const value of ['02112345678', 'hello09120000000', '0912000000', '+00989120000000', '9120000000']) {
    assert.equal(mobile(value), null);
  }
});

test('national ID checksum preserves leading zeros, rejects repeated digits', () => {
  assert.equal(nationalId('۰۰۰۰۰۰۰۰۱۹'), true);
  assert.equal(nationalId('۰۰۰۰۰۰۰۰۰۰'), false);
  assert.equal(nationalId('۰۰۰۰۰۰۰۰۱۸'), false);
  assert.equal(nationalId('000-000-0019'), false);
  assert.equal(nationalId('123'), false);
});

test('JSON formatting preserves duplicate keys, numeric precision, negative zero and escapes', () => {
  const raw = ' { "url": "a b", "n" : 9007199254740993123,"n":-0,"list":[{},[],1e+400] } ';
  assert.equal(formatJson(raw, 0), '{"url":"a b","n":9007199254740993123,"n":-0,"list":[{},[],1e+400]}');
  assert.match(formatJson(raw, 4), /\n    "url": "a b"/);
  assert.equal(formatJson('"a\\n\\"b"', 2), '"a\\n\\"b"');
  assert.equal(formatJson('null'), 'null');
  assert.throws(() => formatJson('{"x":1,}'));
  assert.throws(() => formatJson('{"x":1}', 1));
});

test('URL component and form encodings distinguish plus and space', () => {
  assert.equal(urlCodec('س +', false), '%D8%B3%20%2B');
  assert.equal(urlCodec('س +', false, true), '%D8%B3+%2B');
  assert.equal(urlCodec('%D8%B3+%2B', true, true), 'س +');
  assert.equal(urlCodec('a+b', true), 'a+b');
  assert.throws(() => urlCodec('%E2%28', true));
});

test('diff recognizes additions, deletions, empty text and Windows line endings', () => {
  assert.deepEqual(compareLines('الف\nب', 'الف\nپ'), [
    {kind: 'same', text: 'الف'}, {kind: 'removed', text: 'ب'}, {kind: 'added', text: 'پ'},
  ]);
  assert.deepEqual(compareLines('', 'الف'), [{kind: 'added', text: 'الف'}]);
  assert.deepEqual(compareLines('الف\r\nب', 'الف\nب'), []);
  assert.throws(() => compareLines('a\n'.repeat(1500), 'b'));
});

test('passwords use the selected alphabet and have the required character groups', () => {
  const choices = Object.keys(passwordSets);
  const generated = password(32, choices);
  assert.equal(generated.length, 32);
  for (const set of Object.values(passwordSets)) assert.ok([...generated].some(char => set.includes(char)));
  assert.match(password(8, ['numbers']), /^[2-9]{8}$/);
  assert.throws(() => password(7, choices));
  assert.throws(() => password(32, []));
  assert.throws(() => password(32, ['__proto__']));
  assert.throws(() => password(32, choices, {}));
});

test('random rejection sampling discards biased random words', () => {
  let calls = 0;
  const source = {getRandomValues(buffer) {
    buffer[0] = calls++ === 0 ? 2 ** 32 - 1 : 0;
    return buffer;
  }};
  const result = password(8, ['lower'], source);
  assert.equal(result, 'aaaaaaaa');
  assert.equal(calls, 9);
});

test('date differences are signed and count leap day across calendar boundaries', () => {
  assert.equal(daysBetween('۱۴۰۳/۱۲/۲۹', '۱۴۰۴/۰۱/۰۱', 'fa'), 2);
  assert.equal(daysBetween('1404/01/01', '1403/12/29', 'fa'), -2);
  assert.equal(daysBetween('2024/03/20', '2024/03/20', 'en'), 0);
  assert.equal(daysBetween('2024/02/28', '2024/03/01', 'en'), 2);
});

test('date shifting accepts negative offsets and verifies the supported range', () => {
  assert.deepEqual(addDays('۱۴۰۴/۰۱/۰۱', -1, 'fa').jalali, [1403, 12, 30]);
  assert.deepEqual(addDays('2024-02-28', 2, 'en').gregorian, [2024, 3, 1]);
  assert.throws(() => addDays('1200/01/01', -1, 'fa'));
  assert.throws(() => addDays('1403/01/01', 1.5, 'fa'));
  assert.throws(() => daysBetween('1403/01/01', '1402/12/30', 'fa'));
});

test('money converts Persian grouped amounts including fractional tomans exactly', () => {
  assert.deepEqual(money('۱٬۲۳۴٫۵', 'toman'), {
    rials: '۱۲٬۳۴۵',
    tomans: '۱٬۲۳۴٫۵',
    rialWords: 'دوازده هزار و سیصد و چهل و پنج ریال',
    tomanWords: 'هزار و دویست و سی و چهار تومان و پنج ریال',
  });
  assert.equal(money('٩', 'rial').tomans, '۰٫۹');
  assert.equal(money('000', 'rial').tomanWords, 'صفر تومان');
  assert.equal(money('12 345', 'rial').rials, '۱۲٬۳۴۵');
  assert.equal(money('999999999999999999', 'toman').rials, '۹٬۹۹۹٬۹۹۹٬۹۹۹٬۹۹۹٬۹۹۹٬۹۹۰');
});

test('money rejects ambiguous groups, fractions of a rial and oversized inputs', () => {
  for (const value of ['1,23', '1,234 567', '2.2', '-20', '1e6', '1234567890123456789', '']) {
    assert.throws(() => money(value, 'rial'));
  }
  assert.throws(() => money('12.25', 'toman'));
  assert.throws(() => money('12', 'usd'));
});
