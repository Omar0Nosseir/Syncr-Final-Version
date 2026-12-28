// Run: npm install && SMTP_USER=you@gmail.com SMTP_PASS=app-password npm start
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000,DB=path.join(__dirname,'users.json'),PROD=process.env.NODE_ENV==='production';
const db=fs.existsSync(DB)?JSON.parse(fs.readFileSync(DB)):{users:[],sessions:{}};
const save=()=>fs.writeFileSync(DB,JSON.stringify(db));
const codes=new Map(),fails=new Map();
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const hashPass=(p,salt=crypto.randomBytes(16).toString('hex'))=>salt+':'+crypto.scryptSync(p,salt,64).toString('hex');
const check=(p,h)=>crypto.timingSafeEqual(Buffer.from(hashPass(p,h.split(':')[0])),Buffer.from(h));
const pub=u=>({name:u.name,username:u.username,email:u.email});
const bad=(m,c=400)=>Object.assign(Error(m),{code:c});
const strong=p=>{if(typeof p!=='string'||p.length<8||p.length>200)throw bad('Use at least 8 characters.')};

let mail=null;
if(process.env.SMTP_USER)mail=require('nodemailer').createTransport({host:process.env.SMTP_HOST||'smtp.gmail.com',port:465,secure:true,auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}});

function session(res,u,otp){
  for(const k in db.sessions)if(db.sessions[k].email===u.email&&(otp||db.sessions[k].until<Date.now()))delete db.sessions[k];
  const t=crypto.randomBytes(32).toString('hex');
  db.sessions[sha(t)]={email:u.email,otp,until:Date.now()+(otp?9e5:6048e5)};save();
  res.setHeader('Set-Cookie',`sid=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${otp?900:604800}${PROD?'; Secure':''}`);
  return{user:pub(u),otp};
}
function api(route,b,req,res){
  const key=sha((req.headers.cookie||'').match(/sid=([a-f0-9]+)/)?.[1]||''),s=db.sessions[key];
  const me=s&&s.until>Date.now()&&db.users.find(u=>u.email===s.email);
  const find=id=>db.users.find(u=>u.email===id||u.username===id);
  const str=k=>String(b[k]||'').trim().toLowerCase().slice(0,200);
  if(route==='signup'){
    const email=str('email'),username=str('username'),name=String(b.name||'').replace(/[<>]/g,'').trim().slice(0,60);
    if(!name||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)||!/^[a-z0-9_.]{3,20}$/.test(username))throw bad('Check your name, username and email.');
    strong(b.password);
    if(find(email)||find(username))throw bad('That email or username is already registered.');
    const u={name,username,email,pass:hashPass(b.password)};db.users.push(u);return session(res,u,false)}
  if(route==='login'){
    const id=str('login'),u=find(id),k=u?u.email:id;let f=fails.get(k);
    if(!f||f.until<Date.now())fails.set(k,f={n:0,until:Date.now()+9e5});
    if(f.n>=10)throw bad('Too many tries. Wait 15 minutes or use a one-time code.',429);
    if(!u||!check(String(b.password||''),u.pass)){f.n++;throw bad('Wrong email, username or password.',401)}
    fails.delete(k);return session(res,u,false)}
  if(route==='forgot'){
    const email=str('email'),old=codes.get(email);
    if(old&&Date.now()-old.sent<6e4)throw bad('Wait a minute before asking for another code.',429);
    const code=String(crypto.randomInt(100000,1000000));
    codes.set(email,{hash:sha(code),sent:Date.now(),tries:0});
    if(find(email)?.email===email){
      if(mail)mail.sendMail({from:process.env.SMTP_USER,to:email,subject:'Your Syncr code',text:`Your one-time code is ${code}. It expires in 10 minutes.`}).catch(e=>console.error('Email failed:',e.message));
      else console.log(PROD?'SMTP is not configured':`Code for ${email}: ${code}`)}
    return{ok:true}}
  if(route==='otp'){
    const email=str('email'),c=codes.get(email),u=db.users.find(x=>x.email===email);
    if(!u||!c||Date.now()-c.sent>6e5||++c.tries>5||c.hash!==sha(String(b.code)))throw bad('That code is wrong or expired.',401);
    codes.delete(email);fails.delete(email);return session(res,u,true)}
  if(route==='me')return{user:me?pub(me):null,otp:me?s.otp:false};
  if(route==='logout'){delete db.sessions[key];save();return{}}
  if(route==='password'){
    if(!me)throw bad('Log in again.',401);
    strong(b.password);
    if(!s.otp&&!check(String(b.current||''),me.pass))throw bad('Your current password is wrong.',401);
    me.pass=hashPass(b.password);
    for(const k in db.sessions)if(db.sessions[k].email===me.email)delete db.sessions[k];
    return session(res,me,false)}
  throw bad('Not found',404);
}
// fixed test account, never created in production
if(!PROD&&!db.users.some(u=>u.email==='demo@syncr.com')){db.users.push({name:'Omar Nosseir',username:'demo',email:'demo@syncr.com',pass:hashPass('Demo@1234')});save()}
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.mp4':'video/mp4'};
http.createServer((req,res)=>{
  let url=req.url.split('?')[0];
  const json=(c,d)=>{res.writeHead(c,{'Content-Type':'application/json'});res.end(JSON.stringify(d))};
  if(url==='/api/health')return json(200,{ok:true});
  if(url.startsWith('/api/')){
    if(req.method!=='POST'||!String(req.headers['content-type']).startsWith('application/json'))return json(400,{error:'Bad request'});
    let body='';
    req.on('data',d=>{body+=d;if(body.length>1e4)req.destroy()});
    req.on('end',()=>{try{json(200,api(url.slice(5),JSON.parse(body||'{}')||{},req,res))}catch(e){json(e.code||400,{error:e.code?e.message:'Bad request'})}});
    return}
  if(url==='/')url='/index.html';
  // only public files are served, so users.json and this file stay private
  if(!/^\/((index\.html|style\.css|auth\.css|script\.js|auth\.js)|(assets|videos)\/[\w-]+\.(png|jpg|mp4))$/.test(url))return json(404,{error:'Not found'});
  const file=path.join(__dirname,url);
  fs.stat(file,(err,st)=>{
    if(err)return json(404,{error:'Not found'});
    const m=/bytes=(\d+)-(\d*)/.exec(req.headers.range||''),head={'Content-Type':types[path.extname(file)],'Accept-Ranges':'bytes'};
    let start=0,end=st.size-1;
    if(m){start=+m[1];if(m[2])end=Math.min(+m[2],end);if(start>end){res.writeHead(416);return res.end()}head['Content-Range']=`bytes ${start}-${end}/${st.size}`}
    head['Content-Length']=end-start+1;res.writeHead(m?206:200,head);
    fs.createReadStream(file,{start,end}).pipe(res);
  });
}).listen(PORT,()=>console.log('http://localhost:'+PORT));
