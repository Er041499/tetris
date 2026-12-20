const APPS_URL = 'https://script.google.com/macros/s/AKfycbzppH9GrMwhwVgBG_ERQmmR79-mQADVjsRW0pwkoB-kaiP-qnWIWJUCbm1vM-OY2WnKZA/exec';
const ENDPOINT = 'https://tetris-rho-lovat.vercel.app/api/webhook';
const GAME = 'https://er041499.github.io/tetris/Tetris-Skins-FX/';
const VERSION = 'neon-scores-3';

function menu() {
  // Inline Web Apps receive Telegram initData. A callback_query does not.
  return {inline_keyboard: [
    [{text:'▶️ Играть',web_app:{url:GAME}}],
    [{text:'🏆 Лидерборд',web_app:{url:ENDPOINT+'?view=top'}},
     {text:'📊 Мой результат',web_app:{url:ENDPOINT+'?view=me'}}]
  ]};
}

function page(view) {
  return `<!doctype html>
<html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="referrer" content="no-referrer"><title>Neon Tetris · Рейтинг</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#090b19;color:#f3f6ff;font:16px system-ui,sans-serif}
main{max-width:560px;margin:auto;padding:24px 16px 40px;padding-bottom:calc(40px + env(safe-area-inset-bottom))}
header,nav,li{display:flex;align-items:center;justify-content:space-between;gap:10px}
header{font-size:13px;font-weight:850;letter-spacing:2px;color:#74f3dd}
button{border:0;color:inherit;background:#1c223c;padding:12px;border-radius:12px;font:600 14px system-ui;cursor:pointer}
button:disabled{opacity:.55}nav{margin:20px 0}nav button{flex:1;min-height:48px;padding:8px 4px}
[aria-pressed=true]{background:#83f4da;color:#071e23}
#status{color:#b7c1dc;line-height:1.5}ol{padding:0;margin:0;list-style:none}
li{border-bottom:1px solid #292d45;min-height:52px;padding:10px 6px;font-variant-numeric:tabular-nums}
li span{width:34px;color:#aab5d0;font-weight:600}li:nth-child(-n+3) span{color:#ffdc87}
li b{flex:1;min-width:0;overflow-wrap:anywhere;font-weight:500}strong{color:#93f5e0}
section{border:1px solid #3b4566;background:#141a32;padding:22px;border-radius:18px;overflow-wrap:anywhere}
section strong{font-size:36px;display:block;margin:4px 0 20px}section strong:last-child{margin-bottom:0}
</style>
<script src="https://telegram.org/js/telegram-web-app.js"></script>
</head><body><main>
<header>NEON TETRIS<button id="refresh">Обновить</button></header>
<nav><button id="top">Лидерборд</button><button id="me">Мой результат</button></nav>
<p role="status" id="status">Загружаю результаты…</p>
<section hidden id="personal"></section><ol id="list"></ol>
</main><script>
const byId = id => document.getElementById(id);
const tg = window.Telegram && window.Telegram.WebApp;
function signedData() {
  if(tg && tg.initData)return tg.initData;
  try {return new URLSearchParams(location.hash.slice(1)).get('tgWebAppData') || '';} catch(_){return '';}
}
let auth=signedData();
let selected = '${view}', data = null, loading = false, failed = false;
try { if(tg){tg.ready();tg.expand();} } catch(e){}
function add(parent,tag,text) {
  const el = document.createElement(tag);
  el.textContent = text;
  parent.append(el);
  return el;
}
function render() {
  const box=byId('personal'), list=byId('list'), status=byId('status');
  list.replaceChildren(); box.replaceChildren(); box.hidden=true;
  for(const id of ['top','me']) byId(id).setAttribute('aria-pressed',String(selected===id));
  byId('refresh').disabled=loading;
  status.textContent=failed?'Не удалось загрузить результаты. Нажми «Обновить».':loading?'Загружаю результаты…':'';
  if(selected==='me' && !auth && !loading){
    status.textContent='Открой «Мой результат» в личном чате с ботом через /start.';
    return;
  }
  if(!data)return;
  if(selected==='me'){
    if(!data.me){
      if (!failed && !loading) {
        const why={
          missing:'Telegram не передал профиль. Открой меню бота в личном чате через /start.',
          auth:'Сервер не подтвердил профиль Telegram. Закрой окно и открой его заново. Если ошибка повторяется, проверь BOT_TOKEN в Apps Script.',
          no_score:'Профиль подтверждён. В таблице ещё нет результата этого аккаунта. Заверши партию с очками и дождись сохранения.',
          legacy:'Старая версия сервера не вернула личный результат. Проверь публикацию neon-profile-5 в Apps Script.'
        };
        status.textContent=why[data.profile] || 'Не удалось получить профиль. Нажми «Обновить».';
      }
      return;
    }
    box.hidden=false;
    add(box,'div','Место в рейтинге');add(box,'strong','#'+data.me.rank+(data.me.total?' из '+data.me.total:''));
    add(box,'div','Личный рекорд');add(box,'strong',String(data.me.best));
    for (const [key,label] of [['lines','Линий в рекордной партии'],['level','Уровень в рекордной партии'],['games','Завершено партий']]) {
      if(Number.isFinite(data.me[key])){add(box,'div',label);add(box,'strong',String(data.me[key]));}
    }
    return;
  }
  if(!data.top.length && !loading && !failed)status.textContent='Пока нет результатов.';
  data.top.forEach((p,i)=>{
    const li=add(list,'li','');
    add(li,'span','#'+(i+1));add(li,'b',p.name || 'Игрок');add(li,'strong',String(p.score));
  });
}
async function load(){
  if(loading)return;
  auth=signedData(); loading=true; failed=false; data=null; render();
  const ctrl=new AbortController(), timer=setTimeout(()=>ctrl.abort(),22000);
  try{
    const result=await fetch('/api/webhook?scores=1',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({initData:auth}),cache:'no-store',signal:ctrl.signal});
    const payload=await result.json();
    if(!result.ok || !payload.ok || !Array.isArray(payload.top))throw Error();
    data=payload;
  }catch(e){failed=true;}
  finally{clearTimeout(timer);loading=false;render();}
}
for(const id of ['top','me']) byId(id).onclick=()=>{selected=id;render();};
byId('refresh').onclick=load;
load();
</script></body></html>`;
}

// Read only the game API. Never accept a user ID, score, destination or action from the caller.
async function scores(req,res) {
  const raw = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  const initData = raw?.initData || '';
  if(typeof initData !== 'string' || initData.length>16384)return res.status(400).json({ok:false});
  const result = await fetch(APPS_URL, {method:'POST',headers:{'Content-Type':'text/plain'},
    body:JSON.stringify({action:'top',initData}),redirect:'follow',signal:AbortSignal.timeout(17500)});
  if(!result.ok)throw Error();
  const data = await result.json();
  if(!data.ok || !Array.isArray(data.top)) throw Error();
  const me = initData && data.me ? {rank:data.me.rank,best:data.me.best,
    lines:data.me.lines,level:data.me.level,games:data.me.games,total:data.me.total} : null;
  const profile = me ? 'found' : !initData ? 'missing' : data.profile || 'legacy';
  return res.status(200).json({ok:true,me,profile,top:data.top.map(p=>({name:p.name,score:p.score}))});
}

async function acknowledge(id) {
  const token=process.env.BOT_TOKEN?.trim();
  if(!token || !id)return;
  try {
    await fetch('https://api.telegram.org/bot'+token+'/answerCallbackQuery',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({callback_query_id:id}),signal:AbortSignal.timeout(1600)
    });
  }catch(_){console.warn('Legacy callback acknowledgement failed');}
}

module.exports = async (req,res) => {
  res.setHeader('Cache-Control','private, no-store');
  const query = new URL(req.url || '/',ENDPOINT).searchParams;
  const view = query.get('view');
  if(req.method==='GET'){
    if(view==='top' || view==='me'){
      res.setHeader('Content-Type','text/html; charset=utf-8');
      return res.status(200).send(page(view==='top'?'top':'me'));
    }
    return res.status(200).send(VERSION);
  }
  if(req.method!=='POST')return res.status(405).end();
  try {
    if(query.get('scores')==='1') return await scores(req,res);
    const u=typeof req.body==='string'?JSON.parse(req.body):req.body;
    if(!Number.isSafeInteger(u?.update_id))return res.status(400).send('Invalid update');
    const cq=u.callback_query;
    const m=cq?cq.message:u.message;
    if(!Number.isSafeInteger(m?.chat?.id)) return res.status(200).send('ok');
    const cmd=cq?cq.data:(m.text||'').split(/[\s@]/)[0].replace(/^\//,'').toLowerCase();
    if(m.chat.type!=='private'){
      if(cq)return res.status(200).json({method:'answerCallbackQuery',callback_query_id:cq.id,
        text:'Открой /start в личном чате с ботом.',show_alert:true});
      if(!/^\/(start|top|me|menu|help)(@|\s|$)/i.test(m.text||''))return res.status(200).send('ok');
      return res.status(200).json({method:'sendMessage',chat_id:m.chat.id,
        text:'Открой игру в личном чате: https://t.me/krutoi6677bot?start=game'});
    }
    // Already-sent callback buttons cannot be changed by updating the keyboard factory.
    if(cq) await acknowledge(cq.id);
    const text=cmd==='top'?'🏆 Открой «Лидерборд» ниже, чтобы увидеть рейтинг.':
      cmd==='me'?'📊 Нажми «Мой результат» ниже, чтобы узнать место и рекорд.':
      '🎮 NEON TETRIS\nВыбери действие:';
    return res.status(200).json({method:'sendMessage',chat_id:m.chat.id,text,reply_markup:menu()});
  }catch(_){
    console.warn('Read or request failed');
    return res.status(502).json({ok:false});
  }
};
