"use strict";
/* Detailed mechanical scene crane. Shop icon and economy are unchanged.
 * Four transparent, high-resolution layers are loaded once. The existing game
 * loop draws them behind coins; there are no additional timers or DOM overlays.
 * Editable SVG masters sit next to the runtime PNG textures.
 */
let arcadeCraneArt = null;
const arcadeCraneMotion = matchMedia('(prefers-reduced-motion: reduce)');
function getArcadeCraneArt(){
  if(arcadeCraneArt)return arcadeCraneArt;
  const load=name=>{const image=new Image();image.src='assets/img/crane/'+name+'.png';return image;};
  return arcadeCraneArt={chassis:load('gantry'),trolley:load('hoist'),claw:load('claw'),extension:load('support-extension')};
}
function drawArcadeCrane(context,L,time,count){
  if(!count)return;
  const scale=Math.min(1,Math.max(.2,(W-20)/360),Math.max(.3,H*.86/360));
  // A travelling gantry climbs with the working area instead of vanishing below
  // the camera by the time this late-game tool can first be purchased.
  const floor=Math.min(L.floorY,H*.96), top=floor-352*scale;
  if(floor<0 || top>H)return;
  const art=getArcadeCraneArt(), left=L.cxm-180*scale;
  if(!Object.values(art).every(image=>image.complete && image.naturalWidth>0))return;
  const reduced=S.settings.reduce || document.body.classList.contains('reduce') || arcadeCraneMotion.matches;
  const t=reduced?0:time;
  const trolleyX=180+Math.sin(t*.42)*34;
  const cableLength=70+(1-Math.cos(t*.63))*23;
  context.save();context.imageSmoothingEnabled=true;
  context.translate(Math.round(left),Math.round(top));context.scale(scale,scale);
  // Supports continue beyond the viewport. No wheel, foot or floating base is drawn.
  // Tile the original steel surfaces without stretching their bevels or ladder rungs.
  const lowerEdge=(H-top)/scale+2;
  for(let y=312;y<lowerEdge;y+=60){
    context.drawImage(art.extension,0,y,360,60);
  }
  // Source crop ends at the straight uprights, before their old ground hardware.
  context.drawImage(art.chassis,0,0,art.chassis.naturalWidth,
    art.chassis.naturalHeight*316/360,0,0,360,316);
  // Twin wire ropes run from the hoist drum into the lower pulley block.
  for(const offset of [-3,3]){
    context.fillStyle='#213442';context.fillRect(trolleyX+offset-1,91,2,cableLength+3);
    context.fillStyle='#a8b9bd';context.fillRect(trolleyX+offset-.4,91,.6,cableLength+3);
  }
  context.drawImage(art.trolley,trolleyX-24,61,48,40);
  context.drawImage(art.claw,trolleyX-27,91+cableLength,54,54);
  context.restore();
}
