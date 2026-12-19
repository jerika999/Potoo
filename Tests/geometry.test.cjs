const {test}=require('node:test');
const assert=require('node:assert/strict');
const Art=require('../Web/art.js');

test('arrow tip stays at the release pixel in each quadrant and on short strokes',()=>{
  const a={x:50,y:50};
  for(const x of [0,49,50,51,100])for(const y of [0,49,50,51,100]){
    const pts=Art.arrowPoints(a,{x,y},12);
    if(x===50&&y===50){assert.deepEqual(pts,[]);continue}
    assert.equal(pts.length,7);
    assert.ok(Math.hypot(pts[3].x-x,pts[3].y-y)<1e-8);
    assert.ok(pts.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
  }
});
test('reversed drags still give a positive rectangle',()=>{
  assert.deepEqual(Art.bounds({x:52,y:52},{x:5,y:7}),{x:5,y:7,w:47,h:45});
});
test('moving ink moves every sample and preserves the stroke hit test',()=>{
  const m={kind:'ink',size:5,pts:[{x:1,y:1},{x:61,y:1},{x:61,y:41}]};
  Art.move(m,2,3);
  assert.deepEqual(m.pts[2],{x:63,y:44});
  assert.ok(Art.hit(null,m,{x:41,y:5},1));
  assert.ok(!Art.hit(null,m,{x:41,y:30},1));
});
test('boxes can be selected on the edge and covers anywhere inside',()=>{
  const m={kind:'box',size:4,a:{x:70,y:40},b:{x:10,y:10}};
  assert.ok(Art.hit(null,m,{x:68,y:30},1));
  assert.ok(!Art.hit(null,m,{x:30,y:30},1));
  m.kind='cover';
  assert.ok(Art.hit(null,m,{x:30,y:30},1));
});
test('cover expands to include partial pixels at both edges',()=>{
  const calls=[];
  Art.draw({save(){},restore(){},fillRect(...a){calls.push(a)}},
    {kind:'cover',size:2,a:{x:19.4,y:35.02},b:{x:4.1,y:2.95}});
  assert.deepEqual(calls,[[4,2,16,34]]);
});
test('only dark ink counts as dark, so only it gets the light edge',()=>{
  for(const ink of ['#171425','#000','#000000','#1b2a4a'])assert.equal(Art.darkInk(ink),true,ink);
  for(const ink of ['#ff4299','#70ffdf','#ffdb56','#ad8bff','#ff663e','#ffffff','#fff','#808080','not-a-colour',undefined])assert.equal(Art.darkInk(ink),false,String(ink));
});
test('a text mark draws its own edge: none, a chosen colour, or the automatic one',()=>{
  const run=m=>{
    const strokes=[],fills=[];
    const c={save(){},restore(){},beginPath(){},roundRect(){},measureText:t=>({width:t.length*10}),
      fill(){fills.push(this.fillStyle)},fillText(){},strokeText(){strokes.push(this.strokeStyle)}};
    Art.draw(c,{kind:'text',style:'classic',text:'hi',a:{x:5,y:5},size:20,font:'sans-serif',color:'#ff4299',...m});
    return {strokes,fills};
  };
  assert.deepEqual(run({}).strokes,['#131021']);
  assert.deepEqual(run({edge:'auto'}).strokes,['#131021']);
  assert.deepEqual(run({edge:'none'}).strokes,[]);
  assert.deepEqual(run({edge:'#00ddff'}).strokes,['#00ddff']);
  assert.deepEqual(run({edge:'red; drop'}).strokes,['#131021']);
  assert.deepEqual(run({color:'#171425'}).strokes,['#f5edff']);
  // a label takes the chosen colour as its chip, and keeps the automatic chip when the edge is none
  assert.deepEqual(run({chip:true,edge:'#00ddff'}),{strokes:[],fills:['#00ddff']});
  assert.deepEqual(run({chip:true,edge:'none'}),{strokes:[],fills:['#131021']});
});
