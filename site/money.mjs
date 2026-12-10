import {digits} from './text.mjs';

const ones = ['صفر', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه'];
const teens = ['ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده'];
const tens = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
const hundreds = ['', 'صد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];
const scales = ['', 'هزار', 'میلیون', 'میلیارد', 'تریلیون', 'کوادریلیون', 'کوینتیلیون'];

function groupWords(number) {
  const parts = [];
  if (number >= 100) parts.push(hundreds[Math.floor(number / 100)]);
  const rest = number % 100;
  if (rest >= 10 && rest < 20) parts.push(teens[rest - 10]);
  else {
    if (rest >= 20) parts.push(tens[Math.floor(rest / 10)]);
    if (rest % 10) parts.push(ones[rest % 10]);
  }
  return parts.join(' و ');
}

function words(value) {
  if (value === 0n) return ones[0];
  const parts = [];
  for (let scale = 0; value; scale++, value /= 1000n) {
    const group = Number(value % 1000n);
    if (group) parts.unshift([group === 1 && scale === 1 ? '' : groupWords(group), scales[scale]].filter(Boolean).join(' '));
  }
  return parts.join(' و ');
}

function grouped(value) {
  return digits(String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '٬'), 'fa');
}

export function money(value, unit) {
  const entered = digits(value).trim();
  const match = /^(\d+|\d{1,3}([,٬ ])\d{3}(?:\2\d{3})*)(?:[.٫](\d))?$/.exec(entered);
  if (!match || (unit !== 'toman' && unit !== 'rial') || (unit === 'rial' && match[3] !== undefined)) {
    throw new Error('مبلغ را با رقم وارد کنید. تومان تا یک رقم اعشار می‌پذیرد.');
  }
  const whole = match[1].replace(/[,٬ ]/g, '').replace(/^0+(?=\d)/, '');
  if (whole.length > 18) throw new Error('بخش صحیح مبلغ حداکثر ۱۸ رقم باشد.');
  const rials = unit === 'toman' ? BigInt(whole) * 10n + BigInt(match[3] ?? 0) : BigInt(whole);
  const tomans = rials / 10n;
  const remainder = rials % 10n;
  const tomansInWords = tomans || !remainder ? words(tomans) + ' تومان' : '';
  const remainderInWords = remainder ? words(remainder) + ' ریال' : '';
  return {
    rials: grouped(rials),
    tomans: grouped(tomans) + (remainder ? '٫' + digits(remainder, 'fa') : ''),
    rialWords: words(rials) + ' ریال',
    tomanWords: [tomansInWords, remainderInWords].filter(Boolean).join(' و '),
  };
}
