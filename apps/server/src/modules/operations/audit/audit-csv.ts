/** CSV 单元格转义：引号与换行之外，还要避免 Excel 把用户文本当作公式执行。 */
export function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""').replace(/\r?\n/g, ' ')}"`;
}
