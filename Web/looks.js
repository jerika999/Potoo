// All marks are vector instructions in image coordinates. Nothing here samples
// the underlying screenshot. Even the glitch cover starts with solid black.
'use strict';
const Looks=(()=>{
  const list={
    arrow:[['classic','Classic'],['laser','Laser'],['split','Glitch'],['dash','Trail'],['double','Both ways'],['comet','Comet']],
    ink:[['classic','Fine pen'],['laser','Neon'],['marker','Marker'],['pixel','Pixel pen'],['comet','Stardust'],['cable','Circuit']],
    box:[['classic','Box'],['bracket','Target'],['dash','Stitches'],['tag','Hexagon'],['speech','Speech'],['laser','Neon']],
    ellipse:[['classic','Oval'],['dash','Orbit'],['scope','Scope'],['bloom','Bloom'],['beam','Spotlight'],['laser','Neon']],
    text:[['classic','Classic'],['split','Glitch'],['laser','Neon']],
    cover:[['classic','Solid'],['noise','Glitch'],['tape','Caution']],
    stamp:[['potoo','Potoo'],['heart','Heart'],['check','Check'],['star','Sparkles'],['number','Number'],['shock','Alert']]
  };
  const night='#18132c',ice='#fff7fb',cyan='#31f4eb',pink='#ff4299';
  const tau=2*Math.PI;

  function line(c,pts){
    c.beginPath();
    pts.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));
  }
  function stroke(c,color,width,opacity=1){
    c.globalAlpha=opacity;c.lineWidth=width;c.strokeStyle=color;c.stroke();c.globalAlpha=1;
  }
  function glow(c,color,width){
    // Concentric strokes avoid a large blur pass on Retina screenshots.
    stroke(c,night,width*2.8,.30);
    stroke(c,color,width*2.5,.23);
    stroke(c,color,width*1.7,.52);
    stroke(c,color,width);
    stroke(c,ice,width*.36);
  }
  function disk(c,x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
  }
  function sparkle(c,x,y,r,color){
    c.save();c.translate(x,y);c.scale(r,r);
    c.beginPath();c.moveTo(0,-1.25);
    for(let i=0;i<4;i++){c.quadraticCurveTo(.13,-.13,1.25,0);c.rotate(Math.PI/2)}
    c.closePath();stroke(c,night,.28);
    c.fillStyle=color;c.fill();c.restore();
  }

  function stamp(c,m,edge){
    c.save();c.translate(m.a.x,m.a.y);c.scale(m.size/100,m.size/100);
    const fill=m.color, ink=edge;
    if(m.style==='heart'){
      const grid=['01100110','11111111','11111111','11111111','01111110','00111100','00011000'];
      for(const [dx,dy,color] of [[5,4,night],[-4,0,cyan],[3,-3,pink],[0,0,fill]]){
        c.fillStyle=color;
        grid.forEach((row,y)=>[...row].forEach((v,x)=>{
          if(v==='1')c.fillRect((x-4)*10+dx,(y-3.5)*10+dy,10.6,10.6);
        }));
      }
      c.fillStyle=ice;c.fillRect(-26,-20,8,8);
    }else if(m.style==='star'){
      sparkle(c,-12,-5,26,fill);sparkle(c,23,20,16,ice);sparkle(c,26,-26,9,fill);
    }else if(m.style==='potoo'){
      c.beginPath();c.roundRect(-42,-38,84,78,[37,37,20,20]);
      stroke(c,night,11);stroke(c,ice,5);
      c.fillStyle=fill;c.fill();
      for(const sign of [-1,1]){
        const x=sign*21;
        disk(c,x,-7,22,night);disk(c,x,-7,18,'#ffdc5b');disk(c,x-sign*3,-7,13,night);
        c.fillStyle=ice;c.fillRect(x-sign*3-6,-15,7,7);
        c.fillStyle=cyan;c.fillRect(x-sign*3+3,-4,4,4);
        c.fillStyle='#fa719a';c.fillRect(x-7,17,13,5);
      }
      c.beginPath();c.moveTo(-10,14);c.lineTo(0,7);c.lineTo(10,14);c.lineTo(0,21);c.closePath();
      stroke(c,night,4);c.fillStyle='#ffb745';c.fill();
      c.fillStyle=night;c.fillRect(-43,37,86,6);
      c.fillStyle='#ffbc65';for(const x of [-20,-13,8,15])c.fillRect(x,35,5,11);
    }else{
      disk(c,0,0,46,ink);disk(c,0,0,40,fill);
      if(m.style==='check'){
        line(c,[{x:-22,y:-1},{x:-6,y:15},{x:24,y:-16}]);stroke(c,ink,11);
      }else{
        const text=m.style==='shock'?'!':String(m.number||1);
        c.font='900 55px ui-rounded,system-ui,sans-serif';
        c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';c.fillText(text,0,-1,63);
      }
    }
    c.restore();
  }

  function arrow(c,m,edge,points){
    const {style,color,a,b,size:s}=m;
    if(!points.length)return;
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
    if(style==='dash'||style==='double'){
      const l=Math.min(s*3.8,len*(style==='double' ? .38 : .55));
      c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(dy,dx));
      c.beginPath();c.moveTo(style==='double'?l*.7:0,0);c.lineTo(len-l*.64,0);
      if(style==='dash')c.setLineDash([s*.4,s*1.8]);
      stroke(c,edge,s*1.32);stroke(c,color,s*.87);c.setLineDash([]);
      function head(){
        c.beginPath();c.moveTo(len,0);c.lineTo(len-l,l*.59);c.lineTo(len-l*.73,0);c.lineTo(len-l,-l*.59);c.closePath();
        stroke(c,edge,Math.min(s*.35,l*.22));c.fillStyle=color;c.fill();
      }
      head();if(style==='double'){c.translate(len,0);c.rotate(Math.PI);head()}
      c.restore();return;
    }
    if(style==='split'){
      for(const [sign,tint] of [[1,pink],[-1,cyan]]){
        c.save();c.translate(-sign*dy/len*s*.68,sign*dx/len*s*.68);
        line(c,points);c.fillStyle=tint;c.fill();c.restore();
      }
    }
    line(c,points);c.closePath();
    if(style==='laser'){
      stroke(c,color,s*2.3,.2);stroke(c,color,s*1.35,.42);stroke(c,color,s*.6);
      c.fillStyle=ice;c.fill();return;
    }
    stroke(c,edge,Math.max(1,s*.39),.9);c.fillStyle=color;c.fill();
    if(style==='comet'){
      for(let i=0;i<3;i++){
        const t=.09+i*.14,d=s*(i%2?-1.6:1.65);
        sparkle(c,a.x+dx*t-dy/len*d,a.y+dy*t+dx/len*d,s*(1.1-.19*i),i===1?ice:color);
      }
    }
  }

  // Sample by distance travelled so the brush doesn't depend on event rate.
  function every(points,spacing,visit){
    let next=0,n=0;
    for(let i=1;i<points.length;i++){
      const p=points[i-1],q=points[i],dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);
      if(!d)continue;
      while(next<d){
        visit(p.x+next*dx/d,p.y+next*dy/d,n++);
        next+=spacing;
      }
      next-=d;
    }
    if(!n)visit(points[0].x,points[0].y,0);
  }
  function ink(c,m,edge){
    const {pts,color,size:s,style}=m;
    if(style==='pixel'){
      const unit=Math.max(2,Math.round(s));
      c.fillStyle=color;
      const dab=(x,y)=>c.fillRect(Math.floor(x/unit)*unit,Math.floor(y/unit)*unit,unit,unit);
      every(pts,unit*.35,dab);const last=pts[pts.length-1];dab(last.x,last.y);return;
    }
    line(c,pts);
    if(pts.length===1)c.lineTo(pts[0].x+.01,pts[0].y);
    if(style==='laser')glow(c,color,s);
    else if(style==='marker'){stroke(c,color,2.35*s,.42)}
    else if(style==='comet'){
      stroke(c,color,s*.54,.67);
      every(pts,Math.max(16,s*3.5),(x,y,i)=>{
        sparkle(c,x,y,s*(i%3 ? .75 : 1.1),i%2?ice:color);
        disk(c,x+s*1.25,y+(i%2?1:-1)*s,s*.2,color);
      });
    }else if(style==='cable'){
      stroke(c,edge,s*1.2);stroke(c,color,s*.8);
      every(pts,Math.max(28,s*6),(x,y)=>{disk(c,x,y,s,edge);disk(c,x,y,s*.75,color);disk(c,x,y,s*.4,edge)});
    }else stroke(c,color,s);
  }

  function cover(c,r,style){
    const x=Math.floor(r.x),y=Math.floor(r.y),w=Math.ceil(r.x+r.w)-x,h=Math.ceil(r.y+r.h)-y;
    c.fillStyle='#000';c.fillRect(x,y,w,h);
    if(!style||style==='classic')return;
    c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip();
    const unit=Math.max(3,Math.ceil(Math.max(w,h)/130));
    if(style==='noise'){
      let seed=1307;
      const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
      c.fillStyle=night;c.fillRect(0,0,w,h);
      for(let j=0;j<h;j+=unit){
        for(let i=0;i<w;){
          const span=Math.floor(1+random()*14)*unit;
          c.fillStyle=['#31244b','#512f74','#251936','#27134c','#131325','#732966',pink,cyan][Math.floor(random()**2*8)];
          c.fillRect(i,j,span,unit);i+=span;
        }
      }
    }else{
      for(let i=-h;i<w;i+=unit*8){
        line(c,[{x:i,y:h},{x:i+h,y:0}]);stroke(c,'#ffda4b',unit*2.5);
      }
    }
    c.restore();
  }

  function shape(c,m,r,edge,frame){
    const {x,y,w,h}=r, {size:s,color,style}=m;
    const a=x+w/2,b=y+h/2,rx=w/2,ry=h/2;
    c.beginPath();
    if(style==='bracket'){
      const l=Math.min(rx,ry)*.55;
      for(const i of [-1,1])for(const j of [-1,1]){
        const u=a+i*rx,v=b+j*ry;
        c.moveTo(u-i*l,v);c.lineTo(u,v);c.lineTo(u,v-j*l);
      }
    }else if(style==='speech'){
      const gap=Math.min(h*.2,w*.22);
      c.moveTo(x,y);c.lineTo(x+w,y);c.lineTo(x+w,y+h-gap);c.lineTo(x+w*.43,y+h-gap);
      c.lineTo(x+w*.19,y+h);c.lineTo(x+w*.22,y+h-gap);c.lineTo(x,y+h-gap);c.closePath();
    }else if(style==='tag'){
      const d=Math.min(w*.22,h*.37);
      c.moveTo(x+d,y);c.lineTo(x+w-d,y);c.lineTo(x+w,b);
      c.lineTo(x+w-d,y+h);c.lineTo(x+d,y+h);c.lineTo(x,b);c.closePath();
    }else if(style==='bloom'){
      for(let i=0;i<=120;i++){
        const angle=tau*i/120,radius=.90+.10*Math.cos(12*angle);
        const u=a+Math.cos(angle)*rx*radius,v=b+Math.sin(angle)*ry*radius;
        if(i)c.lineTo(u,v);else c.moveTo(u,v);
      }
      c.closePath();
    }else if(m.kind==='box')c.rect(x,y,w,h);
    else {
      if(style==='beam'&&frame){
        c.rect(frame.x,frame.y,frame.w,frame.h);
        c.moveTo(a+rx,b);c.ellipse(a,b,rx,ry,0,0,tau);
        c.fillStyle='rgba(11,8,30,.59)';c.fill('evenodd');c.beginPath();
      }
      c.ellipse(a,b,rx,ry,0,0,tau);
      if(style==='scope'){
        for(let i=0;i<4;i++){
          const u=Math.cos(i*Math.PI/2),v=Math.sin(i*Math.PI/2);
          c.moveTo(a+rx*u,b+ry*v);c.lineTo(a+rx*u*.68,b+ry*v*.68);
        }
      }
    }
    if(style==='dash')c.setLineDash([s*1.9,s*1.85]);
    if(style==='laser')glow(c,color,s);
    else{
      if(style!=='classic'&&style)stroke(c,edge,s*1.35,.85);
      stroke(c,color,s);
    }
  }

  // `rim` is the letters' own edge: null draws none, undefined means the automatic `edge`.
  function letters(c,m,r,edge,rim){
    if(rim===undefined)rim=edge;
    if(m.chip){
      c.fillStyle=rim||edge;c.beginPath();c.roundRect(r.x,r.y,r.w,r.h,m.size*.21);c.fill();
    }
    m.text.split('\n').forEach((word,i)=>{
      const x=m.a.x,y=m.a.y+i*m.size*1.16+m.size*.08;
      if(m.style==='split'){
        const d=m.size*.105;
        c.fillStyle=cyan;c.fillText(word,x-d,y);
        c.fillStyle=pink;c.fillText(word,x+d,y+d*.23);
      }
      if(m.style==='laser'){
        c.globalAlpha=.32;c.lineWidth=m.size*.3;c.strokeStyle=m.color;c.strokeText(word,x,y);
        c.globalAlpha=1;c.lineWidth=m.size*.15;c.strokeText(word,x,y);c.fillStyle=ice;
      }else{
        c.strokeStyle=rim||edge;c.lineWidth=m.size*(m.style==='split' ? .065 : .126);
        if(!m.chip&&rim)c.strokeText(word,x,y);
        c.fillStyle=m.color;
      }
      c.fillText(word,x,y);
    });
  }
  return {list,stamp,arrow,ink,cover,shape,letters};
})();
if(typeof module!=='undefined')module.exports=Looks;
