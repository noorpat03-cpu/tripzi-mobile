import { describe, it, expect } from '@jest/globals';
import { parseCostString } from './cost-parser';

describe('parseCostString', () => {
  describe('Clean formats', () => {
    it('should parse clean decimal number', () => {
      const result = parseCostString('170.55');
      expect(result.amount).toBe(170.55);
      expect(result.canonical).toBe('170.55');
      expect(result.warnings).toHaveLength(0);
    });

    it('should parse integer without decimals', () => {
      const result = parseCostString('100');
      expect(result.amount).toBe(100);
      expect(result.canonical).toBe('100.00');
      expect(result.warnings).toHaveLength(0);
    });

    it('should parse large numbers without separators', () => {
      const result = parseCostString('123456');
      expect(result.amount).toBe(123456);
      expect(result.canonical).toBe('123456.00');
      expect(result.warnings).toHaveLength(0);
    });
  });

  describe('US format (dot as decimal, comma as thousands)', () => {
    it('should parse US format with dollar sign', () => {
      const result = parseCostString('$1,234.56');
      expect(result.amount).toBe(1234.56);
      expect(result.canonical).toBe('1234.56');
      expect(result.warnings).toHaveLength(0);
    });

    it('should parse US format without dollar sign', () => {
      const result = parseCostString('1,234.56');
      expect(result.amount).toBe(1234.56);
      expect(result.canonical).toBe('1234.56');
      expect(result.warnings).toHaveLength(0);
    });

    it('should parse US format with multiple thousand separators', () => {
      const result = parseCostString('$12,345,678.90');
      expect(result.amount).toBe(12345678.90);
      expect(result.canonical).toBe('12345678.90');
      expect(result.warnings).toHaveLength(0);
    });

    it('should parse with USD currency context', () => {
      const result = parseCostString('1,234.56', { currencyCode: 'USD' });
      expect(result.amount).toBe(1234.56);
      expect(result.canonical).toBe('1234.56');
      expect(result.warnings).toHaveLength(0);
    });
  });

  describe('EU format (comma as decimal, dot as thousands)', () => {
    it('should parse EU format', () => {
      const result = parseCostString('1.234,56');
      expect(result.amount).toBe(1234.56);
      expect(result.canonical).toBe('1234.56');
      expect(result.warnings).toHaveLength(0);
    });

    it('should parse EU format with euro symbol', () => {
      const result = parseCostString('€1.234,56');
      expect(result.amount).toBe(1234.56);
      expect(result.canonical).toBe('1234.56');
      expect(result.warnings).toHaveLength(0);
    });

    it('should parse EU format with multiple thousand separators', () => {
      const result = parseCostString('12.345.678,90');
      expect(result.amount).toBe(12345678.90);
      expect(result.canonical).toBe('12345678.90');
      expect(result.warnings).toHaveLength(0);
    });

    it('should parse with EUR currency context', () => {
      const result = parseCostString('1.234,56', { currencyCode: 'EUR' });
      expect(result.amount).toBe(1234.56);
      expect(result.canonical).toBe('1234.56');
      expect(result.warnings).toHaveLength(0);
    });
  });

  describe('Whitespace handling', () => {
    it('should handle leading whitespace', () => {
      const result = parseCostString('  123.45');
      expect(result.amount).toBe(123.45);
      expect(result.canonical).toBe('123.45');
      expect(result.warnings).toHaveLength(0);
    });

    it('should handle trailing whitespace', () => {
      const result = parseCostString('123.45  ');
      expect(result.amount).toBe(123.45);
      expect(result.canonical).toBe('123.45');
      expect(result.warnings).toHaveLength(0);
    });

    it('should handle both leading and trailing whitespace', () => {
      const result = parseCostString('  123.45  ');
      expect(result.amount).toBe(123.45);
      expect(result.canonical).toBe('123.45');
      expect(result.warnings).toHaveLength(0);
    });

    it('should handle internal whitespace', () => {
      const result = parseCostString('$ 1,234.56');
      expect(result.amount).toBe(1234.56);
      expect(result.canonical).toBe('1234.56');
      expect(result.warnings).toHaveLength(0);
    });
  });

  describe('Currency code handling', () => {
    it('should strip trailing currency code', () => {
      const result = parseCostString('170.55AUD');
      expect(result.amount).toBe(170.55);
      expect(result.canonical).toBe('170.55');
      expect(result.warnings).toHaveLength(0);
    });

    it('should strip trailing currency code (lowercase)', () => {
      const result = parseCostString('170.55aud');
      expect(result.amount).toBe(170.55);
      expect(result.canonical).toBe('170.55');
      expect(result.warnings).toHaveLength(0);
    });

    it('should strip trailing currency code with whitespace', () => {
      const result = parseCostString('170.55 AUD');
      expect(result.amount).toBe(170.55);
      expect(result.canonical).toBe('170.55');
      expect(result.warnings).toHaveLength(0);
    });
  });

  describe('Various currency symbols', () => {
    it('should handle pound symbol', () => {
      const result = parseCostString('£123.45');
      expect(result.amount).toBe(123.45);
      expect(result.canonical).toBe('123.45');
    });

    it('should handle yen symbol', () => {
      const result = parseCostString('¥1234');
      expect(result.amount).toBe(1234);
      expect(result.canonical).toBe('1234.00');
    });

    it('should handle rupee symbol', () => {
      const result = parseCostString('₹1,234.56');
      expect(result.amount).toBe(1234.56);
      expect(result.canonical).toBe('1234.56');
    });

    it('should handle Pakistani rupee symbol', () => {
      const result = parseCostString('₨170.55');
      expect(result.amount).toBe(170.55);
      expect(result.canonical).toBe('170.55');
    });
  });

  describe('Ambiguous formats', () => {
    it('should warn on ambiguous single dot format', () => {
      const result = parseCostString('1.234');
      expect(result.amount).toBe(1.234);
      expect(result.canonical).toBe('1.23');
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('should warn on ambiguous single comma format', () => {
      const result = parseCostString('1,234');
      expect(result.amount).toBe(1.234);
      expect(result.canonical).toBe('1.23');
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('should handle ambiguous format with currency context', () => {
      const result = parseCostString('1.234', { currencyCode: 'USD' });
      expect(result.amount).toBe(1234);
      expect(result.canonical).toBe('1234.00');
      expect(result.warnings).toHaveLength(0);
    });
  });

  describe('Invalid inputs', () => {
    it('should return null for alphabetic input', () => {
      const result = parseCostString('abc');
      expect(result.amount).toBeNull();
      expect(result.canonical).toBeNull();
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('should return null for empty string', () => {
      const result = parseCostString('');
      expect(result.amount).toBeNull();
      expect(result.canonical).toBeNull();
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('should return null for whitespace only', () => {
      const result = parseCostString('   ');
      expect(result.amount).toBeNull();
      expect(result.canonical).toBeNull();
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('should return null for mixed invalid characters', () => {
      const result = parseCostString('12abc34');
      expect(result.amount).toBeNull();
      expect(result.canonical).toBeNull();
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('should return null for only currency symbol', () => {
      const result = parseCostString('$');
      expect(result.amount).toBeNull();
      expect(result.canonical).toBeNull();
      expect(result.warnings.length).toBeGreaterThan(0);
    });
  });

  describe('Edge cases', () => {
    it('should handle negative numbers', () => {
      const result = parseCostString('-123.45');
      expect(result.amount).toBe(-123.45);
      expect(result.canonical).toBe('-123.45');
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings.some(w => w.includes('Negative'))).toBe(true);
    });

    it('should handle zero', () => {
      const result = parseCostString('0');
      expect(result.amount).toBe(0);
      expect(result.canonical).toBe('0.00');
      expect(result.warnings.some(w => w.includes('zero'))).toBe(true);
    });

    it('should handle zero with decimals', () => {
      const result = parseCostString('0.00');
      expect(result.amount).toBe(0);
      expect(result.canonical).toBe('0.00');
      expect(result.warnings.some(w => w.includes('zero'))).toBe(true);
    });

    it('should handle very large numbers', () => {
      const result = parseCostString('999,999,999.99');
      expect(result.amount).toBe(999999999.99);
      expect(result.canonical).toBe('999999999.99');
      expect(result.warnings).toHaveLength(0);
    });

    it('should handle very small decimals', () => {
      const result = parseCostString('0.01');
      expect(result.amount).toBe(0.01);
      expect(result.canonical).toBe('0.01');
    });

    it('should handle three decimal places', () => {
      const result = parseCostString('123.456');
      expect(result.amount).toBe(123.456);
      expect(result.canonical).toBe('123.46');
    });
  });

  describe('Real-world examples', () => {
    it('should parse Hampton Inn booking format', () => {
      const result = parseCostString('170.55');
      expect(result.amount).toBe(170.55);
      expect(result.canonical).toBe('170.55');
      expect(result.warnings).toHaveLength(0);
    });

    it('should parse flight booking with currency code', () => {
      const result = parseCostString('$450.00USD');
      expect(result.amount).toBe(450.00);
      expect(result.canonical).toBe('450.00');
    });

    it('should parse European hotel booking', () => {
      const result = parseCostString('€125,50', { currencyCode: 'EUR' });
      expect(result.amount).toBe(125.50);
      expect(result.canonical).toBe('125.50');
    });

    it('should parse activity booking with whitespace', () => {
      const result = parseCostString('  $89.95  ');
      expect(result.amount).toBe(89.95);
      expect(result.canonical).toBe('89.95');
    });

    it('should parse booking with thousands separator', () => {
      const result = parseCostString('$2,500.00');
      expect(result.amount).toBe(2500.00);
      expect(result.canonical).toBe('2500.00');
    });
  });

  describe('Currency context behavior', () => {
    it('should use USD context for dot decimal', () => {
      const result = parseCostString('1,234.56', { currencyCode: 'USD' });
      expect(result.amount).toBe(1234.56);
      expect(result.warnings).toHaveLength(0);
    });

    it('should use GBP context for dot decimal', () => {
      const result = parseCostString('1,234.56', { currencyCode: 'GBP' });
      expect(result.amount).toBe(1234.56);
      expect(result.warnings).toHaveLength(0);
    });

    it('should use EUR context for comma decimal', () => {
      const result = parseCostString('1.234,56', { currencyCode: 'EUR' });
      expect(result.amount).toBe(1234.56);
      expect(result.warnings).toHaveLength(0);
    });

    it('should use BRL context for comma decimal', () => {
      const result = parseCostString('1.234,56', { currencyCode: 'BRL' });
      expect(result.amount).toBe(1234.56);
      expect(result.warnings).toHaveLength(0);
    });

    it('should handle unknown currency gracefully', () => {
      const result = parseCostString('1,234.56', { currencyCode: 'XYZ' });
      expect(result.amount).toBe(1234.56);
      expect(result.canonical).toBe('1234.56');
    });
  });
});
