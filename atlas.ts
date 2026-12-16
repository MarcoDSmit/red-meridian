import {Application, Sprite, Texture} from "pixi.js";
import terrainArtwork from "./planet-textures.png?inline";
import {planetHeight, planetWidth, sectors, textureTypes, seededRandom} from "./world.ts";

export const tileSize=80;
export const rowScale=.76;
const rowSize=tileSize*rowScale;
const width=planetWidth*tileSize;
const height=Math.round(planetHeight*rowSize);
const textureCanvas=document.createElement("canvas");
textureCanvas.width=width;
textureCanvas.height=height;
const ctx=textureCanvas.getContext("2d")!;
const terrainImage=new Image();
const tones:Record<string,string>={dust:"#86513a",ridge:"#564344",ice:"#6b8994",ruin:"#5d4158",home:"#86513a"};

let app:Application|undefined;
let texture:Texture|undefined;
let host:HTMLElement|undefined;
let loading=false;
let fallback=false;
let artReady=false;
let fingerprint="";
let world:{types:string[]; fog:number[]; seed:string}|undefined;

terrainImage.onload=()=>{
  artReady=true;
  fingerprint="";
  repaint();
};
terrainImage.src=terrainArtwork;

type Point=[number,number];

function polygon(pen:CanvasRenderingContext2D, points:Point[], color:string) {
  pen.beginPath();
  points.forEach(([x,y],i)=>i?pen.lineTo(x,y):pen.moveTo(x,y));
  pen.closePath();
  pen.fillStyle=color;
  pen.fill();
}

function relief(type:string, random:()=>number) {
  const offset=random()*10-5;
  if(type==="ridge") {
    const peak:Point=[38+offset,28-random()*22];
    const left:Point=[3,41], crest:Point=[54,16], right:Point=[76,43], foot:Point=[47,57];
    polygon(ctx,[[8,46],[60,27],[80,50],[60,59]],"#22182088");
    polygon(ctx,[left,peak,foot],"#996e62");
    polygon(ctx,[peak,crest,right,foot],"#432f39");
    polygon(ctx,[peak,crest,[58,36],foot],"#72505a");
    polygon(ctx,[left,peak,[26,30]],"#c79781");
  } else if(type==="ice") {
    polygon(ctx,[[3,35],[27,13],[58,12],[77,31],[59,51],[20,52]],"#376681");
    polygon(ctx,[[3,34],[27,11],[58,10],[77,29],[59,46],[20,47]],"#77bdd4");
    polygon(ctx,[[3,34],[27,11],[58,10],[39,29],[20,47]],"#a3d8e6");
    polygon(ctx,[[23,15],[38,24],[35,33],[62,43],[45,31],[51,23]],"#375f7d");
    polygon(ctx,[[43,9],[57,8],[66,22],[55,20]],"#d5eff3");
  } else if(type==="ruin") {
    polygon(ctx,[[4,35],[21,13],[64,14],[76,37],[59,54],[18,51]],"#71505a");
    polygon(ctx,[[9,37],[26,19],[60,20],[70,37],[54,48],[20,47]],"#322635");
    polygon(ctx,[[19,39],[37,25],[60,27],[53,41],[30,46]],"#4c3543");
    polygon(ctx,[[35,39],[35,23],[41,19],[47,23],[47,37],[41,42]],"#ad978d");
    polygon(ctx,[[41,42],[41,24],[47,23],[47,37]],"#5b515d");
  } else if(offset>2) {
    polygon(ctx,[[0,24],[24,18],[36,25],[57,17],[80,21],[80,30],[57,26],[37,37],[21,29],[0,34]],"#5b3739");
    polygon(ctx,[[0,34],[21,29],[37,37],[57,26],[80,30],[80,34],[58,30],[39,42],[19,34],[0,39]],"#d29a6d");
    polygon(ctx,[[0,27],[24,22],[36,30],[57,21],[80,25],[80,28],[57,24],[36,34],[23,26],[0,31]],"#352931");
  } else {
    ctx.save();
    ctx.translate(0,offset);
    for(let i=0;i<3;i++){
      const x=6+i*19, y=27+i*5;
      ctx.beginPath();ctx.moveTo(x,y+13);ctx.quadraticCurveTo(x+18,y-17,x+38,y+3);
      ctx.quadraticCurveTo(x+20,y+4,x,y+13);
      ctx.fillStyle=i%2?"#e2a56d":"#c88a5a";ctx.fill();
      ctx.beginPath();ctx.moveTo(x,y+13);ctx.quadraticCurveTo(x+20,y+4,x+38,y+3);
      ctx.quadraticCurveTo(x+21,y+18,x,y+13);
      ctx.fillStyle="#74463980";ctx.fill();
    }
    ctx.restore();
  }
}

function paint(types:string[],fog:number[],seed:string) {
  const sample=terrainImage.naturalWidth*.21;
  const piece=terrainImage.naturalWidth/2;
  for(const [id,[column,row]] of sectors.entries()){
    const x=column*tileSize, y=row*rowSize;
    const type=types[id]==="home"?"dust":types[id];
    const random=seededRandom(seed+"/terrain/"+id);
    ctx.save();
    ctx.translate(x,y);
    ctx.fillStyle=tones[type];
    ctx.fillRect(0,0,tileSize,rowSize+.5);
    if(artReady){
      const textureIndex=textureTypes.findIndex(item=>item===type);
      const offsetX=piece*(.1+random()*.23), offsetY=piece*(.1+random()*.23);
      ctx.globalAlpha=.52;
      ctx.drawImage(terrainImage,(textureIndex%2)*piece+offsetX,
        Math.floor(textureIndex/2)*piece+offsetY,sample,sample,0,0,tileSize,rowSize+.5);
    }
    ctx.globalAlpha=.84;
    relief(type,random);
    ctx.globalAlpha=1;
    const shade=ctx.createLinearGradient(0,0,0,rowSize);
    shade.addColorStop(0,"#ffe2ba12");
    shade.addColorStop(.8,"#1f162000");
    shade.addColorStop(1,"#1f16204d");
    ctx.fillStyle=shade;
    ctx.fillRect(0,0,tileSize,rowSize+.5);
    if(!fog[id]){
      ctx.fillStyle="#171821a6";
      ctx.fillRect(0,0,tileSize,rowSize+.5);
    }
    ctx.restore();
  }
}

function repaint(){
  if(!world) return;
  const next=world.seed+"/"+world.fog.join("");
  if(next!==fingerprint) {
    paint(world.types,world.fog,world.seed);
    fingerprint=next;
    texture?.source.update();
  }
  app?.render();
}

async function startPixi(){
  loading=true;
  const renderer=new Application();
  try{
    await renderer.init({width,height,preference:"webgl",autoStart:false});
    texture=Texture.from(textureCanvas);
    renderer.stage.addChild(new Sprite(texture));
    app=renderer;
    host?.replaceChildren(renderer.canvas);
    renderer.render();
  } catch {
    fallback=true;
  } finally{
    loading=false;
  }
}

export function drawAtlas(mount:HTMLElement,types:string[],fog:number[],seed:string){
  host=mount;
  world={types,fog,seed};
  if(app) mount.replaceChildren(app.canvas);
  else {
    mount.replaceChildren(textureCanvas);
    if(!loading&&!fallback) void startPixi();
  }
  repaint();
}

type Route={path:number[]; progress?:number; rail?:boolean};

export function drawRoutes(canvas:HTMLCanvasElement,routes:Route[]){
  canvas.width=width;
  canvas.height=height;
  const pen=canvas.getContext("2d")!;
  function point(id:number){
    const [x,y]=sectors[id];
    return {x:(x+.5)*tileSize,y:(y+.5)*rowSize};
  }
  for(const route of routes){
    if(route.path.length<2)continue;
    pen.beginPath();
    route.path.forEach((id,index)=>{
      const {x,y}=point(id);
      if(index===0)pen.moveTo(x,y);else pen.lineTo(x,y);
    });
    const planned=route.progress===undefined;
    pen.lineWidth=planned?3:4;
    pen.setLineDash(planned?[6,8]:[]);
    pen.strokeStyle=route.rail?"#e9aa81":planned?"#ffdea4":"#8cddf9";
    if(route.rail){pen.lineWidth=7;pen.setLineDash([3,5]);}
    pen.stroke();
    if(route.progress!==undefined){
      const travelled=Math.max(0,Math.min(route.path.length-1,route.progress*(route.path.length-1)));
      const step=Math.floor(travelled);
      const a=point(route.path[step]),b=point(route.path[Math.min(route.path.length-1,step+1)]);
      const f=travelled-step;
      pen.beginPath();pen.arc(a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f,7,0,Math.PI*2);
      pen.fillStyle="#e1faff";pen.fill();
    }
  }
}

type SettlementMark={id:number; expansions:number; capital:boolean};

export function drawSettlements(canvas:HTMLCanvasElement, settlements:SettlementMark[]){
  canvas.width=width;
  canvas.height=height;
  const pen=canvas.getContext("2d")!;
  for(const {id,expansions,capital} of settlements){
    const [column,row]=sectors[id];
    const x=(column+.5)*tileSize, y=(row+.65)*rowSize;
    pen.save();
    pen.translate(x,y);
    polygon(pen,[[-28,1],[-12,-11],[13,-11],[32,2],[13,13],[-12,13]],"#201923bf");
    polygon(pen,[[-24,0],[-10,-9],[11,-9],[24,0],[11,8],[-10,8]],"#938b88");
    const towers=[{x:0,y:1,h:capital?38:24,w:capital?17:13}];
    for(let n=0;n<expansions;n++){
      towers.push({x:[-16,15,12][n],y:[0,1,-7][n],h:19+n*4,w:10});
    }
    for(const tower of towers.sort((a,b)=>a.y-b.y)){
      const {x,y,h,w}=tower, left=x-w/2, right=x+w/2, roof=y-h, depth=5;
      polygon(pen,[[left,y],[right,y],[right,roof],[left,roof]],"#808894");
      polygon(pen,[[right,y],[right+depth,y-depth],[right+depth,roof-depth],[right,roof]],"#3c4656");
      polygon(pen,[[left,roof],[right,roof],[right+depth,roof-depth],[left+depth,roof-depth]],"#d7c6a9");
      pen.fillStyle="#ffce80";
      for(let floor=roof+6;floor<y-3;floor+=6){
        pen.fillRect(left+3,floor,w-6,1.8);
      }
    }
    pen.restore();
  }
}
