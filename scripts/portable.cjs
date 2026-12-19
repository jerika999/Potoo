// Produce a single offline file with the same editor for Windows (Edge/Chrome).
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8').replace(/\r\n/g,'\n').trim();
const code=['scripts/windows.js','Web/looks.js','Web/art.js','Web/editor.js'].map(read).join('\n');
const key=createHash('sha256').update(code).digest('base64');
const html=read('Web/index.html')
  .replace('</head>','<link rel="icon" type="image/png" href="data:image/png;base64,'+
    fs.readFileSync(path.join(__dirname,'../Art/icon-64.png')).toString('base64')+'"></head>')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('Web/style.css')+'</style>')
  .replace(/<script src="[^"]+" defer><\/script>/g,'')
  .replace('src="potoo.svg"','src="data:image/svg+xml;base64,'+Buffer.from(read('Web/potoo.svg')).toString('base64')+'"')
  .replace("script-src 'self'","script-src 'sha256-"+key+"'")
  .replace('</body>',()=>'<script>'+code+'</script></body>');
const out=path.join(__dirname,'..','build');
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'Potoo-Windows.html'),html);
