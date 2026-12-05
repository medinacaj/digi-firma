const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(process.argv[2]), bytes=Buffer.from('%PDF-1.7\n% PDF exclusivamente sintético\n');
const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
(async()=>{
for(const [kind,eng,executablePath] of [['chromium',chromium,process.env.CHROMIUM],['webkit',webkit,process.env.WEBKIT]]){
 const b=await eng.launch(executablePath?{executablePath}:{});
 try{for(const width of [390,1280]){
  const p=await b.newPage({viewport:{width,height:850},hasTouch:width<500}),errors=[],network=[];
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(4500);
  await p.addInitScript(()=>{const read=File.prototype.arrayBuffer;window.pdfReads=0;File.prototype.arrayBuffer=function(){if(!this.name.endsWith('.pdf'))return read.call(this);window.pdfReads++;const chosen=this;return new Promise(resolve=>{window.finishPdf=()=>resolve(read.call(chosen));});};});
  await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='fixture.test'||u.pathname.startsWith('/api/')||r.request().method()!=='GET'){network.push(u.pathname);return r.abort();}const n=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;const f=path.join(root,n);return fs.existsSync(f)?r.fulfill({path:f,contentType:types[path.extname(f)]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
  await p.goto('https://fixture.test/app/#documentos');
  const file=p.locator('#pdf-local'), calc=p.locator('#pdf-hash'), result=p.locator('#hash-status'), expected=p.locator('#hash-expected');
  const active=()=>p.evaluate(()=>document.activeElement.id);
  await file.setInputFiles({name:'sample.pdf',mimeType:'application/pdf',buffer:bytes});
  await calc.focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>window.pdfReads===1);
  const pending=await active();
  await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>window.pdfReads),1);
  await p.evaluate(()=>window.finishPdf()); await p.waitForFunction(()=>document.querySelector('#hash-status').textContent.includes('Huella calculada'));
  const success=await active();
  if(!process.env.OBSERVE_BASE){
   assert.equal(pending,'pdf-hash');assert.equal(success,'hash-expected');
   await file.setInputFiles({name:'bad.pdf',mimeType:'application/pdf',buffer:Buffer.from('Este archivo sintético no es un PDF.')});
   await calc.focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>window.pdfReads===2);
   await p.evaluate(()=>window.finishPdf());await p.waitForFunction(()=>document.querySelector('#hash-result').textContent==='No disponible');
   assert.equal(await active(),'pdf-local');
   await file.setInputFiles({name:'sample.pdf',mimeType:'application/pdf',buffer:bytes});
   await calc.focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>window.pdfReads===3);
   await file.focus();await p.evaluate(()=>window.finishPdf());await p.waitForFunction(()=>document.querySelector('#hash-status').textContent.includes('Huella calculada'));
   assert.equal(await active(),'pdf-local');
   assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  }
  console.log(JSON.stringify({kind,width,pending,success,errors,network}));await p.close();
 }}finally{await b.close();}
}
})().catch(e=>{console.error(e);process.exitCode=1});
