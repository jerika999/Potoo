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
    const ctx=canvas.getContext('2d');ctx.fillStyle='#4c37ba';ctx.fillRect(4,7,20,11);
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
  await p.keyboard.press('i');
  assert.ok(await p.locator('[data-source=captureAt]').isHidden());
  await p.keyboard.press('ArrowRight');
  assert.equal(await p.locator('#placement :checked').inputValue(),'right');
  await p.keyboard.press('Tab');await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.source),'pasteAt');
  await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'grow','skip the hidden Mac capture control');
  await p.keyboard.press('Shift+Tab');await p.keyboard.press('Enter');
  await p.waitForFunction(()=>document.querySelector('#art').width===512+1280);
  await p.keyboard.press('Control+z');assert.equal(await p.locator('#art').evaluate(c=>c.width),512);
  await p.click('#images');
  assert.equal(await p.locator('#placement :checked').inputValue(),'right');
  await p.click('#placement input[value=below]');
  await p.click('[data-source=pasteAt]');
  await p.waitForFunction(()=>document.querySelector('#art').height===268+848);
  const [below]=await Promise.all([p.waitForEvent('download'),p.keyboard.press('Control+s')]);
  const png=await require('node:fs/promises').readFile(await below.path());
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1280,1116]);
  await p.keyboard.press('Control+z');
  // An imported PNG can round colour channels at antialiased text edges.
  // Verify the exact alpha map, opaque pixels and the off-centre marker.
  await p.click('#images');
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),p.click('[data-source=add]')]);
  await chooser.setFiles({name:'below.png',mimeType:'image/png',buffer:bytes});
  await p.waitForFunction(()=>document.querySelector('#art').height===536);
  assert.ok(await p.locator('#art').evaluate(canvas=>{
    const g=canvas.getContext('2d'),a=g.getImageData(0,0,512,268).data,b=g.getImageData(0,268,512,268).data;
    return a[(7*512+4)*4]===0x4c&&a.every((n,i)=>{
      const alpha=a[i-i%4+3];
      if(i%4===3||alpha===255)return n===b[i];
      return Math.abs(Math.round(n*alpha/255)-Math.round(b[i]*alpha/255))<=1;
    });
  }),'file below has the original geometry, opacity and colour within one premultiplied level');
  await p.keyboard.press('Control+z');
  console.log('PASS: menu keyboard placement, clipboard beside and below, file below, undo and PNG dimensions.');
  p.once('dialog',d=>d.accept());
  const icon=path.join(__dirname,'../Art/icon.png');
  const source=await require('node:fs/promises').readFile(icon);
  const dimensions=[source.readUInt32BE(16),source.readUInt32BE(20)];
  const [open]=await Promise.all([p.waitForEvent('filechooser'),p.click('#open')]);
  await open.setFiles(icon);
  await p.waitForFunction(([w,h])=>{
    const canvas=document.querySelector('#art');
    return canvas.width===w && canvas.height===h;
  },dimensions);
  assert.deepEqual(errors,[]);
  console.log('PASS: offline bundle, mocked image paste and copy, text and saved PNG');
 } finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
