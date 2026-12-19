// Adapter for the portable build. Image input stays in this tab.
(()=>{
  const id=name=>document.getElementById(name);
  const receive=(action,data)=>window.snip.receive(action,data);
  const say=msg=>receive('notice',msg);
  const input=document.createElement('input');
  input.type='file';input.accept='image/png,image/jpeg,image/webp';input.hidden=true;document.body.append(input);
  let dirty=false,editing=false;
  const replace=()=>!dirty||confirm('Discard unsaved edits?');
  let fileMode='replace';
  const choose=mode=>{fileMode=mode;input.click()};
  async function load(file,place='overlay'){
    if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type))return say('Choose a PNG, JPEG or WebP.');
    if(place==='replace'&&!replace())return;
    try{
      const bitmap=await createImageBitmap(file);
      try{
        const c=document.createElement('canvas');
        if(bitmap.width*bitmap.height>48000000||Math.max(bitmap.width,bitmap.height)>16384)throw Error();
        c.width=bitmap.width;c.height=bitmap.height;
        c.getContext('2d').drawImage(bitmap,0,0);
        await receive('image',{png:c.toDataURL('image/png').split(',')[1],place});
      }finally{bitmap.close()}
    }catch{say('Couldn’t open this image. Try a smaller PNG.')}
  }
  input.onchange=()=>{load(input.files[0],fileMode);input.value=''};
  window.addEventListener('paste',e=>{
    if(editing)return;
    const img=Array.from(e.clipboardData.files).find(f=>f.type.startsWith('image/'));
    if(img){e.preventDefault();load(img)}
    else say('Paste an image from Snipping Tool or choose Open.');
  });
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}});
  window.addEventListener('keydown',e=>{
    if(editing||!e.ctrlKey||e.altKey||e.metaKey)return;
    const action={c:'copy',s:'save',o:'open',z:e.shiftKey?'redo':'undo',y:'redo','0':'fit','=':'zoomIn','-':'zoomOut'}[e.key.toLowerCase()];
    if(action){
      e.preventDefault();
      if(action==='open')choose('replace');else receive(action);
    }
  });
  window.potooPortable={async postMessage({kind,value}){
    if(kind==='dirty')dirty=value==='yes';
    if(kind==='editing')editing=value==='yes';
    if(kind==='sample'&&replace())receive('sample');
    if(kind==='capture')say('Press Win + Shift + S, select a region, then press Ctrl + V here.');
    if(kind==='open')choose('replace');
    if(kind==='add')choose(value);
    if(kind==='paste'||kind==='pasteRight'){
      try{
        const items=await navigator.clipboard.read();
        for(const item of items)if(item.types.includes('image/png'))return load(await item.getType('image/png'),kind==='pasteRight'?'right':'overlay');
        say('Copy an image first.');
      }catch{say(kind==='pasteRight'?'Clipboard access unavailable. Choose Images → Place beside to open a file.':'Press Ctrl + V to paste an image here.')}
    }
    if(kind==='copy'){
      try{
        const bytes=Uint8Array.from(atob(value),v=>v.charCodeAt(0));
        const data=new Blob([bytes],{type:'image/png'});
        await navigator.clipboard.write([new ClipboardItem({'image/png':data})]);
        if(document.querySelector('#art').toDataURL().split(',')[1]===value)receive('done','Copied to clipboard');
        else say('Copied the earlier edit.');
      }catch{say('Clipboard unavailable. Use Save for a PNG.')}
    }
    if(kind==='save'){
      const a=document.createElement('a');a.href='data:image/png;base64,'+value;
      a.download='Potoo.png';document.body.append(a);a.click();a.remove();
      say('PNG download requested. Check Downloads before closing.');
    }
    if(kind==='ready'){
      id('snipRight').hidden=true;
      id('shortcut').textContent='Win ⇧ S';
      id('new').title='Show snipping instructions';
      id('start').lastChild.textContent='How to capture';
      id('new').childNodes[1].textContent='Snip ';
      id('more').hidden=true;id('copy').style.borderRadius='9px';
      document.querySelectorAll('[title]').forEach(el=>el.title=el.title.replaceAll('⌘','Ctrl+'));
      document.querySelector('.intro p').textContent='Press Win + Shift + S to snip. Paste here with Ctrl + V, then mark it up.';
      document.querySelectorAll('#keyList div').forEach(row=>{
        if(/Capture in|Open \/ Paste|Copy \/ Copy/.test(row.textContent))row.remove();
      });
      document.querySelectorAll('#keyList kbd').forEach(k=>k.textContent=k.textContent.replaceAll('⌘','Ctrl'));
      const notes=document.querySelectorAll('#guide p:not(#updates)');
      notes[0].textContent='Win + Shift + S to snip. Ctrl + V to paste, Ctrl + O to open, Ctrl + C to copy.';
      notes[1].textContent='Enter finishes a label. Shift + Enter adds a line. Windows controls capture and clipboard history.';
    }
  }};
})();
