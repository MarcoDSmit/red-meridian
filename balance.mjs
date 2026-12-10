import {readFileSync} from "node:fs";
import {Sim} from "./sim.ts";
import {homeSector, sectors} from "./world.ts";

const [solText="60", seed="BALANCE-01", repeatText="15", distanceText="8", savePath]=process.argv.slice(2);
const [duration,repeat,distance]=[solText,repeatText,distanceText].map(Number);
if(!Number.isInteger(duration)||duration<1||duration>2000||
   ![repeat,distance].every(n=>Number.isFinite(n)&&n>=0&&n<=250)) {
  throw Error("Provide 1–2000 sols and cost percentages between 0 and 250.");
}
const existing=savePath?Sim.migrate(JSON.parse(readFileSync(savePath,"utf8"))):undefined;
if(savePath&&!existing) throw Error("The save could not be loaded.");
const distanceTo=(a,b)=>Math.abs(sectors[a][0]-sectors[b][0])+Math.abs(sectors[a][1]-sectors[b][1]);
const plan=[
  {site:homeSector,type:"solar"}, {site:homeSector,type:"farm"}, {site:homeSector,type:"lab"},
  {site:homeSector,type:"solar"}, {site:homeSector,type:"hab"}, {site:homeSector,type:"mine"},
  {site:13,type:"hab"}, {site:13,type:"solar"}, {site:13,type:"farm"}, {site:13,type:"lab"}
];

function run(name,duplicateRate,haulRate) {
  const state=existing?structuredClone(existing):Sim.fresh(seed);
  const initial={...state.resources};
  const consumed={}, construction={}, completed=[];
  let missed=0, crewAway=0, attempt=0, elapsed=0;
  let forgeAdded=false;
  const metallurgy=Sim.technologies.findIndex(tech=>tech.id==="metallurgy");
  for(let turn=0;turn<duration;turn++) {
    // Bootstrap a water outpost through the same expedition actions as the browser.
    if(!state.sites[13]&&!state.missions.some(m=>m.target===13)&&state.sectors[13]!==2) {
      const team=[0];
      if(Sim.dispatch(state,13,team,[])) crewAway++;
    }
    if(state.epoch===0 && state.sites[13]) {
      Sim.act(state,"research",metallurgy);
      Sim.act(state,"advance",0);
    }
    const job=plan[attempt];
    const needsForge=state.epoch>=1&&![state.rooms,...Object.values(state.sites)].flat().some(room=>room?.type==="forge");
    if(forgeAdded) {
      const completedForge=state.rooms.findIndex(room=>room?.type==="forge"&&!room.buildDue&&room.slots.every(id=>id===null));
      if(completedForge!==-1) {
        const engineer=Sim.candidates(state,state.rooms[completedForge],0).find(person=>!Sim.away(state,person.id));
        if(engineer) Sim.act(state,"assign",completedForge,{slot:0,id:engineer.id});
      }
    }
    if(needsForge&&state.rooms.includes(null)) {
      const bay=state.rooms.indexOf(null);
      if(Sim.act(state,"build",bay,"forge")) {
        for(const [id,n] of Object.entries(Sim.rooms.forge.cost)) construction[id]=(construction[id]??0)+n;
        completed.push({building:"forge",site:homeSector+1,sol:state.sol,wait:0,cost:Sim.rooms.forge.cost});
        forgeAdded=true;
      }
    }
    if(job) {
      const layout=Sim.layout(state,job.site);
      const bay=layout?.indexOf(null)??-1;
      if(layout&&bay===-1) {
        completed.push({building:job.type,site:job.site+1,result:"No free bay"});
        attempt++;
      } else if(layout) {
        const repeats=layout.filter(room=>room?.type===job.type).length;
        const surfaceDepots=[homeSector,...Object.keys(state.sites).map(Number)
          .filter(id=>sectors[id]&&id!==job.site&&state.sites[id].some(room=>room?.type==="hab"))];
        const legs=job.site===homeSector?0:Math.min(...surfaceDepots.map(id=>distanceTo(job.site,id)));
        const multiplier=1+(repeats*duplicateRate+legs*haulRate)/100;
        const base=Sim.constructionCost(state,job.type,job.site);
        const cost=Object.fromEntries(Object.entries(base).map(([id,n])=>[id,Math.ceil(n*multiplier)]));
        if(Sim.canPay(state,cost)&&Sim.act(state,"build",bay,job.type,job.site)) {
          for(const [id,n] of Object.entries(cost)) {
            state.resources[id]-=n-base[id];
            construction[id]=(construction[id]??0)+n;
          }
          completed.push({building:job.type,site:job.site+1,sol:state.sol,wait:elapsed,cost});
          elapsed=0;
          attempt++;
        } else elapsed++;
      } else elapsed++;
    }
    if(Sim.tick(state,false,consumed).length) missed++;
  }
  return {scenario:name,forgeAdded,construction,supplyRuns:crewAway,rationingSols:missed,completed,
    nextBuild:plan[attempt]??null,waitingSols:elapsed,
    resources:Object.fromEntries(Object.entries(state.resources).map(([id,n])=>[id,{
      starting:initial[id],ending:n,operatingUsePerSol:Number(((consumed[id]??0)/duration).toFixed(2))
    }]))};
}

console.log(JSON.stringify({duration,seed:existing?.seed??seed,repeatPercent:repeat,distancePercent:distance,
  runs:[run("Current costs",0,0),run("Repeat premium",repeat,0),run("Repeat and distance",repeat,distance)]},null,2));

