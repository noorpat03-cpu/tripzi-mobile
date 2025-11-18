interface CostParseResult {
  amount: number | null;
  canonical: string | null;
  rawNormalized: string;
  warnings: string[];
}

interface CostParseContext {
  currencyCode?: string;
  currencySymbol?: string;
}

const DECIMAL_SEPARATOR_CURRENCIES: Record<string, 'dot' | 'comma'> = {
  'USD': 'dot',
  'GBP': 'dot',
  'AUD': 'dot',
  'CAD': 'dot',
  'HKD': 'dot',
  'SGD': 'dot',
  'JPY': 'dot',
  'CNY': 'dot',
  'INR': 'dot',
  'THB': 'dot',
  'PKR': 'dot',
  'TRY': 'dot',
  'BRL': 'comma',
  'MXN': 'dot',
  'KRW': 'dot',
  'EGP': 'dot',
  'AED': 'dot',
  'EUR': 'comma',
  'CHF': 'dot',
  'DKK': 'comma',
  'NOK': 'comma',
  'SEK': 'comma',
};

function detectDecimalSeparator(
  normalized: string,
  context?: CostParseContext
): 'dot' | 'comma' | null {
  if (context?.currencyCode) {
    const separator = DECIMAL_SEPARATOR_CURRENCIES[context.currencyCode.toUpperCase()];
    if (separator) {
      return separator;
    }
  }

  const dotIndex = normalized.lastIndexOf('.');
  const commaIndex = normalized.lastIndexOf(',');

  if (dotIndex === -1 && commaIndex === -1) {
    return null;
  }

  if (dotIndex > commaIndex) {
    const afterDot = normalized.substring(dotIndex + 1);
    if (afterDot.length === 2 || afterDot.length === 3) {
      return 'dot';
    }
  }

  if (commaIndex > dotIndex) {
    const afterComma = normalized.substring(commaIndex + 1);
    if (afterComma.length === 2 || afterComma.length === 3) {
      return 'comma';
    }
  }

  if (dotIndex > commaIndex) {
    return 'dot';
  }
  if (commaIndex > dotIndex) {
    return 'comma';
  }

  return null;
}

export function parseCostString(
  raw: string,
  context?: CostParseContext
): CostParseResult {
  const warnings: string[] = [];

  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      amount: null,
      canonical: null,
      rawNormalized: '',
      warnings: ['Empty string provided'],
    };
  }

  let normalized = trimmed
    .replace(/[A-Z]{3}$/i, '')
    .replace(/[$£€¥₹₨₩฿₺₽₪]/g, '')
    .replace(/د\.إ/g, '')
    .replace(/\s+/g, '')
    .trim();

  if (!normalized) {
    return {
      amount: null,
      canonical: null,
      rawNormalized: '',
      warnings: ['No numeric content found after removing currency symbols'],
    };
  }

  const onlyDigitsAndSeparators = /^[-]?[\d.,]+$/.test(normalized);
  if (!onlyDigitsAndSeparators) {
    return {
      amount: null,
      canonical: null,
      rawNormalized: normalized,
      warnings: [`Invalid characters found: "${normalized}"`],
    };
  }

  const decimalSeparator = detectDecimalSeparator(normalized, context);

  let numberString: string;
  if (decimalSeparator === 'dot') {
    numberString = normalized.replace(/,/g, '');
  } else if (decimalSeparator === 'comma') {
    numberString = normalized.replace(/\./g, '').replace(/,/g, '.');
  } else {
    const hasDot = normalized.includes('.');
    const hasComma = normalized.includes(',');

    if (!hasDot && !hasComma) {
      numberString = normalized;
    } else if (hasDot && !hasComma) {
      const dotCount = (normalized.match(/\./g) || []).length;
      if (dotCount === 1) {
        const parts = normalized.split('.');
        if (parts[1].length <= 3) {
          numberString = normalized;
        } else {
          numberString = normalized.replace(/\./g, '');
          warnings.push(
            `Ambiguous format "${normalized}" - treating dot as thousands separator`
          );
        }
      } else {
        numberString = normalized.replace(/\./g, '');
        warnings.push(
          `Ambiguous format "${normalized}" - multiple dots, treating as thousands separators`
        );
      }
    } else if (hasComma && !hasDot) {
      const commaCount = (normalized.match(/,/g) || []).length;
      if (commaCount === 1) {
        const parts = normalized.split(',');
        if (parts[1].length <= 3) {
          numberString = normalized.replace(/,/g, '.');
        } else {
          numberString = normalized.replace(/,/g, '');
          warnings.push(
            `Ambiguous format "${normalized}" - treating comma as thousands separator`
          );
        }
      } else {
        numberString = normalized.replace(/,/g, '');
        warnings.push(
          `Ambiguous format "${normalized}" - multiple commas, treating as thousands separators`
        );
      }
    } else {
      warnings.push(
        `Ambiguous format "${normalized}" - cannot determine decimal separator, using heuristic`
      );
      const dotIndex = normalized.lastIndexOf('.');
      const commaIndex = normalized.lastIndexOf(',');
      
      if (dotIndex > commaIndex) {
        numberString = normalized.replace(/,/g, '');
      } else {
        numberString = normalized.replace(/\./g, '').replace(/,/g, '.');
      }
    }
  }

  const parsedAmount = parseFloat(numberString);

  if (isNaN(parsedAmount)) {
    return {
      amount: null,
      canonical: null,
      rawNormalized: normalized,
      warnings: [...warnings, `Failed to parse "${numberString}" as number`],
    };
  }

  if (parsedAmount < 0) {
    warnings.push(`Negative amount detected: ${parsedAmount}`);
  }

  if (parsedAmount === 0) {
    warnings.push('Amount is zero');
  }

  return {
    amount: parsedAmount,
    canonical: parsedAmount.toFixed(2),
    rawNormalized: normalized,
    warnings,
  };
}
