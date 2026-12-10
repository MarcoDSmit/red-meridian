import {Application, Sprite, Texture} from "pixi.js";
import terrainArtwork from "./planet-textures.png?inline";
import {planetHeight, planetWidth, sectors, textureTypes} from "./world.ts";

export const tileSize=64;
const width=planetWidth*tileSize;
const height=planetHeight*tileSize;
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

function paint(types:string[],fog:number[]) {
  ctx.fillStyle="#221f28";
  ctx.fillRect(0,0,width,height);
  const piece=terrainImage.naturalWidth/2;
  for(const [id,[column,row]] of sectors.entries()){
    const x=column*tileSize, y=row*tileSize;
    const type=types[id]==="home"?"dust":types[id];
    const visible=fog[id]>0;
    ctx.fillStyle=tones[type];
    ctx.fillRect(x,y,tileSize,tileSize);
    if(artReady){
      const textureIndex=textureTypes.findIndex(item=>item===type);
      const sample=piece*.42;
      const offsetX=piece*.12+column%7*piece*.046;
      const offsetY=piece*.12+row%7*piece*.046;
      ctx.globalAlpha=visible?.93:.38;
      ctx.drawImage(terrainImage,(textureIndex%2)*piece+offsetX,
        Math.floor(textureIndex/2)*piece+offsetY,sample,sample,x,y,tileSize,tileSize);
      ctx.globalAlpha=1;
    }
    if(!visible){
      ctx.fillStyle="#191824bd";
      ctx.fillRect(x,y,tileSize,tileSize);
    } else if(fog[id]===3){
      ctx.fillStyle="#31283850";
      ctx.fillRect(x,y,tileSize,tileSize);
    }
    ctx.strokeStyle=visible?"#eecabd2b":"#b9a2c41c";
    ctx.strokeRect(x+.5,y+.5,tileSize-1,tileSize-1);
  }
  ctx.strokeStyle="#edd9bf58";
  for(let row=0;row<planetHeight;row+=5){
    ctx.beginPath();ctx.moveTo(0,row*tileSize+.5);ctx.lineTo(width,row*tileSize+.5);ctx.stroke();
  }
}

function repaint(){
  if(!world) return;
  const next=world.seed+"/"+world.fog.join("");
  if(next!==fingerprint) {
    paint(world.types,world.fog);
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
    return {x:(x+.5)*tileSize,y:(y+.5)*tileSize};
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
