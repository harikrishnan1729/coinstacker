import catalog, {coinHeights} from './economy.mjs';
const tools = new Map(catalog.map(t => [t.id,t]));
export const columns = {rating:'rating', stack:'best', coins:'coins'};
export const MIN_WRITE_MS = 25000;
// Taken out of the game: buying or casting them is accepted (so an old open page keeps syncing) but does nothing.
// Fair play. A person cannot keep up more than about 15 clicks a second, and the game itself topples a stack
// clicked faster than 7 a second, so a batch claiming more over its whole span came from a script.
export const BOT_CLICKS_PER_SECOND = 15;
export const STRIKES_TO_BAN = 3, STRIKE_FORGIVE_MS = 3600000, BAN_MS = 7*86400000;
// coins in a 100 km stack, the same formula as js/scale.js with the real barn (123 storeys)
export const SPACE_COINS = Math.ceil(1e8 / (3500 / (820 * (1 + 123 * 276 / 1740))));
// the barn roof: 820 coins in the painting plus its 123 extra storeys (js/stack.js)
export const ROOF_COINS = Math.ceil(820 * (1 + 123 * 276 / 1740));
// Invites: every friend who gets their stack above the roof gives whoever invited them a day of double earnings
export const SAVE_LIMIT = 200000;
export const BOOST_MS = 86400000;
// helpers and tools keep earning while the player is away, for up to this long (matches js/main.js)
export const AWAY_CAP = 8 * 3600;
export const boostUntil = times => [...times].sort((a,b) => a-b).reduce((until,at) => Math.max(until,at) + BOOST_MS, 0);
export const REMOVED = new Set(['wager','gravity','blackhole','storm','cast:blackhole']);
// must match roundPrice in js/data.js
export const roundPrice = p => p < 1000 ? Math.max(50, Math.round(p/50)*50) : Math.round(p/100)*100;
// must match upgradeMult in js/data.js
export const upgradeMult = level => 2**Math.min(level,4) * 1.12**Math.max(0,level-4);
export const fresh = now => ({coins:0,best:0,rating:0,seconds:0,at:now,revision:0,last:'',budget:0,face:0,collection:{},batches:[],stack:0,balance:0,earnedRun:0,ingots:0,owned:{}});
export function advance(old, input, now, boosted=0){
  if (!input || !Number.isSafeInteger(input.revision) || typeof input.batch !== 'string' || !/^[a-f0-9-]{36}$/.test(input.batch || '') ||
      !Array.isArray(input.actions) || input.actions.length > 128 || typeof input.name !== 'string') return {code:400};
  const name = input.name.replace(/[<>&"\x00-\x1f]/g,'').trim().slice(0,16);
  if (!name) return {code:400};
  if (old.last === input.batch) return {code:200,revision:old.revision};
  if (input.revision !== old.revision) return {code:409,revision:old.revision};
  if (old.revision && now-old.at < MIN_WRITE_MS) return {code:429};   // each accepted batch is a database write
  const s=structuredClone(old), dt=Math.min(AWAY_CAP,Math.max(0,(now-old.at)/1000));
  const count=id=>s.owned[id]||0;
  // seconds earn double for as much of them as fell inside an invite boost; clicks double while it runs
  const boostPart=dt?Math.max(0,Math.min(now,boosted)-(now-dt*1000))/(dt*1000):0;
  let boost=1+boostPart;
  const bonus=()=> (1+.1*s.ingots)*(1+.06*Math.log2(1+s.stack/10))*boost;
  function earn(n){const gain=Math.min(n,Math.max(0,1e21-s.coins));s.coins+=gain;s.balance+=gain;s.stack+=gain;s.earnedRun+=gain;s.best=Math.max(s.best,s.stack);}
  const cps=catalog.reduce((sum,t)=>sum+(t.cps||0)*count(t.id)*upgradeMult(count(t.id+'_up'))*(t.id==='apprentice'?1.5**count('helperup')*(count('mighty')?2:1)*(count('spacesuit')?1.5:1):1),0);
  earn(dt*cps*1.5**count('fairy')*bonus());
  s.seconds+=dt;
  boost=boosted>now?2:1;
  s.budget=Math.min(240,s.budget+dt*4+(old.revision?0:1));
  const claimed=input.actions.reduce((n,a)=>n+(Number.isInteger(a)&&a>0?a:0),0);
  for(const action of input.actions){
    if(REMOVED.has(action))continue;
    if(Number.isInteger(action) && action>0 && action<=240){
      const accepted=Math.min(action,Math.floor(s.budget));s.budget-=accepted;
      for(let i=0;i<accepted;i++){
        const first=Math.floor(s.stack);
        if(Math.random()<.07 || !Object.keys(s.collection).length){
          const eligible=coinHeights.map((height,id)=>({height,id})).filter(c=>c.height!==null && c.height<=s.stack && c.id!==s.face);
          const rare=eligible.filter(c=>c.height>0);
          const pool=rare.length && Math.random()<Math.min(.3,.03*(1+.1*count('fairy'))) ? rare : eligible.filter(c=>c.height===0);
          s.face=pool[Math.floor(Math.random()*pool.length)].id;
        }
        earn(1.25**count('gloves')*bonus());
        s.collection[s.face]=(s.collection[s.face]||0)+1;
        const end=Math.floor(s.stack), last=s.batches.at(-1);
        if(end>first){
          if(last?.type===s.face && last.end===first) last.end=end;
          else s.batches.push({first,end,type:s.face});
          if(s.batches.length>24)s.batches.shift();
        }
      }
    } else if(action==='cast:featherfall' && count('featherfall') && now-(s.featherAt||0)>=1700000){
      s.featherAt=now;s.stack=s.balance=s.earnedRun=0;s.face=0;s.batches=[];
    } else if(action==='topple'||action==='melt'||action==='cast:featherfall'){
      if(action==='melt'){const g=Math.floor(Math.cbrt(s.earnedRun/1e8));if(!g)continue;s.ingots+=g;}
      // a topple remembers what you had, to sell it back at 95% off; melting down starts clean
      if(action!=='melt'){s.rebuild={...s.rebuild};for(const [id,n] of Object.entries(s.owned))s.rebuild[id]=Math.max(n,s.rebuild[id]||0);}
      else s.rebuild={};
      s.stack=s.balance=s.earnedRun=0;s.owned={};s.face=0;s.batches=[];
    } else if(action==='cast:phoenix'){
      if(count('phoenix')&&now-(s.phoenixAt||0)>=600000){s.phoenixAt=now;s.stack=Math.floor(s.stack/2);s.batches=[];}
    } else if(action==='cast:blackhole'){
      if(count('blackhole')&&now-(s.holeAt||0)>=300000){s.holeAt=now;
        const gain=Math.min(cps*1.5**count('fairy')*bonus()*300,Math.max(0,1e21-s.coins));s.coins+=gain;s.balance+=gain;s.earnedRun+=gain;s.stack=0;s.batches=[];}
    } else if(tools.has(action)){
      const t=tools.get(action), n=count(action);
      if(n>=t.max || (!n && t.needs && count(t.needs[0])<t.needs[1]) || (n>0 && t.pace && count(t.pace[0])<Math.ceil(((n+1)/t.max-t.pace[1])*tools.get(t.pace[0]).max-1e-9)) || (action==='spacesuit'&&s.stack<SPACE_COINS) || (action!=='apprentice'&&!count('apprentice')) || (t.inline && count(t.inline)<(t.reqs?.[n]||1))) continue;
      const full=t.prices?.[n]??roundPrice(t.base*(t.growth||1)**n);
      const price=n<(s.rebuild?.[action]||0)?Math.ceil(full/20):full;
      if(s.balance>=price){s.balance-=price;s.owned[action]=n+1;}
    } else return {code:400};
  }
  // one clean hour forgives a strike; a batch of impossible clicking adds one
  if(s.strikes&&now-(s.strikeAt||0)>=STRIKE_FORGIVE_MS){s.strikes--;s.strikeAt=now;}
  const span=Math.max(5,(now-old.at)/1000);
  const flagged=old.revision>0&&claimed>40&&claimed/span>BOT_CLICKS_PER_SECOND;
  if(flagged){s.strikes=(s.strikes||0)+1;s.strikeAt=now;}
  s.name=name;s.at=now;s.revision++;s.last=input.batch;
  s.rating=Math.max(old.rating,Math.round(100*Math.log10(1+s.coins)+80*Math.log10(1+s.coins/(s.seconds/60+10))+25*Math.log10(1+s.best)));
  return {code:200,revision:s.revision,state:s,flagged};
}
export function publicRow(s,kind,rank,me){
  return {rank,me,online:Date.now()-s.at<90000,name:s.name,country:s.country||'',value:Math.floor(s[columns[kind]||'rating']),highest:Math.floor(s.best),
    snapshot:{stack:Math.floor(s.stack),coins:Math.floor(s.balance),earnedRun:Math.floor(s.earnedRun),ingots:s.ingots,owned:s.owned,batches:s.batches,collection:s.collection}};
}
export async function handler(req,store,origin,address,country='',salt=''){
  const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS','cache-control':'no-store'};
  const send=(code,data)=>Response.json(data,{status:code,headers});
  const url=new URL(req.url);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  const token=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.get('authorization')||'')?.[1];
  const key=token?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),n=>n.toString(16).padStart(2,'0')).join(''):'';
  if(req.method==='GET' && url.pathname==='/leaderboard'){
    const requested=url.searchParams.get('kind'),kind=Object.hasOwn(columns,requested)?requested:'rating';
    const page=Math.min(1000,Math.max(1,Math.floor(Number(url.searchParams.get('page')))||1));
    return send(200,await store.board(kind,key,page));
  }
  if(req.method==='POST'&&url.pathname==='/feedback'){
    if(!req.headers.get('content-type')?.startsWith('application/json'))return send(415,{});
    let body;try{const raw=await req.text();if(raw.length>2048)return send(413,{});body=JSON.parse(raw);}catch{return send(400,{});}
    const text=String(body?.text??'').replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,500);
    if(!text)return send(400,{error:'Empty'});
    const now=Date.now();
    const place=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode((salt||'coinstacker')+'|'+address))),n=>n.toString(16).padStart(2,'0')).join('');
    if(!await store.feedback?.({at:now,name:String(body.name??'').replace(/[<>&"]/g,'').slice(0,16),version:String(body.version??'').slice(0,20),text,place}))return send(429,{});
    return send(200,{ok:true});
  }
  // Saved games, so one account can carry on in another browser. Only the holder of the account key can read or write.
  if(url.pathname==='/save'&&(req.method==='GET'||req.method==='POST')){
    if(!key)return send(401,{error:'Device credential required'});
    if(req.method==='GET'){const saved=await store.getSave(key);return send(200,saved?{version:saved.version,device:saved.device,doc:JSON.parse(saved.doc)}:{version:0});}
    if(!req.headers.get('content-type')?.startsWith('application/json'))return send(415,{});
    let body;try{const raw=await req.text();if(raw.length>SAVE_LIMIT)return send(413,{});body=JSON.parse(raw);}catch{return send(400,{});}
    if(!Number.isSafeInteger(body?.base)||typeof body.device!=='string'||!body.doc?.state||typeof body.doc.state!=='object')return send(400,{});
    const saved=await store.getSave(key),now=Date.now();
    if((saved?.version||0)!==body.base)return send(409,{version:saved?.version||0});   // someone else played since: load theirs
    if(saved&&now-saved.at<5000)return send(429,{});
    if(!saved&&!await store.admit('save|'+address,now))return send(429,{});
    if(!await store.putSave(key,JSON.stringify(body.doc),body.device.slice(0,40),body.base,now))return send(409,{version:(await store.getSave(key))?.version||0});
    return send(200,{version:body.base+1});
  }
  if(req.method!=='POST'||url.pathname!=='/rank/actions')return send(404,{error:'Unknown endpoint'});
  if(!key)return send(401,{error:'Device credential required'});
  if(!req.headers.get('content-type')?.startsWith('application/json'))return send(415,{});
  let size=0,raw='';const reader=req.body?.getReader(),decoder=new TextDecoder();
  if(!reader)return send(400,{});
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>8192){await reader.cancel();return send(413,{});}raw+=decoder.decode(value,{stream:true});}
  let input;try{input=JSON.parse(raw+decoder.decode());}catch{return send(400,{});}
  const now=Date.now();
  // bans are kept against a salted hash of the address, never the address itself
  const place=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode((salt||'coinstacker')+'|'+address))),n=>n.toString(16).padStart(2,'0')).join('');
  const blocked=await store.banned?.(place,now);
  if(blocked)return send(403,{banned:true,until:blocked});
  const existing=await store.get(key);
  if(existing?.banned>now)return send(403,{banned:true,until:existing.banned});
  const code=key.slice(0,16);   // what an invite link carries
  const until=boostUntil(await store.referrals?.(code)||[]);
  const result=advance(existing||fresh(now),input,now,until);
  if(result.state){
    if(!existing && !await store.admit(address,now))return send(429,{});
    result.state.country=country||existing?.country||'';
    // an invite only counts for a brand new stacker, and never for your own link
    if(!existing&&/^[a-f0-9]{16}$/.test(input.ref||'')&&input.ref!==code)result.state.ref=input.ref;
    let warning=null;
    if(result.flagged&&result.state.strikes>=STRIKES_TO_BAN){
      result.state.banned=now+BAN_MS;
      await store.ban?.(place,result.state.banned);
    } else if(result.flagged) warning='Automated clicking detected. Play fair, or ranking is suspended for 7 days.';
    if(!await store.put(key,result.state,existing?.revision||0))return send(409,{revision:(await store.get(key))?.revision||0});
    if(result.state.banned)return send(403,{banned:true,until:result.state.banned});
    if(result.state.ref&&result.state.best>=ROOF_COINS)await store.refer?.(key,result.state.ref,now);   // counted once per friend
    return send(result.code,{revision:result.revision,boostLeft:Math.max(0,until-now),...(warning&&{warning})});
  }
  return send(result.code,{revision:result.revision});
}
