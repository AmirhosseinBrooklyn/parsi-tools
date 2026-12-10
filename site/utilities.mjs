import {digits} from './text.mjs';

export function mobile(value) {
  const entered = digits(value).trim();
  if (!/^[+\d\s()\-]+$/.test(entered)) return null;
  const compact = entered.replace(/[\s()\-]/g, '');
  const match = /^(?:\+98|0098|98|0)(9\d{9})$/.exec(compact);
  return match ? {local: '0' + match[1], international: '+98' + match[1]} : null;
}

export function nationalId(value) {
  const id = digits(value).trim();
  if (!/^\d{10}$/.test(id) || /^(\d)\1{9}$/.test(id)) return false;
  const sum = [...id.slice(0, 9)].reduce((total, digit, index) => total + Number(digit) * (10 - index), 0);
  const remainder = sum % 11;
  return Number(id[9]) === (remainder < 2 ? remainder : 11 - remainder);
}

export function formatJson(value, indentation = 2) {
  JSON.parse(value);
  if (![0, 2, 4].includes(indentation)) throw new Error('تورفتگی باید صفر، دو یا چهار فاصله باشد.');
  const tokens = value.match(/"(?:[^"\\]|\\[\s\S])*"|[^\t\n\r "{}\[\]:,]+|[{}\[\]:,]/g) || [];
  if (indentation === 0) return tokens.join('');
  let level = 0;
  const nextLine = () => '\n' + ' '.repeat(level * indentation);
  return tokens.map((token, index) => {
    if (token === '{' || token === '[') {
      level++;
      return token + (/^[}\]]$/.test(tokens[index + 1]) ? '' : nextLine());
    }
    if (token === '}' || token === ']') {
      level--;
      return (/^[{\[]$/.test(tokens[index - 1]) ? '' : nextLine()) + token;
    }
    if (token === ',') return ',' + nextLine();
    if (token === ':') return ': ';
    return token;
  }).join('');
}

export function urlCodec(value, decode = false, form = false) {
  if (decode) return decodeURIComponent(form ? value.replace(/\+/g, ' ') : value);
  const encoded = encodeURIComponent(value);
  return form ? encoded.replace(/%20/g, '+') : encoded;
}

export function compareLines(before, after) {
  if (before === after) return [];
  const split = value => value === '' ? [] : value.split(/\r\n|\n|\r/);
  const oldLines = split(before);
  const newLines = split(after);
  if (oldLines.length > 1500 || newLines.length > 1500) throw new Error('برای مقایسه، هر متن باید حداکثر ۱۵۰۰ خط باشد.');
  const width = newLines.length + 1;
  const length = new Uint16Array((oldLines.length + 1) * width);
  for (let i = oldLines.length - 1; i >= 0; i--) {
    for (let j = newLines.length - 1; j >= 0; j--) {
      const index = i * width + j;
      length[index] = oldLines[i] === newLines[j] ? 1 + length[index + width + 1] :
        Math.max(length[index + width], length[index + 1]);
    }
  }
  const rows = [];
  let i = 0;
  let j = 0;
  while (i < oldLines.length || j < newLines.length) {
    if (i < oldLines.length && j < newLines.length && oldLines[i] === newLines[j]) {
      rows.push({kind: 'same', text: oldLines[i++]});
      j++;
    } else if (i < oldLines.length && (j === newLines.length || length[(i + 1) * width + j] >= length[i * width + j + 1])) {
      rows.push({kind: 'removed', text: oldLines[i++]});
    } else {
      rows.push({kind: 'added', text: newLines[j++]});
    }
  }
  return rows.some(row => row.kind !== 'same') ? rows : [];
}

export const passwordSets = {
  lower: 'abcdefghijkmnopqrstuvwxyz',
  upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ',
  numbers: '23456789',
  symbols: '!@#$%&*+-=?_',
};

const randomWord = new Uint32Array(1);
function uniform(max, cryptoApi) {
  const limit = 2 ** 32 - (2 ** 32 % max);
  do {
    cryptoApi.getRandomValues(randomWord);
  } while (randomWord[0] >= limit);
  return randomWord[0] % max;
}

export function password(length, choices, cryptoApi = globalThis.crypto) {
  const sets = [...new Set(choices)].map(key => Object.hasOwn(passwordSets, key) ? passwordSets[key] : undefined);
  if (!Number.isInteger(length) || length < 8 || length > 128 || sets.length === 0 || sets.includes(undefined)) {
    throw new Error('طول باید بین ۸ و ۱۲۸ باشد و دست‌کم یک گروه نویسه انتخاب شود.');
  }
  if (!cryptoApi?.getRandomValues) throw new Error('مرورگر به تولیدکنندهٔ امن اعداد تصادفی دسترسی ندارد.');
  const pool = sets.join('');
  while (true) {
    const result = Array.from({length}, () => pool[uniform(pool.length, cryptoApi)]).join('');
    if (sets.every(set => [...result].some(char => set.includes(char)))) return result;
  }
}
