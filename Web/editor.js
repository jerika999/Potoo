'use strict';
const $=id=>document.getElementById(id);
const native=window.potooPortable||window.webkit?.messageHandlers?.potoo;
function post(kind,value=''){native?.postMessage({kind,value})}
const paths={
  expand:'M9 9 3 3m0 5V3h5M15 9l6-6m-5 0h5v5M9 15l-6 6m0-5v5h5M15 15l6 6m-5 0h5v-5',
  images:'M3 6V3h11v3M3 6v10h3M8 8h13v13H8zM9 18l4-5 3 3 2-2 3 3M17 11h.3',
  stamp:'M10 3Q11 11 19 12Q11 13 10 21Q9 13 1 12Q9 11 10 3ZM19 2v6M16 5h6M19 17v4m-2-2h4',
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
  ['stamp','S','Stamp','Click to stamp · drag to set size · F for styles'],
  ['cover','X','Cover','Drag an opaque black box over private details'],
  ['crop','C','Crop','Drag to crop · undo to restore']
];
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
let fit=1, scale=1, zoom=1, sourceScale=1, lastNotice, pendingStyle=null, loading=false, beforeCrop='arrow';
let defaults={color:'#ff4299',font:fonts[0][1],chip:false,edge:'auto',thickness:8,letters:32,stamp:96};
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
const swatchNames=['Bubblegum','Mint','Acid lime','Deep blue','Dark violet','White','Midnight'];
const palettes=[
  ['Arcade',['#ff4299','#70ffdf','#62ff39','#123485','#481676','#ffffff','#171425'],swatchNames],
  ['After hours',['#ffc128','#ff6249','#e537ff','#8a6aff','#1749ff','#00ddff','#081741'],
    ['Taxi','Lava','Plasma','Ultra','Cobalt','Cyber cyan','Navy']],
  ['Mochi',['#ff9ecb','#ffcead','#fff49d','#b7ffc1','#89e4ff','#cba6ff','#683752'],
    ['Rose','Peach','Butter','Pistachio','Sky','Lilac','Mulberry']]
];
let palette=0;
const finishes=Object.fromEntries(Object.entries(Looks.list).map(([kind,pairs])=>[kind,pairs[0][0]]));
function drawSwatches(){
  $('colors').replaceChildren();
  const [,colors,names]=palettes[palette];
  colors.forEach((hex,i)=>{
    const b=document.createElement('button');
    b.className='swatch';b.style.background=hex;b.title=names[i];b.dataset.hex=hex;
    b.setAttribute('aria-label',b.title);b.onclick=()=>update('color',hex);$('colors').append(b);
  });
}
drawSwatches();
function markKind(){return current()?.kind||tool}
function markStyle(kind){return current()?.style||finishes[kind]}
function closeStudio(focus=false){
  // The native colour panel can keep sending events after the picker closes.
  // Retire this particular well before hiding it or changing the selection.
  const well=$('edgeColor');
  if(well)well.oninput=well.onchange=null;
  $('studio').hidden=true;$('stylePicker').setAttribute('aria-expanded','false');
  if(focus)$('stylePicker').focus({preventScroll:true});
}
function previewLook(canvas,kind,style,color){
  const g=canvas.getContext('2d');
  canvas.width=204;canvas.height=100;g.scale(2,2);
  const frame={x:0,y:0,w:102,h:50};
  const demo={kind,style,color,size:4,a:{x:22,y:9},b:{x:80,y:41}};
  if(kind==='arrow'){demo.a={x:15,y:40};demo.b={x:87,y:10};demo.size=5}
  if(kind==='text')Object.assign(demo,{size:27,text:'Aa',font:fonts[0][1],a:{x:31,y:9},
    chip:current()?.chip??defaults.chip,edge:current()?.edge??defaults.edge});
  if(kind==='stamp')Object.assign(demo,{a:{x:51,y:25},size:44,number:1});
  if(kind==='ink'){
    demo.pts=Array.from({length:73},(_,i)=>({x:i+15,y:25-Math.sin(i/10)*10}));
    demo.size=style==='marker'?8:5;
  }
  if(kind==='ellipse'&&style==='beam'){
    g.fillStyle='#66637c';g.fillRect(0,0,102,50);
  }
  if(kind==='cover'){demo.a={x:9,y:10};demo.b={x:93,y:40}}
  Art.draw(g,demo,frame);
}
function fillStudio(){
  const kind=markKind();
  if(!Looks.list[kind]){closeStudio();return}
  const color=current()?.color||defaults.color;
  $('looks').replaceChildren();
  for(const [key,label] of Looks.list[kind]){
    const b=document.createElement('button'),sample=document.createElement('canvas');
    b.dataset.finish=key;b.setAttribute('aria-pressed',String(markStyle(kind)===key));
    sample.setAttribute('aria-hidden','true');
    previewLook(sample,kind,key,color);
    b.append(sample,label);
    b.onclick=()=>{
      finishStyle();
      finishes[kind]=key;
      if(current()){
        current().style=key;
        if(kind==='stamp'&&key==='number'&&!current().number)current().number=nextNumber();
        commit();paint();
      }
      sync();closeStudio(true);
    };
    $('looks').append(b);
  }
  // A filled label uses the edge colour for its background. Neon only has a glow.
  const labelOn=current()?.chip??defaults.chip;
  const edged=kind==='text'&&(labelOn||markStyle('text')!=='laser');
  $('edges').replaceChildren();$('edges').hidden=!edged;
  if(edged){
    const edge=current()?.edge??defaults.edge;
    const now=labelOn&&edge==='none'?'auto':edge;
    const custom=/^#/.test(now),title=document.createElement('span');
    title.textContent=labelOn?'Label fill':'Edge';$('edges').append(title);
    $('edges').setAttribute('aria-label',labelOn?'Label background':'Letter edge');
    const choices=[['auto','Auto']];
    if(!labelOn)choices.push(['none','None']);
    choices.push(['#000000','Black'],['#ffffff','White']);
    for(const [key,label] of choices){
      const b=document.createElement('button');
      if(key.startsWith('#')){
        b.className='swatch';b.style.background=key;b.title=label;b.setAttribute('aria-label',label);
      }else b.textContent=label;
      b.dataset.edge=key;b.setAttribute('aria-pressed',String(now===key));
      b.onclick=()=>{update('edge',key);closeStudio(true)};
      $('edges').append(b);
    }
    const pick=document.createElement('label'),input=document.createElement('input');
    input.type='color';input.id='edgeColor';input.value=custom?now:'#ffffff';
    pick.title=labelOn?'Custom label colour':'Custom edge colour';input.setAttribute('aria-label',pick.title);
    const showColour=value=>{
      const preset=choices.some(([key])=>key===value);
      pick.classList.toggle('active',!preset);
      pick.style.background=preset?'':value;
      for(const b of $('edges').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.edge===value));
    };
    if(custom)showColour(now);
    input.oninput=e=>{
      update('edge',e.target.value,input);showColour(e.target.value);
      for(const b of $('looks').children)previewLook(b.firstChild,kind,b.dataset.finish,color);
    };
    input.onchange=()=>finishStyle(input);
    pick.append(input);$('edges').append(pick);
  }
  $('palettes').replaceChildren();
  for(const [idx,[name,colors,names]] of palettes.entries()){
    const group=document.createElement('div'),title=document.createElement('span');
    title.textContent=name;group.append(title);
    colors.forEach((hex,i)=>{
      const b=document.createElement('button');
      b.className='swatch';b.style.background=hex;b.title=names[i];
      b.setAttribute('aria-label',name+' · '+names[i]);
      b.setAttribute('aria-pressed',String(color===hex));
      b.onclick=()=>{palette=idx;drawSwatches();update('color',hex);closeStudio(true)};
      group.append(b);
    });
    $('palettes').append(group);
  }
  $('palettes').hidden=kind==='cover';
}
function positionStudio(){
  const panel=$('studio');
  if(panel.hidden)return;
  const m=current(),box=$('options').getBoundingClientRect();
  panel.classList.remove('onRight');
  if(!m||!doc)return;
  const r=Art.measure(c,m),canvas=glass.getBoundingClientRect();
  const left=canvas.left+(r.x-doc.frame.x)*canvas.width/doc.frame.w;
  const right=left+r.w*canvas.width/doc.frame.w;
  // Stay over the Styles button unless that would obscure the selection.
  const pop=panel.getBoundingClientRect();
  const top=canvas.top+(r.y-doc.frame.y)*canvas.height/doc.frame.h;
  if(top+r.h*canvas.height/doc.frame.h>=pop.top-8 && top<=pop.bottom+8 &&
     left<pop.right+8 && right>pop.left-8 && box.right-right>left-box.left)
    panel.classList.add('onRight');
}
// The floating macOS colour panel can delay 'change' until after dismissal.
// Record the displayed colour without waiting for that event.
function dismissStudio(focus=false){
  if(!$('studio').hidden)finishStyle();
  closeStudio(focus);
}
function toggleStudio(){
  if(!$('studio').hidden){dismissStudio(true);return}
  if(!Looks.list[markKind()])return;
  fillStudio();$('studio').hidden=false;$('stylePicker').setAttribute('aria-expanded','true');
  positionStudio();
  $('looks').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
}
$('stylePicker').onclick=toggleStudio;
$('closeStudio').onclick=()=>dismissStudio(true);
document.addEventListener('pointerdown',e=>{
  if(e.target!==pendingStyle)finishStyle();
  if(!e.target.closest('#studio,#stylePicker'))dismissStudio();
},true);
document.addEventListener('focusin',e=>{
  if(!e.target.closest('#studio,#stylePicker'))dismissStudio();
});
function nextNumber(){
  return doc.marks.reduce((max,m)=>m.kind==='stamp'&&m.style==='number'?Math.max(max,m.number||0):max,0)+1;
}
for(const [label,key] of [...tools.map(([,k,label])=>[label,k]),['Style picker','F'],['Images and canvas','I'],['Capture in Potoo','⌘ N'],['Open / Paste image','⌘ O / ⌘ V'],['Copy / Copy & hide','⌘ C / ⇧ ⌘ C'],['Save PNG','⌘ S'],['Undo / Redo','⌘ Z / ⇧ ⌘ Z'],['Delete mark','⌫'],['Nudge selection','Arrows · Shift ×10']]){
  const row=document.createElement('div'),code=document.createElement('kbd');
  code.textContent=key;row.append(label,code);$('keyList').append(row);
}

let nextAsset=1, cropTarget=null;
function photo(source,x,y,w,h){
  const id=nextAsset++;
  image.set(id,source);
  return {kind:'photo',id,size:0,a:{x,y},b:{x:x+w,y:y+h},
    src:{x:0,y:0,w:source.naturalWidth||source.width,h:source.naturalHeight||source.height}};
}
function validFrame(w,h){
  return Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w<=16384&&h<=16384&&w*h<=48000000;
}
function insertPhoto(source,where,imgScale){
  if(!doc||where==='replace'){init(source,imgScale);return}
  cancelGesture();finishText();closeStudio();finishStyle();
  const f=doc.frame;
  const ratio=sourceScale/imgScale;
  const w=Math.max(1,Math.round(source.width*ratio)),h=Math.max(1,Math.round(source.height*ratio));
  // A fresh snip is ephemeral. Keep Both may adapt its layout, while the
  // explicit placement commands in Images must honour the chosen direction.
  const keepBoth=where==='keepBoth';
  if(keepBoth){
    if(validFrame(f.w+w,Math.max(f.h,h)))where='right';
    else if(validFrame(Math.max(f.w,w),f.h+h))where='below';
    else where='overlay';
  }
  const ahead=where==='right', below=where==='below';
  const fw=ahead?f.w+w:below?Math.max(w,f.w):f.w;
  const fh=below?f.h+h:ahead?Math.max(h,f.h):f.h;
  if(!validFrame(fw,fh))throw Error('Combined canvas exceeds 48 MP or 16,384 px per side.');
  const shrink=ahead||below?1:Math.min(1,.72*f.w/w,.72*f.h/h);
  const pw=Math.max(1,Math.round(w*shrink)),ph=Math.max(1,Math.round(h*shrink));
  const x=f.x+(ahead?f.w:below?0:Math.round((f.w-pw)/2));
  const y=f.y+(below?f.h:ahead?0:Math.round((f.h-ph)/2));
  selected=doc.marks.filter(m=>m.kind==='photo').length;
  doc.marks.splice(selected,0,photo(source,x,y,pw,ph));
  f.w=fw;f.h=fh;zoom=1;tool='select';cropTarget=null;
  commit();layout();
  if(keepBoth&&!ahead)notice(below?'No room beside. Added the snip below.':'Canvas limit reached. Added the snip on top.');
  else $('notice').hidden=true;
}
function stackPhoto(front){
  if(current()?.kind!=='photo')return;
  const m=doc.marks.splice(selected,1)[0];
  selected=front?doc.marks.filter(p=>p.kind==='photo').length:0;
  doc.marks.splice(selected,0,m);commit();paint();
}
function cropCanvas(frame){
  doc.marks=doc.marks.filter(m=>{
    if(m.kind==='photo')return Art.cropPhoto(m,frame);
    const prior=m.clip||frame;
    const x=Math.max(frame.x,prior.x),y=Math.max(frame.y,prior.y);
    const w=Math.min(frame.x+frame.w,prior.x+prior.w)-x;
    const h=Math.min(frame.y+frame.h,prior.y+prior.h)-y;
    if(w<=0||h<=0)return false;
    m.clip={x,y,w,h};return true;
  });
  doc.frame=frame;
  for(const m of doc.marks)if(m.kind==='cover')anchorCover(m);
}
// A cover belongs to the image it was drawn on. Its corners (and any crop clip) are also kept in that
// image's source pixels, so moving, nudging or resizing the image carries the cover along and the
// detail underneath can't slide out. a and b stay the on-canvas copy that drawing and hit-testing read.
function photoUnder(r){
  const cx=r.x+r.w/2,cy=r.y+r.h/2;
  let best=null,most=0;
  for(let i=doc.marks.length-1;i>=0;i--){
    const m=doc.marks[i];
    if(m.kind!=='photo')continue;
    const p=Art.bounds(m.a,m.b);
    if(cx>=p.x&&cx<=p.x+p.w&&cy>=p.y&&cy<=p.y+p.h)return m;
    const ow=Math.min(r.x+r.w,p.x+p.w)-Math.max(r.x,p.x),oh=Math.min(r.y+r.h,p.y+p.h)-Math.max(r.y,p.y);
    if(ow>0&&oh>0&&ow*oh>most){most=ow*oh;best=m}
  }
  return best;
}
const toSource=(p,q)=>({x:p.src.x+(q.x-p.a.x)*p.src.w/(p.b.x-p.a.x),y:p.src.y+(q.y-p.a.y)*p.src.h/(p.b.y-p.a.y)});
const toCanvas=(p,u)=>({x:p.a.x+(u.x-p.src.x)*(p.b.x-p.a.x)/p.src.w,y:p.a.y+(u.y-p.src.y)*(p.b.y-p.a.y)/p.src.h});
function anchorCover(m,rehome=false){
  if(m?.kind!=='cover')return;
  const kept=!rehome&&doc.marks.find(p=>p.kind==='photo'&&p.id===m.on);
  const host=kept||photoUnder(Art.bounds(m.a,m.b));
  delete m.on;delete m.ua;delete m.ub;delete m.uclip;
  if(!host)return;
  m.on=host.id;m.ua=toSource(host,m.a);m.ub=toSource(host,m.b);
  if(m.clip)m.uclip=[toSource(host,m.clip),toSource(host,{x:m.clip.x+m.clip.w,y:m.clip.y+m.clip.h})];
}
function followCovers(photo){
  if(photo?.kind!=='photo')return;
  for(const m of doc.marks){
    if(m.kind!=='cover'||m.on!==photo.id||!m.ua)continue;
    m.a=toCanvas(photo,m.ua);m.b=toCanvas(photo,m.ub);
    if(m.uclip){
      const [p,q]=m.uclip.map(u=>toCanvas(photo,u));
      m.clip={x:Math.min(p.x,q.x),y:Math.min(p.y,q.y),w:Math.abs(q.x-p.x),h:Math.abs(q.y-p.y)};
    }
  }
}
// A Mac with overlay scrollbars can hide the only clue that more pictures
// follow. Fade the bottom edge only while there is content below it.
function hintMoreLayers(){
  const list=$('layers');
  list.classList.toggle('moreBelow',list.scrollTop+list.clientHeight<list.scrollHeight-1);
}
$('layers').addEventListener('scroll',hintMoreLayers);
new ResizeObserver(hintMoreLayers).observe($('layers'));
function imageMenu(open){
  if(!open&&$('imageMenu').contains(document.activeElement))$('images').focus({preventScroll:true});
  $('imageMenu').hidden=!open;$('images').setAttribute('aria-expanded',String(open));
  if(!open||!doc)return;
  $('layers').replaceChildren();
  for(const [i,m] of doc.marks.entries()){
    if(m.kind!=='photo')continue;
    const option=document.createElement('button');
    option.textContent='Image '+m.id+' · '+Math.round(m.b.x-m.a.x)+' × '+Math.round(m.b.y-m.a.y);
    option.setAttribute('aria-pressed',String(i===selected));
    option.onclick=()=>{choose('select');selected=i;sync();overlay();imageMenu(false)};
    $('layers').prepend(option);
  }
  hintMoreLayers();
  $('placement').querySelector(':checked').focus({preventScroll:true});
}
// On some Macs Tab skips buttons. Treat the radio group as a single stop
// and allow normal Tab navigation out of the menu at either end.
$('imageMenu').onkeydown=e=>{
  if(e.currentTarget.hidden||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
  const tab=e.key==='Tab',arrow=e.key.startsWith('Arrow');
  if(!tab&&!arrow&&e.key!=='Backspace'&&e.key!=='Delete')return;
  e.stopPropagation(); // menu keys must never move or delete the selected image
  // Left/right select a placement. Down reaches the first source even
  // when the host handles Tab itself. Up takes the reverse route.
  if(e.target.matches('input')&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))return;
  if(!tab&&e.key!=='ArrowUp'&&e.key!=='ArrowDown'){e.preventDefault();return}
  const stops=[...$('imageMenu').querySelectorAll('input:checked,button:not([hidden]):enabled')];
  const back=tab?e.shiftKey:e.key==='ArrowUp';
  const next=stops[stops.indexOf(e.target)+(back?-1:1)];
  if(next){
    e.preventDefault();next.focus({preventScroll:true});
    next.scrollIntoView({block:'nearest',inline:'nearest'});
  }else if(tab){
    imageMenu(false);
    if(back)e.preventDefault();
  }else e.preventDefault();
};
$('images').onclick=()=>imageMenu($('imageMenu').hidden);
for(const button of $('imageMenu').querySelectorAll('[data-source]')){
  button.onclick=()=>{
    const place=$('placement').querySelector(':checked').value;
    imageMenu(false);post(button.dataset.source,place);
  };
}
$('front').onclick=()=>stackPhoto(true);
$('back').onclick=()=>stackPhoto(false);
$('cropPhoto').onclick=()=>{
  if(current()?.kind!=='photo')return;
  const chosen=current();
  choose('crop');cropTarget=chosen;sync();overlay();
};
$('grow').onclick=()=>{
  imageMenu(false);finishText();
  $('cw').min=$('cw').value=doc.frame.w;
  $('ch').min=$('ch').value=doc.frame.h;
  $('background').value=doc.bg||'';$('growError').textContent='';
  $('growDialog').showModal();
};
$('dismiss').onclick=()=>$('growDialog').close();
$('growForm').onsubmit=e=>{
  e.preventDefault();
  const w=$('cw').valueAsNumber,h=$('ch').valueAsNumber;
  if(!validFrame(w,h)){$('growError').textContent='Choose at most 48 million pixels.';return}
  const f=doc.frame;
  if($('anchor').value==='center'){f.x-=Math.floor((w-f.w)/2);f.y-=Math.floor((h-f.h)/2)}
  f.w=w;f.h=h;doc.bg=$('background').value;
  $('growDialog').close();choose('select');zoom=1;commit();layout();
};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.menuHost'))imageMenu(false)},true);

function setDirty(flag){post('dirty',flag?'yes':'no')}
function commit(){
  const snapshot=JSON.stringify(doc);
  if(historyList[index]?.data!==snapshot){
    historyList.length=index+1;
    const ids=doc.marks.filter(m=>m.kind==='photo').map(m=>m.id);
    historyList.push({data:snapshot,ids});
    if(historyList.length>81)historyList.shift();
    index=historyList.length-1;
    if(image.size>ids.length){
      // Drop decoded bitmaps when no reachable undo or redo state uses them.
      const retained=new Set(historyList.flatMap(h=>h.ids));
      for(const id of image.keys())if(!retained.has(id))image.delete(id);
    }
  }
  pendingStyle=null;
  setDirty(snapshot!==saved);
  sync();
}
function undo(n){
  closeStudio();imageMenu(false);cropTarget=null;
  cancelGesture();
  finishText();finishStyle();
  if(!historyList[index+n])return;
  index+=n;doc=JSON.parse(historyList[index].data);selected=-1;
  $('notice').hidden=true;
  setDirty(historyList[index].data!==saved);
  layout();sync();
}
function choose(name){
  dismissStudio();cancelGesture();finishText();finishStyle();cropTarget=null;
  // Crop is a detour: afterwards the tool you were holding comes back.
  if(name==='crop'&&tool!=='crop')beforeCrop=tool;
  tool=name;selected=-1;sync();overlay();
}
function sync(){
  if(!doc)return;
  for(const b of $('tools').children)b.setAttribute('aria-pressed',String(b.dataset.tool===tool));
  const mark=current(),kind=mark?.kind||tool, isText=kind==='text';
  const name=tools.find(t=>t[0]===kind)||['photo','','Image','Drag to move · resize by the handles'];
  const plain=['cover','crop','select','photo'].includes(kind);
  const look=Looks.list[kind]?.find(([k])=>k===markStyle(kind));
  $('toolName').textContent=name[2]+' styles';
  $('stylePicker').hidden=!look;
  $('styleName').textContent=look?.[0]==='classic'?'Styles':look?.[1]||'Styles';
  $('status').textContent=mark?'Drag to move · ⌫ to delete · Esc to deselect':name[3];
  $('dimensions').textContent=doc.frame.w+' × '+doc.frame.h+' px'+(sourceScale>1?' · '+sourceScale+'×':'');
  $('fit').textContent=Math.round(scale*sourceScale*100)+'% · Fit';
  $('undo').disabled=index<=0;$('redo').disabled=index>=historyList.length-1;
  $('remove').hidden=!mark;
  $('photoEdit').hidden=kind!=='photo';
  $('front').disabled=kind==='photo'&&doc.marks[selected+1]?.kind!=='photo';
  $('back').disabled=selected===0;
  for(const id of ['colors','custom','weight','divider'])$(id).hidden=plain;
  $('tip').hidden=!plain;
  $('tip').textContent=kind==='cover'?'Use a separate cover for each image':name[3];
  if(mark?.kind==='cover')$('tip').textContent=mark.on?'Follows image '+mark.on+' · check edges':'Canvas only · no image attached';
  if(kind==='photo')$('tip').textContent='Image '+mark.id+' · '+Math.round(mark.b.x-mark.a.x)+' × '+Math.round(mark.b.y-mark.a.y);
  if(cropTarget)$('status').textContent=$('tip').textContent='Drag inside image '+cropTarget.id+' to keep a region · Esc to cancel';
  $('chip').hidden=$('font').hidden=!isText;
  $('chip').setAttribute('aria-pressed',String(mark?.chip??defaults.chip));
  $('font').value=mark?.font||defaults.font;
  const color=mark?.color||defaults.color;
  for(const b of $('colors').children)b.setAttribute('aria-pressed',String(b.dataset.hex===color));
  $('customColor').value=color;
  $('custom').classList.toggle('active',!palettes[palette][1].includes(color));
  $('custom').style.backgroundColor=color;
  const size=mark?.size??(isText?defaults.letters:kind==='stamp'?defaults.stamp:defaults.thickness);
  $('size').min=isText?8:kind==='stamp'?16:1;$('size').max=isText?240:kind==='stamp'?512:64;
  $('size').value=size;$('px').textContent=size+' px';
  glass.style.cursor=tool==='select'?'default':tool==='text'?'text':'crosshair';
}
// Many input events from one drag make one undo step. A delayed change
// from another control cannot finish the current drag.
function finishStyle(control=pendingStyle){
  if(control&&control===pendingStyle)commit();
}
function update(prop,value,control=null){
  if(control!==pendingStyle)finishStyle();
  const m=current(),kind=m?.kind||tool;
  if(prop==='size')defaults[kind==='text'?'letters':kind==='stamp'?'stamp':'thickness']=value;
  else defaults[prop]=value;
  if(m){
    m[prop]=value;
    if(control){pendingStyle=control;setDirty(true)}
    else commit();
    paint();
  }
  sync();
}
$('size').oninput=e=>update('size',+e.target.value,e.target);
$('customColor').oninput=e=>update('color',e.target.value,e.target);
$('size').onchange=$('customColor').onchange=e=>finishStyle(e.target);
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
  positionStudio();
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
  if(cropTarget){
    const r=Art.measure(c,cropTarget);
    ui.fillStyle='#100d23aa';ui.beginPath();ui.rect(f.x,f.y,f.w,f.h);ui.rect(r.x,r.y,r.w,r.h);ui.fill('evenodd');
    ui.strokeStyle='#62ffb7';ui.lineWidth=2/scale;ui.strokeRect(r.x,r.y,r.w,r.h);
  }
  if(gesture?.kind==='draw'){
    const m=gesture.mark;
    if(m.kind==='crop'){
      const r=Art.bounds(m.a,m.b);
      ui.beginPath();ui.rect(f.x,f.y,f.w,f.h);ui.rect(r.x,r.y,r.w,r.h);
      ui.fillStyle='#06040cc0';ui.fill('evenodd');
      ui.strokeStyle='white';ui.lineWidth=1.5/scale;ui.strokeRect(r.x,r.y,r.w,r.h);
    } else Art.draw(ui,m,f);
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
  if(gesture.original){doc.marks[selected]=gesture.original;followCovers(gesture.original)}
  gesture=null;paint();
}
// Accumulate every pen point, but paint at most one preview per display frame.
// A completed/cancelled stroke cannot repaint over the next stroke.
function requestPreview(g){
  if(g.preview)return;
  g.preview=requestAnimationFrame(()=>{
    g.preview=null;
    if(gesture!==g)return;
    if(g.kind==='draw')overlay();else paint();
  });
}
function drawEnd(e){
  if(!gesture||gesture.id!==e.pointerId)return;
  const g=gesture,p=point(e);
  if(g.kind==='draw'){
    if(tool==='ink'){g.mark.pts.push(p)}
    else if(tool==='stamp'){
      const distance=Math.hypot(p.x-g.start.x,p.y-g.start.y);
      if(distance*scale>4)g.mark.size=Math.min(512,Math.max(16,Math.round(distance*2)));
    }
    else {
      let dx=p.x-g.start.x,dy=p.y-g.start.y;
      if(e.shiftKey&&['box','ellipse'].includes(tool)){
        const side=Math.min(Math.abs(dx),Math.abs(dy));
        dx=Math.sign(dx)*side;dy=Math.sign(dy)*side;
      }
      g.mark.b={x:g.start.x+dx,y:g.start.y+dy};
    }
    requestPreview(g);
  }else{
    const m=clone(g.original);
    if(g.kind==='move')Art.move(m,p.x-g.start.x,p.y-g.start.y);
    else if(m.kind==='photo'){
      const dir=g.kind==='b'?1:-1, origin=dir===1?m.a:m.b;
      const rw=m.b.x-m.a.x,rh=m.b.y-m.a.y;
      const k=Math.max(1/Math.min(rw,rh),dir*((p.x-origin.x)*rw+(p.y-origin.y)*rh)/(rw*rw+rh*rh));
      m[g.kind]={x:origin.x+dir*Math.round(rw*k),y:origin.y+dir*Math.round(rh*k)};
    }else m[g.kind]=p;
    doc.marks[selected]=m;followCovers(m);requestPreview(g);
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
    const mark={kind:tool,style:finishes[tool],color:defaults.color,size:defaults.thickness};
    if(tool==='ink')mark.pts=[p];
    else if(tool==='stamp'){
      mark.a=p;mark.size=defaults.stamp;
      if(mark.style==='number')mark.number=nextNumber();
    }else{mark.a=p;mark.b=p}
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
  // Selecting a cover over a newly added image must not attach it to that
  // image. A stationary click near a handle must not resize it either.
  const end=point(e);
  if(gesture.original&&end.x===gesture.start.x&&end.y===gesture.start.y){
    cancelGesture();sync();return;
  }
  drawEnd(e);
  const g=gesture;gesture=null;
  if(g.kind==='draw'){
    const m=g.mark;
    if(m.kind!=='ink'&&m.kind!=='stamp'){
      const r=Art.bounds(m.a,m.b);
      if((m.kind==='arrow'?Math.hypot(r.w,r.h):Math.min(r.w,r.h))*scale<3){overlay();return}
      if(m.kind==='crop'){
        const region={x:Math.floor(r.x),y:Math.floor(r.y),w:Math.ceil(r.x+r.w)-Math.floor(r.x),h:Math.ceil(r.y+r.h)-Math.floor(r.y)};
        if(cropTarget){
          if(!Art.cropPhoto(cropTarget,region)){notice('Drag inside the highlighted image.');overlay();return}
          selected=doc.marks.indexOf(cropTarget);cropTarget=null;tool='select';
        }else{cropCanvas(region);zoom=1;tool=beforeCrop;selected=-1}
        commit();layout();return;
      }
    }
    selected=doc.marks.push(m)-1;
    anchorCover(m,true);
  }else if(current()?.kind==='cover')anchorCover(current(),true);
  commit();paint();
};
glass.onpointercancel=glass.onlostpointercapture=e=>{if(gesture?.id===e.pointerId)cancelGesture()};
glass.ondblclick=e=>{
  const i=pick(point(e));
  if(i!==-1&&doc.marks[i].kind==='text')startText(doc.marks[i].a,i);
};

function startText(p,i=-1){
  finishText();cancelGesture();
  const m=i===-1?{kind:'text',style:finishes.text,a:{...p},text:'',color:defaults.color,size:defaults.letters,font:defaults.font,chip:defaults.chip,edge:defaults.edge}:clone(doc.marks[i]);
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
  type.style.background=Art.darkInk(m.color)?'#fffaff':'#151321f0';
  type.style.color=m.color;type.style.caretColor=m.color;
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
  closeStudio();finishStyle();
  doc.marks.splice(selected,1);selected=-1;commit();paint();
}
function init(source,imgScale=1){
  const w=source.naturalWidth||source.width,h=source.naturalHeight||source.height;
  if(!w||!h||w*h>48000000||Math.max(w,h)>16384)throw Error('Use an image up to 48 MP and 16,384 px per side.');
  pendingStyle=null;
  if(typing)finishText(true);
  closeStudio();imageMenu(false);
  $('placement').querySelector('[value=overlay]').checked=true;
  image=new Map();nextAsset=1;gesture=null;selected=-1;tool=beforeCrop='arrow';zoom=1;cropTarget=null;
  sourceScale=Number.isFinite(imgScale)&&imgScale>=1?imgScale:1;
  post('scale',String(sourceScale));
  doc={frame:{x:0,y:0,w,h},marks:[photo(source,0,0,w,h)]};index=-1;historyList=[];saved=JSON.stringify(doc);
  const factor=Math.min(3,Math.max(.5,Math.max(w/1100,h/700)));
  defaults.thickness=Math.round(12*factor);defaults.letters=Math.round(34*factor);defaults.stamp=Math.round(88*factor);
  document.body.classList.add('loaded');$('notice').hidden=true;commit();layout();
}
function reset(){
  pendingStyle=null;
  closeStudio();imageMenu(false);cropTarget=null;
  finishText(true);image=null;gesture=null;doc=null;historyList=[];saved=null;selected=-1;sourceScale=1;
  art.width=glass.width=1;art.height=glass.height=1;
  $('status').innerHTML='<b>●</b> Local editing';$('notice').hidden=true;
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
  Art.draw(g,{kind:'arrow',style:'comet',a:{x:420,y:240},b:{x:645,y:550},size:30,color:'#ff4299'});
  Art.draw(g,{kind:'stamp',style:'potoo',a:{x:1000,y:666},size:194,color:'#ff78b6'});
  Art.draw(g,{kind:'stamp',style:'heart',a:{x:787,y:558},size:100,color:'#ff4798'});
  Art.draw(g,{kind:'text',text:'found you!',a:{x:104,y:115},size:74,font:fonts[0][1],color:'#ffffff'});
  g.restore();
}
function exportPNG(action){
  if(!doc||loading)return;
  finishText();cancelGesture();finishStyle();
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
  if(kind==='done'){saved=historyList[index]?.data;setDirty(false);notice(payload)}
  if(kind==='reset')reset();
  if(kind==='image'){
    loading=true;
    try {
      const b64=typeof payload==='string'?payload:payload?.png;
      const imgScale=typeof payload==='object'&&Number.isFinite(payload?.scale)&&payload.scale>=1?payload.scale:1;
      const source=new Image();
      source.src='data:image/png;base64,'+b64;
      await source.decode();insertPhoto(source,payload?.place||'replace',imgScale);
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
  if(typing||$('guide').open||$('growDialog').open||e.isComposing)return;
  if(e.key==='Escape'&&!$('imageMenu').hidden){imageMenu(false);$('images').focus();return}
  if(e.key==='Escape'&&tool==='crop'){choose(beforeCrop);return}
  if(e.key==='Escape'&&!$('studio').hidden){dismissStudio(true);return}
  if(e.key==='Escape'){menu(false);cancelGesture();selected=-1;sync();overlay();return}
  if(!doc||e.metaKey||e.ctrlKey||e.altKey||gesture)return;
  if(e.key.toLowerCase()==='i'){
    e.preventDefault();
    const open=$('imageMenu').hidden;
    imageMenu(open);
    if(!open)$('images').focus();
    return;
  }
  if(e.key.toLowerCase()==='f'){e.preventDefault();imageMenu(false);toggleStudio();return}
  if(e.target.matches('input,select')&&e.key.startsWith('Arrow'))return;
  const shortcut=tools.find(([,k])=>k===e.key.toUpperCase());
  if(shortcut){e.preventDefault();imageMenu(false);choose(shortcut[0]);return}
  if(e.key==='Backspace'||e.key==='Delete'){e.preventDefault();remove();return}
  if(e.key==='Enter'&&current()?.kind==='text'&&!e.target.matches('button,input,select')){
    startText(current().a,selected);return;
  }
  const dirs={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
  const dir=dirs[e.key];
  if(dir&&current()){
    e.preventDefault();const amount=e.shiftKey?10:1;
    finishStyle();
    Art.move(current(),dir[0]*amount,dir[1]*amount);
    followCovers(current());anchorCover(current(),true);commit();paint();
  }
});
window.addEventListener('resize',layout);
window.snip={receive};
preview();post('ready');
