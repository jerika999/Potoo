// Run with node scripts/portable.cjs && node Tests/portable.cjs.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
async function main(){
 const browser=await chromium.launch({headless:true,...(process.env.BROWSER_CHANNEL?{channel:process.env.BROWSER_CHANNEL}:{})});
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1040,height:700}});
  p.setDefaultTimeout(3500);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
  await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{
    write:async a=>{window.fakeClipboard=a;const f=await a[0].getType('image/png');window.fakeCopy=f.size},
    read:async()=>window.fakeClipboard
  }}));
  await p.goto(pathToFileURL(path.resolve(__dirname,'../build/Potoo-Windows.html')).href);
  assert.deepEqual(errors,[]);
  await p.click('#help');
  const release=p.locator('#updates a');
  assert.ok(await release.isVisible());
  assert.equal(await release.getAttribute('href'),'https://github.com/jerika999/Potoo/releases');
  assert.equal(await release.getAttribute('target'),'_blank');
  assert.equal(await release.getAttribute('rel'),'noopener noreferrer');
  assert.match(await p.locator('#updates').textContent(),/^Potoo \d+\.\d+\.\d+/);
  await p.keyboard.press('Escape');
  await p.click('#demo');
  await p.click('#copy');
  await p.waitForFunction(()=>window.fakeCopy>1000);
  await p.evaluate(()=>window.snip.receive('reset'));
  await p.evaluate(async()=>{
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=268;
    const blob=await new Promise(resolve=>canvas.toBlob(resolve));
    const data=new DataTransfer();data.items.add(new File([blob],'sample.png',{type:'image/png'}));
    window.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data}));
  });
  await p.waitForFunction(()=>document.querySelector('#art').width===512);
  await p.keyboard.press('t');
  await p.locator('#glass').click({position:{x:120,y:80}});
  await p.fill('#typing','Mew!');await p.keyboard.press('Enter');
  const outlined=await p.locator('#art').evaluate(el=>el.toDataURL());
  await p.keyboard.press('f');await p.click('[data-edge=none]');
  const bare=await p.locator('#art').evaluate(el=>el.toDataURL());
  assert.ok(outlined!==bare);
  await p.keyboard.press('f');await p.click('[data-edge="#ffffff"]');
  assert.ok(bare!==await p.locator('#art').evaluate(el=>el.toDataURL()));
  const [dl]=await Promise.all([p.waitForEvent('download'),p.keyboard.press('Control+s')]);
  const bytes=await require('node:fs/promises').readFile(await dl.path());
  assert.equal(dl.suggestedFilename(),'Potoo.png');
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[512,268]);
  await p.click('#images');await p.click('#pasteRight');
  await p.waitForFunction(()=>document.querySelector('#art').width===512+1280);
  await p.keyboard.press('Control+z');assert.equal(await p.locator('#art').evaluate(c=>c.width),512);
  p.once('dialog',d=>d.accept());
  const icon=path.join(__dirname,'../Art/icon.png');
  const source=await require('node:fs/promises').readFile(icon);
  const dimensions=[source.readUInt32BE(16),source.readUInt32BE(20)];
  await p.locator('input[type=file]').setInputFiles(icon,{timeout:1800});
  await p.waitForFunction(([w,h])=>{
    const canvas=document.querySelector('#art');
    return canvas.width===w && canvas.height===h;
  },dimensions);
  assert.deepEqual(errors,[]);
  console.log('PASS: offline bundle, mocked image paste and copy, text and saved PNG');
 } finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
