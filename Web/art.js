// Geometry stays in source pixels. Only the viewport and controls use CSS pixels.
'use strict';
const Art = (() => {
  const paint=typeof module!=='undefined'?require('./looks.js'):Looks;
  function bounds(a, b) {
    return {x: Math.min(a.x,b.x), y: Math.min(a.y,b.y), w: Math.abs(a.x-b.x), h: Math.abs(a.y-b.y)};
  }

  function arrowPoints(a, b, width) {
    const dx=b.x-a.x, dy=b.y-a.y, distance=Math.hypot(dx,dy);
    if (!distance) return [];
    const ux=dx/distance, uy=dy/distance;
    const len=Math.min(width*4.4, distance*.56);
    const wing=len*.54, shaft=Math.min(width*.65, wing*.53);
    return [[0,shaft*.36],[distance-len*.75,shaft],[distance-len,wing],
      [distance,0],[distance-len,-wing],[distance-len*.75,-shaft],[0,-shaft*.36]]
      .map(([u,v])=>({x:a.x+ux*u-uy*v, y:a.y+uy*u+ux*v}));
  }

  // Marks carry an edge so they read on any screenshot. Dark ink gets a light edge, since a
  // dark edge under dark ink vanishes on a dark image.
  function darkInk(color) {
    const hex=/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color||'');
    if(!hex)return false;
    const h=hex[1].length===3?[...hex[1]].map(d=>d+d).join(''):hex[1];
    const [r,g,b]=[0,2,4].map(i=>{
      const v=parseInt(h.slice(i,i+2),16)/255;
      return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
    });
    return .2126*r+.7152*g+.0722*b<.08;
  }

  function setType(c, m) {
    c.font = 'bold '+m.size+'px '+m.font;
    c.textAlign='left';
    c.textBaseline='top';
  }

  function measure(c, m) {
    if(m.kind==='stamp')return {x:m.a.x-m.size/2,y:m.a.y-m.size/2,w:m.size,h:m.size};
    if (m.kind==='text') {
      c.save();setType(c,m);
      const widths=m.text.split('\n').map(line=>c.measureText(line).width);
      c.restore();
      const p=m.size*.24;
      return {x:m.a.x-p,y:m.a.y-p,w:Math.max(m.size*.35,...widths)+2*p,
              h:widths.length*m.size*1.16+p*2};
    }
    if (m.kind==='ink') {
      let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
      for (const {x,y} of m.pts) {
        left=Math.min(left,x);right=Math.max(right,x);
        top=Math.min(top,y);bottom=Math.max(bottom,y);
      }
      return {x:left-m.size/2,y:top-m.size/2,w:right-left+m.size,h:bottom-top+m.size};
    }
    if (m.kind==='arrow') {
      const pts=arrowPoints(m.a,m.b,m.size);
      if(pts.length)return measure(c,{kind:'ink',pts,size:m.size*.24});
    }
    return bounds(m.a,m.b);
  }

  // A text mark may choose its own edge: 'none' for bare letters, a #rrggbb colour, or nothing for the automatic one.
  function textEdge(m, auto) {
    if(m.edge==='none')return null;
    return /^#[0-9a-f]{6}$/i.test(m.edge||'')?m.edge:auto;
  }

  function draw(c,m,frame) {
    c.save();
    c.lineJoin='round'; c.lineCap='round';
    const edge=darkInk(m.color)?'#f5edff':'#131021';
    switch(m.kind){
      case 'arrow': paint.arrow(c,m,edge,arrowPoints(m.a,m.b,m.size));break;
      case 'ink': paint.ink(c,m,edge);break;
      case 'text': setType(c,m);paint.letters(c,m,measure(c,m),edge,textEdge(m,edge));break;
      case 'stamp': paint.stamp(c,m,edge);break;
      case 'cover': paint.cover(c,bounds(m.a,m.b),m.style);break;
      case 'box':
      case 'ellipse': paint.shape(c,m,bounds(m.a,m.b),edge,frame);break;
    }
    c.restore();
  }

  function lineDistance(p,a,b){
    const dx=b.x-a.x,dy=b.y-a.y;
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
    return Math.hypot(a.x+dx*t-p.x,a.y+dy*t-p.y);
  }

  function hit(c,m,p,margin){
    const r=measure(c,m), tol=margin+m.size/2;
    if(m.kind==='arrow')return lineDistance(p,m.a,m.b)<=tol ||
      (Math.hypot(p.x-m.b.x,p.y-m.b.y)<m.size*5 && lineDistance(p,m.a,m.b)<m.size*2.25);
    if(m.kind==='ink')return m.pts.some((q,i)=>lineDistance(p,q,m.pts[i-1]||q)<=tol);
    const dx=Math.abs(p.x-r.x-r.w/2),dy=Math.abs(p.y-r.y-r.h/2);
    if(m.kind==='ellipse') {
      const radius=Math.hypot(dx/(r.w/2||1),dy/(r.h/2||1));
      return Math.abs(radius-1)*Math.min(r.w,r.h)/2<=tol;
    }
    if(m.kind==='box')return dx<=r.w/2+tol && dy<=r.h/2+tol &&
      (dx>=r.w/2-tol || dy>=r.h/2-tol);
    return dx<=r.w/2+margin && dy<=r.h/2+margin;
  }

  function move(m,dx,dy) {
    if(m.clip){m.clip.x+=dx;m.clip.y+=dy}
    const add=p=>({x:p.x+dx,y:p.y+dy});
    if(m.a)m.a=add(m.a);
    if(m.b)m.b=add(m.b);
    if(m.pts)m.pts=m.pts.map(add);
  }

  // Cut just this photo. The source rectangle follows the visible selection
  // through later moves and resizes, including when the canvas grows again.
  function cropPhoto(m,r) {
    const x=Math.max(m.a.x,r.x),y=Math.max(m.a.y,r.y);
    const right=Math.min(m.b.x,r.x+r.w),bottom=Math.min(m.b.y,r.y+r.h);
    if(right-x<1||bottom-y<1)return false;
    const sx=m.src.w/(m.b.x-m.a.x), sy=m.src.h/(m.b.y-m.a.y);
    const startX=Math.ceil(m.src.x+(x-m.a.x)*sx),startY=Math.ceil(m.src.y+(y-m.a.y)*sy);
    const w=Math.floor(m.src.x+(right-m.a.x)*sx)-startX;
    const h=Math.floor(m.src.y+(bottom-m.a.y)*sy)-startY;
    if(w<1||h<1)return false;
    m.a={x:m.a.x+(startX-m.src.x)/sx,y:m.a.y+(startY-m.src.y)/sy};
    m.b={x:m.a.x+w/sx,y:m.a.y+h/sy};
    m.src={x:startX,y:startY,w,h};
    return true;
  }

  // Mask source pixels before drawImage can interpolate them into adjacent
  // output pixels. Cache the scratch bitmap while moving/resizing the photo.
  // The original is preserved for explicit edits and Undo.
  const masks=new WeakMap();
  function protectedSource(source,photo,covers){
    const boxes=[];
    for(const m of covers){
      if(m.on!==photo.id||!m.ua||!m.ub)continue;
      const a=m.ua,b=m.ub;
      const x=Math.floor(Math.min(a.x,b.x)),y=Math.floor(Math.min(a.y,b.y));
      boxes.push([x,y,Math.ceil(Math.max(a.x,b.x))-x,Math.ceil(Math.max(a.y,b.y))-y]);
    }
    if(!boxes.length){masks.delete(source);return source}
    const key=JSON.stringify(boxes);
    const previous=masks.get(source);
    if(previous?.key===key)return previous.bitmap;
    const bitmap=previous?.bitmap||document.createElement('canvas');
    if(!previous){
      bitmap.width=source.naturalWidth||source.width;
      bitmap.height=source.naturalHeight||source.height;
    }
    const c=bitmap.getContext('2d');
    c.clearRect(0,0,bitmap.width,bitmap.height);
    c.drawImage(source,0,0);
    c.fillStyle='#000';
    for(const box of boxes)c.fillRect(...box);
    masks.set(source,{key,bitmap});
    return bitmap;
  }

  function render(canvas,images,doc) {
    const {x,y,w,h}=doc.frame;
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    const c=canvas.getContext('2d');
    c.clearRect(0,0,w,h);
    if(doc.bg){c.fillStyle=doc.bg;c.fillRect(0,0,w,h)}
    c.save();c.translate(-x,-y);
    const covers=doc.marks.filter(m=>m.kind==='cover');
    for(const m of doc.marks){
      if(m.kind==='photo'){
        const s=m.src;
        const source=protectedSource(images.get(m.id),m,covers);
        c.drawImage(source,s.x,s.y,s.w,s.h,m.a.x,m.a.y,m.b.x-m.a.x,m.b.y-m.a.y);
      }else if(m.clip){
        const r=m.clip;
        c.save();c.beginPath();c.rect(r.x,r.y,r.w,r.h);c.clip();draw(c,m,doc.frame);c.restore();
      }else draw(c,m,doc.frame);
    }
    c.restore();
  }
  return {bounds,draw,measure,hit,move,render,arrowPoints,darkInk,cropPhoto,textEdge};
})();
if(typeof module!=='undefined')module.exports=Art;
