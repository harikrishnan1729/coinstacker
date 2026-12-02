import {handler,columns,publicRow} from './ranked.mjs';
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
    async board(kind,id){
      const col=columns[kind];
      const rows=(await db.prepare('SELECT id,state FROM ranked_players ORDER BY '+col+' DESC,id LIMIT 100').all()).results;
      const top=rows.map((r,i)=>publicRow(JSON.parse(r.state),kind,i+1,r.id===id));
      let you=top.find(r=>r.me)||null;
      if(id&&!you){const s=await this.get(id);if(s){const ahead=await db.prepare('SELECT COUNT(*) n FROM ranked_players WHERE '+col+'>? OR ('+col+'=? AND id<?)').bind(s[col],s[col],id).first();you=publicRow(s,kind,ahead.n+1,true);}}
      return {top,you,total:(await db.prepare('SELECT COUNT(*) n FROM ranked_players').first()).n};
    }
  };
  return handler(req,store,env.ORIGIN||'*',req.headers.get('CF-Connecting-IP')||'unknown',/^[A-Z]{2}$/.test(req.cf?.country)?req.cf.country:'');
}};
