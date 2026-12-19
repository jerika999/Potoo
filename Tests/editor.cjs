// Optional desktop interaction test. Uses synthetic content and a fake native bridge.
const engine=require('playwright')[process.env.ENGINE||'chromium'];
const assert=require('node:assert/strict');
const path=require('node:path');

async function main(){
  const browser=await engine.launch({headless:true,...(process.env.BROWSER_CHANNEL ? {channel:process.env.BROWSER_CHANNEL} : {})});
  try{
    const p=await browser.newPage({viewport:{width:1100,height:720}});
    p.setDefaultTimeout(6000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    // Playwright WebKit restricts file: navigations. Fulfill from the same
    // bundle in memory and reject anything outside its five allowed files.
    await p.route('**/*',route=>{
      const url=new URL(route.request().url());
      const file=url.pathname.slice(1);
      if(url.origin==='https://potoo.test'&&['index.html','style.css','looks.js','art.js','editor.js','potoo.svg'].includes(file)){
        return route.fulfill({path:path.resolve(__dirname,'../Web',file)});
      }
      errors.push(url.origin+url.pathname);return route.abort();
    });
    await p.addInitScript(()=>{
      window.packets=[];
      window.webkit={messageHandlers:{potoo:{postMessage:({kind,value})=>{
        if(kind==='sample')window.snip.receive('sample');
        else window.packets.push({kind,value});
      }}}};
    });
    await p.goto('https://potoo.test/index.html');
    const $=sel=>p.locator(sel);
    const receive=kind=>p.evaluate(k=>window.snip.receive(k),kind);
    const drag=async(a,b)=>{
      const r=await $('#glass').boundingBox();
      const xy=([x,y])=>[r.x+x*r.width,r.y+y*r.height];
      await p.mouse.move(...xy(a));await p.mouse.down();
      await p.mouse.move(...xy(b),{steps:7});await p.mouse.up();
    };
    const image=()=>$('#art').evaluate(el=>el.toDataURL());
    const copyResult=async kind=>p.evaluate(async key=>{
      const packet=window.packets.filter(t=>t.kind===key).at(-1);
      const img=new Image();img.src='data:image/png;base64,'+packet.value;await img.decode();
      return {w:img.naturalWidth,h:img.naturalHeight,same:img.src===document.querySelector('#art').toDataURL()};
    },kind);
    await $('#demo').click();
    const base=await image();
    await drag([.28,.27],[.51,.64]);
    const arrow=await image();assert.notEqual(base===arrow,true);
    await $('#undo').click();assert.ok(base===await image());
    await $('#redo').click();assert.ok(arrow===await image());
    await p.keyboard.press('t');
    const rect=await $('#glass').boundingBox();
    const textAt=[rect.x+.10*rect.width,rect.y+.1*rect.height];
    await p.mouse.click(...textAt);
    await $('#typing').fill('found you!');
    await p.keyboard.press('Enter');
    await $('#size').evaluate(el=>{el.value='64';el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'))});
    await $('[aria-label="White"]').click();
    await $('#chip').click();
    await p.mouse.dblclick(textAt[0]+15,textAt[1]+13);
    assert.equal(await $('#typing').inputValue(),'found you!');
    await $('#typing').fill('Rooftop patrol');
    await p.keyboard.press('Enter');
    await $('#copy').click();
    assert.deepEqual(await copyResult('copy'),{w:1280,h:848,same:true});
    if(process.env.POTOO_PREVIEW)await p.screenshot({path:'build/editor.png'});
    const labeled=await image();
    await p.keyboard.press('v');await drag([.17,.13],[.24,.25]);
    assert.ok(labeled!==await image());await p.keyboard.press('Delete');
    assert.ok(arrow===await image());await receive('undo');await receive('undo');
    assert.ok(labeled===await image());
    for(const key of ['r','e','p','x']){
      await p.keyboard.press(key);
      await drag([.91,.81],[.63,.59]);
      assert.ok(labeled!==await image());
      if(key==='x'){
        assert.deepEqual(await $('#art').evaluate(el=>Array.from(el.getContext('2d').getImageData(1000,600,1,1).data)),[0,0,0,255]);
        await $('#save').click();assert.equal((await copyResult('save')).same,true);
      }
      await receive('undo');assert.ok(labeled===await image());
    }
    await p.keyboard.press('c');await drag([.85,.85],[.12,.12]);
    // After a crop the tool held before it comes back (Cover, the last of the loop above), so the next drag draws.
    assert.equal(await $('#tools [aria-pressed=true]').getAttribute('aria-label'),'Cover');
    await $('#more').click();await $('#copyHide').click();
    const crop=await copyResult('copyHide');
    assert.ok(crop.same && Math.abs(crop.w-934)<=2 && Math.abs(crop.h-619)<=2);
    await receive('undo');assert.ok(labeled===await image());
    await receive('zoomIn');await receive('fit');
    assert.ok(labeled===await image());
    await p.keyboard.press('t');
    for(const width of [760,820,900,990,1200]){
      await p.setViewportSize({width,height:520});
      const overflow=await p.evaluate(()=>[...document.querySelectorAll('header,aside,.options,footer')].filter(el=>el.scrollWidth>el.clientWidth+1 || el.scrollHeight>el.clientHeight+1).map(el=>el.tagName));
      assert.deepEqual(overflow,[],'Tool overflow at '+width+'px: '+overflow);
    }
    await require('./studio.cjs')(p);
    await require('./covers.cjs')(p);
    // The letter edge: offered for text only, None changes the picture, and undo puts the edge back.
    await p.setViewportSize({width:1100,height:720});
    await receive('sample');   // a fresh picture: the suites above leave their own images and marks behind
    await p.keyboard.press('Escape');await p.keyboard.press('a');await p.keyboard.press('f');
    assert.equal(await $('#edges').isHidden(),true);
    await p.keyboard.press('Escape');await p.keyboard.press('t');
    // an earlier step left Label on, and a label has no letter edge to remove
    if(await $('#chip').getAttribute('aria-pressed')==='true')await $('#chip').click();
    // and the studio suite may have left another text look chosen; Classic is the one with a plain edge
    await p.keyboard.press('f');await $('#looks [data-finish=classic]').click();
    const spot=await $('#glass').boundingBox();
    await p.mouse.click(spot.x+.55*spot.width,spot.y+.3*spot.height);
    await $('#typing').fill('bare');await p.keyboard.press('Enter');
    const edged=await image();
    await p.keyboard.press('f');
    assert.equal(await $('#edges [data-edge=auto]').getAttribute('aria-pressed'),'true');
    await $('#edges [data-edge=none]').click();
    assert.ok(edged!==await image());
    const bare=await image();
    assert.equal(await $('#studio').isHidden(),true);
    await receive('undo');assert.ok(edged===await image());
    await receive('redo');assert.ok(bare===await image());
    // Closing the picker in the middle of a colour pick (the well has sent `input` but not yet
    // `change`, as with a floating colour panel still open) must seal the pick as one undo step.
    await p.keyboard.press('t');
    await p.mouse.click(spot.x+.2*spot.width,spot.y+.75*spot.height);
    await $('#typing').fill('pick');await p.keyboard.press('Enter');
    const typed=await image();
    await p.keyboard.press('f');
    await $('#edgeColor').evaluate(el=>{el.value='#00ddff';el.dispatchEvent(new Event('input',{bubbles:true}))});
    const picked=await image();assert.ok(typed!==picked);
    await p.keyboard.press('Escape');
    assert.equal(await $('#studio').isHidden(),true);
    await receive('undo');assert.ok(typed===await image(),'one undo takes back the edge and nothing else');
    await receive('redo');assert.ok(picked===await image());
    await receive('undo');await receive('undo');assert.ok(bare===await image());
    // leave the default edge as the steps below expect it (None), with nothing selected
    await p.keyboard.press('t');await p.keyboard.press('f');await $('#edges [data-edge=none]').click();
    assert.ok(bare===await image());
    // A custom edge must affect exported pixels, not just the preview. Start on
    // a known background so nothing else in the PNG has the test colour.
    await p.setViewportSize({width:820,height:520});
    await p.evaluate(async()=>{
      const a=document.createElement('canvas');a.width=600;a.height=300;
      await snip.receive('image',{place:'replace',png:a.toDataURL().split(',')[1]});
    });
    await p.keyboard.press('t');
    const write=async x=>{
      await $('#glass').click({position:{x,y:100}});
      await $('#typing').fill('Hi');await p.keyboard.press('Enter');
    };
    await write(70);
    const countColour=async()=>{
      await receive('save');
      return p.evaluate(async()=>{
        const img=new Image();
        img.src='data:image/png;base64,'+window.packets.filter(m=>m.kind==='save').at(-1).value;
        await img.decode();
        const a=document.createElement('canvas');a.width=img.width;a.height=img.height;
        const g=a.getContext('2d');g.drawImage(img,0,0);
        const px=g.getImageData(0,0,a.width,a.height).data;
        let count=0;
        for(let i=0;i<px.length;i+=4)if(px[i]<10&&px[i+1]>245&&px[i+2]<10&&px[i+3]>200)count++;
        return count;
      });
    };
    assert.equal(await countColour(),0);
    await p.keyboard.press('f');
    assert.equal(await $('[data-edge=none]').getAttribute('aria-pressed'),'true');
    const halfway=await $('#glass').evaluate(el=>el.getBoundingClientRect().left+el.clientWidth/2);
    assert.ok((await $('#studio').boundingBox()).x>halfway-40,'picker moved away from left text');
    await $('#edgeColor').evaluate(el=>{
      el.value='#00ff00';
      for(const kind of ['input','change'])el.dispatchEvent(new Event(kind,{bubbles:true}));
    });
    await p.keyboard.press('Escape');
    const green=await countColour();assert.ok(green>0,'custom edge in PNG');
    await receive('undo');assert.equal(await countColour(),0);
    await receive('redo');assert.equal(await countColour(),green);
    await write(470);assert.ok(await countColour()>green,'edge carries to next text');
    await p.keyboard.press('f');
    assert.ok((await $('#studio').boundingBox()).x<halfway-100,'picker moved away from right text');
    await $('[data-finish=laser]').click();await p.keyboard.press('f');
    assert.equal(await $('#edges').isHidden(),true);
    await p.keyboard.press('Escape');await $('#chip').click();await p.keyboard.press('f');
    assert.equal(await $('#edges span').textContent(),'Label fill');
    assert.equal(await $('[data-edge=none]').count(),0);
    console.log('PASS: bare and custom text, PNG edge pixels, carry-over, undo/redo and picker placement.');
    await p.keyboard.press('Escape');await p.keyboard.press('t');
    await require('./picker.cjs')(p);
    await receive('selfTest');assert.deepEqual(await copyResult('testPNG'),{w:320,h:180,same:true});
    await receive('reset');
    assert(await $('#welcome').isVisible());
    assert.deepEqual(errors,[]);
    console.log('PASS: draw, edit, move, delete, undo, redo, cover, crop, zoom, copy, save, layout, smoke and reset.');
  }finally{await browser.close()}
}
main().catch(err=>{console.error(err);process.exitCode=1});
