import {seededRandom} from "./world.ts";

const recruitPortraits:Record<string,number[]> = {
  Human:[0,1,2,3,9,10,11,12,15],
  Cyborg:[4,13],
  Synth:[5,8,14],
  Vesperan:[6,7,16,17]
};

type PortraitCrop={file:string;width:number;height:number;x:number;y:number;size:number;origin:string};
const extraPortraits:Record<string,PortraitCrop>={};

function registerSheet(file:string,width:number,height:number,columns:number[],rows:number[],size:number,origins:string[]) {
  for(const [index,origin] of origins.entries()){
    extraPortraits[file+"-"+index]={file,width,height,x:columns[index%columns.length],y:rows[Math.floor(index/columns.length)],size,origin};
  }
}

registerSheet("cinematic",1536,1024,[0,384,768,1152],[20,532],382,
  ["Human","Vesperan","Cyborg","Human","Synth","Human","Vesperan","Vesperan"]);
registerSheet("frontier",1774,887,[12,445,898,1332],[12,445],430,
  ["Human","Vesperan","Human","Cyborg","Synth","Human","Vesperan","Vesperan"]);
registerSheet("space-crew",1536,1024,[22,406,790,1174],[0,343,682],339,
  ["Human","Human","Vesperan","Cyborg","Synth","Human","Vesperan","Vesperan","Human","Human","Vesperan","Human"]);
registerSheet("wasteland",1774,887,[9,444,897,1333],[7,444],430,
  ["Human","Vesperan","Human","Cyborg","Synth","Human","Vesperan","Vesperan"]);
registerSheet("spaceport",1254,1254,[0],[0],1254,["Human"]);
registerSheet("rugged",1199,1312,[0],[20],1199,["Human"]);

export function validRecruitPortrait(reference:string,origin:string) {
  return Object.hasOwn(extraPortraits,reference)&&extraPortraits[reference].origin===origin;
}

export function newRecruitPortrait(id:number,seed:string,origin:string) {
  const extras=Object.keys(extraPortraits).filter(reference=>validRecruitPortrait(reference,origin));
  const legacyCount=(recruitPortraits[origin]??recruitPortraits.Human).length;
  const index=Math.floor(seededRandom(seed+"/expanded-portrait/"+id)()*(extras.length+legacyCount));
  return extras[index];
}

export function portraitStyle(id:number,seed:string,origin:string,reference?:string) {
  if(id>=9&&reference&&validRecruitPortrait(reference,origin)){
    const crop=extraPortraits[reference];
    const position=(offset:number,extent:number)=>extent===crop.size?0:100*offset/(extent-crop.size);
    return {backgroundImage:`url(portraits-new/${crop.file}.png)`,
      backgroundSize:`${100*crop.width/crop.size}% ${100*crop.height/crop.size}%`,
      backgroundPosition:`${position(crop.x,crop.width)}% ${position(crop.y,crop.height)}%`};
  }
  const sheets=["crew-recruits-a.png","crew-recruits-b.png"];
  const pool=recruitPortraits[origin]??recruitPortraits.Human;
  const choose=seededRandom(seed+"/portrait/"+id);
  const portrait=pool[Math.floor(choose()*pool.length)];
  const cell=id<9?id:portrait%9;
  return {backgroundImage:`url(${id<9?"crew-portraits.png":sheets[Math.floor(portrait/9)]})`,
    backgroundSize:"300% 300%",
    backgroundPosition:`${(cell%3)*50}% ${Math.floor(cell/3)*50}%`};
}
