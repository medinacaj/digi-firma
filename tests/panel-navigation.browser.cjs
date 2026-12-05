const { chromium, webkit, expect } = require('@playwright/test');
const origin = process.argv[2] || 'http://127.0.0.1:8975';
if (new URL(origin).hostname !== '127.0.0.1') throw new Error('Usa un paquete local de prueba.');

(async () => {
  for (const [engine, executablePath] of [[chromium, process.env.CHROMIUM_PATH], [webkit, process.env.WEBKIT_PATH]]) {
    const browser = await engine.launch({ executablePath });
    try {
      for (const width of [320, 760, 1440]) {
        const page = await browser.newPage({ viewport: { width, height: 680 } });
        const address = origin + '/app/#resumen';
        await page.goto(address);
        const menu = page.locator('#menu-toggle');
        const current = page.locator('.navigation [aria-current="page"]');
        const docs = page.getByRole('button', { name: 'Documentos', exact: true });
        if (width <= 760) {
          await page.keyboard.press('Tab');
          await expect(menu).toBeFocused();
          await page.keyboard.press('Enter');
          await expect(menu).toHaveAttribute('aria-expanded', 'true');
          await expect(current).toBeFocused();
          await page.keyboard.press('Tab');
          await expect(docs).toBeFocused();
          await page.keyboard.press('Escape');
          await expect(menu).toHaveAttribute('aria-expanded', 'false');
          await expect(menu).toBeFocused();
          await page.keyboard.press('Enter');
          await page.keyboard.press('Tab');
          await page.keyboard.press('Enter');
          await expect(menu).toHaveAttribute('aria-expanded', 'false');
          await expect(page.locator('#page-title')).toBeFocused();
        } else {
          await expect(menu).toBeHidden();
          await docs.focus();
          await page.keyboard.press('Enter');
          await expect(docs).toBeFocused();
        }
        await expect(page).toHaveURL(origin + '/app/#documentos');
        await expect(page.locator('#page-title')).toHaveText('Documentos');
        await expect(page.locator('#view-documentos')).toBeVisible();
        await page.locator('#pdf-local').focus();
        await page.goBack();
        await expect(page.locator('#page-title')).toHaveText('Resumen general');
        await expect(page.locator('#page-title')).toBeFocused();
        console.log(engine.name(), width, 'menú, selección y foco al volver');
        await page.close();
      }
    } finally {
      await browser.close();
    }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
