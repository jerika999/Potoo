// Invoked after the editor test, with the same offline browser and launch setup.
const assert=require('node:assert/strict');

module.exports=async function studio(p){
  const $=s=>p.locator(s);
  const ui=action=>p.evaluate(action=>window.snip.receive(action),action);
  const shot=()=>p.evaluate(()=>document.getElementById('art').toDataURL());
  const size=()=>$('#art').evaluate(c=>[c.width,c.height]);
  const solid=async(w,h,fill,place='replace',scale=1)=>p.evaluate(async({w,h,fill,place,scale})=>{
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d');g.fillStyle=fill;g.fillRect(0,0,w,h);
    await window.snip.receive('image',{png:c.toDataURL().split(',')[1],place,scale});
  },{w,h,fill,place,scale});
  const pixel=(x,y)=>$('#art').evaluate((a,[x,y])=>Array.from(a.getContext('2d').getImageData(x,y,1,1).data),[x,y]);
  async function drag(x,y,dx,dy){
    const r=await $('#glass').boundingBox();
    await p.mouse.move(r.x+x,r.y+y);await p.mouse.down();
    await p.mouse.move(r.x+x+dx,r.y+y+dy,{steps:6});await p.mouse.up();
  }
  await p.setViewportSize({width:1100,height:740});
  await solid(800,600,'#123456','replace',2);
  const original=await $('#glass').boundingBox();
  assert.equal(original.width,400);assert.equal(original.height,300);
  await solid(200,150,'#ee5588','right');
  assert.deepEqual(await size(),[1200,600]);
  assert.deepEqual(await pixel(801,10),[238,85,136,255]);
  assert.deepEqual(await pixel(799,10),[18,52,86,255]);
  assert.deepEqual(await pixel(900,350),[0,0,0,0]);
  await $('#cropPhoto').click();await drag(423,15,110,95);
  assert.deepEqual(await size(),[1200,600]);
  assert.deepEqual(await pixel(810,10),[0,0,0,0]);
  assert.deepEqual(await pixel(910,60),[238,85,136,255]);
  assert.deepEqual(await pixel(799,10),[18,52,86,255]);
  await ui('undo');assert.equal((await pixel(810,10))[3],255);
  await ui('redo');assert.equal((await pixel(810,10))[3],0);
  await solid(220,80,'#47f456','below',2);
  assert.deepEqual(await size(),[1200,680]);
  assert.deepEqual(await pixel(7,607),[71,244,86,255]);
  await solid(120,120,'#ffaa33','overlay',2);
  assert.deepEqual(await pixel(600,340),[255,170,51,255]);
  await $('#back').click();assert.deepEqual(await pixel(600,340),[18,52,86,255]);
  await $('#front').click();assert.deepEqual(await pixel(600,340),[255,170,51,255]);
  await drag(300,170,50,20);
  assert.deepEqual(await pixel(590,340),[18,52,86,255]);
  assert.deepEqual(await pixel(700,380),[255,170,51,255]);
  // All three sources can use any placement. Verify the exact messages
  // sent to the simulated Mac bridge without reading a real screen or clipboard.
  await p.setViewportSize({width:760,height:520});
  for(const place of ['overlay','right','below']){
    for(const kind of ['add','pasteAt','captureAt']){
      await p.keyboard.press('i');
      const menu=await $('#imageMenu').boundingBox();
      assert.ok(menu.x>=0&&menu.x+menu.width<=760&&menu.y+menu.height<=520);
      await $('#placement input[value='+place+']').check();
      await $('[data-source='+kind+']').click();
      assert.deepEqual(await p.evaluate(()=>window.packets.at(-1)),{kind,value:place});
      assert.ok(await $('#imageMenu').isHidden());
    }
  }
  await p.keyboard.press('i');await p.keyboard.press('Escape');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'images');
  // At minimum size, make the list scroll and test focus with an image
  // selected. Arrow and Delete here must never change the underlying photo.
  await solid(80,60,'#cb844b','overlay',2);
  await solid(50,38,'#4f305f','overlay',2);
  const beforeMenu=await p.evaluate(()=>JSON.stringify(doc));
  const key=k=>p.keyboard.press(k);
  const focused=sel=>p.evaluate(sel=>document.activeElement.matches(sel),sel);
  await key('i');
  const list=await $('#layers').evaluate(el=>{
    const bottom=el.getBoundingClientRect().bottom;
    const heights=[...el.children].map(b=>bottom-b.getBoundingClientRect().top);
    return [el.childElementCount,el.scrollHeight>el.clientHeight,heights.some(h=>h>=12&&h<=28)];
  });
  assert.deepEqual(list,[6,true,true],'partial row hints at hidden pictures');
  assert.ok(await $('#layers').evaluate(el=>el.classList.contains('moreBelow')));
  await key('ArrowLeft');
  assert.ok(await focused('#placement [value=right]'));
  assert.equal(await $('#placement :checked + span').evaluate(el=>getComputedStyle(el).outlineStyle),'solid');
  await key('Tab');assert.ok(await focused('[data-source=add]'));
  await key('ArrowDown');assert.ok(await focused('[data-source=pasteAt]'));
  await key('Delete');await key('ArrowRight');
  await key('Shift+Tab');assert.ok(await focused('[data-source=add]'));
  await key('Shift+Tab');assert.ok(await focused('#placement :checked'));
  await key('Shift+Tab');assert.ok(await focused('#images'));
  assert.ok(await $('#imageMenu').isHidden());
  await key('i');await key('ArrowDown');
  assert.ok(await focused('[data-source=add]'));
  await key('ArrowUp');assert.ok(await focused('#placement :checked'));
  await key('ArrowDown');await key('ArrowDown');await key('ArrowDown');
  assert.ok(await focused('[data-source=captureAt]'));
  await key('Enter');
  assert.deepEqual(await p.evaluate(()=>window.packets.at(-1)),{kind:'captureAt',value:'right'});
  await key('i');await key('Tab');
  for(let step=0;step<9;step++)await key('ArrowDown');
  assert.ok(await focused('#layers button:last-child'));
  assert.ok(await $('#layers').evaluate(el=>{
    const row=el.lastElementChild.getBoundingClientRect(),list=el.getBoundingClientRect();
    return row.top>=list.top-1&&row.bottom<=list.bottom+1;
  }),'last picture scrolled into view');
  await p.waitForSelector('#layers:not(.moreBelow)',{state:'attached'});
  await key('Tab');
  assert.ok(await $('#imageMenu').isHidden(),'Tab can leave the list');
  assert.equal(await p.evaluate(()=>JSON.stringify(doc)),beforeMenu);
  await ui('undo');await ui('undo');
  console.log('PASS: six pictures, placement focus, keyboard sources, scrolling and menu exit without edits.');
  await p.setViewportSize({width:1100,height:740});
  await $('#images').click();assert.equal(await $('#layers button').count(),4);
  await $('#grow').click();await $('#cw').fill('1400');await $('#ch').fill('840');
  await $('#background').selectOption('#ffffff');await $('#growForm button[type=submit]').click();
  assert.deepEqual(await size(),[1400,840]);
  assert.deepEqual(await pixel(1,1),[255,255,255,255]);
  assert.deepEqual(await pixel(800,460),[255,170,51,255]);
  await ui('undo');assert.deepEqual(await size(),[1200,680]);
  // Return a synthetic Retina snip through the simulated Mac bridge at the
  // placement requested by the keyboard. Check the exported PNG independently.
  await solid(800,400,'#123456','replace',2);
  const first=await shot();
  await p.keyboard.press('i');
  await p.keyboard.press('ArrowRight');await p.keyboard.press('ArrowRight');
  await $('[data-source=captureAt]').click();
  const request=await p.evaluate(()=>window.packets.at(-1));
  assert.deepEqual(request,{kind:'captureAt',value:'below'});
  assert.ok(first===await shot(),'the original must stay intact until the new snip arrives');
  await solid(560,240,'#ee5588',request.value,2);
  const glass=await $('#glass').boundingBox();
  assert.deepEqual([glass.width,glass.height],[400,320],'2× logical size');
  await ui('save');
  const exported=await p.evaluate(async()=>{
    const img=new Image();
    img.src='data:image/png;base64,'+window.packets.filter(m=>m.kind==='save').at(-1).value;
    await img.decode();
    const a=document.createElement('canvas');a.width=img.width;a.height=img.height;
    const g=a.getContext('2d');g.drawImage(img,0,0);
    const at=(x,y)=>Array.from(g.getImageData(x,y,1,1).data);
    return {size:[img.width,img.height],above:at(559,399),below:at(559,400),
      padding:at(560,400),bottom:at(0,639)};
  });
  assert.deepEqual(exported,{size:[800,640],above:[18,52,86,255],below:[238,85,136,255],
    padding:[0,0,0,0],bottom:[238,85,136,255]});
  await ui('undo');assert.ok(first===await shot(),'Undo removes only the added snip');
  await ui('redo');assert.deepEqual(await size(),[800,640]);
  console.log('PASS: keyboard placement, simulated 2× capture below, saved PNG seam, padding and Undo.');
  // On an unsaved canvas the Mac prompt promises to keep both pictures.
  // Test each limit without allocating a canvas that exceeds either one.
  await solid(320,180,'#123456','replace',2);
  await solid(120,60,'#ee5588','keepBoth',1);
  assert.deepEqual(await size(),[560,180],'Keep Both normally adds on the right at the canvas scale');
  await solid(16100,96,'#123456');
  await solid(100,40,'#ee5588','overlay');
  const edited=await shot();
  await solid(285,120,'#3399ff','right');
  assert.match(await $('#notice').textContent(),/exceeds/);
  assert.ok(edited===await shot(),'explicit Beside must not silently change direction');
  await solid(284,120,'#3399ff','keepBoth');
  assert.deepEqual(await size(),[16384,120],'exactly at the width limit');
  assert.ok(await $('#notice').isHidden(),'previous size error cleared');
  await ui('undo');assert.ok(edited===await shot());
  await solid(285,120,'#3399ff','keepBoth');
  assert.deepEqual(await size(),[16100,216],'too wide for beside, fits below');
  assert.deepEqual(await pixel(0,96),[51,153,255,255]);
  assert.match(await $('#notice').textContent(),/below/i);
  await ui('undo');assert.ok(edited===await shot());
  assert.ok(await $('#notice').isHidden(),'Undo clears the placement notice');
  await solid(480,3100,'#3399ff','keepBoth');
  assert.deepEqual(await size(),[16100,96],'also too many pixels below, keep as a layer');
  assert.deepEqual(await pixel(8050,48),[51,153,255,255]);
  assert.deepEqual(await p.evaluate(()=>current().src),{x:0,y:0,w:480,h:3100});
  assert.match(await $('#notice').textContent(),/on top/i);
  await ui('undo');assert.ok(edited===await shot());
  await ui('redo');assert.deepEqual(await pixel(8050,48),[51,153,255,255]);
  console.log('PASS: Keep Both supports Retina sizing, width and area fallbacks, full source and Undo.');
  await solid(500,360,'#0abcde');
  assert.equal(await $('#placement :checked').inputValue(),'overlay','fresh document resets placement');
  await p.keyboard.press('c');await drag(50,40,400,280);
  assert.deepEqual(await size(),[400,280]);
  await $('#images').click();await $('#grow').click();
  await $('#cw').fill('500');await $('#ch').fill('360');await $('#background').selectOption('');
  await $('#growForm button[type=submit]').click();
  assert.equal((await pixel(10,10))[3],0);
  assert.equal((await pixel(250,180))[3],255);
  console.log('PASS: Retina sizing, four images, separate crop, order, move, expand, undo and crop boundary.');
  const styles=await p.evaluate(()=>Object.fromEntries(Object.entries(Looks.list).map(([k,v])=>[k,v.map(row=>row[0])])));
  let tested=0;
  for(const [kind,looks] of Object.entries(styles)){
    await solid(500,360,'#30354b');
    await $('[data-tool="'+kind+'"]').click();
    const clean=await shot();
    await drag(90,80,245,145);
    if(kind==='text'){await $('#typing').fill('Fresh ink');await p.keyboard.press('Enter')}
    const variants=new Set();
    for(const style of looks){
      await $('#stylePicker').click();
      await $('[data-finish="'+style+'"]').click();
      const pixels=await shot();assert.ok(clean!==pixels,kind+' '+style+' was blank');
      variants.add(pixels);tested++;
    }
    assert.equal(variants.size,looks.length,kind+' variants must be visibly distinct');
  }
  console.log('PASS: all '+tested+' mark styles via picker');
  const checks=await p.evaluate(()=>{
    let count=0;
    for(const [style] of Looks.list.cover){
      const canvas=document.createElement('canvas');canvas.width=180;canvas.height=90;
      const g=canvas.getContext('2d',{willReadFrequently:true});
      const patches=['#ffffff','#000000'].map(fill=>{
        g.fillStyle=fill;g.fillRect(0,0,180,90);
        Art.draw(g,{kind:'cover',style,a:{x:165.9,y:79.01},b:{x:12.4,y:3.2}});
        return g.getImageData(12,3,154,77).data;
      });
      if(!patches[0].every((v,i)=>v===patches[1][i]&&(i%4!==3||v===255)))throw Error('Cover failed '+style);
      count++;
    }
    return count;
  });
  assert.equal(checks,3);
  await p.keyboard.press('s');await p.keyboard.press('f');
  await $('[data-finish="number"]').click();
  await drag(62,64,0,0);await drag(288,220,0,0);
  assert.deepEqual(await p.evaluate(()=>doc.marks.filter(m=>m.style==='number').map(m=>m.number)),[1,2]);
  for(const width of [760,820,890,901,1000,1150]){
    await p.setViewportSize({width,height:520});
    await p.keyboard.press('t');await p.keyboard.press('f');
    assert.equal(await $('#palettes button').count(),21);
    const off=await p.evaluate(()=>[...document.querySelectorAll('header,aside,.options,footer,#studio')].filter(el=>el.scrollWidth>el.clientWidth+1||el.getBoundingClientRect().top<0).map(el=>el.tagName));
    assert.deepEqual(off,[],'Overflow at '+width+'px: '+off);
    await p.keyboard.press('Escape');
  }
  console.log('PASS: pixel-independence for all covers, numbered stamps, 21 colors and compact layouts.');
};
