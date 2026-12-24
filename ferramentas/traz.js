// Copia o jogo da pasta de trabalho para dentro do app: node ferramentas/traz.js ../dungeons-world
const fs=require('fs'),path=require('path'),de=path.resolve(process.argv[2]||'../dungeons-world'),R=path.join(__dirname,'..'),pa=path.join(R,'jogo');
const vai=['css','lib','js','img','modelos','voz','index.html'],fora=/(\.glb|mundo\.js)$|^img\/(akemi|aren|celina|dorian|nyra|arco\d|cajado\d|espad\w+\d|antigas\d)\.webp$|^voz\/(fria|morgana|rainha|suave)\.mp3$/;let n=0,b=0;
fs.rmSync(pa,{recursive:true,force:true});const anda=r=>{const a=path.join(de,r),s=fs.statSync(a);if(s.isDirectory()){for(const f of fs.readdirSync(a))anda(r+'/'+f);return}if(fora.test(r))return;const c=path.join(pa,r);fs.mkdirSync(path.dirname(c),{recursive:true});fs.copyFileSync(a,c);n++;b+=s.size};vai.forEach(anda);
fs.cpSync(path.join(R,'recursos/fontes'),path.join(pa,'fontes'),{recursive:true});
// as letras vêm de dentro do app, não da internet
let h=fs.readFileSync(path.join(pa,'index.html'),'utf8');const t=h.length;h=h.replace(/<link rel="preconnect"[^\n]*\n/,'').replace(/<link rel="stylesheet" href="https:\/\/fonts[^\n]*\n/,'<link rel="stylesheet" href="fontes/fontes.css">\n').replace(/<title>[^<]*/,'<title>Dungeons World').replace(/<meta name="claude:search"[^\n]*\n/,'');
if(/https:\/\//.test(h)||t==h.length)throw Error('sobrou endereço da internet no index.html');fs.writeFileSync(path.join(pa,'index.html'),h);console.log(n,'arquivos',(b/1e6).toFixed(1)+' MB');
