'use strict';
// Node 20+; the development server uses the same ranking rules as the Worker.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {webcrypto}=require('node:crypto');globalThis.crypto??=webcrypto;
const file=path.join(__dirname,'ranked-players.json');
async function start(){
  const {handler,columns,publicRow}=await import('../worker/ranked.mjs');
  const players=new Map(fs.existsSync(file)?Object.entries(JSON.parse(fs.readFileSync(file,'utf8'))):[]);
  const admission=new Map();let hour;
  const store={
    get:id=>players.get(id),
    put(id,s,rev){if((players.get(id)?.revision||0)!==rev)return false;
      const next=new Map(players).set(id,s);fs.writeFileSync(file+'.tmp',JSON.stringify(Object.fromEntries(next)));fs.renameSync(file+'.tmp',file);players.set(id,s);return true;},
    admit(ip,now){const bucket=Math.floor(now/3600000);if(hour!==bucket){admission.clear();hour=bucket;}
      const n=admission.get(ip)||0;if(n>=12)return false;admission.set(ip,n+1);return true;},
    board(kind,id){const col=columns[kind];const rows=[...players].sort((a,b)=>b[1][col]-a[1][col]||a[0].localeCompare(b[0]));
      const row=([key,s],i)=>publicRow(s,kind,i+1,key===id),pos=rows.findIndex(([key])=>key===id);
      return {top:rows.slice(0,100).map(row),total:rows.length,you:pos<0?null:row(rows[pos],pos)};}
  };
  http.createServer(async(req,res)=>{try{
    const request=new Request(new URL(req.url,'http://localhost'),{method:req.method,headers:req.headers,...(req.method==='POST'?{body:req,duplex:'half'}:{})});
    const result=await handler(request,store,process.env.ORIGIN||'*',req.socket.remoteAddress);
    res.writeHead(result.status,Object.fromEntries(result.headers));res.end(await result.text());
  }catch{res.writeHead(500);res.end();}}).listen(process.env.PORT||8787);
}
start().catch(e=>{console.error(e.message);process.exitCode=1;});
