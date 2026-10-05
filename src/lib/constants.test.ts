import { describe, it, expect } from 'vitest';
import { isUnavailableText, sanitizeUrlValue, isValidUrlValue } from '@/lib/constants';

describe('Validation & Sanitization Utils', () => {
  describe('isUnavailableText', () => {
    it('returns true for empty or falsy values', () => {
      expect(isUnavailableText('')).toBe(true);
      expect(isUnavailableText(null)).toBe(true);
      expect(isUnavailableText(undefined)).toBe(true);
    });

    it('returns true for common placeholders', () => {
      expect(isUnavailableText('n/a')).toBe(true);
      expect(isUnavailableText('none')).toBe(true);
      expect(isUnavailableText('not available')).toBe(true);
      expect(isUnavailableText('not confirmed')).toBe(true);
      expect(isUnavailableText('unconfirmed')).toBe(true);
      expect(isUnavailableText('-')).toBe(true);
      expect(isUnavailableText('--')).toBe(true);
    });

    it('returns false for actual content', () => {
      expect(isUnavailableText('https://youtube.com/@example')).toBe(false);
      expect(isUnavailableText('John Doe')).toBe(false);
      expect(isUnavailableText('example@amphq.com')).toBe(false);
    });
  });

  describe('sanitizeUrlValue', () => {
    it('strips placeholders and invalid short strings', () => {
      expect(sanitizeUrlValue('n/a')).toBe('');
      expect(sanitizeUrlValue('not available')).toBe('');
      expect(sanitizeUrlValue('-')).toBe('');
      expect(sanitizeUrlValue('ab')).toBe('');
    });

    it('preserves valid URLs and domains', () => {
      expect(sanitizeUrlValue('https://youtube.com/@channel')).toBe('https://youtube.com/@channel');
      expect(sanitizeUrlValue('amphq.com')).toBe('amphq.com');
    });
  });

  describe('isValidUrlValue', () => {
    it('validates properly', () => {
      expect(isValidUrlValue('https://example.com')).toBe(true);
      expect(isValidUrlValue('n/a')).toBe(false);
      expect(isValidUrlValue(null)).toBe(false);
    });
  });
});
