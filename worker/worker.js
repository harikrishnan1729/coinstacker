import {handler,columns,publicRow} from './ranked.mjs';
import {handle as season2} from './season2.mjs';
import {d1Store} from './store-d1.mjs';
export default {async fetch(req,env){
  const db=env.DB;
  const ip=req.headers.get('CF-Connecting-IP')||'unknown';
  const country=/^[A-Z]{2}$/.test(req.cf?.country)?req.cf.country:'';
  // Season 2: sign-in and server-replayed sessions (see season2.mjs)
  const verified=await season2(req,{store:d1Store(db),env,ip,country});
  if(verified)return verified;
  // Season 1 has ended: its board stays readable, but it takes no more scores.
  const url=new URL(req.url);
  if(req.method==='POST'&&url.pathname==='/rank/actions')
    return Response.json({error:'Season 1 has ended. Sign in to play Season 2'},{status:410,headers:{'access-control-allow-origin':env.ORIGIN||'*','cache-control':'no-store'}});
  const store={
    async get(id){const row=await db.prepare('SELECT state FROM ranked_players WHERE id=?').bind(id).first();return row?JSON.parse(row.state):null;},
    async put(){return false;},
    async admit(){return false;},
    async board(kind,id){
      const col=columns[kind];
      const rows=(await db.prepare('SELECT id,state FROM ranked_players ORDER BY '+col+' DESC,id LIMIT 100').all()).results;
      const top=rows.map((r,i)=>({...publicRow(JSON.parse(r.state),kind,i+1,r.id===id),online:false}));
      let you=top.find(r=>r.me)||null;
      if(id&&!you){const s=await this.get(id);if(s){const ahead=await db.prepare('SELECT COUNT(*) n FROM ranked_players WHERE '+col+'>? OR ('+col+'=? AND id<?)').bind(s[col],s[col],id).first();you={...publicRow(s,kind,ahead.n+1,true),online:false};}}
      return {season:1,top,you,total:(await db.prepare('SELECT COUNT(*) n FROM ranked_players').first()).n};
    }
  };
  // The standings from before the verified seasons: read-only, straight from the original table. Scores were reported by
  // each player's browser, so they are shown apart and labelled as unverified.
  if(req.method==='GET'&&url.pathname==='/leaderboard'&&url.searchParams.get('scope')==='legacy'){
    const col={rating:'rating',stack:'best',coins:'coins'}[url.searchParams.get('kind')]||'rating';
    const rows=(await db.prepare(`SELECT name,country,best AS highest,${col} AS value,(SELECT snapshot FROM stack_snapshots WHERE player_id=players.id) AS snapshot FROM players ORDER BY ${col} DESC,name LIMIT 100`).all()).results;
    const total=(await db.prepare('SELECT COUNT(*) n FROM players').first()).n;
    return Response.json({legacy:true,total,you:null,top:rows.map((r,i)=>({rank:i+1,me:false,name:r.name,country:r.country||'',value:r.value,highest:r.highest,snapshot:r.snapshot?JSON.parse(r.snapshot):null}))},
      {headers:{'access-control-allow-origin':env.ORIGIN||'*','cache-control':'no-store'}});
  }
  return handler(req,store,env.ORIGIN||'*',ip,country);
}};
