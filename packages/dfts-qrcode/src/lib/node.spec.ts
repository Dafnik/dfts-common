// @vitest-environment node
import { generateQrCodeSVGString } from '../index';

it('generates SVG markup without a browser DOM', () => {
  expect(generateQrCodeSVGString('123')).toContain('<svg');
});
