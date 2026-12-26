(()=>{
const el=id=>document.getElementById(id),cfg=window.BLOOMORA||{};
const db=cfg.url?supabase.createClient(cfg.url,cfg.key):null;
const realFetch=window.fetch.bind(window);
const read=()=>JSON.parse(localStorage.getItem('bloomoraProgress')||'{"tests":[],"days":{}}');
const write=p=>localStorage.setItem('bloomoraProgress',JSON.stringify(p));
const history=[];
async function ai(body){
  if(!db)throw new Error('Add your Supabase details in config.js.');
  const {data,error}=await db.functions.invoke('ai',{body});
  if(error){const d=await error.context?.json?.().catch(()=>null);throw new Error(d?.error||error.message);}
  return data.text;
}
const b64=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok({type:f.type,data:r.result.split(',')[1]});r.onerror=no;r.readAsDataURL(f);});
// Send the site's existing /api calls to the secure server function
window.fetch=async(url,opt)=>{
  if(typeof url!=='string'||!url.startsWith('/api/'))return realFetch(url,opt);
  const mode=url.slice(5);
  if(mode==='generate-image')return Response.json({message:'Image creation is not available yet.'});
  let input,files=[];
  if(opt.body instanceof FormData){
    input={message:opt.body.get('message')};
    const list=opt.body.getAll('attachments');
    if(list.length>3||list.some(f=>f.size>3e6||!/^(image\/(png|jpeg|webp|gif)|application\/pdf)$/.test(f.type))){alert('Attach up to 3 images or PDFs, 3 MB each.');return Response.json({answer:'Those files were not sent.'});}
    files=await Promise.all(list.map(b64));
  }else input=JSON.parse(opt.body);
  const text=await ai({mode,input,files,history:history.slice(-8),profile:localStorage.getItem('bloomoraProfile')});
  if(mode==='chat')history.push({role:'user',content:input.message||'(attachment)'},{role:'assistant',content:text});
  return Response.json({answer:text,lecture:text,notes:text});
};
el('makeQuiz').onclick=async()=>{
  const topic=el('quizTopic').value.trim(),area=el('quizArea');if(!topic)return;
  area.textContent='Writing your test…';
  try{
    const t=await ai({mode:'quiz',input:{topic},profile:localStorage.getItem('bloomoraProfile')});
    const qs=JSON.parse(t.slice(t.indexOf('['),t.lastIndexOf(']')+1));
    let done=0,score=0;area.textContent='';
    qs.forEach((q,i)=>{
      const box=document.createElement('div'),why=document.createElement('p');box.className='note';
      const h=document.createElement('strong');h.textContent=(i+1)+'. '+q.question;box.append(h);
      q.options.forEach((o,j)=>{const b=document.createElement('button');b.className='secondary full';b.style.marginTop='6px';b.textContent=o;
        b.onclick=()=>{box.querySelectorAll('button').forEach(x=>x.disabled=true);done++;const ok=j===q.answer;if(ok)score++;
          why.textContent=(ok?'Correct. ':'Not quite. Answer: '+q.options[q.answer]+'. ')+q.explanation;
          if(done===qs.length){const p=read();p.tests.unshift({date:new Date().toLocaleDateString(),topic,score,total:done});p.tests=p.tests.slice(0,50);write(p);why.textContent+=' Your score: '+score+'/'+done;}};
        box.append(b);});
      box.append(why);area.append(box);
    });
  }catch(e){area.textContent='Could not create the test. '+e.message;}
};
function show(){
  const p=read(),today=new Date().toLocaleDateString();
  el('progressView').innerText=['Focus time today: '+(p.days[today]||0)+' min','Tests completed: '+p.tests.length,'',...p.tests.slice(0,10).map(t=>t.date+'  '+t.topic+': '+t.score+'/'+t.total)].join('\n');
}
document.querySelector('[data-page="progress"]').addEventListener('click',show);
let last=Date.now();
el('startTimer').addEventListener('click',()=>{last=Date.now();let prev=el('timerDisplay').textContent;
  clearInterval(window.tracker);window.tracker=setInterval(()=>{const now=el('timerDisplay').textContent;if(now===prev){clearInterval(window.tracker);return;}prev=now;
    const p=read(),d=new Date().toLocaleDateString();p.days[d]=(p.days[d]||0)+1;write(p);},60000);});
const notify=window.Capacitor?.Plugins?.LocalNotifications;
async function reminder(on){
  const msg=el('remindMsg');
  if(!notify){msg.textContent='Reminders work in the Android and iPhone app.';return;}
  await notify.cancel({notifications:[{id:1}]});
  if(!on){msg.textContent='Reminder turned off.';return;}
  if((await notify.requestPermissions()).display!=='granted'){msg.textContent='Allow notifications in your phone settings.';return;}
  const [hour,minute]=el('remindAt').value.split(':').map(Number);
  await notify.schedule({notifications:[{id:1,title:'Time to study',body:'Your Bloomora session is waiting.',schedule:{on:{hour,minute},repeats:true}}]});
  msg.textContent='Daily reminder set.';
}
el('setReminder').onclick=()=>reminder(true);el('stopReminder').onclick=()=>reminder(false);
if(!db)return;
// Cloud sync: the newer copy (device or cloud) wins
const STAMP='sync_stamp';let user,saved;
const snap=()=>JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith('bloomora')).sort().map(k=>[k,localStorage.getItem(k)])));
async function push(){
  if(!user)return true;const now=snap();if(now===saved)return true;
  const stamp=Date.now();
  const {error}=await db.from('user_data').upsert({user_id:user.id,data:JSON.parse(now),stamp});
  if(!error){saved=now;localStorage.setItem(STAMP,stamp);}return !error;
}
function wipe(){Object.keys(localStorage).filter(k=>k.startsWith('bloomora')||k===STAMP).forEach(k=>localStorage.removeItem(k));}
async function start(u){
  const {data,error}=await db.from('user_data').select().eq('user_id',u.id).maybeSingle();
  if(error)return; // offline: keep local data, sync on next launch
  user=u;
  if(data&&data.stamp>Number(localStorage.getItem(STAMP)||0)){wipe();Object.entries(data.data).forEach(([k,v])=>localStorage.setItem(k,v));localStorage.setItem(STAMP,data.stamp);location.reload();return;}
  await push();setInterval(push,5000);
}
db.auth.getSession().then(({data})=>data.session?start(data.session.user):el('login').classList.remove('hidden'));
el('loginForm').onsubmit=async e=>{
  e.preventDefault();const c={email:el('email').value,password:el('password').value};
  const up=e.submitter?.value==='up';
  const {data,error}=up?await db.auth.signUp(c):await db.auth.signInWithPassword(c);
  if(error||!data.session){el('loginMsg').textContent=error?.message||'Check your email to confirm, then sign in.';return;}
  el('login').classList.add('hidden');start(data.user);
};
async function leave(){user=null;await db.auth.signOut();wipe();location.reload();}
el('signOut').onclick=async()=>{if(await push())leave();else alert('Connect to the internet first so your work is saved.');};
el('deleteAccount').onclick=async()=>{if(!confirm('Permanently delete your account and data?'))return;try{await ai({mode:'delete'});leave();}catch(e){alert(e.message);}};
})();
