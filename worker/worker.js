import {handle} from './season2.mjs';
import {d1Store} from './store-d1.mjs';
export default {async fetch(req,env){
  const ip=req.headers.get('CF-Connecting-IP')||'unknown';
  const country=/^[A-Z]{2}$/.test(req.cf?.country)?req.cf.country:'';
  // sign-in, server-replayed sessions and the one ranking of every player (see season2.mjs)
  const answer=await handle(req,{store:d1Store(env.DB),env,ip,country});
  if(answer)return answer;
  // the old score upload is closed; what it recorded stays on the ranking
  const headers={'access-control-allow-origin':env.ORIGIN||'*','cache-control':'no-store'};
  if(new URL(req.url).pathname==='/rank/actions')
    return Response.json({error:'This version is out of date. Reload the page and sign in to play ranked'},{status:410,headers});
  return Response.json({error:'Unknown endpoint'},{status:404,headers});
}};
