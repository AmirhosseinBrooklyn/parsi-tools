const persian = '۰۱۲۳۴۵۶۷۸۹';
const arabic = '٠١٢٣٤٥٦٧٨٩';
const latin = '0123456789';

export function digits(value, target = 'en') {
  const output = target === 'fa' ? persian : latin;
  return String(value).replace(/[0-9۰-۹٠-٩]/g, digit => {
    const index = persian.indexOf(digit);
    return output[index >= 0 ? index : /[٠-٩]/.test(digit) ? arabic.indexOf(digit) : Number(digit)];
  });
}

export function normalize(value) {
  return value.normalize('NFC').replace(/[كيى]/g, char => char === 'ك' ? 'ک' : 'ی');
}

export function clean(value) {
  return value
    .replace(/\r\n?/g, '\n')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFFـ]/g, '')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/^ +| +$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function halfSpace(value) {
  const verbs = 'رو(?:م|ی|د|یم|ید|ند)|رفت(?:م|ی|یم|ید|ند)?|شو(?:م|ی|د|یم|ید|ند)|شد(?:م|ی|یم|ید|ند)?|کن(?:م|ی|د|یم|ید|ند)|کرد(?:م|ی|یم|ید|ند)?|توان(?:م|ی|د|یم|ید|ند)|خوا(?:هم|هی|هد|هیم|هید|هند)|دان(?:م|ی|د|یم|ید|ند)|گوی(?:م|ی|د|یم|ید|ند)|گفت(?:م|ی|یم|ید|ند)?|خور(?:م|ی|د|یم|ید|ند)|بین(?:م|ی|د|یم|ید|ند)|بین|نویس(?:م|ی|د|یم|ید|ند)|خوان(?:م|ی|د|یم|ید|ند)|آی(?:م|ی|د|یم|ید|ند)|رسد|ماند|سازد|باشد|گذرد|گیرد|آورد';
  return normalize(value)
    .replace(/[ \t]*\u200C+[ \t]*/g, '\u200C')
    .replace(new RegExp(`(?<![\\p{L}\\p{M}])(ن?می)[ \\t]+(${verbs})(?![\\p{L}\\p{M}])`, 'gu'), '$1\u200C$2')
    .replace(/([\p{Script=Arabic}])[ \t]+(ها(?:ی(?:م|ت|ش|مان|تان|شان)?|یمان|یتان|یشان)?)(?![\p{L}\p{M}])/gu, '$1\u200C$2');
}

export function format(value) {
  return halfSpace(clean(value))
    .replace(/([^\n])[ \t]+([،؛؟!])/g, '$1$2')
    .replace(/([،؛؟!])(?=[\p{L}\p{N}])/gu, '$1 ')
    .replace(/(^|\s)"([^"\n]+)"(?=\s|[،؛؟!.,]|$)/g, '$1«$2»');
}

const words = new Intl.Segmenter('fa', {granularity: 'word'});
const characters = new Intl.Segmenter('fa', {granularity: 'grapheme'});

export function count(value) {
  let wordCount = 0;
  let characterCount = 0;
  let nonSpace = 0;
  for (const part of words.segment(value)) {
    if (part.isWordLike) wordCount++;
  }
  for (const part of characters.segment(value)) {
    characterCount++;
    if (/\S/u.test(part.segment)) nonSpace++;
  }
  return {words: wordCount, characters: characterCount, nonSpace, lines: value ? value.split(/\r\n|\r|\n/).length : 0};
}
