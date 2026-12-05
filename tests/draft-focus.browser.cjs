const { chromium, webkit, expect } = require('@playwright/test');
// Optional Playwright check against a locally served public build.
const origin = process.argv[2] || 'http://127.0.0.1:8972';
if (new URL(origin).hostname !== '127.0.0.1') throw new Error('Usa un paquete local de prueba.');
(async()=>{
const options = { chromium: process.env.CHROMIUM_PATH, webkit: process.env.WEBKIT_PATH };
for (const [engine,path] of Object.entries(options)) {
 const browser=await ({chromium,webkit})[engine].launch({ executablePath:path });
 try{
 for (const width of [320,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.goto(origin+'/app/#solicitudes');
  const create=page.getByRole('button',{name:'Crear borrador de prueba'});
  const cancel=page.getByRole('button',{name:'Cancelar borrador',exact:true});
  const drafts=page.locator('#demo-drafts');
  await create.click(); await expect(cancel).toHaveCount(1);
  await page.locator('#demo-template').selectOption('solicitud-demo');
  await create.click(); await expect(cancel).toHaveCount(2);
  await cancel.first().focus(); await page.keyboard.press('Enter');
  await expect(cancel).toHaveCount(1);
  await expect(cancel).toBeFocused({timeout:1200});
  await expect(drafts).toContainText('Cancelado');
  await page.keyboard.press('Enter'); await expect(cancel).toHaveCount(0);
  await expect(create).toBeFocused({timeout:1200});
  await expect(page.locator('#demo-feedback')).toHaveText('Borrador sintético cancelado.');
  console.log(engine,width,'foco siguiente y último, estado traducido'); await page.close();
 }
 } finally { await browser.close(); }
}
})().catch(e=>{console.error(e);process.exitCode=1});
