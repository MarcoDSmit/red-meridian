import {seededRandom} from "./world.ts";

export const electionInterval=336;
export const reliefCost={food:12,ice:4};
export type LeadershipEvent={sol:number;type:"election"|"recall";previous:number;leader:number;happiness:number};
export type Government={leader:number;happiness:number;distressSols:number;lastDeparture:number;lastRecall:number;lastRelief:number;nextElection:number;events:LeadershipEvent[]};
export const foundingGovernment=(sol:number):Government=>({
  leader:0,happiness:68,distressSols:0,lastDeparture:0,lastRecall:0,lastRelief:0,
  nextElection:Math.max(1,Math.ceil(sol/electionInterval))*electionInterval,events:[]
});

export const marketPeriod=7;
export const marketLot=5;
export const marketLimit=20;
export type Market={period:number;used:Record<string,number>};
export const traders=[
  {name:"Lark Provisioners",from:"Independent supply ship",note:"Pays best for Ore. Usually cheaper on Food and Ice.",sells:["food","ice","power","alloy"],buys:["ore","alloy","food","ice","spice"],favours:"ore",discount:"food"},
  {name:"Kestrel Salvage",from:"Belt recycling cooperative",note:"Offers cheap Alloy and buys surplus Power.",sells:["alloy","ore","food","power"],buys:["power","ore","ice","alloy","roverKit"],favours:"power",discount:"alloy"},
  {name:"Far Harbour Exchange",from:"Long-haul commodities guild",note:"Looks for Ice and carries fuel when orbital trade opens.",sells:["ice","food","ore","fuel"],buys:["ice","food","alloy","fuel","flux","spice","shipKit"],favours:"ice",discount:"ice"}
];
const prices:Record<string,number>={ore:3,ice:3,food:4,power:4,alloy:7,fuel:8,flux:12,spice:8,roverKit:17,shipKit:27};
const minimumEpoch:Record<string,number>={fuel:2,flux:4,spice:1,roverKit:1,shipKit:3};
export function marketWindow(sol:number){return Math.floor((sol-1)/marketPeriod);}
export function visitors(sol:number){
  const window=marketWindow(sol);
  return [window%traders.length,(window+1)%traders.length];
}
export function quote(seed:string,sol:number,epoch:number,trader:number,resource:string,side:"buy"|"sell"){
  const vendor=traders[trader];
  if(!vendor||!visitors(sol).includes(trader)||epoch<(minimumEpoch[resource]??0)||
     !(side==="buy"?vendor.sells:vendor.buys).includes(resource)) return;
  const variation=Math.floor(seededRandom(seed+"/"+marketWindow(sol)+"/"+trader+"/"+resource)()*2);
  const base=prices[resource];
  return side==="buy"?base+3+variation-Number(vendor.discount===resource):base-1+variation+Number(vendor.favours===resource);
}
