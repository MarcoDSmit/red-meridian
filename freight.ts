import {adjacent, homeSector, seededRandom} from "./world.ts";

export const freightTerms={kits:3, payment:72, weeks:4, interval:7};
export const spurCost={ore:35,alloy:20,coin:30};
export type Ballot={id:number; yes:boolean; reason:string};
export type Freight={site:number;path:number[];votes:Ballot[];yes:boolean;built:boolean;due:number;delivered:number;missed:number;sol:number};

export function worldview(seed:string,id:number,job:string) {
  const industrial=["Engineer","Miner","Scout"].includes(job);
  const primary=industrial?"Industry":job==="Analyst"?"Discovery":"Security";
  const secondary=seededRandom(seed+"/worldview/"+id)()<.5?"Local autonomy":"Mutual aid";
  return {primary,secondary};
}

export function railPath(sectors:number[],target:number) {
  if(target===homeSector||sectors[target]!==2) return [];
  const queue=[homeSector];
  const previous=new Map<number,number>([[homeSector,-1]]);
  for(let i=0;i<queue.length;i++) {
    const current=queue[i];
    if(current===target) {
      const path=[target];
      let next=previous.get(target)!;
      while(next!==-1) {path.unshift(next);next=previous.get(next)!;}
      return path;
    }
    for(const next of adjacent(current)) {
      if(![1,2,3].includes(sectors[next])||previous.has(next)) continue;
      previous.set(next,current);
      queue.push(next);
    }
  }
  return [];
}
