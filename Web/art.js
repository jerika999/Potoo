// Geometry stays in source pixels. Only the viewport and controls use CSS pixels.
'use strict';
const Art = (() => {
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

  function path(ctx, points) {
    ctx.beginPath();
    points.forEach(({x,y},i)=> i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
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

  function draw(c,m) {
    c.save();
    c.lineJoin='round'; c.lineCap='round';
    c.fillStyle=m.color; c.strokeStyle=m.color; c.lineWidth=m.size;
    if(m.kind==='arrow') {
      const points=arrowPoints(m.a,m.b,m.size);
      if(points.length) {
        path(c,points);c.closePath();
        c.lineWidth=Math.max(1,m.size*.39);
        c.strokeStyle=darkInk(m.color)?'rgba(245,237,255,.85)':'rgba(12,10,25,.85)';
        c.stroke();c.fill();
      }
    } else if(m.kind==='ink') {
      path(c,m.pts);
      if(m.pts.length===1) c.lineTo(m.pts[0].x+.01,m.pts[0].y);
      c.stroke();
    } else if(m.kind==='text') {
      const r=measure(c,m);
      setType(c,m);
      if(m.chip) {
        c.fillStyle=darkInk(m.color)?'#f5edff':'#161423';c.beginPath();
        c.roundRect(r.x,r.y,r.w,r.h,m.size*.21);c.fill();
      }
      c.fillStyle=m.color;c.strokeStyle=darkInk(m.color)?'#f5edff':'#131021';c.lineWidth=m.size*.126;
      m.text.split('\n').forEach((line,i)=>{
        const y=m.a.y+i*m.size*1.16+m.size*.08;
        if(!m.chip)c.strokeText(line,m.a.x,y);
        c.fillText(line,m.a.x,y);
      });
    } else {
      const r=bounds(m.a,m.b);
      if(m.kind==='cover') {
        // Align to whole pixels and flatten the cover on export.
        c.fillStyle='#000';
        c.fillRect(Math.floor(r.x),Math.floor(r.y),Math.ceil(r.x+r.w)-Math.floor(r.x),
          Math.ceil(r.y+r.h)-Math.floor(r.y));
      } else if(m.kind==='box') c.strokeRect(r.x,r.y,r.w,r.h);
      else if(m.kind==='ellipse') {
        c.beginPath();c.ellipse(r.x+r.w/2,r.y+r.h/2,r.w/2,r.h/2,0,0,Math.PI*2);c.stroke();
      }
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
    const add=p=>({x:p.x+dx,y:p.y+dy});
    if(m.a)m.a=add(m.a);
    if(m.b)m.b=add(m.b);
    if(m.pts)m.pts=m.pts.map(add);
  }

  function render(canvas,image,doc) {
    const {x,y,w,h}=doc.frame;
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    const c=canvas.getContext('2d');
    c.clearRect(0,0,w,h);
    c.drawImage(image,x,y,w,h,0,0,w,h);
    c.save();c.translate(-x,-y);
    for(const mark of doc.marks)draw(c,mark);
    c.restore();
  }
  return {bounds,draw,measure,hit,move,render,arrowPoints,darkInk};
})();
if(typeof module!=='undefined')module.exports=Art;
