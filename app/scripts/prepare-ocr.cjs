const fs=require('node:fs'), path=require('node:path');
const root=path.join(__dirname,'..'), out=path.join(root,'tessdata');
fs.mkdirSync(out,{recursive:true});
for(const lang of ['ara','eng']){
 const dir=path.join(root,'node_modules','@tesseract.js-data',lang);
 const options=['4.0.0_best_int','4.0.0'].map(x=>path.join(dir,x,lang+'.traineddata.gz'));
 const data=options.find(x=>fs.existsSync(x));
 if(!data)throw Error('Missing traineddata '+lang);
 fs.copyFileSync(data,path.join(out,lang+'.traineddata.gz'));
}
