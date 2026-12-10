import {handler,columns} from './ranked.mjs';
// The same page of the ranking is shared by everyone, so it is worked out at most once every 15 s per data centre.
async function shared(kind,page,make){
  const cache=globalThis.caches?.default, key=new Request(`https://board.cache/${kind}/${page}`);
  const hit=cache&&await cache.match(key);
  if(hit)return hit.json();
  const value=await make();
  if(cache)await cache.put(key,new Response(JSON.stringify(value),{headers:{'cache-control':'max-age=15'}}));
  return value;
}
export default {async fetch(req,env){
  const db=env.DB;
  const store={
    async get(id){const row=await db.prepare('SELECT state FROM ranked_players WHERE id=?').bind(id).first();return row?JSON.parse(row.state):null;},
    async put(id,s,revision){
      const args=[JSON.stringify(s),s.rating,s.best,s.coins,s.revision,id];
      const q=revision?db.prepare('UPDATE ranked_players SET state=?,rating=?,best=?,coins=?,revision=? WHERE id=? AND revision=?').bind(...args,revision):
        db.prepare('INSERT OR IGNORE INTO ranked_players(state,rating,best,coins,revision,id) VALUES(?,?,?,?,?,?)').bind(...args);
      return (await q.run()).meta.changes===1;
    },
    async admit(ip,now){
      const bucket=Math.floor(now/3600000);
      const [,added]=await db.batch([db.prepare('DELETE FROM rank_admission WHERE bucket<?').bind(bucket),
        db.prepare('INSERT INTO rank_admission(ip,bucket,n) VALUES(?,?,1) ON CONFLICT(ip,bucket) DO UPDATE SET n=n+1 WHERE n<12').bind(ip,bucket)]);
      return added.meta.changes===1;
    },
    async banned(place,now){
      const row=await db.prepare('SELECT until FROM bans WHERE place=? AND until>?').bind(place,now).first();
      return row?row.until:0;
    },
    async ban(place,until){
      await db.prepare('INSERT INTO bans(place,until) VALUES(?,?) ON CONFLICT(place) DO UPDATE SET until=MAX(until,excluded.until)').bind(place,until).run();
    },
    async getSave(id){return db.prepare('SELECT doc,device,version,at FROM saves WHERE id=?').bind(id).first();},
    async putSave(id,doc,device,base,at){
      const q=base?db.prepare('UPDATE saves SET doc=?,device=?,version=version+1,at=? WHERE id=? AND version=?').bind(doc,device,at,id,base):
        db.prepare('INSERT OR IGNORE INTO saves(doc,device,version,at,id) VALUES(?,?,1,?,?)').bind(doc,device,at,id);
      return (await q.run()).meta.changes===1;
    },
    async referrals(code){
      return (await db.prepare('SELECT at FROM referrals WHERE inviter=?').bind(code).all()).results.map(r=>r.at);
    },
    async refer(invitee,inviter,at){
      await db.prepare('INSERT OR IGNORE INTO referrals(invitee,inviter,at) VALUES(?,?,?)').bind(invitee,inviter,at).run();
    },
    // At most three notes an hour from one place
    async feedback(f){
      const n=(await db.prepare('SELECT COUNT(*) n FROM feedback WHERE place=? AND at>?').bind(f.place,f.at-3600000).first()).n;
      if(n>=3)return false;
      await db.prepare('INSERT INTO feedback(at,name,version,text,place) VALUES(?,?,?,?,?)').bind(f.at,f.name,f.version,f.text,f.place).run();
      return true;
    },
    // Every player in one list, read straight from both tables (nothing is copied or changed): 'l' entries from the
    // original ranking, 'r' entries counted by the server.
    async board(kind,id,page=1){
      const size=100,offset=(page-1)*size;
      const col=columns[kind];
      const all=`WITH everyone AS (
        SELECT 'l:'||id AS key,name,country,rating,best,coins,0 AS seen,
               (SELECT snapshot FROM stack_snapshots WHERE player_id=players.id) AS doc FROM players
        UNION ALL
        SELECT 'r:'||id,json_extract(state,'$.name'),json_extract(state,'$.country'),rating,best,coins,json_extract(state,'$.at'),state
          FROM ranked_players WHERE COALESCE(json_extract(state,'$.banned'),0)<CAST(strftime('%s','now') AS INTEGER)*1000)`;
      const mine=id?'r:'+id:'';
      const row=(r,rank)=>{
        let snapshot=r.doc?JSON.parse(r.doc):null;
        if(snapshot&&r.key[0]==='r')snapshot={stack:Math.floor(snapshot.stack),coins:Math.floor(snapshot.balance),earnedRun:Math.floor(snapshot.earnedRun),
          ingots:snapshot.ingots,owned:snapshot.owned,batches:snapshot.batches,collection:snapshot.collection};
        return {rank,me:false,online:Date.now()-r.seen<90000,name:r.name,country:r.country||'',value:Math.floor(r[col]),highest:Math.floor(r.best),snapshot};
      };
      return shared(kind,page,async()=>{
      const rows=(await db.prepare(`${all} SELECT * FROM everyone ORDER BY ${col} DESC,key LIMIT ${size} OFFSET ?`).bind(offset).all()).results;
      const total=(await db.prepare(`${all} SELECT COUNT(*) n FROM everyone`).first()).n;
      // online: server-counted players heard from in the last 90 seconds (the same rule as the green dot)
      const online=(await db.prepare(`SELECT COUNT(*) n FROM ranked_players WHERE json_extract(state,'$.at')>?`).bind(Date.now()-90000).first()).n;
      return {keys:rows.map(r=>r.key),top:rows.map((r,i)=>row(r,offset+i+1)),total,online,page,pages:Math.max(1,Math.ceil(total/size))};
      }).then(async({keys,...board})=>{
        // per caller: mark their own row, and find their rank if they are not on this page
        const at=keys.indexOf(mine);
        board.top=board.top.map((r,i)=>i===at?{...r,me:true}:r);
        let you=at>=0?board.top[at]:null;
        if(mine&&!you&&await db.prepare('SELECT 1 FROM ranked_players WHERE id=?').bind(id).first()){
          const r=await db.prepare(`${all} SELECT * FROM everyone WHERE key=?`).bind(mine).first();
          if(r){const ahead=await db.prepare(`${all} SELECT COUNT(*) n FROM everyone WHERE ${col}>? OR (${col}=? AND key<?)`).bind(r[col],r[col],mine).first();you={...row(r,ahead.n+1),me:true};}
        }
        return {...board,you};
      });
    }
  };
  return handler(req,store,env.ORIGIN||'*',req.headers.get('CF-Connecting-IP')||'unknown',/^[A-Z]{2}$/.test(req.cf?.country)?req.cf.country:'',env.BAN_SALT||'');
}};
