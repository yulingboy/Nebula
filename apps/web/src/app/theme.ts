import {
  Button,
  Modal,
  Drawer,
  Card,
  Paper,
  Table,
  createTheme,
  type MantineColorsTuple,
} from '@mantine/core';

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function mixHex(hex: string, target: [number, number, number], weight: number): string {
  const [r, g, b] = parseHex(hex);
  const mixed = [
    Math.round(r + (target[0] - r) * weight),
    Math.round(g + (target[1] - g) * weight),
    Math.round(b + (target[2] - b) * weight),
  ];
  return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

/** 生成 Mantine 所需的 10 阶颜色，主色位于索引 6。 */
export function buildBrandShades(primaryColor: string): MantineColorsTuple {
  const white: [number, number, number] = [255, 255, 255];
  const black: [number, number, number] = [0, 0, 0];
  return [
    mixHex(primaryColor, white, 0.93),
    mixHex(primaryColor, white, 0.82),
    mixHex(primaryColor, white, 0.68),
    mixHex(primaryColor, white, 0.5),
    mixHex(primaryColor, white, 0.32),
    mixHex(primaryColor, white, 0.12),
    primaryColor,
    mixHex(primaryColor, black, 0.12),
    mixHex(primaryColor, black, 0.24),
    mixHex(primaryColor, black, 0.36),
  ] as unknown as MantineColorsTuple;
}

export const THEME_COLOR_SWATCHES = [
  '#ED4B50',
  '#228BE6',
  '#12B886',
  '#7950F2',
  '#F08C00',
  '#212529',
];

export function createWorkspaceTheme(primaryColor: string) {
  const color = /^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : '#ED4B50';
  return createTheme({
    primaryColor: 'brand',
    primaryShade: 6,
    colors: { brand: buildBrandShades(color) },
    cursorType: 'pointer',
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
    fontFamilyMonospace:
      '"SFMono-Regular", Consolas, "Liberation Mono", Menlo, "Courier New", monospace',
    headings: {
      fontFamily: 'inherit',
      fontWeight: '600',
      sizes: {
        h1: { fontSize: '28px', lineHeight: '1.35' },
        h2: { fontSize: '20px', lineHeight: '1.4' },
        h3: { fontSize: '16px', lineHeight: '1.45' },
      },
    },
    defaultRadius: 'md',
    components: {
      Modal: Modal.extend({
        defaultProps: { centered: true, closeButtonProps: { 'aria-label': '关闭对话框' } },
      }),
      Drawer: Drawer.extend({ defaultProps: { closeButtonProps: { 'aria-label': '关闭抽屉' } } }),
      Paper: Paper.extend({
        defaultProps: { withBorder: true, shadow: 'none', radius: 'md' },
      }),
      Card: Card.extend({
        defaultProps: { withBorder: true, shadow: 'none', radius: 'md' },
      }),
      Button: Button.extend({ defaultProps: { radius: 'md' } }),
      Table: Table.extend({
        defaultProps: { verticalSpacing: 'sm', horizontalSpacing: 'md', highlightOnHover: true },
      }),
    },
  });
}
