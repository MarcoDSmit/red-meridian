import {seededRandom} from "./world.ts";

const recruitPortraits:Record<string,number[]> = {
  Human:[0,1,2,3,9,10,11,12,15],
  Cyborg:[4,13],
  Synth:[5,8,14],
  Vesperan:[6,7,16,17]
};

export function portraitStyle(id:number,seed:string,origin:string) {
  const sheets=["crew-recruits-a.png","crew-recruits-b.png"];
  const pool=recruitPortraits[origin]??recruitPortraits.Human;
  const choose=seededRandom(seed+"/portrait/"+id);
  const portrait=pool[Math.floor(choose()*pool.length)];
  const cell=id<9?id:portrait%9;
  return {backgroundImage:`url(${id<9?"crew-portraits.png":sheets[Math.floor(portrait/9)]})`,
    backgroundPosition:`${(cell%3)*50}% ${Math.floor(cell/3)*50}%`};
}
