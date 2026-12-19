'use strict';
const $=id=>document.getElementById(id);
const native=window.potooPortable||window.webkit?.messageHandlers?.potoo;
function post(kind,value=''){native?.postMessage({kind,value})}
const paths={
  capture:'M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M12 8v8M8 12h8',
  open:'M3 18V5h7l2 3h9v3M3 19l2-8h17l-2 8z',
  paste:'M9 5H5v16h14V5h-4M9 3h6v5H9zM9 12h6M9 16h4',
  undo:'M10 5L4 11l6 6M4 11h10q6 0 6 6v2',
  redo:'M14 5l6 6-6 6M20 11H10q-6 0-6 6v2',
  save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  copy:'M8 8h12v13H8zM4 16H3V3h12v1',
  down:'M6 9l6 6 6-6', close:'M5 5l14 14M19 5 5 19',
  trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  minus:'M5 12h14',plus:'M5 12h14M12 5v14',
  keys:'M2 5h20v14H2zM6 9h.5m3.5 0h.5m3.5 0h.5M18 9h.5M6 12h.5m3.5 0h.5m3.5 0h.5m3.5 0h.5M8 15h8',
  select:'M4 3l16 10-7 1-4 7z',
  arrow:'M4 20l9-11-4-2 12-4-4 12-2-4z',
  text:'M4 8V4h16v4M12 4v16m-4 0h8',
  box:'M3 5h18v14H3z',
  ellipse:'M21 12a9 8 0 1 1-18 0 9 8 0 1 1 18 0',
  ink:'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',
  cover:'M3 5h18v14H3zM4 11l5-5M4 17 15 6M9 18 20 7M15 18l5-5',
  crop:'M6 2v16h16M2 6h16v16'
};
function icon(name){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  svg.innerHTML='<path d="'+paths[name]+'" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="'+(name==='arrow'?'currentColor':'none')+'"/>';
  return svg;
}
document.querySelectorAll('[data-icon]').forEach(b=>b.prepend(icon(b.dataset.icon)));
const tools=[
  ['select','V','Move','Drag a mark · double-click text to edit'],
  ['arrow','A','Arrow','Drag from the tail to the tip'],
  ['text','T','Text','Click to type · double-click a label to edit'],
  ['box','R','Box','Drag a rectangle · hold Shift for a square'],
  ['ellipse','E','Oval','Drag an oval · hold Shift for a circle'],
  ['ink','P','Pen','Draw freehand'],
  ['cover','X','Cover','Drag an opaque black box over private details'],
  ['crop','C','Crop','Drag to crop · undo to restore']
];
const inks=[['#ff4299','Bubblegum'],['#70ffdf','Mint'],['#ffdb56','Lemon'],['#ad8bff','Iris'],['#ff663e','Tangerine'],['#ffffff','White'],['#171425','Midnight']];
const fonts=[
  ['Rounded','ui-rounded,"Arial Rounded MT Bold",system-ui,sans-serif'],
  ['Clean','-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif'],
  ['Avenir Next','"Avenir Next","Trebuchet MS",sans-serif'],
  ['Chalkboard','"Chalkboard SE","Comic Sans MS",cursive'],
  ['Marker','"Marker Felt","Segoe Print",cursive'],
  ['Editorial','Georgia,serif'],['Mono','Menlo,Consolas,monospace']
];
const art=$('art'), glass=$('glass'), c=art.getContext('2d'), ui=glass.getContext('2d');
const type=$('typing'), paper=$('paper'), scrollArea=$('scroll');
let image=null, doc=null, tool='arrow', selected=-1, gesture=null, typing=null;
let fit=1, scale=1, zoom=1, sourceScale=1, lastNotice, unsentStyle=false, loading=false, beforeCrop='arrow';
let defaults={color:inks[0][0],font:fonts[0][1],chip:false,thickness:8,letters:32};
let historyList=[],index=-1,saved=null;
const clone=x=>JSON.parse(JSON.stringify(x));
const current=()=>doc?.marks[selected];

function notice(text){
  $('notice').textContent=text;$('notice').hidden=false;
  clearTimeout(lastNotice);
  lastNotice=setTimeout(()=>$('notice').hidden=true,2500);
}
function populateFonts(extra=[]){
  const saved=$('font').value;
  $('font').replaceChildren();
  for(const [name,css] of fonts)$('font').add(new Option(name,css));
  if(extra.length){
    const group=document.createElement('optgroup');group.label='Installed on this Mac';
    for(const name of extra){
      if(name.startsWith('.')||!name.trim())continue;
      group.append(new Option(name,'"'+name.replace(/["\\\n\r]/g,'')+'",sans-serif'));
    }
    $('font').append(group);
  }
  if(saved)$('font').value=saved;
}
populateFonts();

for(const [name,k,label] of tools){
  const b=document.createElement('button');
  b.className='icon';b.dataset.tool=name;b.title=label+' ('+k+')';
  b.setAttribute('aria-label',label);b.setAttribute('aria-keyshortcuts',k);
  const small=document.createElement('small');small.textContent=k;small.setAttribute('aria-hidden','true');
  b.append(icon(name),small);b.onclick=()=>choose(name);$('tools').append(b);
}
for(const [hex,name] of inks){
  const b=document.createElement('button');
  b.className='swatch';b.style.background=hex;b.title=name;b.dataset.hex=hex;
  b.setAttribute('aria-label',name);b.onclick=()=>update('color',hex);$('colors').append(b);
}
for(const [label,key] of [...tools.map(([,k,label])=>[label,k]),['Capture in Potoo','⌘ N'],['Open / Paste image','⌘ O / ⌘ V'],['Copy / Copy & hide','⌘ C / ⇧ ⌘ C'],['Save PNG','⌘ S'],['Undo / Redo','⌘ Z / ⇧ ⌘ Z'],['Delete mark','⌫'],['Nudge selection','Arrows · Shift ×10']]){
  const row=document.createElement('div'),code=document.createElement('kbd');
  code.textContent=key;row.append(label,code);$('keyList').append(row);
}

function setDirty(flag){post('dirty',flag?'yes':'no')}
function commit(){
  const snapshot=JSON.stringify(doc);
  if(historyList[index]!==snapshot){
    historyList.length=index+1;
    historyList.push(snapshot);
    if(historyList.length>81)historyList.shift();
    index=historyList.length-1;
  }
  unsentStyle=false;
  setDirty(snapshot!==saved);
  sync();
}
function undo(n){
  cancelGesture();
  finishText();
  if(!historyList[index+n])return;
  index+=n;doc=JSON.parse(historyList[index]);selected=-1;
  setDirty(historyList[index]!==saved);
  layout();sync();
}
function choose(name){
  cancelGesture();finishText();
  // Crop is a detour: afterwards the tool you were holding comes back.
  if(name==='crop'&&tool!=='crop')beforeCrop=tool;
  tool=name;selected=-1;sync();overlay();
}
function sync(){
  if(!doc)return;
  for(const b of $('tools').children)b.setAttribute('aria-pressed',String(b.dataset.tool===tool));
  const mark=current(),kind=mark?.kind||tool, isText=kind==='text';
  const name=tools.find(t=>t[0]===kind);
  const plain=['cover','crop','select'].includes(kind);
  $('toolName').textContent=name[2];
  $('status').textContent=mark?'Drag to move · ⌫ to delete · Esc to deselect':name[3];
  $('dimensions').textContent=doc.frame.w+' × '+doc.frame.h+' px'+(sourceScale>1?' · '+sourceScale+'×':'');
  $('fit').textContent=Math.round(scale*sourceScale*100)+'% · Fit';
  $('undo').disabled=index<=0;$('redo').disabled=index>=historyList.length-1;
  $('remove').hidden=!mark;
  for(const id of ['colors','custom','weight','divider'])$(id).hidden=plain;
  $('tip').hidden=!plain;
  $('tip').textContent=kind==='cover'?'Solid black · check edges before sharing':name[3];
  $('chip').hidden=$('font').hidden=!isText;
  $('chip').setAttribute('aria-pressed',String(mark?.chip??defaults.chip));
  $('font').value=mark?.font||defaults.font;
  const color=mark?.color||defaults.color;
  for(const b of $('colors').children)b.setAttribute('aria-pressed',String(b.dataset.hex===color));
  $('customColor').value=color;
  $('custom').classList.toggle('active',!inks.some(([hex])=>hex===color));
  const size=mark?.size??(isText?defaults.letters:defaults.thickness);
  $('size').min=isText?8:1;$('size').max=isText?240:64;
  $('size').value=size;$('px').textContent=size+' px';
  glass.style.cursor=tool==='select'?'default':tool==='text'?'text':'crosshair';
}
function update(prop,value,transient=false){
  const m=current(),kind=m?.kind||tool;
  if(prop==='size')defaults[kind==='text'?'letters':'thickness']=value;
  else defaults[prop]=value;
  if(m){
    m[prop]=value;
    if(transient){unsentStyle=true;setDirty(true)}
    else commit();
    paint();
  }
  sync();
}
$('size').oninput=e=>update('size',+e.target.value,true);
$('customColor').oninput=e=>update('color',e.target.value,true);
$('size').onchange=$('customColor').onchange=()=>{if(unsentStyle)commit()};
$('font').onchange=e=>update('font',e.target.value);
$('chip').onclick=()=>update('chip',!(current()?.chip??defaults.chip));

function layout(){
  if(!doc)return;
  const f=doc.frame;
  fit=Math.min(1/sourceScale,(scrollArea.clientWidth-64)/f.w,(scrollArea.clientHeight-64)/f.h);
  scale=fit*zoom;
  paper.style.width=(f.w*scale)+'px';paper.style.height=(f.h*scale)+'px';
  if(glass.width!==f.w)glass.width=f.w;
  if(glass.height!==f.h)glass.height=f.h;
  if(typing)positionType();
  paint();sync();
}
function paint(){
  if(!doc)return;
  Art.render(art,image,doc);
  overlay();
}
function overlay(){
  if(!doc)return;
  const f=doc.frame;
  ui.clearRect(0,0,glass.width,glass.height);
  ui.save();ui.translate(-f.x,-f.y);
  if(gesture?.kind==='draw'){
    const m=gesture.mark;
    if(m.kind==='crop'){
      const r=Art.bounds(m.a,m.b);
      ui.beginPath();ui.rect(f.x,f.y,f.w,f.h);ui.rect(r.x,r.y,r.w,r.h);
      ui.fillStyle='#06040cc0';ui.fill('evenodd');
      ui.strokeStyle='white';ui.lineWidth=1.5/scale;ui.strokeRect(r.x,r.y,r.w,r.h);
    } else Art.draw(ui,m);
  }else if(current()&&!typing){
    const m=current(),r=Art.measure(c,m),h=4/scale;
    for(const [color,width] of [['#141126',3],['#72fbe0',1.5]]){
      ui.lineWidth=width/scale;ui.strokeStyle=color;
      ui.strokeRect(r.x-h,r.y-h,r.w+2*h,r.h+2*h);
    }
    if(m.b)for(const pt of [m.a,m.b]){
      ui.beginPath();ui.arc(pt.x,pt.y,5/scale,0,Math.PI*2);ui.fillStyle='#fff';ui.fill();
      ui.strokeStyle='#181428';ui.lineWidth=1/scale;ui.stroke();
    }
  }
  ui.restore();
}
function point(e){
  const r=glass.getBoundingClientRect(),f=doc.frame;
  return {x:f.x+Math.min(f.w,Math.max(0,(e.clientX-r.x)*f.w/r.width)),
          y:f.y+Math.min(f.h,Math.max(0,(e.clientY-r.y)*f.h/r.height))};
}
function pick(p){
  for(let i=doc.marks.length-1;i>=0;i--)if(Art.hit(c,doc.marks[i],p,5/scale))return i;
  return -1;
}
function cancelGesture(){
  if(!gesture)return;
  if(gesture.original)doc.marks[selected]=gesture.original;
  gesture=null;paint();
}
function drawEnd(e){
  if(!gesture||gesture.id!==e.pointerId)return;
  const g=gesture,p=point(e);
  if(g.kind==='draw'){
    if(tool==='ink'){g.mark.pts.push(p)}
    else {
      let dx=p.x-g.start.x,dy=p.y-g.start.y;
      if(e.shiftKey&&['box','ellipse'].includes(tool)){
        const side=Math.min(Math.abs(dx),Math.abs(dy));
        dx=Math.sign(dx)*side;dy=Math.sign(dy)*side;
      }
      g.mark.b={x:g.start.x+dx,y:g.start.y+dy};
    }
    overlay();
  }else{
    const m=clone(g.original);
    if(g.kind==='move')Art.move(m,p.x-g.start.x,p.y-g.start.y);
    else m[g.kind]=p;
    doc.marks[selected]=m;paint();
  }
}
glass.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary||gesture||loading)return;
  // A following mouse-down would steal focus from the new text editor.
  e.preventDefault();
  if(typing)finishText();
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  const p=point(e),m=current();
  let handle;
  if(m?.b)handle=['a','b'].find(k=>Math.hypot(m[k].x-p.x,m[k].y-p.y)<10/scale);
  const target=handle?selected:pick(p);
  if(tool!=='crop' && (handle||tool==='select'||(selected>=0&&target===selected)||
      (tool==='text'&&doc.marks[target]?.kind==='text'))){
    selected=target;sync();overlay();
    if(current())gesture={kind:handle||'move',start:p,original:clone(current()),id:e.pointerId};
  }else if(tool==='text'){
    startText(p);return;
  }else{
    selected=-1;
    const mark={kind:tool,color:defaults.color,size:defaults.thickness};
    if(tool==='ink')mark.pts=[p];else{mark.a=p;mark.b=p}
    gesture={kind:'draw',mark,start:p,id:e.pointerId};
    sync();overlay();
  }
  if(gesture)glass.setPointerCapture(e.pointerId);
};
glass.onpointermove=e=>{
  if(gesture)drawEnd(e);
  else if(tool==='select')glass.style.cursor=pick(point(e))>=0?'move':'default';
};
glass.onpointerup=e=>{
  if(!gesture||gesture.id!==e.pointerId)return;
  drawEnd(e);
  const g=gesture;gesture=null;
  if(g.kind==='draw'){
    const m=g.mark;
    if(m.kind!=='ink'){
      const r=Art.bounds(m.a,m.b);
      if((m.kind==='arrow'?Math.hypot(r.w,r.h):Math.min(r.w,r.h))*scale<3){overlay();return}
      if(m.kind==='crop'){
        doc.frame={x:Math.floor(r.x),y:Math.floor(r.y),w:Math.ceil(r.x+r.w)-Math.floor(r.x),h:Math.ceil(r.y+r.h)-Math.floor(r.y)};
        zoom=1;tool=beforeCrop;selected=-1;commit();layout();return;
      }
    }
    selected=doc.marks.push(m)-1;
  }
  commit();paint();
};
glass.onpointercancel=glass.onlostpointercapture=e=>{if(gesture?.id===e.pointerId)cancelGesture()};
glass.ondblclick=e=>{
  const i=pick(point(e));
  if(i!==-1&&doc.marks[i].kind==='text')startText(doc.marks[i].a,i);
};

function startText(p,i=-1){
  finishText();cancelGesture();
  const m=i===-1?{kind:'text',a:{...p},text:'',color:defaults.color,size:defaults.letters,font:defaults.font,chip:defaults.chip}:clone(doc.marks[i]);
  selected=i;
  typing={m,i};
  if(i>=0){
    const visible={frame:doc.frame,marks:doc.marks.filter((_,n)=>n!==i)};
    Art.render(art,image,visible);
  }
  type.value=m.text;type.hidden=false;
  positionType();sync();overlay();
  type.focus();type.select();post('editing','yes');
}
function positionType(){
  const m=typing.m, f=doc.frame;
  const fs=Math.max(14,m.size*scale);
  type.style.font='bold '+fs+'px/1.16 '+m.font;
  type.style.color=m.color==='#171425'?'#f5edff':m.color;
  const r=Art.measure(c,{...m,text:type.value||'M'});
  const w=Math.min(Math.max(144,r.w*fs/m.size+20),Math.max(144,paper.clientWidth));
  const h=Math.min(Math.max(30,r.h*fs/m.size+4),Math.max(100,paper.clientHeight));
  Object.assign(type.style,{
    width:w+'px',height:h+'px',
    left:Math.max(0,Math.min((m.a.x-f.x)*scale,paper.clientWidth-w))+'px',
    top:Math.max(0,Math.min((m.a.y-f.y)*scale,paper.clientHeight-h))+'px'
  });
}
type.oninput=()=>{positionType();setDirty(true)};
type.onblur=()=>finishText();
function finishText(cancel=false){
  if(!typing)return;
  const {m,i}=typing;
  typing=null;
  const value=type.value;type.hidden=true;type.value='';post('editing','no');
  if(!cancel&&value.trim()){
    m.text=value;
    if(i<0){
      const f=doc.frame,r=Art.measure(c,m);
      Art.move(m,Math.max(f.x-r.x,Math.min(0,f.x+f.w-r.x-r.w)),
                 Math.max(f.y-r.y,Math.min(0,f.y+f.h-r.y-r.h)));
      selected=doc.marks.push(m)-1;
    }else doc.marks[i]=m;
  }else if(!cancel&&i>=0){
    doc.marks.splice(i,1);selected=-1;
  }
  commit();paint();
}
type.onkeydown=e=>{
  if(e.key==='Escape'||(e.key==='Enter'&&!e.shiftKey&&!e.isComposing)){
    e.preventDefault();e.stopPropagation();finishText(e.key==='Escape');
  }
};
function remove(){
  if(!current())return;
  doc.marks.splice(selected,1);selected=-1;commit();paint();
}
function init(source,imgScale=1){
  const w=source.naturalWidth||source.width,h=source.naturalHeight||source.height;
  if(!w||!h||w*h>48000000||Math.max(w,h)>16384)throw Error('Use an image up to 48 MP and 16,384 px per side.');
  if(typing)finishText(true);
  image=source;gesture=null;selected=-1;tool=beforeCrop='arrow';zoom=1;
  sourceScale=Number.isFinite(imgScale)&&imgScale>=1?imgScale:1;
  doc={frame:{x:0,y:0,w,h},marks:[]};index=-1;historyList=[];saved=JSON.stringify(doc);
  const factor=Math.min(3,Math.max(.5,Math.max(w/1100,h/700)));
  defaults.thickness=Math.round(12*factor);defaults.letters=Math.round(34*factor);
  document.body.classList.add('loaded');$('notice').hidden=true;commit();layout();
}
function reset(){
  finishText(true);image=null;gesture=null;doc=null;historyList=[];saved=null;selected=-1;sourceScale=1;
  art.width=glass.width=1;art.height=glass.height=1;
  $('status').innerHTML='<b>●</b> Local only';$('notice').hidden=true;
  document.body.classList.remove('loaded');setDirty(false);
}

function sample(){
  // Draw an original little night city. The sample can be edited without screen access.
  const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=848;
  const g=canvas.getContext('2d');let n=543;
  const random=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296);
  const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
  const sky=g.createLinearGradient(0,0,0,848);
  sky.addColorStop(0,'#302073');sky.addColorStop(.32,'#a051b8');sky.addColorStop(.63,'#ff8299');sky.addColorStop(1,'#ffcf72');
  rect(0,0,1280,848,sky);
  for(let i=0;i<110;i++){
    const x=Math.floor(random()*128)*10,y=Math.floor(random()*50)*10;
    rect(x,y,4,4,'#fff6e1aa');
    if(i%9===0){rect(x-6,y,16,4,'#ffdeac');rect(x,y-6,4,16,'#ffdeac')}
  }
  for(let y=-167;y<167;y+=6){
    const w=Math.floor(Math.sqrt(167**2-y**2)/4)*4;
    rect(842-w,339+y,w*2,y<0?6:Math.max(1,5-y/42),'#ffd89a');
  }
  for(let i=0;i<13;i++)rect(random()*1240,Math.floor(random()*35)*10+120,random()*130+75,5,'#ffa5c57d');
  for(let j=0;j<3;j++){
    for(let x=0;x<1280;){
      const w=Math.floor(random()*8+7)*10;
      const h=10*Math.floor(7+(1.5-j*.35)*random()*20);
      const y=690+j*65-h;
      const wall=['#80428c','#432c77','#221e4a'][j];
      rect(x,y,w,848-y,wall);rect(x+w/3,y-20,w/2,25,wall);
      rect(x+12,y-24,4,42,wall);
      if(random()>.48)rect(x,y,w,4,['#ff89b7','#ce82ed','#8c7cf8'][j]);
      for(let yy=y+20;yy<840;yy+=23)for(let xx=x+11;xx<x+w-12;xx+=19)
        if(random()>.6)rect(xx,yy,10,11,random()>.45?'#fdaea8':'#9269c3');
      x+=w;
    }
  }
  rect(0,709,834,139,'#14132f');rect(0,704,834,9,'#7afcdd');rect(0,713,834,13,'#31466c');
  rect(829,756,460,100,'#191836');rect(828,751,452,7,'#f780dc');
  for(let x=55;x<530;x+=135){
    rect(x,628,7,80,'#131637');rect(x+2,630,136,7,'#131637');
  }
  // A tiny rooftop cat with a hooked tail.
  const cat=[
    '   X       X    ','   XX     XX    ','   XXXXXXXXX    ','   XXXXXXXXX    ',
    '   XXmXXXmXX   X','   XXXXXXXXX   X','    XXXXXXX   XX','    XXXXXXX  XX ',
    '   XXXXXXXXXXX  ','   XXXXXXXXX    '];
  cat.forEach((row,y)=>[...row].forEach((v,x)=>{if(v!==' ')rect(565+x*12,584+y*12,12,12,v==='m'?'#87ffdd':'#14132f')}));
  for(let y=0;y<848;y+=7)rect(0,y,1280,1,'#130e2826');
  return canvas;
}
function preview(){
  const g=$('preview').getContext('2d');g.save();g.scale(.625,.625);g.drawImage(sample(),0,0);
  Art.draw(g,{kind:'arrow',a:{x:420,y:240},b:{x:645,y:550},size:32,color:inks[0][0]});
  Art.draw(g,{kind:'text',text:'found you!',a:{x:104,y:115},size:74,font:fonts[0][1],color:'#ffffff'});
  g.restore();
}
function exportPNG(action){
  if(!doc||loading)return;
  finishText();cancelGesture();
  try {
    const uri=art.toDataURL('image/png');
    if(!uri.startsWith('data:image/png;base64,'))throw Error();
    post(action,uri.split(',')[1]);
  }catch{notice('Couldn’t render. Try a smaller image.')}
}
async function receive(kind,payload){
  if(kind==='shortcut')$('shortcut').textContent=payload;
  if(kind==='fonts')populateFonts(payload);
  if(kind==='notice')notice(payload);
  if(kind==='done'){saved=historyList[index];setDirty(false);notice(payload)}
  if(kind==='reset')reset();
  if(kind==='image'){
    loading=true;
    try {
      const b64=typeof payload==='string'?payload:payload?.png;
      const imgScale=typeof payload==='object'&&Number.isFinite(payload?.scale)&&payload.scale>=1?payload.scale:1;
      const source=new Image();
      source.src='data:image/png;base64,'+b64;
      await source.decode();init(source,imgScale);
    }catch(e){notice(e.message||'Could not load that image.')}
    finally {loading=false}
  }
  if(kind==='sample')init(sample());
  if(kind==='undo')undo(-1);
  if(kind==='redo')undo(1);
  if(['save','copy','copyHide'].includes(kind))exportPNG(kind);
  if(['fit','zoomIn','zoomOut'].includes(kind)&&doc){
    finishText();
    zoom=kind==='fit'?1:Math.min(12,Math.max(.25,zoom*(kind==='zoomIn'?1.25:.8)));
    layout();
  }
  if(kind==='selfTest'){
    try{
      init(sample());
      doc.frame={x:12,y:20,w:320,h:180};
      doc.marks.push({kind:'arrow',a:{x:30,y:30},b:{x:230,y:135},color:'#ea458a',size:10},
        {kind:'text',text:'Sample',a:{x:40,y:75},size:22,color:'#fff',font:fonts[0][1],chip:true},
        {kind:'cover',a:{x:260,y:60},b:{x:310,y:125},size:8});
      commit();layout();
      if(c.getImageData(260,60,1,1).data.join(',')!=='0,0,0,255')throw Error('Cover missing');
      post('testPNG',art.toDataURL().split(',')[1]);
    }catch(e){post('testFailed',String(e))}
  }
  return true;
}
$('new').onclick=$('start').onclick=()=>post('capture');
$('open').onclick=()=>post('open');
$('paste').onclick=()=>post('paste');
$('demo').onclick=()=>native?post('sample'):init(sample());
$('remove').onclick=remove;
for(const action of ['save','copy','copyHide','fit','zoomIn','zoomOut','undo','redo'])$(action).onclick=()=>receive(action);
function menu(open){$('copyMenu').hidden=!open;$('more').setAttribute('aria-expanded',String(open))}
$('more').onclick=()=>menu($('copyMenu').hidden);
document.addEventListener('click',e=>{if(!e.target.closest('#more'))menu(false)});
$('help').onclick=()=>$('guide').showModal();
document.addEventListener('keydown',e=>{
  if(typing||$('guide').open||e.isComposing)return;
  if(e.key==='Escape'){menu(false);cancelGesture();selected=-1;sync();overlay();return}
  if(!doc||e.metaKey||e.ctrlKey||e.altKey||gesture)return;
  if(e.target.matches('input,select')&&e.key.startsWith('Arrow'))return;
  const shortcut=tools.find(([,k])=>k===e.key.toUpperCase());
  if(shortcut){e.preventDefault();choose(shortcut[0]);return}
  if(e.key==='Backspace'||e.key==='Delete'){e.preventDefault();remove();return}
  if(e.key==='Enter'&&current()?.kind==='text'&&!e.target.matches('button,input,select')){
    startText(current().a,selected);return;
  }
  const dirs={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
  const dir=dirs[e.key];
  if(dir&&current()){
    e.preventDefault();const amount=e.shiftKey?10:1;
    Art.move(current(),dir[0]*amount,dir[1]*amount);commit();paint();
  }
});
window.addEventListener('resize',layout);
window.snip={receive};
preview();post('ready');
