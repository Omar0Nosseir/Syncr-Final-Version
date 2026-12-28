// Syncr auth. Uses server.js when it is running; otherwise a browser-only demo.
(()=>{
const $=id=>document.getElementById(id),SKEY='syncrSession',UKEY='syncrUsers';
const STATIC={name:'Omar Nosseir',username:'demo',email:'demo@syncr.com',password:'Demo@1234'};
let live=false,user=null,view='login',pendingEmail='',demoOtp=null,note='';
const ready=fetch('api/health').then(r=>r.json()).then(d=>live=!!d.ok).catch(()=>{});
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const set=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const hash=async s=>{if(!crypto.subtle)return btoa(unescape(encodeURIComponent(s)));const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')};
const pub=u=>({name:u.name,username:u.username,email:u.email});

async function demo(path,b){
  const users=get(UKEY,[]),s=get(SKEY,null);
  if(!users.some(u=>u.email===STATIC.email))users.push({name:STATIC.name,username:STATIC.username,email:STATIC.email,pass:await hash(STATIC.email+STATIC.password)});
  const find=id=>users.find(u=>u.email===id||u.username===id);
  const open=(u,otp)=>{set(SKEY,{email:u.email,otp});return{user:pub(u),otp}};
  const me=()=>s&&users.find(u=>u.email===s.email);
  if(path==='signup'){
    if(find(b.email)||find(b.username))throw Error('That email or username is already registered.');
    const u={name:b.name,username:b.username,email:b.email,pass:await hash(b.email+b.password)};
    users.push(u);set(UKEY,users);return open(u,false)}
  if(path==='login'){const u=find(b.login);if(!u||u.pass!==await hash(u.email+b.password))throw Error('Wrong email, username or password.');return open(u,false)}
  if(path==='forgot'){demoOtp={email:b.email,code:String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000),until:Date.now()+6e5,tries:0};return{demoCode:demoOtp.code}}
  if(path==='otp'){
    const u=find(b.email),o=demoOtp;
    if(!u||!o||o.email!==b.email||Date.now()>o.until||++o.tries>5||o.code!==b.code)throw Error('That code is wrong or expired.');
    demoOtp=null;return open(u,true)}
  if(path==='me'){const u=me();return{user:u?pub(u):null,otp:s?.otp}}
  if(path==='password'){
    const u=me();if(!u)throw Error('Log in again.');
    if(!s.otp&&u.pass!==await hash(u.email+b.current))throw Error('Your current password is wrong.');
    u.pass=await hash(u.email+b.password);set(UKEY,users);return open(u,false)}
  if(path==='logout'){set(SKEY,null);return{}}
}
async function api(path,body={}){
  await ready;
  if(!live)return demo(path,body);
  const r=await fetch('api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const d=await r.json();if(!r.ok)throw Error(d.error||'Something went wrong. Try again.');return d;
}

const field=(label,name,type,auto,extra='')=>`<label>${label}<input name="${name}" type="${type}" autocomplete="${auto}" required ${extra}></label>`;
const link=(v,t)=>`<button type="button" class="link" data-view="${v}">${t}</button>`;
const views={
  login:()=>['Welcome back','Log in to apply, save and get matched.',field('Email or username','login','text','username')+field('Password','password','password','current-password'),'Log in',link('forgot','Forgot password?')+link('signup','Create an account')],
  signup:()=>['Join Syncr','Make your talent profile.',field('Full name','name','text','name')+field('Username','username','text','username','pattern="[A-Za-z0-9_.]{3,20}" title="3–20 letters, numbers, dots or underscores"')+field('Email','email','email','email')+field('Password (8+ characters)','password','password','new-password','minlength="8"'),'Sign up',link('login','I already have an account')],
  forgot:()=>['Forgot password','Enter your email and we’ll send a one-time code.',field('Email','email','email','email'),'Send code',link('login','Back to log in')],
  otp:()=>['Enter your code','If that email has an account, a 6-digit code is on its way. It lasts 10 minutes.',field('One-time code','code','text','one-time-code','inputmode="numeric" pattern="[0-9]{6}" maxlength="6"'),'Verify and log in',link('forgot','Send a new code')]
};
function render(){
  const [title,sub,fields,cta,links]=views[view]();
  $('authBox').innerHTML=`<h1>${title}</h1><p>${sub}</p><p class="demo" id="demoNote" hidden></p><form id="authForm">${fields}<p class="err" role="alert"></p><button class="primary full">${cta}</button></form><div class="auth-links">${links}</div>`;
  if(view==='login'&&!live){$('demoNote').textContent=`Test account: ${STATIC.username} / ${STATIC.password}`;$('demoNote').hidden=false}
  if(note){$('demoNote').textContent=note;$('demoNote').hidden=false}
}
function go(v){view=v;if(v!=='otp')note='';render()}
function paintUser(){
  $('loginBtn').hidden=!!user;$('headerAvatar').hidden=!user;$('security').hidden=!user;
  if(!user)return;
  profile.name=user.name;persist();renderProfile();
  $('headerAvatar').textContent=user.name[0].toUpperCase();
  $('accountId').textContent=`@${user.username} · ${user.email}`;
}
function signedIn(d){
  user=d.user;paintUser();
  $('currentWrap').hidden=!!d.otp;$('currentPass').required=!d.otp;
  $('passHint').textContent=d.otp?'You signed in with a one-time code. Set a new password now.':'Change the password you use to log in.';
}

const nav=showPage;
window.showPage=id=>{if(id==='profile'&&!user)id='auth';if(id==='auth')go('login');nav(id)};

document.addEventListener('click',e=>{const v=e.target.dataset?.view;if(v)go(v)});
document.addEventListener('submit',async e=>{
  const f=e.target;const formId=f.getAttribute('id');
  if(formId!=='authForm'&&formId!=='passForm')return;
  e.preventDefault();
  const b=Object.fromEntries(new FormData(f)),btn=f.querySelector('.primary'),err=f.querySelector('.err');
  for(const k of ['login','email','username'])if(b[k])b[k]=b[k].trim().toLowerCase();
  err.textContent='';btn.disabled=true;
  try{
    if(formId==='passForm'){
      if(b.password!==b.confirm)throw Error('The two new passwords don’t match.');
      signedIn(await api('password',b));f.reset();showToast('Password saved')
    }else if(view==='forgot'){
      const d=await api('forgot',b);pendingEmail=b.email;
      note=d.demoCode?`Demo mode: no email is sent. Your code is ${d.demoCode}.`:'';go('otp')
    }else{
      const d=await api(view,view==='otp'?{email:pendingEmail,code:b.code}:b);
      signedIn(d);showPage('profile');showToast(d.otp?'Logged in. Set your new password below.':'Logged in')
    }
  }catch(x){err.textContent=x.message}
  btn.disabled=false;
});
$('logoutBtn').onclick=async()=>{await api('logout');user=null;paintUser();showPage('home');showToast('Logged out')};
paintUser();api('me').then(d=>{if(d.user)signedIn(d)}).catch(()=>{});
})();
