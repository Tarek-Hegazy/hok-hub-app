const fs=require('fs');const path=require('path');
const b64=fs.readFileSync(path.join(__dirname,'..','assets','logo.b64'),'utf8').trim();
const buf=Buffer.from(b64,'base64');
for(const p of ['src/assets/images/MobaLogo.png','assets/icon.png','assets/splash-icon.png','assets/adaptive-icon.png','assets/favicon.png']){
  const full=path.join(__dirname,'..',p); fs.mkdirSync(path.dirname(full),{recursive:true}); fs.writeFileSync(full,buf);
}
console.log('logo decoded',buf.length);
