// Invoked after the studio test. Covers must keep hiding what they were drawn over while images move,
// nudge, resize, crop, overlap, reorder and survive a canvas crop. Each image carries a pure-green
// "secret" patch; after every step no secret-coloured pixel may show in the rendered canvas.
const assert=require('node:assert/strict');

module.exports=async function covers(p){
  const $=s=>p.locator(s);
  const ui=action=>p.evaluate(action=>window.snip.receive(action),action);
  const card=async(w,h,fill,secret,place)=>p.evaluate(async({w,h,fill,secret,place})=>{
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d');g.fillStyle=fill;g.fillRect(0,0,w,h);
    if(secret){g.fillStyle=secret.color||'#00ff00';g.fillRect(secret.x,secret.y,secret.w,secret.h)}
    await window.snip.receive('image',{png:c.toDataURL().split(',')[1],place,scale:1});
  },{w,h,fill,secret,place});
  const secrets=()=>p.evaluate(()=>{
    const a=document.getElementById('art'),d=a.getContext('2d').getImageData(0,0,a.width,a.height).data;
    let n=0;for(let i=0;i<d.length;i+=4)if(d[i+1]>200&&d[i]<90&&d[i+2]<90&&d[i+3]>0)n++;
    return n;
  });
  const pixel=(x,y)=>$('#art').evaluate((a,[x,y])=>Array.from(a.getContext('2d').getImageData(x,y,1,1).data),[x,y]);
  // canvas pixels -> screen points
  async function at(x,y){
    const r=await $('#glass').boundingBox(),w=await $('#art').evaluate(a=>a.width);
    const f=await p.evaluate(()=>({x:doc.frame.x,y:doc.frame.y}));
    const k=r.width/w;return [r.x+(x-f.x)*k,r.y+(y-f.y)*k];
  }
  async function drag(from,to){
    const a=await at(...from),b=await at(...to);
    await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...b,{steps:6});await p.mouse.up();
  }
  const photos=()=>p.evaluate(()=>doc.marks.filter(m=>m.kind==='photo').map(m=>({id:m.id,a:m.a,b:m.b,src:m.src})));
  const tool=name=>$('[data-tool="'+name+'"]').click();

  await p.setViewportSize({width:1100,height:740});
  await card(800,600,'#123456',{x:300,y:250,w:60,h:40},'replace');
  assert.ok(await secrets()>0,'the secret should show before it is covered');
  await tool('cover');await drag([290,240],[370,300]);
  assert.equal(await secrets(),0,'cover hides the secret');
  await card(300,600,'#ee5588',null,'right');
  assert.equal(await secrets(),0,'adding an image beside keeps it covered');

  // move the first image: the cover goes with it, by exactly the same amount
  const coverBox=()=>p.evaluate(()=>{const r=Art.bounds(doc.marks.find(m=>m.kind==='cover').a,doc.marks.find(m=>m.kind==='cover').b);return [r.x,r.y]});
  const [A0]=await photos(),c0=await coverBox();
  await tool('select');await drag([100,100],[140,130]);
  let [A]=await photos();
  assert.deepEqual([A.a.x,A.a.y].map(Math.round),[40,30],'image A moved');
  assert.equal(await secrets(),0,'cover followed the moved image');
  const c1=await coverBox();
  assert.ok(Math.abs(c1[0]-c0[0]-(A.a.x-A0.a.x))<1e-6&&Math.abs(c1[1]-c0[1]-(A.a.y-A0.a.y))<1e-6,'the cover moved exactly with the image');
  assert.equal((await pixel(Math.round(c1[0])+40,Math.round(c1[1])+30))[3],255,'the cover is opaque over the secret');
  // nudge with the keyboard
  for(let i=0;i<3;i++)await p.keyboard.press('Shift+ArrowLeft');
  [A]=await photos();assert.equal(Math.round(A.a.x),10);
  assert.equal(await secrets(),0,'cover followed the nudges');
  // resize from the top-left handle
  await drag([A.a.x,A.a.y],[A.a.x+200,A.a.y+150]);
  [A]=await photos();assert.ok(A.b.x-A.a.x<800,'image A got smaller');
  assert.equal(await secrets(),0,'cover followed the resize');
  // undo and redo through the moves
  await ui('undo');assert.equal(await secrets(),0,'still covered after undo');
  await ui('redo');assert.equal(await secrets(),0,'still covered after redo');

  // crop just image A around the secret
  [A]=await photos();
  const k=(A.b.x-A.a.x)/A.src.w,sx=A.a.x+300*k,sy=A.a.y+250*k;
  await tool('select');await drag([A.a.x+40,A.a.y+40],[A.a.x+40,A.a.y+40]);
  await $('#cropPhoto').click();await drag([sx-40,sy-40],[sx+120,sy+100]);
  assert.equal(await secrets(),0,'cover kept after cropping the image');

  // an overlapping third image with its own secret, covered, then moved and reordered
  await card(240,180,'#ffaa33',{x:100,y:70,w:40,h:40},'overlay');
  assert.ok(await secrets()>0,'the new secret shows');
  const C=(await photos()).at(-1),kc=(C.b.x-C.a.x)/C.src.w;
  const cx=C.a.x+100*kc,cy=C.a.y+70*kc;
  await tool('cover');await drag([cx-6,cy-6],[cx+40*kc+6,cy+40*kc+6]);
  assert.equal(await secrets(),0,'second cover hides the second secret');
  // grab C by a corner that no cover sits on (a cover under the pointer would be picked first)
  await tool('select');await drag([C.b.x-8,C.a.y+8],[C.b.x+52,C.a.y-22]);
  const C2=(await photos()).find(m=>m.id===C.id);
  assert.ok(Math.hypot(C2.a.x-C.a.x-60,C2.a.y-C.a.y+30)<2,'image C moved');
  assert.equal(await secrets(),0,'cover followed the overlapping image');
  await $('#back').click();assert.equal(await secrets(),0,'sending it back keeps covers on top');
  await $('#front').click();assert.equal(await secrets(),0,'bringing it forward keeps covers on top');

  // crop the whole canvas through the first secret, then move that image again
  [A]=await photos();
  const k2=(A.b.x-A.a.x)/A.src.w,ax=A.a.x+(300-A.src.x)*k2,ay=A.a.y+(250-A.src.y)*k2;
  await p.keyboard.press('c');await drag([ax-30,ay-30],[ax+60*k2+90,ay+40*k2+80]);
  assert.equal(await secrets(),0,'cover kept through a canvas crop');
  await tool('select');
  await $('#images').click();await p.locator('#layers button',{hasText:/^Image 1 /}).click();
  assert.equal(await p.evaluate(()=>doc.marks[selected]?.id),1,'image A selected from the Images menu');
  const cut=(await photos()).find(m=>m.id===1);
  for(let i=0;i<2;i++)await p.keyboard.press('Shift+ArrowRight');
  const moved=(await photos()).find(m=>m.id===1);
  assert.ok(Math.abs(moved.a.x-(cut.a.x+20))<0.01,'image A nudged after the canvas crop');
  assert.equal(await secrets(),0,'cover still follows after a canvas crop');
  console.log('PASS: covers follow their image through move, nudge, resize, undo, image crop, overlap, order and canvas crop.');

  // The flattened PNG is what the user shares. Check the export independently
  // of the selection overlay and the on-screen zoom.
  const exported=async()=>p.evaluate(async()=>{
    await window.snip.receive('save');
    const img=new Image();
    img.src='data:image/png;base64,'+window.packets.at(-1).value;
    await img.decode();
    const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;
    const g=canvas.getContext('2d');g.drawImage(img,0,0);
    return canvas.toDataURL();
  });
  const overlap=async()=>{
    await card(500,320,'#121222',{x:230,y:145,w:40,h:24},'replace');
    await tool('cover');await drag([216,132],[284,182]);
    await card(180,160,'#e17190',null,'overlay');
    await tool('select');
  };
  await overlap();
  await drag([190,110],[340,110]);
  const baseline=await exported();
  await overlap();
  await drag([250,155],[250,155]); // select the cover, without moving it
  await drag([190,110],[340,110]);
  assert.ok((await exported())===baseline,'selecting a cover must not switch its host');
  assert.equal(await secrets(),0);

  // Enlarge a protected image inside a larger canvas. Any influence from a
  // covered texel, including a faint interpolation fringe, fails this comparison.
  async function scaled(fill,style){
    await card(500,320,'#393048',null,'replace');
    await card(180,120,'#222222',{x:40,y:40,w:40,h:24,color:fill},'overlay');
    await tool('cover');await drag([200,140],[240,164]);
    if(style!=='classic'){
      await $('#stylePicker').click();
      await $('[data-finish="'+style+'"]').click();
    }
    await tool('select');await $('#images').click();
    await p.locator('#layers button',{hasText:/^Image 2 /}).click();
    await drag([340,220],[430,280]);
    assert.equal((await photos())[1].b.x,430);
    return exported();
  }
  for(const style of ['classic','noise','tape']){
    assert.ok(await scaled('#ff0000',style)===await scaled('#00ff00',style),'scaled cover differed: '+style);
  }
  console.log('PASS: selecting without moving a cover preserves its owner and scaled exports agree.');
};
