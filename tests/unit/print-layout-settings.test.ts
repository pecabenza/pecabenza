import { describe, expect, it } from 'vitest';
import { parseStructuredBusinessHours, normalizePrintNumber } from '../../src/modules/commerce/store-config.engine';
describe('thermal print layout', () => {
  it('defaults old settings without changing paper or logo', () => {
    const result = parseStructuredBusinessHours({ print_settings: { default_paper_width: '75mm', show_logo_on_top: true } }).print_settings;
    expect(result).toMatchObject({ default_paper_width: '75mm', show_logo_on_top: true, margin_top_mm: 3, margin_bottom_mm: 5, font_size_pt: 11 });
  });
  it('preserves zero and clamps invalid values', () => {
    expect(normalizePrintNumber(0, 2, 0, 10)).toBe(0);
    expect(normalizePrintNumber(99, 2, 0, 10)).toBe(10);
    expect(normalizePrintNumber('2', 3, 0, 10)).toBe(3);
  });
});
