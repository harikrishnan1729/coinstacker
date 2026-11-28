'use strict';
/* Coin stack sprites */

let cameraLift = 0;
const DW = 112, EH = 22, T = 6;
let W = 0, H = 0, dpr = 1;
function makeStackSprite(coin, index){
  const sprite = document.createElement('canvas');
  sprite.width = 228;
  sprite.height = 60;
  const c = sprite.getContext('2d');
  const rim = coin.rim;
  c.scale(2, 2);
  const edge = c.createLinearGradient(2, 0, 112, 0);
  edge.addColorStop(0, rim[1]);
  edge.addColorStop(.45, rim[3]);
  edge.addColorStop(1, rim[1]);
  c.beginPath();
  c.moveTo(2, 12); c.lineTo(2, 17);
  c.ellipse(57, 17, 55, 10, 0, Math.PI, 0, true);
  c.lineTo(112, 12); c.closePath();
  c.fillStyle = edge; c.fill();
  c.strokeStyle = rim[0]; c.lineWidth = 1; c.stroke();
  for (let x = 6; x < 112; x += 5){
    const y = 12 + 10 * Math.sqrt(1 - ((x - 57) / 55) ** 2);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 4); c.stroke();
  }
  function surface(rx, ry, palette){
    const light = c.createLinearGradient(22, 3, 91, 22);
    light.addColorStop(0, palette[4]);
    light.addColorStop(.5, palette[3]);
    light.addColorStop(1, palette[2]);
    c.beginPath(); c.ellipse(57, 12, rx, ry, 0, 0, Math.PI * 2);
    c.fillStyle = light; c.fill();
    c.strokeStyle = palette[1]; c.stroke();
  }
  surface(55, 10, rim);
  surface(coin.center ? 36 : 47, coin.center ? 7 : 7.5, coin.center || rim);
  if (coinFaces[index]) c.drawImage(coinFaces[index],2,2,110,20);
  if (coin.hole){
    c.beginPath(); c.ellipse(57, 12, 11, 2.6, 0, 0, Math.PI * 2);
    c.strokeStyle = rim[1]; c.stroke();
    c.globalCompositeOperation = 'destination-out'; c.fill();
    c.globalCompositeOperation = 'source-over';
  }
  return sprite;
}
const stackSprites = WORLD_COINS.map(makeStackSprite);
