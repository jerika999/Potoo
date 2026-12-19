// A floating macOS colour panel can outlive the HTML picker. Split input
// from change so the same ordering can be exercised in both browser engines.
const assert=require('node:assert/strict');

module.exports=async function picker(p){
  const receive=action=>p.evaluate(action=>window.snip.receive(action),action);
  const pixels=()=>p.locator('#art').evaluate(a=>a.toDataURL());
  const key=k=>p.keyboard.press(k);
  await receive('sample');
  await key('t');
  if(await p.locator('#chip').getAttribute('aria-pressed')==='true')await p.click('#chip');
  await key('f');await p.click('#looks [data-finish=classic]');
  await key('f');await p.click('#edges [data-edge=auto]');
  const blank=await pixels();
  const write=async x=>{
    await p.locator('#glass').click({position:{x,y:80}});
    await p.fill('#typing','Still here');await key('Enter');
  };
  async function dragColour(){
    await key('f');
    await p.locator('#edgeColor').evaluate(el=>{
      window.oldWell=el;
      for(const value of ['#65ff45','#ff0033','#00e5ff']){
        el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));
      }
    });
  }
  for(const close of ['button','outside','tool','undo']){
    await write(50);
    const original=await pixels();
    assert.ok(original!==blank);
    await dragColour();
    const changed=await pixels();
    assert.ok(changed!==original);
    if(close==='button')await p.click('#closeStudio');
    if(close==='outside')await p.click('.brand');
    if(close==='tool')await key('a');
    await receive('undo');
    const restored=await pixels();
    assert.ok(restored!==blank,close+' removed the text');
    assert.ok(restored===original,close+' should undo the whole colour drag in one step');
    await p.evaluate(()=>window.oldWell.dispatchEvent(new Event('change',{bubbles:true})));
    await receive('redo');assert.ok(await pixels()===changed,'redo restores the final colour');
    await receive('undo');await receive('undo');assert.ok(await pixels()===blank);
    await key('t');await key('f');await p.click('[data-edge=auto]');
  }
  await write(50);await dragColour();await key('Escape');
  await write(240);await key('f');
  const two=await pixels();
  await p.evaluate(()=>{
    window.oldWell.value='#ff0088';
    for(const kind of ['input','change'])window.oldWell.dispatchEvent(new Event(kind,{bubbles:true}));
  });
  assert.ok(await pixels()===two,'late event from the first panel changed the second text');
  // A keyboard export can happen while the native colour panel is still open.
  await p.locator('#edgeColor').evaluate(el=>{
    el.value='#ff6611';el.dispatchEvent(new Event('input',{bubbles:true}));
  });
  const orange=await pixels();
  assert.ok(orange!==two);
  await receive('copy');
  assert.ok(await p.evaluate(()=>window.packets.filter(m=>m.kind==='copy').at(-1).value===document.getElementById('art').toDataURL().split(',')[1]));
  await receive('undo');assert.ok(await pixels()===two,'Undo after Copy keeps both labels');
  await receive('redo');assert.ok(await pixels()===orange);
  await write(385);await dragColour();
  await receive('reset');
  await p.evaluate(()=>{
    window.oldWell.value='#ff66ff';
    for(const kind of ['input','change'])window.oldWell.dispatchEvent(new Event(kind,{bubbles:true}));
  });
  await receive('sample');
  assert.ok(await pixels()===blank,'reset retains no marks');
  assert.ok(await p.locator('#undo').isDisabled(),'new image has no pending history');
  await key('Escape');
  await receive('reset');
  console.log('PASS: delayed colour changes, Escape, outside click, direct Undo, Redo and late panel events.');
};
