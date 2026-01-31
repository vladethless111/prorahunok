/**
 * Money formatting and number-to-words (Ukrainian)
 * Supports 0..3_000_000 UAH + kopiyky 00..99
 */

export function formatPrice(amount) {
  if (amount == null || isNaN(amount)) return '0,00';
  const n = Math.round(amount * 100) / 100;
  return n.toFixed(2).replace('.', ',');
}

export function formatPriceWithUnit(amount) {
  return `${formatPrice(amount)} грн.`;
}

const ONES = [
  '', 'один', 'два', 'три', 'чотири', 'п\'ять', 'шість', 'сім', 'вісім', 'дев\'ять',
];
const ONES_FEM = [
  '', 'одна', 'дві', 'три', 'чотири', 'п\'ять', 'шість', 'сім', 'вісім', 'дев\'ять',
];
const TENS = [
  '', '', 'двадцять', 'тридцять', 'сорок', 'п\'ятдесят', 'шістдесят',
  'сімдесят', 'вісімдесят', 'дев\'яносто',
];
const TEENS = [
  'десять', 'одинадцять', 'дванадцять', 'тринадцять', 'чотирнадцять',
  'п\'ятнадцять', 'шістнадцять', 'сімнадцять', 'вісімнадцять', 'дев\'ятнадцять',
];
const HUNDREDS = [
  '', 'сто', 'двісті', 'триста', 'чотириста', 'п\'ятсот', 'шістсот',
  'сімсот', 'вісімсот', 'дев\'ятсот',
];

function getPluralForm(n, forms) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return forms[1];
  return forms[2];
}

/** Number to words (0..999_999), feminine for тисяча/гривня */
function numberToWordsUAH(n, feminine = false) {
  if (n === 0) return 'нуль';
  if (n > 999999) return 'дуже велика сума';

  const onesTable = feminine ? ONES_FEM : ONES;
  let result = '';
  let val = Math.floor(n);

  if (val >= 1000) {
    const thousands = Math.floor(val / 1000);
    if (thousands >= 1 && thousands <= 9) {
      result += ONES_FEM[thousands];
    } else if (thousands >= 10 && thousands <= 19) {
      result += TEENS[thousands - 10];
    } else if (thousands >= 20 && thousands <= 99) {
      const t = Math.floor(thousands / 10);
      const o = thousands % 10;
      result += TENS[t];
      if (o > 0) result += ' ' + ONES_FEM[o];
    } else if (thousands >= 100) {
      const h = Math.floor(thousands / 100);
      const rest = thousands % 100;
      result += HUNDREDS[h];
      if (rest >= 10 && rest <= 19) {
        result += ' ' + TEENS[rest - 10];
      } else if (rest >= 20) {
        result += ' ' + TENS[Math.floor(rest / 10)];
        if (rest % 10 > 0) result += ' ' + ONES_FEM[rest % 10];
      } else if (rest > 0) {
        result += ' ' + ONES_FEM[rest];
      }
    }
    const form = getPluralForm(thousands, ['тисяча', 'тисячі', 'тисяч']);
    result += ' ' + form + ' ';
    val %= 1000;
  }

  if (val >= 100) {
    result += HUNDREDS[Math.floor(val / 100)];
    val %= 100;
    if (val > 0) result += ' ';
  }
  if (val >= 10 && val <= 19) {
    result += TEENS[val - 10];
    val = 0;
  } else if (val >= 20) {
    result += TENS[Math.floor(val / 10)];
    val %= 10;
    if (val > 0) result += ' ';
  }
  if (val > 0) {
    result += onesTable[val];
  }

  return result.trim();
}

/** Millions (1..3), feminine for мільйон */
function millionsToWords(n) {
  if (n === 0) return '';
  if (n === 1) return 'один мільйон ';
  if (n === 2) return 'два мільйони ';
  if (n === 3) return 'три мільйони ';
  return '';
}

/** Kopiyky 0..99 as words: 00→"нуль нуль", 01→"нуль одна", 05→"нуль п'ять", 73→"сімдесят три" */
function kopiykyToWords(n) {
  if (n < 0 || n > 99) return 'копійок';
  if (n === 0) return 'нуль нуль';
  if (n >= 1 && n <= 9) return 'нуль ' + ONES_FEM[n];
  if (n >= 10 && n <= 19) return TEENS[n - 10];
  if (n >= 20) {
    const t = Math.floor(n / 10);
    const o = n % 10;
    return o > 0 ? TENS[t] + ' ' + ONES_FEM[o] : TENS[t];
  }
  return ONES_FEM[n];
}

export function numberToUkrainianMoneyWords(amount) {
  if (amount == null || isNaN(amount) || amount < 0) {
    return 'Нуль гривень 00 копійок';
  }
  const rounded = Math.round(amount * 100) / 100;
  const hryvnias = Math.floor(rounded);
  const kopiyky = Math.round((rounded - hryvnias) * 100);

  const hWords = numberToWordsUAH(hryvnias, true);
  const hCapitalized = hWords.charAt(0).toUpperCase() + hWords.slice(1);

  const hForm = getPluralForm(hryvnias, ['гривня', 'гривні', 'гривень']);
  const kForm = getPluralForm(kopiyky, ['копійка', 'копійки', 'копійок']);

  const kopStr = String(kopiyky).padStart(2, '0');

  return `${hCapitalized} ${hForm} ${kopStr} ${kForm}`;
}

/**
 * Sum in words WITHOUT digits. Both hryvnias and kopiyky fully in words.
 * Supports 0..3_000_000 UAH + kopiyky 00..99.
 * Example: 70710.00 → "Сімдесят тисяч сімсот десять гривень нуль нуль копійок"
 */
export function numberToUkrainianMoneyWordsNoDigits(amount) {
  if (amount == null || isNaN(amount) || amount < 0) {
    return 'нуль гривень нуль нуль копійок';
  }
  const rounded = Math.round(amount * 100) / 100;
  let hryvnias = Math.floor(rounded);
  const kopiyky = Math.round((rounded - hryvnias) * 100);

  if (hryvnias > 3000000) {
    return 'дуже велика сума';
  }

  let hWords = '';
  if (hryvnias >= 1000000) {
    const mill = Math.floor(hryvnias / 1000000);
    hWords += millionsToWords(mill);
    hryvnias %= 1000000;
  }
  if (hryvnias > 0) {
    hWords += numberToWordsUAH(hryvnias, true);
  } else if (!hWords) {
    hWords = 'нуль';
  }

  const hCapitalized = hWords.trim().charAt(0).toUpperCase() + hWords.trim().slice(1);
  const hInt = Math.floor(rounded);
  const hForm = getPluralForm(hInt, ['гривня', 'гривні', 'гривень']);

  const kopWords = kopiykyToWords(kopiyky);
  const kForm = getPluralForm(kopiyky, ['копійка', 'копійки', 'копійок']);

  return `${hCapitalized} ${hForm} ${kopWords} ${kForm}`.replace(/\s+/g, ' ');
}

// ========== Self-check examples ==========
export const MONEY_WORDS_EXAMPLES = [
  { amount: 10.25, expected: 'Десять гривень 25 копійок' },
  { amount: 1.01, expected: 'Одна гривня 01 копійка' },
  { amount: 2.12, expected: 'Дві гривні 12 копійок' },
  { amount: 5, expected: 'П\'ять гривень 00 копійок' },
  { amount: 70710, expectedNoDigits: 'Сімдесят тисяч сімсот десять гривень нуль нуль копійок' },
  { amount: 0, expected: 'Нуль гривень 00 копійок' },
  { amount: 100.5, expected: 'Сто гривень 50 копійок' },
  { amount: 1234.56, expected: 'Одна тисяча двісті тридцять чотири гривні 56 копійок' },
  { amount: 3000000, expectedNoDigits: 'Три мільйони гривень нуль нуль копійок' },
];
