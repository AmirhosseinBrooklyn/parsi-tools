import {digits, normalize, clean, halfSpace, format, count} from './text.mjs';
import {addDays, convertDate, dateString, daysBetween, monthInfo, months, today} from './calendar.mjs';
import {money} from './money.mjs';
import {mobile, nationalId, formatJson, urlCodec, compareLines, password} from './utilities.mjs';

const $ = selector => document.querySelector(selector);
const root = document.documentElement;
const tool = $('#tool');
const status = $('#status');
const workspace = $('#workspace');
const links = [...document.querySelectorAll('.tool-nav a')];
const scheme = matchMedia('(prefers-color-scheme: dark)');
$('#today-label').textContent = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  timeZone: 'Asia/Tehran', weekday: 'long', month: 'long', day: 'numeric',
}).format();

function getPreference(key) {
  try {
    return localStorage.getItem('parsi-tools.' + key);
  } catch {
    return null;
  }
}

function setPreference(key, value) {
  try {
    localStorage.setItem('parsi-tools.' + key, value);
  } catch {
    // The preference still applies in the current tab.
  }
}

function applyTheme() {
  const theme = getPreference('theme') || root.dataset.choice || (scheme.matches ? 'dark' : 'light');
  root.dataset.theme = theme;
  $('#theme').setAttribute('aria-pressed', String(theme === 'dark'));
  document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#111d19' : '#f6f7f1';
}

$('#theme').addEventListener('click', () => {
  const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.choice = theme;
  setPreference('theme', theme);
  applyTheme();
});
scheme.addEventListener('change', applyTheme);
applyTheme();

function announce(message = '', error = false) {
  status.textContent = message;
  status.dataset.error = String(error);
}

async function copy(value, field) {
  if (!value) {
    announce('ابتدا نتیجه‌ای بسازید.', true);
    return;
  }
  try {
    await navigator.clipboard.writeText(value);
    announce('نتیجه کپی شد.');
  } catch {
    if (field) {
      field.focus();
      field.select();
    }
    announce(field ? 'کپی خودکار ممکن نیست. متن انتخاب شد تا آن را کپی کنید.' : 'کپی خودکار ممکن نیست. متن نتیجه را انتخاب و کپی کنید.', true);
  }
}

const actions = content => '<div class="actions">' + content + '</div>';
const primary = (label, type = 'button', id = '') => '<button class="primary" type="' + type + '"' + (id ? ' id="' + id + '"' : '') + '>' + label + '</button>';
const button = (label, id) => '<button class="secondary" type="button" id="' + id + '">' + label + '</button>';
const copyButton = () => button('کپی نتیجه', 'copy');
const pair = (first, second) => '<div class="pair">' + first + second + '</div>';
const field = (label, input) => '<label>' + label + input + '</label>';
const area = (label, id, options = '') => field(label, '<textarea id="' + id + '" dir="auto" ' + options + '></textarea>');
const select = (label, id, options) => field(label, '<select id="' + id + '">' + options + '</select>');
const sample = 'من مي روم تا كتاب ها را بياورم.\nاین   متن،فارسی است؛ 123 و ٤٥٦.';

function editors({inputLabel = 'متن ورودی', outputLabel = 'نتیجه', input = '', output = 'readonly'} = {}) {
  return pair(area(inputLabel, 'input', input), area(outputLabel, 'output', output));
}

function bindCopy() {
  $('#copy').onclick = () => {
    const field = $('#output');
    const plainValue = field.hasAttribute('data-bidi-result') ? field.value.replace(/[\u2066\u2069]/g, '') : field.value;
    copy(plainValue, field);
  };
}

function ltrRun(value) {
  return '\u2066' + value + '\u2069';
}

function showText() {
  tool.innerHTML = editors({input: 'placeholder="متن فارسی را اینجا وارد کنید…"'}) +
    actions(primary('ویرایش خودکار', 'button', 'format') + button('یکسان‌سازی حروف', 'normalize') +
      button('اصلاح نیم‌فاصله', 'half') + button('پاک‌سازی', 'clean') + button('ارقام فارسی', 'fa') +
      button('ارقام انگلیسی', 'en')) +
    '<div class="actions text-actions">' + copyButton() + button('ویرایش دوبارهٔ نتیجه', 'reuse') +
      button('دریافت TXT', 'save-text') + button('باز کردن TXT', 'open-text') +
      button('متن نمونه', 'sample') + button('پاک کردن', 'clear') + '</div>' +
    '<input type="file" id="text-file" accept=".txt,text/plain" hidden>' +
    '<p class="help">اصلاح نیم‌فاصله بر پایهٔ قواعد محدود است. نتیجه را پیش از استفاده مرور کنید.</p>' +
    '<dl class="stats"><div><dt>واژه</dt><dd id="words">۰</dd></div><div><dt>نویسه</dt><dd id="characters">۰</dd></div><div><dt>بدون فاصله</dt><dd id="nonSpace">۰</dd></div><div><dt>خط</dt><dd id="lines">۰</dd></div></dl>';
  const input = $('#input');
  const output = $('#output');
  function updateStats(value) {
    for (const [key, total] of Object.entries(count(value))) $('#' + key).textContent = digits(total, 'fa');
  }
  function updateTextActions() {
    $('#reuse').disabled = !output.value;
    $('#save-text').disabled = !output.value;
  }
  input.oninput = () => {
    output.value = '';
    updateTextActions();
    updateStats(input.value);
    announce();
  };
  updateTextActions();
  const handlers = {format, normalize, half: halfSpace, clean, fa: value => digits(value, 'fa'), en: value => digits(value)};
  for (const [id, handler] of Object.entries(handlers)) {
    $('#' + id).onclick = () => {
      output.value = handler(input.value);
      updateTextActions();
      updateStats(output.value);
      announce(output.value ? 'نتیجه آماده است.' : 'متن ورودی یا نتیجه خالی است.');
    };
  }
  $('#sample').onclick = () => {
    input.value = sample;
    input.oninput();
    input.focus();
  };
  $('#clear').onclick = () => {
    input.value = '';
    input.oninput();
    input.focus();
  };
  $('#reuse').onclick = () => {
    input.value = output.value;
    input.oninput();
    input.focus();
    announce('نتیجه به متن ورودی منتقل شد.');
  };
  $('#save-text').onclick = () => {
    const blob = new Blob([output.value], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'parsi-tools.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const chooser = $('#text-file');
  let loadId = 0;
  $('#open-text').onclick = () => chooser.click();
  chooser.onchange = async () => {
    const file = chooser.files[0];
    const request = ++loadId;
    chooser.value = '';
    if (!file) return;
    if (file.size > 256 * 1024) {
      announce('حجم فایل باید حداکثر ۲۵۶ کیلوبایت باشد.', true);
      return;
    }
    try {
      const decoded = new TextDecoder('utf-8', {fatal: true}).decode(await file.arrayBuffer());
      if (!input.isConnected || request !== loadId) return;
      input.value = decoded;
      input.oninput();
      input.focus();
      announce('فایل متنی باز شد.');
    } catch {
      if (input.isConnected && request === loadId) announce('فایل متنی UTF-8 قابل خواندن نیست.', true);
    }
  };
  bindCopy();
}

const weekdays = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];

function dateResult(result) {
  return 'شمسی: ' + dateString(result.jalali, 'fa') + '\nمیلادی: ' +
    ltrRun(dateString(result.gregorian, 'en', '-')) + '\nروز هفته: ' + weekdays[result.weekday];
}

function renderMonth(year, month) {
  const info = monthInfo(year, month);
  const title = months[month - 1] + ' ' + digits(year, 'fa');
  const headers = weekdays.map(day => '<th scope="col"><abbr title="' + day + '">' + day.slice(0, 1) + '</abbr></th>').join('');
  const cells = Array.from({length: Math.ceil((info.days + info.firstWeekday) / 7) * 7}, (_, index) => {
    const day = index - info.firstWeekday + 1;
    return '<td>' + (day >= 1 && day <= info.days ? digits(day, 'fa') : '') + '</td>';
  });
  const rows = [];
  for (let i = 0; i < cells.length; i += 7) rows.push('<tr>' + cells.slice(i, i + 7).join('') + '</tr>');
  $('#month').innerHTML = '<table class="month"><caption>' + title + '</caption><thead><tr>' + headers +
    '</tr></thead><tbody>' + rows.join('') + '</tbody></table><p class="help">' +
    digits(info.days, 'fa') + ' روز · سال ' + (info.leap ? 'کبیسه' : 'عادی') + '</p>';
  $('#previous').disabled = year === 1200 && month === 1;
  $('#next').disabled = year === 1600 && month === 12;
}

function showDates() {
  tool.innerHTML = '<form class="stack" id="date-form">' +
    pair(select('تقویم مبدأ', 'source', '<option value="fa">شمسی به میلادی</option><option value="en">میلادی به شمسی</option>'),
      field('تاریخ ورودی', '<input id="input" type="text" dir="ltr" autocomplete="off" placeholder="۱۴۰۳/۰۱/۰۱">')) +
    actions(primary('تبدیل تاریخ', 'submit') + button('امروز در تهران', 'today') + copyButton()) +
    field('نتیجهٔ تبدیل', '<textarea id="output" dir="rtl" data-bidi-result rows="3" readonly></textarea>') +
    '</form><div class="stack"><div id="month"></div>' +
    actions(button('ماه قبل', 'previous') + button('ماه بعد', 'next')) +
    '<p class="help">تقویم بر پایهٔ داده‌های مرورگر و در بازهٔ ۱۲۰۰ تا ۱۶۰۰ شمسی است.</p></div>';
  let displayed;
  function show(result) {
    $('#output').value = dateResult(result);
    displayed = result.jalali.slice(0, 2);
    renderMonth(...displayed);
    announce('تاریخ تبدیل شد.');
  }
  function showToday() {
    const result = convertDate(today(), 'en');
    $('#input').value = dateString($('#source').value === 'fa' ? result.jalali : result.gregorian, 'fa');
    show(result);
  }
  $('#date-form').onsubmit = event => {
    event.preventDefault();
    try {
      show(convertDate($('#input').value, $('#source').value));
    } catch (error) {
      $('#output').value = '';
      announce(error.message, true);
    }
  };
  function clearResult() {
    $('#output').value = '';
    announce();
  }
  $('#input').oninput = clearResult;
  $('#source').onchange = () => {
    const source = $('#source').value;
    $('#input').value = '';
    $('#input').placeholder = source === 'fa' ? '۱۴۰۳/۰۱/۰۱' : '2024/03/20';
    clearResult();
  };
  function step(direction) {
    const [year, month] = displayed;
    const shifted = year * 12 + month - 1 + direction;
    displayed = [Math.floor(shifted / 12), shifted % 12 + 1];
    renderMonth(...displayed);
    announce(months[displayed[1] - 1] + ' ' + digits(displayed[0], 'fa'));
  }
  $('#today').onclick = showToday;
  $('#previous').onclick = () => step(-1);
  $('#next').onclick = () => step(1);
  bindCopy();
  showToday();
  announce();
}

function showDuration() {
  const sources = '<option value="fa">شمسی</option><option value="en">میلادی</option>';
  const modes = '<option value="difference">فاصلهٔ دو تاریخ</option><option value="shift">افزودن یا کم‌کردن روز</option>';
  tool.innerHTML = '<form class="stack" id="duration-form">' +
    pair(select('روش محاسبه', 'duration-mode', modes), select('تقویم ورودی', 'source', sources)) +
    pair(field('تاریخ شروع', '<input id="start" dir="ltr" type="text" autocomplete="off">'),
      field('<span id="end-label">تاریخ پایان</span>', '<input id="end" dir="ltr" type="text" autocomplete="off">')) +
    '<p class="help" id="duration-hint"></p>' +
    actions(primary('محاسبه', 'submit') + copyButton()) +
    field('نتیجهٔ محاسبه', '<textarea id="output" dir="rtl" data-bidi-result readonly rows="3"></textarea>') + '</form>';
  const mode = $('#duration-mode');
  const source = $('#source');
  const start = $('#start');
  const end = $('#end');
  const output = $('#output');
  function resetResult() {
    output.value = '';
    announce();
  }
  function update() {
    const shift = mode.value === 'shift';
    start.placeholder = source.value === 'fa' ? '۱۴۰۳/۰۱/۰۱' : '2024/03/20';
    end.placeholder = shift ? 'مثلاً -7 یا 30' : start.placeholder;
    $('#end-label').textContent = shift ? 'تعداد روز' : 'تاریخ پایان';
    $('#duration-hint').textContent = shift ? 'برای کم‌کردن روزها عدد منفی وارد کنید.' :
      'اختلاف بر حسب روز تقویمی است. تاریخ یکسان، فاصلهٔ صفر روز دارد.';
    resetResult();
  }
  mode.onchange = () => {
    end.value = '';
    update();
  };
  source.onchange = () => {
    start.value = '';
    if (mode.value === 'difference') end.value = '';
    update();
  };
  $('#duration-form').oninput = resetResult;
  $('#duration-form').onsubmit = event => {
    event.preventDefault();
    try {
      if (mode.value === 'shift') {
        const offset = digits(end.value).trim().replace(/^−/, '-');
        if (!/^[+-]?\d+$/.test(offset)) throw new Error('تعداد روز باید عدد صحیح باشد.');
        output.value = dateResult(addDays(start.value, Number(offset), source.value));
      } else {
        const difference = daysBetween(start.value, end.value, source.value);
        const days = Math.abs(difference);
        output.value = 'فاصله: ' + digits(days, 'fa') + ' روز (' + digits(Math.floor(days / 7), 'fa') +
          ' هفته و ' + digits(days % 7, 'fa') + ' روز)' +
          (difference < 0 ? '\nتاریخ پایان پیش از تاریخ شروع است.' : '');
      }
      announce('محاسبه انجام شد.');
    } catch (error) {
      output.value = '';
      announce(error.message, true);
    }
  };
  bindCopy();
  update();
}

function showMoney() {
  const units = '<option value="rial">ریال</option><option value="toman">تومان</option>';
  tool.innerHTML = '<form class="stack" id="money-form" autocomplete="off">' +
    pair(field('مبلغ ورودی', '<input id="amount" type="text" inputmode="decimal" dir="ltr" placeholder="۱۲٬۳۴۵" maxlength="32">'),
      select('واحد ورودی', 'money-unit', units)) +
    actions(primary('تبدیل مبلغ', 'submit') + copyButton()) +
    '<dl class="readout" id="money-readout" hidden><div><dt>تومان</dt><dd id="tomans"></dd></div>' +
    '<div><dt>ریال</dt><dd id="rials"></dd></div></dl>' +
    field('مبلغ به حروف', '<textarea id="output" dir="rtl" rows="3" readonly></textarea>') +
    '<p class="help">هر تومان برابر با ۱۰ ریال است. خروجی به هر دو واحد نمایش داده می‌شود.</p></form>';
  const form = $('#money-form');
  const readout = $('#money-readout');
  const output = $('#output');
  let copyText = '';
  function clearResult() {
    readout.hidden = true;
    output.value = '';
    copyText = '';
    announce();
  }
  form.oninput = clearResult;
  form.onsubmit = event => {
    event.preventDefault();
    clearResult();
    try {
      const result = money($('#amount').value, $('#money-unit').value);
      $('#tomans').textContent = result.tomans;
      $('#rials').textContent = result.rials;
      output.value = result.tomanWords + '\n' + result.rialWords;
      copyText = result.tomans + ' تومان\n' + result.rials + ' ریال\n' + output.value;
      readout.hidden = false;
      announce('مبلغ تبدیل شد.');
    } catch (error) {
      announce(error.message, true);
    }
  };
  $('#copy').onclick = () => copy(copyText);
}

function showValidation() {
  tool.innerHTML = '<form class="stack" id="validation" autocomplete="off">' +
    pair(select('نوع اعتبارسنجی', 'kind', '<option value="mobile">شمارهٔ همراه ایران</option><option value="id">کد ملی ایران</option>'),
      field('مقدار ورودی', '<input id="input" dir="ltr" inputmode="tel" type="text" maxlength="40" autocomplete="off">')) +
    actions(primary('بررسی', 'submit') + copyButton()) +
    field('نتیجهٔ بررسی', '<textarea id="output" dir="rtl" data-bidi-result rows="3" readonly></textarea>') +
    '<p class="help">فقط قالب شمارهٔ همراه یا رقم کنترلی کد ملی بررسی می‌شود. از این نتیجه برای احراز هویت استفاده نکنید.</p></form>';
  const input = $('#input');
  const output = $('#output');
  const kind = $('#kind');
  function update() {
    const phone = kind.value === 'mobile';
    input.inputMode = phone ? 'tel' : 'numeric';
    input.placeholder = phone ? '+98 9•• ••• ••••' : '••••••••••';
    output.value = '';
    announce();
  }
  kind.onchange = () => {
    input.value = '';
    update();
  };
  input.oninput = update;
  $('#validation').onsubmit = event => {
    event.preventDefault();
    if (!input.value.trim()) {
      announce('ابتدا مقدار موردنظر را وارد کنید.', true);
      return;
    }
    const phone = kind.value === 'mobile';
    const result = phone ? mobile(input.value) : nationalId(input.value);
    output.value = !result ? 'نامعتبر' : phone ?
      'قالب معتبر\nداخلی: ' + ltrRun(result.local) + '\nبین‌المللی: ' + ltrRun(result.international) : 'رقم کنترلی کد ملی معتبر است.';
    announce(result ? 'ورودی معتبر است.' : 'ورودی نامعتبر است.', !result);
  };
  bindCopy();
  update();
}

function showCodec(kind) {
  const json = kind === 'json';
  tool.innerHTML = editors({
    inputLabel: json ? 'دادهٔ JSON' : 'متن یا بخش نشانی',
    input: 'spellcheck="false" class="code-field" placeholder="' + (json ? '{&quot;language&quot;:&quot;فارسی&quot;}' : 'q=سلام دنیا') + '"',
    output: 'readonly spellcheck="false" class="code-field"',
  }) + (json ?
    actions(primary('قالب‌بندی', 'button', 'pretty') + button('فشرده‌سازی', 'compact') +
      copyButton() + select('تورفتگی', 'indent', '<option value="2">۲ فاصله</option><option value="4">۴ فاصله</option>')) :
    actions(primary('کدگذاری', 'button', 'encode') + button('رمزگشایی', 'decode') + copyButton()) +
      '<div class="choices"><label><input id="form-mode" type="checkbox"> فاصله به‌صورت + در دادهٔ فرم</label></div>');
  const input = $('#input');
  const output = $('#output');
  input.oninput = () => {
    output.value = '';
    announce();
  };
  function run(operation, failure) {
    try {
      output.value = operation(input.value);
      announce(json ? 'ساختار JSON معتبر است.' : 'نتیجه آماده است.');
    } catch {
      output.value = '';
      announce(failure, true);
    }
  }
  if (json) {
    const indent = $('#indent');
    if (getPreference('indent') === '4') indent.value = '4';
    indent.onchange = () => setPreference('indent', indent.value);
    const error = 'ساختار JSON معتبر نیست. نقل‌قول‌ها، ویرگول‌ها و پرانتزها را بررسی کنید.';
    $('#pretty').onclick = () => run(value => formatJson(value, Number(indent.value)), error);
    $('#compact').onclick = () => run(value => formatJson(value, 0), error);
  } else {
    $('#encode').onclick = () => run(value => urlCodec(value, false, $('#form-mode').checked), 'متن شامل نویسهٔ یونی‌کد نامعتبر است.');
    $('#decode').onclick = () => run(value => urlCodec(value, true, $('#form-mode').checked), 'کدگذاری درصدی یا دنبالهٔ UTF-8 معتبر نیست.');
  }
  bindCopy();
}

function showComparison() {
  tool.innerHTML = pair(area('متن اصلی', 'before'), area('متن ویرایش‌شده', 'after')) +
    actions(primary('نمایش تفاوت‌ها', 'button', 'diff-run') + copyButton()) +
    '<ul class="diff" id="diff" aria-label="تفاوت‌های متن" hidden></ul>';
  const list = $('#diff');
  let result = '';
  const markers = {same: ' ', added: '+', removed: '−'};
  const labels = {same: 'بدون تغییر', added: 'افزوده', removed: 'حذف‌شده'};
  function clearDiff() {
    list.replaceChildren();
    list.hidden = true;
    result = '';
    announce();
  }
  $('#before').oninput = clearDiff;
  $('#after').oninput = clearDiff;
  $('#diff-run').onclick = () => {
    clearDiff();
    try {
      const rows = compareLines($('#before').value, $('#after').value);
      if (!rows.length) {
        announce('تفاوتی در خط‌ها پیدا نشد.');
        return;
      }
      const fragment = document.createDocumentFragment();
      for (const row of rows) {
        const item = document.createElement('li');
        const marker = document.createElement('span');
        const content = document.createElement('span');
        item.dataset.kind = row.kind;
        marker.textContent = markers[row.kind];
        marker.setAttribute('aria-label', labels[row.kind]);
        content.dir = 'auto';
        content.textContent = row.text;
        item.append(marker, content);
        fragment.append(item);
      }
      list.append(fragment);
      list.hidden = false;
      result = rows.map(row => markers[row.kind] + ' ' + row.text).join('\n');
      announce('تفاوت‌ها نمایش داده شد.');
    } catch (error) {
      announce(error.message, true);
    }
  };
  $('#copy').onclick = () => copy(result);
}

function showPassword() {
  tool.innerHTML = '<form class="stack" id="password-form">' +
    field('طول گذرواژه', '<input type="text" id="length" dir="ltr" inputmode="numeric" maxlength="3" value="20">') +
    '<fieldset><legend>گروه‌های نویسه</legend><div class="choices">' +
    '<label><input type="checkbox" name="chars" value="lower" checked> حروف کوچک</label>' +
    '<label><input type="checkbox" name="chars" value="upper" checked> حروف بزرگ</label>' +
    '<label><input type="checkbox" name="chars" value="numbers" checked> ارقام</label>' +
    '<label><input type="checkbox" name="chars" value="symbols" checked> نمادها</label></div></fieldset>' +
    actions(primary('ساخت گذرواژه', 'submit') + copyButton()) +
    field('گذرواژهٔ ساخته‌شده', '<input id="output" dir="ltr" type="text" autocomplete="off" readonly>') +
    '<p class="help">طول ۸ تا ۱۲۸ نویسه. گذرواژه فقط تا زمانی که این ابزار باز است نمایش داده می‌شود.</p></form>';
  const output = $('#output');
  $('#password-form').oninput = () => {
    output.value = '';
    announce();
  };
  $('#password-form').onsubmit = event => {
    event.preventDefault();
    const length = Number(digits($('#length').value).trim());
    const selected = [...tool.querySelectorAll('input[name="chars"]:checked')].map(element => element.value);
    try {
      output.value = password(length, selected);
      announce('گذرواژه ساخته شد.');
    } catch (error) {
      output.value = '';
      announce(error.message, true);
    }
  };
  bindCopy();
}

const views = {
  text: ['ویرایش متن فارسی', 'حروف، ارقام، فاصله‌ها و نشانه‌ها را یکدست کنید و آمار متن را ببینید.', showText],
  dates: ['تاریخ و تقویم', 'تاریخ شمسی و میلادی را تبدیل کنید و روزهای ماه را ببینید.', showDates],
  duration: ['فاصلهٔ تاریخ‌ها', 'تعداد روزهای بین دو تاریخ را بشمارید یا تاریخ چند روز قبل و بعد را به دست آورید.', showDuration],
  money: ['تبدیل ریال و تومان', 'مبلغ را به هر دو واحد و به حروف فارسی ببینید.', showMoney],
  validate: ['اعتبارسنجی', 'قالب شمارهٔ همراه و رقم کنترل کد ملی را بررسی کنید.', showValidation],
  json: ['قالب‌بندی JSON', 'ساختار داده را بررسی، خوانا یا فشرده کنید.', () => showCodec('json')],
  url: ['کدگذاری URL', 'نویسه‌های یک بخش نشانی را کدگذاری یا رمزگشایی کنید.', () => showCodec('url')],
  compare: ['مقایسهٔ متن', 'خط‌های افزوده و حذف‌شده را در دو نسخهٔ متن پیدا کنید.', showComparison],
  password: ['ساخت گذرواژه', 'با انتخاب طول و نوع نویسه، گذرواژهٔ تصادفی بسازید.', showPassword],
};

function render(focus = false) {
  const hash = location.hash.slice(1);
  if (hash === 'workspace') return;
  const key = Object.hasOwn(views, hash) ? hash : 'text';
  const [title, description, draw] = views[key];
  for (const link of links) {
    if (link.hash === '#' + key) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  $('#panel-title').textContent = title;
  $('#panel-description').textContent = description;
  announce();
  draw();
  if (focus) workspace.focus();
}

window.addEventListener('hashchange', () => render(true));
if (location.hash === '#workspace') history.replaceState(null, '', '#text');
render();

const finder = $('#finder');
const query = $('#tool-query');
const keywords = {
  text: 'ویرایش نیم فاصله شمارش رقم اعداد نویسه پاکسازی txt text editor digits',
  compare: 'اختلاف تفاوت خط مقایسه diff compare',
  dates: 'شمسی میلادی جلالی امروز کبیسه calendar jalali gregorian',
  duration: 'فاصله اختلاف تفاضل مدت روز هفته محاسبه date duration days',
  money: 'ریال تومان مبلغ پول حروف قیمت rial toman money currency',
  validate: 'کد ملی شناسه تلفن موبایل همراه اعتبار validation national id mobile',
  json: 'جیسون جی سان قالب فرمت فشرده کد json formatter',
  url: 'نشانی لینک درصد تبدیل آدرس url encode decode',
  password: 'پسورد رمز امنیت گذرواژه password generator',
};

function searchTerms(value) {
  return normalize(value.normalize('NFKC')).toLowerCase().replace(/\u200c/g, ' ').trim().split(/\s+/);
}

const finderItems = links.map(link => {
  const key = link.hash.slice(1);
  const [title, description] = views[key];
  const item = document.createElement('li');
  const result = document.createElement('a');
  const details = document.createElement('small');
  result.href = link.hash;
  result.textContent = title;
  details.textContent = description;
  result.append(details);
  item.append(result);
  $('#finder-list').append(item);
  result.onclick = () => {
    finder.close();
    if (location.hash === result.hash) workspace.focus();
  };
  return {item, result, terms: searchTerms(title + ' ' + keywords[key]).join(' ')};
});

function filterTools() {
  const terms = searchTerms(query.value);
  for (const entry of finderItems) entry.item.hidden = !terms.every(term => entry.terms.includes(term));
  $('#finder-empty').hidden = finderItems.some(entry => !entry.item.hidden);
}

function showFinder() {
  if (finder.open) return;
  query.value = '';
  filterTools();
  finder.showModal();
  query.focus();
}

$('#find-tool').onclick = showFinder;
query.oninput = filterTools;
$('#finder-shortcut').textContent = /Mac/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
finder.addEventListener('keydown', event => {
  const visible = finderItems.filter(entry => !entry.item.hidden).map(entry => entry.result);
  const position = visible.indexOf(document.activeElement);
  if (!visible.length || (position < 0 && document.activeElement !== query)) return;
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    visible[(position + 1) % visible.length].focus();
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    if (position === 0) query.focus();
    else (visible.at(position === -1 ? -1 : position - 1)).focus();
  } else if (event.key === 'Enter' && document.activeElement === query) {
    event.preventDefault();
    visible[0].click();
  }
});
document.addEventListener('keydown', event => {
  if ((event.metaKey || event.ctrlKey) && event.code === 'KeyK') {
    event.preventDefault();
    showFinder();
  }
});
