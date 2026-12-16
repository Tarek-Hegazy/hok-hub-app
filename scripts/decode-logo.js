const fs=require('fs');const path=require('path');
const b64=fs.readFileSync(path.join(__dirname,'..','assets','logo.b64'),'utf8').trim();
const buf=Buffer.from(b64,'base64');
for(const p of ['src/assets/images/MobaLogo.png','assets/icon.png','assets/splash-icon.png','assets/adaptive-icon.png','assets/favicon.png']){
  const full=path.join(__dirname,'..',p); fs.mkdirSync(path.dirname(full),{recursive:true}); fs.writeFileSync(full,buf);
}
console.log('logo decoded',buf.length);

for(const k of ['fighter','jungler','mage','roamer','marksman']){
  const b=fs.readFileSync(path.join(__dirname,'..','assets','roles',k+'.b64'),'utf8').trim();
  const full=path.join(__dirname,'..','src','assets','images','roles',k+'.png');
  fs.mkdirSync(path.dirname(full),{recursive:true}); fs.writeFileSync(full,Buffer.from(b,'base64'));
}
console.log('role icons decoded');
for(const k of ['heroes','items','emblems','spells','tier','codes','compare','season']){
  const b=fs.readFileSync(path.join(__dirname,'..','assets','cards',k+'.b64'),'utf8').trim();
  const full=path.join(__dirname,'..','src','assets','images','cards',k+'.jpg');
  fs.mkdirSync(path.dirname(full),{recursive:true}); fs.writeFileSync(full,Buffer.from(b,'base64'));
}
console.log('card images decoded');
for(const k of ['flash','home','charge','events']){
  const b=fs.readFileSync(path.join(__dirname,'..','assets','icons',k+'.b64'),'utf8').trim();
  const full=path.join(__dirname,'..','src','assets','images','icons',k+'.png');
  fs.mkdirSync(path.dirname(full),{recursive:true}); fs.writeFileSync(full,Buffer.from(b,'base64'));
}
console.log('icons decoded');

for(const k of ['slide1_updates','slide2_vote','slide3_community']){
  const b=fs.readFileSync(path.join(__dirname,'..','assets','carousel',k+'.b64'),'utf8').trim();
  const full=path.join(__dirname,'..','src','assets','images','carousel',k+'.jpg');
  fs.mkdirSync(path.dirname(full),{recursive:true}); fs.writeFileSync(full,Buffer.from(b,'base64'));
}
console.log('carousel slides decoded');
