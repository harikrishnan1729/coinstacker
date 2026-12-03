"use strict";
/* Original pixel-art supports. Cached once per tier; no per-frame texture generation.
 * Geometry, collars and crowns change along with the palette. No gameplay changes.
 */
const SUPPORT_DESIGNS = [
  {name:'Hewn Pine', detail:'Uneven honey-pine stakes, cut tops and visible knots.', p:['#291c1a','#66402c','#a86b38','#d99d54','#ffe0a0'], kind:0, width:10},
  {name:'Bound Oak', detail:'Broader russet oak with cream rope lashings and squared feet.', p:['#291925','#5b2b29','#98442f','#c97944','#f1bd77'], kind:1, width:12},
  {name:'Ironwood', detail:'Dark walnut, blue iron collars and riveted cap plates.', p:['#171e29','#34303b','#594235','#926745','#cd9d65'], kind:2, width:14},
  {name:'Copperforge', detail:'Burnished copper sleeves, brass bolts and tiered industrial caps.', p:['#302031','#64313b','#b45b40','#e88e58','#ffd09a'], kind:3, width:16},
  {name:'Steel Bastion', detail:'Silver steel beams with deep channels and fortified shoulders.', p:['#172534','#354857','#617e8e','#abc4cd','#edf3df'], kind:4, width:18},
  {name:'Frostglass', detail:'Cyan crystal ribs, faceted spear caps and pale silver clasps.', p:['#192e4c','#225675','#348fab','#77d9df','#e2ffff'], kind:5, width:16},
  {name:'Amethyst Spire', detail:'Violet crystal columns with gold sockets and split-point crowns.', p:['#271e44','#49336e','#8356ac','#bf8edd','#f1d4ff'], kind:6, width:18},
  {name:'Infernal Obsidian', detail:'Black plated pillars, crimson seams and horned iron crowns.', p:['#180f22','#302538','#584052','#a93a4b','#ff9b67'], kind:7, width:20},
  {name:'Jade Sentinel', detail:'Emerald fluted stone, gold lattice collars and stepped pagoda caps.', p:['#132c32','#20594f','#398e6b','#7cc399','#d9f2b1'], kind:8, width:22},
  {name:'Sovereign Gold', detail:'Ivory and royal-gold pillars with sapphire inlays and a five-point crown.', p:['#35223b','#806031','#c69942','#f0ce76','#fff1c0'], kind:9, width:24}
];
const supportArtCache = new Map();
function supportDesign(level){ return SUPPORT_DESIGNS[Math.max(0, Math.min(9, Math.floor(Number(level) || 1) - 1))]; }
function supportArt(level){
  const d = supportDesign(level), k = d.kind;
  if (supportArtCache.has(k)) return supportArtCache.get(k);
  const make = h => { const c = document.createElement('canvas'); c.width=32; c.height=h; return c; };
  const body=make(64), cap=make(32), foot=make(16), p=d.p, w=d.width, x=16-w/2;
  function tools(canvas){
    const c=canvas.getContext('2d');
    const r=(x,y,w,h,color)=>{c.fillStyle=color; c.fillRect(x,y,w,h);};
    const poly=(points,color)=>{c.fillStyle=color;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();};
    const beam=(y,h)=>{r(x,y,w,h,p[0]);r(x+1,y,w-2,h,p[2]);r(x+2,y,2,h,p[3]);r(x+w-4,y,3,h,p[1]);r(x+2,y,1,h,p[4]);};
    return {c,r,poly,beam};
  }
  const {r,poly,beam}=tools(body); beam(0,64);
  const gold=['#48302a','#a97935','#e6b960','#fff0ad'];
  const iron=['#202330','#506172','#9eabb6','#e1d9b9'];
  function collar(y,colors,h=7,extra=2){
    r(x-extra,y,w+extra*2,h,colors[0]);r(x-extra+1,y+1,w+extra*2-2,h-2,colors[1]);
    r(x-extra+1,y+1,w+extra*2-2,1,colors[3]);r(x-extra+2,y+2,2,2,colors[2]);r(x+w+extra-4,y+2,2,2,colors[2]);
  }
  if(k<=2){
    // Deliberate stepped grain and dark knots, different from metallic tiers.
    r(x+5,7,1,12,p[1]);r(x+6,19,1,8,p[1]);r(x+4,40,2,5,p[1]);r(x+5,39,2,1,p[3]);r(x+5,45,2,1,p[3]);
    if(k===1) for(const y of [9,39]) for(let j=0;j<3;j++){r(x-1,y+j*3,w+2,2,'#694435');r(x-1,y+j*3,w,1,'#e7c992');}
    if(k===2){collar(5,iron);collar(39,iron);r(x+6,17,2,14,p[1]);}
  } else if(k===3){
    collar(0,gold,9);collar(34,iron,6);r(x+5,11,5,20,p[1]);r(x+6,12,3,18,p[3]);r(x+7,14,1,14,p[4]);
    r(x+5,45,6,12,p[1]);r(x+6,46,4,10,p[2]);
  } else if(k===4){
    r(x+6,0,6,64,p[0]);r(x+7,0,2,64,p[1]);r(x+w-3,0,1,64,p[4]);collar(1,iron,9,3);collar(38,iron,8,3);
    for(let y=15;y<31;y+=4)r(x+7,y,4,1,p[3]);
  } else if(k===5 || k===6){
    poly([[x+5,0],[x+10,0],[x+12,18],[x+8,35],[x+5,35]],p[3]);
    poly([[x+5,35],[x+8,35],[x+10,50],[x+6,64],[x+3,64]],p[1]);
    r(x+5,4,1,17,p[4]);r(x+w-5,41,1,12,p[3]);collar(29,k===5?iron:gold,6,2);
    if(k===6){r(x+7,31,4,6,p[0]);r(x+8,32,2,4,p[4]);}
  } else if(k===7){
    for(let y=0;y<64;y+=16){r(x+2,y,w-4,1,p[1]);r(x+4,y+2,w-7,10,p[2]);r(x+5,y+3,w-9,2,p[1]);}
    for(let y=0;y<64;y+=8){const dx=(y/8)%2?1:0;r(x+9+dx,y,2,8,p[3]);r(x+9+dx,y,1,5,p[4]);}
    collar(29,[p[0],p[1],p[3],p[2]],7,3);
  } else if(k===8){
    r(x+6,0,2,64,p[1]);r(x+14,0,2,64,p[1]);r(x+9,0,2,64,p[3]);collar(0,gold,7,3);
    poly([[16,18],[23,29],[16,40],[9,29]],gold[0]);poly([[16,20],[21,29],[16,38],[11,29]],gold[2]);
    poly([[16,23],[19,29],[16,35],[13,29]],p[1]);r(15,26,2,5,p[4]);collar(51,gold,6,2);
  } else {
    r(x+5,0,w-10,64,'#fff0c7');r(x+8,0,2,64,'#d5bd8e');r(x+w-8,0,2,64,'#ad8b5c');
    collar(0,gold,8,3);collar(48,gold,8,3);
    r(11,19,10,18,gold[0]);r(12,20,8,16,gold[2]);
    poly([[16,21],[19,26],[19,30],[16,35],[13,30],[13,26]],'#294c79');r(14,25,2,5,'#6fd5e7');r(14,24,1,2,'#ddffff');
  }
  {
    const {r,poly,beam}=tools(cap);beam(18,14);
    if(k<2){r(x,12,w,10,p[0]);r(x+1,13,w-2,8,p[3]);r(x+2,13,w-4,2,p[4]);if(k===0){r(x+3,11,4,2,p[3]);r(x+6,15,1,4,p[1]);}}
    else if(k<5){r(x-3,14,w+6,9,p[0]);r(x-2,15,w+4,5,p[2]);r(x-2,15,w+4,2,p[4]);r(x,10,w,5,p[0]);r(x+1,11,w-2,3,p[3]);if(k===4){r(x-4,19,4,8,p[1]);r(x+w,19,4,8,p[1]);}}
    else if(k<7){
      poly([[16,1],[23,10],[23,22],[9,22],[9,10]],p[0]);poly([[16,3],[21,11],[21,20],[11,20],[11,11]],p[2]);
      poly([[16,3],[16,18],[11,20],[11,11]],p[3]);r(15,7,1,9,p[4]);
      if(k===6){poly([[6,7],[11,12],[11,22],[5,22],[5,12]],p[2]);poly([[26,5],[27,12],[27,22],[21,22],[21,12]],p[3]);}
      r(x-2,22,w+4,5,k===6?gold[1]:iron[1]);r(x-2,22,w+4,1,k===6?gold[3]:iron[3]);
    } else if(k===7){
      poly([[2,4],[7,7],[10,17],[22,17],[25,7],[30,3],[29,17],[25,26],[7,26],[3,17]],p[0]);
      poly([[4,7],[6,9],[8,19],[12,22],[7,22],[5,16]],p[3]);poly([[28,6],[26,10],[24,19],[20,22],[25,22],[27,16]],p[2]);r(13,14,6,12,p[3]);r(15,15,2,7,p[4]);
    } else if(k===8){
      for(let i=0;i<3;i++){const a=6-i*2;r(a,8+i*6,32-a*2,5,p[0]);r(a+1,9+i*6,30-a*2,2,gold[2]);r(a+1,9+i*6,30-a*2,1,gold[3]);}r(13,3,6,5,p[0]);r(14,4,4,4,p[3]);
    } else {
      r(2,16,28,11,p[0]);r(3,17,26,8,p[2]);r(3,23,26,2,p[4]);
      for(const [xx,yy] of [[3,9],[9,5],[15,1],[21,5],[27,9]]){r(xx-1,yy,4,14-yy+5,p[0]);r(xx,yy+1,2,16-yy,p[3]);r(xx,yy+1,1,2,p[4]);}
      r(13,18,6,5,'#294c79');r(14,19,3,2,'#8ce2eb');
    }
  }
  {
    const {r,beam}=tools(foot);beam(0,8);r(x-3,7,w+6,6,p[0]);r(x-2,8,w+4,3,p[2]);r(x-2,8,w+4,1,p[4]);
    if(k>=3){r(1,12,30,4,p[0]);r(2,12,28,2,k>=8?gold[2]:p[1]);r(3,12,26,1,k>=8?gold[3]:p[3]);}
  }
  const art={body,cap,foot,icon:null};supportArtCache.set(k,art);return art;
}
function supportIcon(level){
  const art=supportArt(level);if(art.icon)return art.icon;
  const canvas=document.createElement('canvas');canvas.width=96;canvas.height=96;
  const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;
  // Four chunky gold coins keep the store's existing support-and-stack visual language.
  for(let y=66;y>=30;y-=12){
    const r=(x,yy,w,h,color)=>{c.fillStyle=color;c.fillRect(x,yy,w,h);};
    r(27,y,42,15,'#39211d');r(23,y+3,50,9,'#39211d');r(25,y+3,46,8,'#a66925');
    r(29,y+1,38,10,'#eab23e');r(31,y,34,2,'#ffe49a');r(26,y+4,3,5,'#ffe49a');r(31,y+11,34,2,'#704126');
  }
  for(const x of [3,61]){c.drawImage(art.body,x,20,32,64);c.drawImage(art.cap,x,0);c.drawImage(art.foot,x,79);}
  art.icon=canvas.toDataURL('image/png');return art.icon;
}
