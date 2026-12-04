import {handler,columns} from './ranked.mjs';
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
          FROM ranked_players)`;
      const mine=id?'r:'+id:'';
      const row=(r,rank)=>{
        let snapshot=r.doc?JSON.parse(r.doc):null;
        if(snapshot&&r.key[0]==='r')snapshot={stack:Math.floor(snapshot.stack),coins:Math.floor(snapshot.balance),earnedRun:Math.floor(snapshot.earnedRun),
          ingots:snapshot.ingots,owned:snapshot.owned,batches:snapshot.batches,collection:snapshot.collection};
        return {rank,me:r.key===mine,online:Date.now()-r.seen<90000,name:r.name,country:r.country||'',value:Math.floor(r[col]),highest:Math.floor(r.best),snapshot};
      };
      const top=(await db.prepare(`${all} SELECT * FROM everyone ORDER BY ${col} DESC,key LIMIT ${size} OFFSET ?`).bind(offset).all()).results.map((r,i)=>row(r,offset+i+1));
      let you=top.find(r=>r.me)||null;
      if(mine&&!you){
        const r=await db.prepare(`${all} SELECT * FROM everyone WHERE key=?`).bind(mine).first();
        if(r){const ahead=await db.prepare(`${all} SELECT COUNT(*) n FROM everyone WHERE ${col}>? OR (${col}=? AND key<?)`).bind(r[col],r[col],mine).first();you=row(r,ahead.n+1);}
      }
      const total=(await db.prepare(`${all} SELECT COUNT(*) n FROM everyone`).first()).n;
      // online: server-counted players heard from in the last 90 seconds (the same rule as the green dot)
      const online=(await db.prepare(`SELECT COUNT(*) n FROM ranked_players WHERE json_extract(state,'$.at')>?`).bind(Date.now()-90000).first()).n;
      return {top,you,total,online,page,pages:Math.max(1,Math.ceil(total/size))};
    }
  };
  return handler(req,store,env.ORIGIN||'*',req.headers.get('CF-Connecting-IP')||'unknown',/^[A-Z]{2}$/.test(req.cf?.country)?req.cf.country:'');
}};
