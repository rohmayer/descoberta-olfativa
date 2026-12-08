/**
 * Gera os ícones (192/512) e a imagem de pré-visualização de links (og-image 1200×630)
 * a partir de HTML/SVG próprios, com Playwright. Uso: node tools/generate-assets.cjs
 */
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');

const ASSETS = path.join(__dirname, '..', 'assets');
const svg = fs.readFileSync(path.join(ASSETS, 'favicon.svg'), 'utf8');

const OG = `<!doctype html><html><head><style>
  body{margin:0;width:1200px;height:630px;background:radial-gradient(120% 90% at 50% 0%,#1a221d 0%,#141816 55%,#101210 100%);color:#F5F2EB;
  font-family:'Cormorant Garamond',Garamond,'Times New Roman',serif;display:flex;align-items:center;justify-content:center;text-align:center}
  .f{position:absolute;inset:28px;border:1px solid rgba(200,172,125,.35)}
  .s{font-family:Manrope,Helvetica,Arial,sans-serif;letter-spacing:.42em;font-size:20px;color:#C8AC7D;margin-bottom:26px}
  h1{font-weight:400;font-size:104px;line-height:.95;margin:0}
  h1 em{color:#C8AC7D}
  .r{width:64px;height:1px;background:#C8AC7D;margin:30px auto}
  p{font-size:34px;margin:0;color:rgba(245,242,235,.85)}
</style></head><body><div class="f"></div><div><div class="s">ROGER MAYER</div><h1>Descoberta <em>Olfativa</em></h1><div class="r"></div>
<p>Existe uma identidade por trás dos perfumes que você ama.</p></div></body></html>`;

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const page = await browser.newPage();
  for (const size of [192, 512]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<html><body style="margin:0">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
    await page.screenshot({ path: path.join(ASSETS, `icon-${size}.png`) });
  }
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.setContent(OG);
  await page.screenshot({ path: path.join(ASSETS, 'og-image.png') });
  await browser.close();
  console.log('Ícones e og-image gerados em assets/.');
})();
