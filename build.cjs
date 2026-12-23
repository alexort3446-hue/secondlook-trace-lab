const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild');
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8');
for(const local of [true,false]){
 const file=local?'Enviar.html':'index.html';
 const js=esbuild.buildSync({entryPoints:[path.join(__dirname,'view.cjs')],nodePaths:require.resolve.paths('esbuild'),
    bundle:true,write:false,minify:true,platform:'browser',format:'iife',target:'es2021',
    define:{PRIVATE_BUILD:String(local)},legalComments:'inline'}).outputFiles[0].text;
 let html=read('layout.html');
 if(!local)html=html.replace(/<section hidden id="private"[\s\S]*?<\/section>/,'')
    .replace('<meta charset="utf-8">',`<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'">`);
 html=html.replace('/*BUNDLE*/',()=>js.replace(/<\/script/gi,'<\\/script'));
 fs.writeFileSync(path.join(__dirname,file),html);
 console.log(file,html.length);
}
