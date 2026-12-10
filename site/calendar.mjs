import {digits} from './text.mjs';

const dayMs = 86_400_000;
const persianCalendar = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', {
  timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric',
});
const low = Date.UTC(1820, 0, 1) / dayMs;
const high = Date.UTC(2224, 0, 1) / dayMs;
export const months = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];

function persianParts(day) {
  const entries = persianCalendar.formatToParts(day * dayMs).map(part => [part.type, Number(part.value)]);
  const {year, month, day: date} = Object.fromEntries(entries);
  return [year, month, date];
}

function dateKey([year, month, day]) {
  return year * 10000 + month * 100 + day;
}

function persianDay(parts) {
  const target = dateKey(parts);
  let start = low;
  let end = high;
  while (start < end) {
    const middle = Math.floor((start + end) / 2);
    if (dateKey(persianParts(middle)) < target) start = middle + 1;
    else end = middle;
  }
  if (dateKey(persianParts(start)) !== target) throw new Error('این تاریخ در تقویم شمسی وجود ندارد.');
  return start;
}

function gregorianDay([year, month, day]) {
  if (year < 1821 || year > 2223) throw new Error('سال میلادی باید بین ۱۸۲۱ و ۲۲۲۳ باشد.');
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) throw new Error('این تاریخ در تقویم میلادی وجود ندارد.');
  return date.getTime() / dayMs;
}

export function parseDate(value) {
  const match = /^(\d{4})([/.-])(\d{1,2})\2(\d{1,2})$/.exec(digits(value).trim());
  if (!match) throw new Error('تاریخ را به شکل سال/ماه/روز وارد کنید، مثل ۱۴۰۳/۰۱/۰۱.');
  const parts = [Number(match[1]), Number(match[3]), Number(match[4])];
  if (parts[1] < 1 || parts[1] > 12 || parts[2] < 1 || parts[2] > 31) throw new Error('شمارهٔ ماه یا روز خارج از محدوده است.');
  return parts;
}

function checkPersianYear(year) {
  if (!Number.isInteger(year) || year < 1200 || year > 1600) throw new Error('سال شمسی باید بین ۱۲۰۰ و ۱۶۰۰ باشد.');
}

function toDay(value, source) {
  const parts = parseDate(value);
  let day;
  if (source === 'fa') {
    checkPersianYear(parts[0]);
    day = persianDay(parts);
  } else {
    day = gregorianDay(parts);
  }
  checkPersianYear(persianParts(day)[0]);
  return day;
}

function fromDay(day) {
  const jalali = persianParts(day);
  checkPersianYear(jalali[0]);
  const date = new Date(day * dayMs);
  const gregorian = [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
  return {jalali, gregorian, weekday: (date.getUTCDay() + 1) % 7};
}

export function convertDate(value, source) {
  return fromDay(toDay(value, source));
}

export function daysBetween(start, end, source) {
  return toDay(end, source) - toDay(start, source);
}

export function addDays(value, offset, source) {
  if (!Number.isSafeInteger(offset) || Math.abs(offset) > 150_000) {
    throw new Error('تعداد روز باید عدد صحیحی در محدودهٔ تقویم باشد.');
  }
  return fromDay(toDay(value, source) + offset);
}

export function today(tehran = true, date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    ...(tehran ? {timeZone: 'Asia/Tehran'} : {}), year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const map = Object.fromEntries(formatter.formatToParts(date).map(part => [part.type, part.value]));
  return `${map.year}/${map.month}/${map.day}`;
}

export function monthInfo(year, month) {
  checkPersianYear(year);
  if (!Number.isInteger(month) || month < 1 || month > 12) throw new Error('ماه باید بین ۱ و ۱۲ باشد.');
  const start = persianDay([year, month, 1]);
  const end = persianDay(month === 12 ? [year + 1, 1, 1] : [year, month + 1, 1]);
  return {
    days: end - start,
    firstWeekday: (new Date(start * dayMs).getUTCDay() + 1) % 7,
    leap: persianDay([year + 1, 1, 1]) - persianDay([year, 1, 1]) === 366,
  };
}

export function dateString(parts, locale = 'en', separator = '/') {
  return digits(parts.map(part => String(part).padStart(2, '0')).join(separator), locale);
}
