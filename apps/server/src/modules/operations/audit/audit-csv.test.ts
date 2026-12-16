import { describe, expect, test } from 'bun:test';
import { csvCell } from './audit-csv';

describe('audit csv escaping', () => {
  test('escapes quotes and replaces newlines', () => {
    expect(csvCell('a"b')).toBe('"a""b"');
    expect(csvCell('line1\nline2')).toBe('"line1 line2"');
    expect(csvCell(null)).toBe('""');
  });

  test('neutralizes spreadsheet formulas', () => {
    expect(csvCell('=HYPERLINK("https://example.com")')).toBe(
      '"\'=HYPERLINK(""https://example.com"")"',
    );
    expect(csvCell('+cmd|calc')).toBe('"\'+cmd|calc"');
    expect(csvCell('-1+1')).toBe('"\'-1+1"');
    expect(csvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
  });
});
