/**
 * Gera os ícones (192/512) e a imagem de pré-visualização de links (og-image 1200×630)
 * a partir de HTML/SVG próprios, com Playwright. Uso: node tools/generate-assets.cjs
 */
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');

const ASSETS = path.join(__dirname, '..', 'assets');
const svg = fs.readFileSync(path.join(ASSETS, 'favicon.svg'), 'utf8');
// Página temporária dentro de assets/ para carregar as fontes locais (apagada ao final).
const TMP = path.join(ASSETS, '.render-tmp.html');

// Identidade visual: manual Mayer Perfumes V04 (paleta Terracota Intenso; Manrope + Newsreader Italic locais).
const FONTS = `@font-face{font-family:'Manrope';font-weight:400 800;src:url('fonts/manrope-latin-var.woff2') format('woff2')}
@font-face{font-family:'Newsreader';font-style:italic;font-weight:500 600;src:url('fonts/newsreader-italic-latin-var.woff2') format('woff2')}`;

const OG = `<!doctype html><html><head><style>${FONTS}
  body{margin:0;width:1200px;height:630px;background:#141414;color:#F3EBDD;font-family:Manrope,sans-serif;position:relative;overflow:hidden}
  .w{position:absolute;left:88px;right:88px;top:70px}
  .s{font-weight:500;font-size:20px;letter-spacing:.22em;color:#E96324;padding-bottom:18px;border-bottom:1px solid rgba(243,235,221,.3)}
  h1{font-weight:800;font-size:118px;line-height:.85;letter-spacing:-.04em;margin:64px 0 0}
  h1 em{display:block;font-family:Newsreader,serif;font-style:italic;font-weight:500;letter-spacing:-.02em;line-height:.9;color:#E96324}
  .r{width:72px;height:4px;background:#E96324;margin:34px 0 26px}
  p{font-size:30px;line-height:1.35;margin:0;color:rgba(243,235,221,.72)}
  .a{position:absolute;right:88px;bottom:70px;width:84px;height:28px}
</style></head><body><div class="w"><div class="s">ROGER MAYER</div><h1>Descoberta <em>Olfativa</em></h1><div class="r"></div>
<p>Existe uma identidade por trás dos perfumes que você ama.</p></div>
<svg class="a" viewBox="0 0 84 28"><path d="M0 14h82M68 2l14 12-14 12" fill="none" stroke="#E96324" stroke-width="2.5"/></svg></body></html>`;

const ICON = (size) => `<!doctype html><html><head><style>${FONTS}body{margin:0}</style></head><body>${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`;

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const page = await browser.newPage();
  for (const size of [192, 512]) {
    await page.setViewportSize({ width: size, height: size });
    fs.writeFileSync(TMP, ICON(size));
    await page.goto(`file://${TMP}`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(ASSETS, `icon-${size}.png`) });
  }
  await page.setViewportSize({ width: 1200, height: 630 });
  fs.writeFileSync(TMP, OG);
  await page.goto(`file://${TMP}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(ASSETS, 'og-image.png') });
  await browser.close();
  fs.rmSync(TMP, { force: true });
  console.log('Ícones e og-image gerados em assets/.');
})();
