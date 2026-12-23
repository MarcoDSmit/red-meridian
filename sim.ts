import {governments, policies, convictionKeys, type Convictions, type GovernmentForm, type Policy} from "./civil.ts";
import {freightTerms,spurCost,worldview,railPath,type Freight} from "./freight.ts";
import {electionInterval, reliefCost, foundingGovernment, marketWindow, marketPeriod, marketLot, marketLimit, traders, visitors, quote, type Government, type Market} from "./civil.ts";
import {arrival, leaderEvents, monthlyReports, surface, adjacent, homeSector, localCount, landmarks, seededRandom} from "./world.ts";
import {newRecruitPortrait, validRecruitPortrait, inheritedPortrait, portraitAppearance, type Appearance} from "./portraits.ts";

import {epochs as eras, technologies, gates, destinations, orbitalSiteBase, charters, campaignBriefs, type Stocks, type Technology} from "./campaign.ts";

type Difficulty = "standard"|"easy";

type MissionGoal = "explore"|"survey"|"outpost"|"core";
type Charter=keyof typeof charters;
type Flight={destination:number; crew:number[]; departure:number; arrives:number; goal:"survey"|"settle"; bonus:number};
type Campaign={core:boolean; concord:boolean; flights:Flight[]; status:Record<number,1|2>; charters:Record<number,Charter>};
const newCampaign=():Campaign=>({core:false,concord:false,flights:[],status:{},charters:{}});
type Mission = {target:number; crew:number[]; fleet:number[]; arrives:number; goal:MissionGoal; bonus:Stocks; route?:number[]; departure?:number};
type Loadout = Record<number,string[]>;
const modules: Record<string,{name:string; desc:string; cost:Stocks; slot:string}>={
  tracks:{name:"Terrain tracks",desc:"Remove the travel penalty on charted ice and ridges.",cost:{ore:8,alloy:2},slot:"chassis"},
  sonar:{name:"Ground sonar",desc:"Collect 4 Science while surveying.",cost:{ore:4,alloy:3},slot:"instrument"},
  drill:{name:"Core drill",desc:"Recover 6 Ore samples while surveying.",cost:{ore:10,alloy:3},slot:"instrument"},
  drone:{name:"Survey drones",desc:"Shorten fieldwork by one sol.",cost:{power:5,alloy:3},slot:"support"}
};

type RoomSpec = {name:string; cost:Stocks; jobs:string[]; beds?:number; desc?:string; output?:string; base?:number; input?:Stocks; epoch?:number; tech?:string; orbit?:"only"|"never"};
type Room = {type:string; level:number; slots:(number|null)[]; invested?:Stocks; buildDue?:number; upgradeDue?:number};
type Settler = {name:string; kind:string; job:string; trait:string; cost?:Stocks; epoch?:number; portrait?:string; parents?:[number,number]; appearance?:Appearance; inherited?:Record<string,number>};
type Person = {id:number; xp:number; ascended:boolean; joined?:number};
type FamilyRequest={parents:[number,number];sol:number;goal?:Aptitude};
type GrowthCycle={parents:[number,number];due:number;goal?:Aptitude};
type TradeOrder={resource:string;reserve:number;quantity:number;last:number};
type CrisisReport = {epoch:number; sol:number; leader:number};
type Assignment = {slot:number; id:number|null};
type RecruitmentRequest={job:string; kind:string; due:number};
const districts={
  industrial:{name:"Industrial district",epoch:1,tiles:12,terrain:"ridge",count:3,cost:{ore:80,alloy:45,power:25},
    buildings:["mine","forge","refinery","roverWorks","synthforge","shipWorks","solar","inductionForge","fluxArray","recoveryForge"]},
  civic:{name:"Civic district",epoch:1,tiles:10,terrain:"ice",count:2,cost:{food:55,alloy:35,coin:60},
    buildings:["hab","farm","dome","tavern","tradepost","embassy","chapterhouse"]},
  research:{name:"Research district",epoch:2,tiles:18,terrain:"ruin",count:2,cost:{alloy:60,power:45,coin:120},
    buildings:["lab","relay","fluxLab","archive","academy","archiveGrid"]}
};
type District=keyof typeof districts;
const districtSize=4;
type Aptitude="Analysis"|"Dexterity"|"Rapport";
type Projects={
  research?:string; contracts?:string[]; progress:Record<string,number>; commissioning?:{epoch:number;ready:number;points?:number};
  training?:{id:number;skill:Aptitude;site:number;bay:number;ready:number};
  trained:Record<number,Partial<Record<Aptitude,number>>>;
  expedition?:{ready:number;success:boolean}; attempts:number; recovered:boolean; relief?:{running:boolean; streak:number; record:number};
};
const blankProjects=():Projects=>({progress:{},trained:{},attempts:0,recovered:false});
export type Colony = {version:number; sol:number; epoch:number; difficulty:Difficulty; aidReceived:boolean; government:Government; market:Market; siteNames?:Record<number,string>; districtPlans?:Record<number,District[]>; projects?:Projects; freight?:Freight; turnLength?:1|7|28|336; resources:Stocks; campaign:Campaign; rooms:(Room|null)[]; sites:Record<number,(Room|null)[]>; crisisReports?:CrisisReport[]; crisisBaseline?:number;
  wear?:Record<number,number>;tradeOrders?:TradeOrder[];familyRequests?:FamilyRequest[];growth?:GrowthCycle;chapterGoal?:Aptitude;chapterVoteYear?:number;retired?:Record<number,number>;
  seed:string; recruitment:{cycle:number;nextId:number; offers:(Settler & {id:number; priorityUntil?:number})[];request?:RecruitmentRequest}; generated:Record<number,Settler>; missions:Mission[]; loadouts:Loadout; leader:Record<string,number>; firstReturn:boolean; crew:Person[]; sectors:number[]; tech:string[]; complete:boolean; conversations:Record<number,number>; log:{sol:number;text:string}[]};
"use strict";

export const Sim = (() => {
  const resources: Record<string,string> = {ore:"Ore", ice:"Ice", food:"Food", power:"Power", science:"Science", alloy:"Alloy", relic:"Relics", fuel:"Fuel", flux:"Flux", coin:"Galactic Coin", spice:"Spices", roverKit:"Rover kits", shipKit:"Ship components"};
  const epochs=eras.map(era=>era.name);
  const easySupplies:Stocks={ore:18,ice:18,food:24,power:20,alloy:10};
  const classes = ["Engineer", "Miner", "Grower", "Analyst", "Scout", "Empath"];
  const species = {
    Human: "Learns 2 XP per work sol",
    Cyborg: "+1 in Mines, Solar Arrays and Forges",
    Synth: "+1 in Labs, Forges and Relays",
    Vesperan: "+1 when working with a partner",
    Resonant: "+2 in Relays and Domes"
  };
  const rooms: Record<string, RoomSpec> = {
    hab: {name:"Habitat", cost:{alloy:5}, beds:3, jobs:[], desc:"Adds three crew berths."},
    solar: {name:"Solar Array", cost:{alloy:4}, jobs:["Engineer","Analyst"], output:"power", base:4},
    mine: {name:"Mine", cost:{alloy:4}, jobs:["Miner","Engineer"], output:"ore", base:2, input:{power:1}},
    farm: {name:"Hydroponics", cost:{alloy:4}, jobs:["Grower","Engineer"], output:"food", base:2, input:{ice:1,power:1}},
    lab: {name:"Lab", cost:{alloy:5}, jobs:["Analyst","Scout"], output:"science", base:1, input:{power:1}},
    forge: {name:"Forge", cost:{ore:12,power:4}, jobs:["Engineer","Miner"], output:"alloy", base:1, input:{ore:3,power:2}, epoch:1},
    hangar: {name:"Transport Hangar", cost:{ore:12,alloy:4}, jobs:[], desc:"Houses one rover per level. Fit modules from the hangar panel."},
    dome: {name:"Garden Dome", cost:{alloy:8,ore:6}, jobs:["Grower","Empath"], output:"food", base:5, input:{ice:1,power:2}, beds:2, epoch:1},
    academy:{name:"Specialist Academy",cost:{alloy:24,science:20,power:20},jobs:["Analyst"],desc:"Trains one specialist at a time.",epoch:3},
    chapterhouse:{name:"Lineage Chapterhouse",cost:{alloy:28,ore:20,power:20},jobs:["Analyst","Empath"],desc:"Hosts voluntary family formation and growth tanks.",epoch:4,tech:"chapterhouse"},
    inductionForge:{name:"Induction Forge",cost:{alloy:24,ore:28,power:20},jobs:["Engineer","Miner"],output:"alloy",base:9,input:{ore:5,power:4},epoch:3,tech:"fabrication"},
    fluxArray:{name:"Flux Array",cost:{alloy:32,flux:12},jobs:["Engineer","Analyst"],output:"power",base:15,input:{flux:1},epoch:4,tech:"fluxPhysics"},
    archiveGrid:{name:"Distributed Archive",cost:{alloy:48,flux:16,coin:180},jobs:["Analyst","Empath"],output:"science",base:29,input:{flux:3,power:6},epoch:5,tech:"archive"},
    recoveryForge:{name:"Recovered Fabrication Rig",cost:{alloy:20,power:15},jobs:["Engineer","Miner"],output:"alloy",base:12,input:{ore:5,power:5},epoch:3},
    tavern:{name:"Common Room & Tavern",cost:{ore:8,alloy:3},jobs:["Empath","Grower"],desc:"Serves communal drinks and meals. Uses 2 Food and 1 Ice per sol when staffed.",epoch:1,tech:"hospitality"},
    spiceGarden:{name:"Spice Garden",cost:{alloy:5,ore:6},jobs:["Grower","Analyst"],output:"spice",base:2,input:{ice:2,power:1},epoch:1,tech:"craftGoods"},
    roverWorks:{name:"Rover Workshop",cost:{ore:10,alloy:6},jobs:["Engineer","Miner"],output:"roverKit",base:1,input:{ore:4,alloy:2,power:2},epoch:1,tech:"craftGoods"},
    shipWorks:{name:"Ship Fittings Yard",cost:{alloy:12,ore:10},jobs:["Engineer","Analyst"],output:"shipKit",base:1,input:{alloy:4,fuel:2,power:4},epoch:3,tech:"shipGoods"},
    tradepost: {name:"Trade Post",cost:{ore:10,alloy:4},jobs:["Empath","Scout"],desc:"Staff to open the exchange to visiting traders.",epoch:1,tech:"tradeRoutes"},
    relay: {name:"Resonance Relay", cost:{alloy:9,ore:8}, jobs:["Analyst","Empath"], output:"science", base:5, input:{power:3}, epoch:2},
    refinery: {name:"Propellant Refinery",cost:{alloy:7,ore:8},jobs:["Engineer","Grower"],output:"fuel",base:3,input:{ice:3,power:4},epoch:2,tech:"propellant"},
    launch: {name:"Launch Complex",cost:{alloy:14,ore:12},jobs:["Engineer","Scout"],desc:"Staff to support one flight per building level.",epoch:2,tech:"massDriver",orbit:"never"},
    dock: {name:"Orbital Dock",cost:{alloy:15,fuel:6},jobs:["Engineer","Scout"],beds:2,desc:"Supports flights and launches folding ships when staffed.",epoch:3,tech:"orbHab",orbit:"only"},
    embassy: {name:"Embassy",cost:{alloy:16,food:12},jobs:["Empath","Analyst"],desc:"A staffed Embassy represents its galaxy in the Concord.",epoch:4,tech:"compacts",orbit:"only"},
    synthforge: {name:"Synthesis Foundry",cost:{alloy:16,fuel:8},jobs:["Engineer","Miner"],output:"alloy",base:9,input:{ore:5,fuel:2},epoch:4,tech:"synthesis"},
    fluxLab: {name:"Flux Laboratory",cost:{alloy:13,flux:4},jobs:["Analyst","Engineer"],output:"science",base:12,input:{flux:1,power:4},epoch:4,tech:"fluxPhysics"},
    gate: {name:"Transit Gate",cost:{alloy:28,flux:10},jobs:["Engineer","Analyst"],desc:"A staffed Gate supports travel across galaxies.",epoch:4,tech:"gateEngineering",orbit:"only"},
    archive: {name:"Quantum Archive",cost:{alloy:24,flux:8},jobs:["Analyst","Empath"],output:"science",base:18,input:{flux:2,power:8},epoch:5,tech:"archive"}
  };
  const settlers: Settler[] = [
    {name:"Mara Vale",kind:"Human",job:"Miner",trait:"Deliberate"},
    {name:"Ivo Chen",kind:"Human",job:"Engineer",trait:"Precise"},
    {name:"Nia Okafor",kind:"Human",job:"Grower",trait:"Resourceful"},
    {name:"Tess Rao",kind:"Human",job:"Analyst",trait:"Curious"},
    {name:"Kestrel",kind:"Cyborg",job:"Scout",trait:"Deliberate",cost:{food:5,alloy:2}},
    {name:"Sable-9",kind:"Synth",job:"Engineer",trait:"Precise",epoch:1,cost:{power:8,alloy:3}},
    {name:"Vir of the Reed",kind:"Vesperan",job:"Empath",trait:"Resourceful",epoch:1,cost:{food:8,relic:1}},
    {name:"Orin",kind:"Vesperan",job:"Miner",trait:"Precise",epoch:1,cost:{food:8,alloy:3}},
    {name:"Drift",kind:"Synth",job:"Analyst",trait:"Curious",epoch:2,cost:{power:12,alloy:4}}
  ];
  const terrain: Record<string,string> = {dust:"Dust basin", ridge:"Basalt ridge", ice:"Ice field", ruin:"Signal ruins", home:"Vesper colony"};
  const yields: Record<string,string> = {ice:"ice", ridge:"ore", ruin:"relic", dust:"food"};

  const ascensionCost = {science:18,relic:1};
  const goal = {science:30,relic:1};
  const roomOrder = ["solar","fluxArray","mine","inductionForge","recoveryForge","forge","farm","dome","refinery","synthforge","lab","relay","fluxLab","archive","archiveGrid","spiceGarden","roverWorks","shipWorks"];
  const newRoom = (type: string, ...slots: number[]): Room => ({type, level:1, slots:rooms[type].jobs.map((_, slot) => slots[slot] ?? null)});
  function fresh(seed=crypto.randomUUID().slice(0,8).toUpperCase(), difficulty:Difficulty="standard"): Colony {
    const state: Colony = {
      version:1, seed, turnLength:1, projects:blankProjects(), government:foundingGovernment(1), market:{period:0,used:{}}, difficulty:"standard", aidReceived:false, campaign:newCampaign(), recruitment:{cycle:-1,nextId:9,offers:[]}, generated:{}, missions:[], loadouts:{}, leader:{}, firstReturn:false, sol:1, epoch:0, resources:{ore:8,ice:14,food:12,power:12,science:0,alloy:14,relic:0,fuel:0,flux:0,coin:0,spice:0,roverKit:0,shipKit:0},
      sites:{}, rooms:[newRoom("hab"),newRoom("solar",1),newRoom("farm",2),null,newRoom("mine",0),newRoom("lab",3),...Array(6).fill(null)],
      crew:settlers.slice(0,4).map((_,id)=>({id,xp:0,ascended:false,joined:1})),
      sectors:surface(seed).map((_,id)=>id===12 ? 2 : 0), tech:[], complete:false, conversations:{},
      log:[{sol:1,text:"Vesper Colony has landed. Explore the sector east of Vesper, then survey its ice reserves and send a development team."}]
    };
    refreshOffers(state);
    state.government.founding=true;
    state.crisisBaseline=-1;
    setDifficulty(state,difficulty);
    return state;
  }
  const canPay = (state: Colony,cost: Stocks) => Object.entries(cost).every(([key,value])=>state.resources[key]>=value);
  function transfer(state: Colony, values: Stocks, direction: number) {
    for(const [key,value] of Object.entries(values)) state.resources[key]+=direction*value;
  }
  function note(state: Colony,text: string) {
    state.log.unshift({sol:state.sol,text});
    state.log.length=Math.min(24,state.log.length);
  }
  const canReceiveAid=(state:Colony)=>state.epoch<2&&!state.aidReceived;
  function setDifficulty(state:Colony,difficulty:Difficulty) {
    if(difficulty!=="standard"&&difficulty!=="easy") return false;
    state.difficulty=difficulty;
    if(difficulty==="easy" && canReceiveAid(state)) {
      transfer(state,easySupplies,1);
      state.aidReceived=true;
      note(state,"A relief lander delivered extra Ore, Ice, Food, Power and Alloy.");
    }
    return true;
  }
  const level = (person: Person) => Math.min(4,1+Math.floor(person.xp/6));
  const member = (state: Colony,id:number) => settlers[id]??state.generated[id];
  const kind = (state: Colony,person: Person) => person.ascended ? "Resonant" : member(state,person.id).kind;
  const layout = (state:Colony,site:number) => site===homeSector?state.rooms:state.sites[site];
  const layouts = (state:Colony) => [state.rooms,...Object.values(state.sites)];
  const allRooms = (state:Colony) => layouts(state).flat().filter(room=>!room?.buildDue);
  const siteName = (site:number,state?:Colony) => state?.siteNames?.[site]??destinations[site-orbitalSiteBase]?.name??landmarks.get(site)??"Sector "+(site+1);
  const capacity = (state: Colony) => allRooms(state).reduce((sum,room)=>sum+(room ? (rooms[room.type].beds||0)+(rooms[room.type].beds ? room.level-1 : 0) : 0),
    1+Number(state.tech.includes("habSystems"))*2+Number(state.tech.includes("orbHab"))*3+
      Object.values(state.campaign.charters).filter(charter=>charter==="habitat").length*2);
  const jobsFor=(room:Room)=>room.level===3&&rooms[room.type].output?
    [...rooms[room.type].jobs,rooms[room.type].jobs[0]]:rooms[room.type].jobs;
  function operatingCost(room:Room):Stocks {
    return Object.fromEntries(Object.entries(rooms[room.type].input??{}).map(([id,value])=>
      [id,value+room.level-1]));
  }
  function aptitudes(state:Colony,id:number,profile=member(state,id)) {
    const {name,job,kind}=profile;
    const trained=state.projects?.trained[id];
    const rand=seededRandom(state.seed+"/aptitude/"+id+"/"+name);
    const scores={
      Analysis: 8+Math.floor(rand()*5)+Number(["Analyst","Engineer"].includes(job))*3+Number(kind==="Synth")*2+(trained?.Analysis??0),
      Dexterity: 8+Math.floor(rand()*5)+Number(["Scout","Miner","Grower"].includes(job))*3+Number(kind==="Cyborg")*2+(trained?.Dexterity??0),
      Rapport: 8+Math.floor(rand()*5)+Number(job==="Empath")*3+Number(kind==="Vesperan")*2+(trained?.Rapport??0)
    };
    if(profile.inherited) for(const key of ["Analysis","Dexterity","Rapport"] as const) scores[key]=profile.inherited[key]+(trained?.[key]??0);
    return scores;
  }
  function aptitudeBonus(state:Colony,id:number,job:string) {
    const score=aptitudes(state,id);
    const value=job==="Empath"?score.Rapport:["Analyst","Engineer"].includes(job)?score.Analysis:score.Dexterity;
    return Math.max(0,Math.floor((value-10)/3));
  }
  function candidates(state:Colony,room:Room,slot:number) {
    const job=jobsFor(room)[slot];
    const assigned=new Set(allRooms(state).flatMap(room=>room?.slots??[]));
    const rank=(id:number)=>[Number(away(state,id)),Number(member(state,id).job!==job),Number(assigned.has(id)), -aptitudeBonus(state,id,job)];
    return [...state.crew].sort((a,b)=>{
      const order=rank(a.id), other=rank(b.id);
      for(const [i,n] of order.entries()) if(n!==other[i]) return n-other[i];
      return b.xp-a.xp||a.id-b.id;
    });
  }
  function idleWorkers(state:Colony) {
    const assigned=new Set(allRooms(state).flatMap(room=>room?.slots??[]));
    return state.crew.filter(person=>!assigned.has(person.id)&&!away(state,person.id));
  }
  function staffingOpportunity(state:Colony) {
    const idle=idleWorkers(state);
    for(const site of [homeSector,...Object.keys(state.sites).map(Number)]) {
      const bays=layout(state,site);
      for(const [bay,room] of bays.entries()) {
        if(!room||room.buildDue) continue;
        const slot=room.slots.findIndex((id,slot)=>id===null&&idle.some(person=>member(state,person.id).job===jobsFor(room)[slot]));
        if(slot>=0) return {site,bay,slot,person:idle.find(person=>member(state,person.id).job===jobsFor(room)[slot])!};
      }
    }
  }
  function assignmentBonus(state:Colony,room:Room,slot:number,id:number,siteRooms:Colony["rooms"]) {
    if(!rooms[room.type].output||away(state,id)) return 0;
    const empty={...room,slots:room.slots.map((person,index)=>index===slot||person===id?null:person)};
    const filled={...empty,slots:[...empty.slots]};
    filled.slots[slot]=id;
    const preview=(replacement:Room)=>production(state,replacement,siteRooms.map(item=>item===room?replacement:item)).total;
    return preview(filled)-preview(empty);
  }
  function production(state: Colony,room: Room,siteRooms=state.rooms) {
    if(room.buildDue) return {total:0,bonuses:[]};
    const spec=rooms[room.type];
    const available=room.slots.map(id=>id!==null && !away(state,id) ? id : null);
    const staffed=available.filter(id=>id!==null);
    if (!spec.output || (!staffed.length && room.type!=="solar")) return {total:0, bonuses:[]};
    let total=(spec.base??0)+(room.level-1)*2;
    const bonuses=[];
    for (const [slot,id] of available.entries()) {
      if(id===null) continue;
      const person=state.crew.find(member=>member.id===id);
      if(!person) continue;
      const {job,trait,name}=member(state,id);
      const origin=kind(state,person);
      const specialist=jobsFor(room)[slot]===job;
      const speciesBonus=(origin==="Cyborg" && ["mine","solar","forge"].includes(room.type)) ||
        (origin==="Synth" && ["lab","forge","relay"].includes(room.type)) || (origin==="Vesperan" && staffed.length>1);
      const traitBonus=(trait==="Precise" && specialist) || (trait==="Resourceful" && spec.output==="food") ||
        (trait==="Curious" && spec.output==="science") || (trait==="Deliberate" && spec.output==="ore");
      const aptitude=aptitudeBonus(state,id,jobsFor(room)[slot]);
      total+=1+aptitude;
      if(aptitude) bonuses.push(name+" · aptitude +"+aptitude);
      if(specialist) { total+=level(person); bonuses.push(name+" · matching slot +"+level(person)); }
      if(speciesBonus) { total++; bonuses.push(name+" · "+origin+" +1"); }
      if(origin==="Resonant" && ["relay","dome"].includes(room.type)) { total+=2; bonuses.push(name+" · resonance +2"); }
      if(traitBonus) { total++; bonuses.push(name+" · "+trait+" +1"); }
    }
    if(available.every((id,i)=>id!==null && member(state,id).job===jobsFor(room)[i])) {
      total+=2; bonuses.push("Complementary specialists +2");
    }
    const position=siteRooms.indexOf(room);
    const left=position % 4>0 ? siteRooms[position-1] : null;
    const right=position % 4<3 ? siteRooms[position+1] : null;
    if((room.type==="forge" && [left,right].some(other=>other?.type==="mine"&&!other.buildDue)) ||
       (room.type==="dome" && [left,right].some(other=>other?.type==="hab"&&!other.buildDue))) {
      total+=2; bonuses.push("Adjacent infrastructure +2");
    }
    if(spec.output==="food" && state.tech.includes("recycling")) { total+=2; bonuses.push("Closed-loop irrigation +2"); }
    for(const [type,technology,amount,label] of [
      ["solar","grid",2,"Grid storage"],["dome","biomes",3,"Controlled biomes"],
      ["forge","fabrication",2,"Precision fabrication"],["relay","resonanceStudies",2,"Resonance studies"]
    ] as const) {
      if(room.type===type && state.tech.includes(technology)) {total+=amount;bonuses.push(label+" +"+amount);}
    }
    if(governmentForm(state)==="kaiser"&&staffed.length&&["ore","alloy"].includes(spec.output)) {
      total++;bonuses.push("Kaiser industrial directive +1");
    }
    if(state.government.policy==="science"&&spec.output==="science"&&staffed.length) {
      total++;bonuses.push("Open research +1");
    }
    if(spec.output==="science"&&staffed.length&&commandPerks(state).includes("scholar")) {
      total++;bonuses.push("Research patron +1");
    }
    return {total,bonuses};
  }
  const upkeep = (state: Colony) => ({food:state.crew.filter(person=>!away(state,person.id)&&kind(state,person)!=="Synth").length, power:state.crew.filter(person=>!away(state,person.id)&&kind(state,person)==="Synth").length, ice:1});
  function tick(state: Colony, forecast=false, usage?:Stocks,
      onBreakthrough?:(discovery:{tech:Technology; researcher?:number; commissioned:boolean})=>void) {
    state.sol++;
    const active=new Set();
    function consume(inputs:Stocks) {
      transfer(state,inputs,-1);
      if(usage) for(const [id,n] of Object.entries(inputs)) usage[id]=(usage[id]??0)+n;
    }
    const scienceBefore=state.resources.science;
    const goalAtStart=hasResearchGoal(state);
    const labStaff=new Set<number>();
    const map=surface(state.seed);
    let receivedIce=false;
    for(const [i,status] of state.sectors.entries()) {
      if(status!==2 || i===homeSector) continue;
      const key=yields[map[i]];
      if(key==="ice") receivedIce=true;
      if(key && key!=="relic") state.resources[key]+= key==="ice" ? 4 : 3;
    }
    for(const [id,destination] of destinations.entries()) {
      if(state.campaign.status[id]!==2) continue;
      transfer(state,destination.yield,1);
      const charter=state.campaign.charters[id];
      if(charter) transfer(state,charters[charter].yield,state.tech.includes("deepCharters")?2:1);
    }
    for(const type of roomOrder) {
      for(const siteRooms of layouts(state)) {
        for(const room of siteRooms.filter((item): item is Room=>item?.type===type)) {
          const spec=rooms[type];
          const {total}=production(state,room,siteRooms);
          if(!spec.output || !total || !canPay(state,operatingCost(room))) continue;
          consume(operatingCost(room));
          state.resources[spec.output]+=total;
          if(spec.output==="science") for(const id of room.slots) if(id!==null&&!away(state,id)) labStaff.add(id);
          room.slots.filter(id=>id!==null&&!away(state,id)).forEach(id=>active.add(id));
        }
      }
    }

    const needs: Stocks=upkeep(state);
    const tavern=staffedType(state,"tavern")&&canPay(state,{food:needs.food+2,ice:needs.ice+1});
    if(tavern) consume({food:2,ice:1});
    const shortage=Object.keys(needs).filter(key=>state.resources[key]<needs[key]);
    consume(Object.fromEntries(Object.entries(needs).map(([id,n])=>[id,Math.min(n,state.resources[id])])));
    const relief=state.projects?.relief;
    if(relief?.running) {
      if(!shortage.length&&canPay(state,reliefShipment)) {
        consume(reliefShipment);
        relief.streak++;
        relief.record=Math.max(relief.record,relief.streak);
        if(relief.streak===30) note(state,"The relief network delivered thirty consecutive shipments.");
      } else {
        relief.streak=0;
        relief.running=false;
        note(state,"Relief shipments paused after a supply shortfall.");
      }
    }
    processFreight(state,usage);
    processTradeOrders(state,usage);
    resolveMissions(state);
    resolveFlights(state);
    if(!goalAtStart) state.resources.science=scienceBefore;
    const researcher=[...labStaff].find(id=>member(state,id).job==="Analyst")??labStaff.values().next().value;
    const discovery=progressProjects(state);
    for(const [site,roomsAtSite] of [[homeSector,state.rooms] as const,...Object.entries(state.sites).map(([id,bays])=>[Number(id),bays] as const)]) {
      for(const room of roomsAtSite) {
        if(room?.buildDue&&room.buildDue<=state.sol) {
          delete room.buildDue;
          note(state,rooms[room.type].name+" completed at "+siteName(site,state)+".");
        }
        if(room?.upgradeDue&&room.upgradeDue<=state.sol) {
          delete room.upgradeDue;
          room.level++;
          if(jobsFor(room).length>room.slots.length) room.slots.push(null);
          note(state,rooms[room.type].name+" upgraded at "+siteName(site,state)+".");
        }
      }
    }
    if(discovery&&!forecast) onBreakthrough?.({...discovery,researcher:discovery.commissioned?undefined:researcher});
    if(forecast) return shortage;
    govern(state,shortage,tavern);
    processLifeCycles(state);
    recordCrisis(state,receivedIce);
    refreshOffers(state);
    if(shortage.length) note(state,"Rationing "+shortage.map(key=>resources[key]).join(" and ")+". The crew earns no experience this sol.");
    else for(const person of state.crew) {
      if(!active.has(person.id)) continue;
      const old=level(person);
      person.xp=Math.min(18,person.xp+(kind(state,person)==="Human" ? 2 : 1));
      if(level(person)>old) note(state,member(state,person.id).name+" reached level "+level(person)+".");
    }
    return shortage;
  }
  const canExplore = (state:Colony,id:number) => state.sectors[id]===0 && adjacent(id).some(other=>state.sectors[other]>0);
  const canSurvey = (state:Colony,id:number) => state.sectors[id]===3;
  const missionGoal = (state:Colony,id:number):MissionGoal|null =>
    canExplore(state,id)?"explore":canSurvey(state,id)?"survey":state.sectors[id]===1?"outpost":null;
  function routeTo(state:Colony,target:number,tracks=false,deep=false) {
    if(!missionGoal(state,target) && !deep) return;
    const terrain=surface(state.seed);
    const frontier=[homeSector,...Object.keys(state.sites).map(Number).filter(id=>id<orbitalSiteBase)];
    const distances=new Map(frontier.map(id=>[id,0]));
    const previous=new Map<number,number>();
    while(frontier.length) {
      frontier.sort((a,b)=>distances.get(b)!-distances.get(a)!);
      const current=frontier.pop()!;
      if(current===target) {
        const path=[target];
        let tail=previous.get(target);
        while(tail!==undefined) {path.unshift(tail);tail=previous.get(tail);}
        return {path,effort:distances.get(target)!};
      }
      for(const next of adjacent(current)) {
        if(next!==target && !state.sectors[next]) continue;
        const rough=state.sectors[next]>0 && (terrain[next]==="ridge" || terrain[next]==="ice");
        const effort=distances.get(current)!+(rough&&!tracks?2:1);
        if(effort>=(distances.get(next)??Infinity)) continue;
        distances.set(next,effort);
        previous.set(next,current);
        if(!frontier.includes(next)) frontier.push(next);
      }
    }
  }
  const away = (state:Colony,id:number) => state.projects?.training?.id===id || state.missions.some(mission=>mission.crew.includes(id)) ||
    state.campaign.flights.some(flight=>flight.crew.includes(id));
  const commandUpgrades={
    liaison:{name:"Recruitment liaison",desc:"+3 recruitment power while in office.",cost:{ore:12,power:16}},
    scholar:{name:"Research patron",desc:"+1 Science per staffed research room while in office.",cost:{ore:20,alloy:6}},
    welfare:{name:"Welfare coordinator",desc:"+10 to the colony's sustainable happiness while in office.",cost:{food:24,ice:8}}
  };
  type CommandPerk=keyof typeof commandUpgrades;
  const commandPerks=(state:Colony)=>state.government.upgrades?.[state.government.leader]??[];
  const recruitmentPower = (state:Colony) => Math.max(1,capacity(state)-1+Number(state.tech.includes("comms"))*2+Number(commandPerks(state).includes("liaison"))*3);
  const recruitmentOfferLimit=(state:Colony)=>Math.min(8,1+Math.floor(recruitmentPower(state)/2));
  const recruitmentInterval=(state:Colony)=>Math.max(3,8-Math.floor(recruitmentPower(state)/2));
  const origins=["Human","Cyborg","Synth","Vesperan"];
  const recruitmentCost:Stocks={power:8,ore:6};
  function requestRecruit(state:Colony,job:string,kind:string) {
    if(!state.tech.includes("comms")||state.recruitment.request||!classes.includes(job)||
       (kind!==""&&!origins.includes(kind))||!canPay(state,recruitmentCost)) return false;
    transfer(state,recruitmentCost,-1);
    state.recruitment.request={job,kind,due:state.sol+Math.max(2,recruitmentInterval(state)-1)};
    note(state,"Recruitment request sent · "+job+(kind?" / "+kind:"")+".");
    return true;
  }
  function refreshOffers(state:Colony) {
    const interval=recruitmentInterval(state);
    const refresh=state.recruitment;
    const candidate=(preferences?:RecruitmentRequest)=>{
      const next=arrival(state.seed,refresh.nextId++,state.epoch,preferences?.kind);
      const cost:Stocks=next.kind==="Synth"?{power:8,ore:4}:{food:6,ore:3};
      const portrait=newRecruitPortrait(next.id,state.seed,next.kind);
      return {...next,job:preferences?.job??next.job,cost,...(portrait?{portrait}:{})};
    };
    if(refresh.cycle<0||state.sol>=refresh.cycle+interval) {
      refresh.cycle=state.sol;
      const reserved=refresh.offers.filter(offer=>(offer.priorityUntil??0)>state.sol);
      const vacancies=Math.max(0,recruitmentOfferLimit(state)-reserved.length);
      refresh.offers=[...reserved,...Array.from({length:vacancies},()=>candidate())];
    }
    if(refresh.request && state.sol>=refresh.request.due) {
      const match={...candidate(refresh.request),priorityUntil:state.sol+2*interval};
      refresh.offers=[match,...refresh.offers].slice(0,Math.max(1,recruitmentOfferLimit(state)));
      note(state,match.name+" responded to the recruitment request.");
      delete refresh.request;
    }
  }
  function fleet(state:Colony) {
    return state.rooms.flatMap((room,bay)=>room?.type==="hangar"&&!room.buildDue?
      Array.from({length:room.level},(_,slot)=>bay*3+slot):[]);
  }
  const inUse = (state:Colony,id:number) => state.missions.some(mission=>mission.fleet.includes(id));
  const roverWear=(state:Colony,id:number)=>state.wear?.[id]??0;
  const serviceCost=(state:Colony,id:number):Stocks=>({ore:Math.ceil(roverWear(state,id)/20),power:2});
  const ruinsSurveyed=(state:Colony)=>surface(state.seed).some((type,id)=>type==="ruin"&&[1,2].includes(state.sectors[id]));
  const canCore=(state:Colony,target:number)=>!state.campaign.core && state.tech.includes("deepAccess") &&
    [1,2].includes(state.sectors[target]) && surface(state.seed)[target]==="ruin" && !state.missions.some(mission=>mission.goal==="core");
  const expeditionSpecialist=(mode:MissionGoal)=>mode==="outpost"||mode==="core"?"Miner":mode==="survey"?"Analyst":"Scout";
  function expeditionPerks(state:Colony,id:number,mode:MissionGoal,others:number[],rovers:number[]) {
    const job=member(state,id).job;
    const jobs=others.map(person=>member(state,person).job);
    const effects:string[]=[];
    if(!jobs.includes(job)) {
      if(job===expeditionSpecialist(mode)) {
        const drone=rovers.some(rover=>state.loadouts[rover]?.includes("drone"));
        if(!drone||mode==="outpost"||mode==="core") effects.push("−1 field sol");
        if(mode==="survey") effects.push("+2 Science");
      }
      if(job==="Engineer") effects.push("−2 Power");
      if(job==="Grower") effects.push("−2 Food");
      if(job==="Empath") effects.push("−1 Food with partner");
      if(job==="Miner"&&mode==="survey"&&rovers.some(rover=>state.loadouts[rover]?.includes("drill"))) effects.push("+2 Ore");
    }
    if(member(state,id).kind==="Synth") effects.push("No food ration");
    return effects;
  }
  function estimate(state:Colony,target:number,crew:number[],rovers:number[],deep=false) {
    const mode=deep?(canCore(state,target)?"core":null):missionGoal(state,target);
    const footBusy=state.missions.some(mission=>!mission.fleet.length);
    if(!mode || state.missions.some(mission=>mission.target===target) || (rovers.length===0 && footBusy) ||
      new Set(crew).size!==crew.length || new Set(rovers).size!==rovers.length ||
      crew.length<1 || crew.length>2+rovers.length*2 || rovers.length>crew.length ||
      crew.some(id=>!state.crew.some(person=>person.id===id)||away(state,id)) ||
      rovers.some(id=>!fleet(state).includes(id)||inUse(state,id)||roverWear(state,id)>=100)) return;
    const jobs=crew.map(id=>member(state,id).job);
    const fittings=new Set(rovers.flatMap(id=>state.loadouts[id]??[]));
    const route=routeTo(state,target,fittings.has("tracks"),deep);
    if(!route) return;
    const distance=route.path.length-1;
    const travel=Math.max(1,Math.ceil(route.effort/(1+rovers.length)));
    const specialist=expeditionSpecialist(mode);
    const field=Math.max(0,(mode==="core"?4:mode==="outpost"?2:1)-Number(jobs.includes(specialist))-Number(fittings.has("drone")));
    const duration=travel+field;
    const supplies:Stocks={
      food:Math.max(1,crew.filter(id=>member(state,id).kind!=="Synth").length*duration
        -Number(jobs.includes("Grower"))*2-Number(jobs.includes("Empath")&&crew.length>1)-Number(state.tech.includes("surveyMethods"))),
      power:Math.max(1,2+rovers.length+distance-Number(jobs.includes("Engineer"))*2)
    };
    if(mode==="outpost") supplies.alloy=1;
    if(mode==="core") supplies.alloy=3;
    const bonus:Stocks={};
    if(mode==="survey") {
      const samples=Number(fittings.has("sonar"))*(state.tech.includes("remote")?7:4)+Number(jobs.includes("Analyst"))*2;
      if(samples) bonus.science=samples;
    }
    if(mode==="survey" && fittings.has("drill")) bonus.ore=6+Number(jobs.includes("Miner"))*2;
    return {duration,supplies,bonus,distance,route:route.path,goal:mode} as const;
  }
  function dispatch(state:Colony,target:number,crew:number[],rovers:number[],deep=false) {
    const plan=estimate(state,target,crew,rovers,deep);
    if(!plan || !canPay(state,plan.supplies)) return false;
    transfer(state,plan.supplies,-1);
    state.missions.push({target,crew:[...crew],fleet:[...rovers],arrives:state.sol+plan.duration,departure:state.sol,route:plan.route,goal:plan.goal,bonus:plan.bonus});
    note(state,"Expedition dispatched to sector "+(target+1)+". Returns on sol "+(state.sol+plan.duration)+".");
    return true;
  }
  function resolveMissions(state:Colony) {
    for(const mission of state.missions.filter(item=>item.arrives<=state.sol)) {
      for(const id of mission.fleet) {
        const wear=state.wear??={};
        wear[id]=Math.min(100,roverWear(state,id)+Math.max(10,Math.min(40,(mission.route?.length??2)*5)));
      }
      const terrainType=surface(state.seed)[mission.target];
      const sector=mission.target+1;
      if(mission.goal==="core") {
        state.campaign.core=true;
        note(state,"A crew returned from below "+siteName(mission.target,state)+" with a resonant core.");
      } else if(mission.goal==="outpost") {
        state.sectors[mission.target]=2;
        state.sites[mission.target]=Array<Room|null>(8).fill(null);
        note(state,siteName(mission.target,state)+" has been developed. Its settlement tab is open.");
      } else if(mission.goal==="explore") {
        state.sectors[mission.target]=3;
        note(state,"Expedition charted "+siteName(mission.target,state)+". A survey can now identify deposits.");
      } else {
        state.sectors[mission.target]=1;
        const relic=terrainType==="ruin";
        if(relic) state.resources.relic++;
        note(state,"Expedition surveyed sector "+sector+" · "+terrain[terrainType]+(relic?" and one relic.":"."));
      }
      transfer(state,mission.bonus,1);
      for(const id of mission.crew) {
        const person=state.crew.find(member=>member.id===id);
        if(person) person.xp=Math.min(18,person.xp+1);
      }
      state.firstReturn=true;
    }
    state.missions=state.missions.filter(item=>item.arrives>state.sol);
  }
  function moraleDrivers(state:Colony,tavern=staffedType(state,"tavern")&&canPay(state,{food:upkeep(state).food+2,ice:2})) {
    const need=upkeep(state);
    return [
      {label:"Emergency reserves low",delta:state.resources.food<need.food||state.resources.ice<need.ice?-15:0},
      {label:"Reserves for several sols",delta:state.resources.food>=need.food*3&&state.resources.ice>=6?10:0},
      {label:"Crowded housing",delta:state.epoch>=1&&state.crew.length>=capacity(state)?-10:0},
      {label:"Idle specialists",delta:-Math.min(15,idleWorkers(state).length*3)},
      {label:"Garden Dome in operation",delta:staffedType(state,"dome")?10:0},
      {label:"Phage therapeutics",delta:state.tech.includes("phageTherapy")?5:0},
      {label:"Tavern serving meals",delta:tavern?15:0},
      {label:"Public reserves policy",delta:state.government.policy==="reserves"&&state.resources.food>=need.food*3&&state.resources.ice>=6?5:0},
      {label:"Civic policy",delta:state.government.policy==="civic"&&tavern?5:0},
      {label:"Local stewardship",delta:state.government.policy==="compact"?5:0},
      {label:"Welfare coordinator",delta:commandPerks(state).includes("welfare")?10:0},
      {label:"Broken freight commitments",delta:-Math.min(15,(state.freight?.missed??0)*5)}
    ];
  }
  const moraleTarget=(state:Colony,tavern?:boolean)=>Math.max(15,Math.min(100,65+moraleDrivers(state,tavern).reduce((sum,item)=>sum+item.delta,0)));
  const crewWorldview=(state:Colony,id:number)=>worldview(state.seed,id,member(state,id).job);
  const freightOpen=(state:Colony)=>state.epoch>=1&&state.tech.includes("tradeRoutes")&&state.tech.includes("craftGoods");
  const governmentForm=(state:Colony)=>state.government.form??"council";
  function convictions(state:Colony,id:number,profile=member(state,id)):Convictions {
    const job=profile.job;
    const random=seededRandom(state.seed+"/convictions/"+id);
    const values=convictionKeys.map(key=>Math.min(4,Math.floor(random()*4)+Number(
      key==="Representation"?job==="Empath":key==="Security"?["Miner","Grower"].includes(job):
      key==="Discovery"?["Analyst","Engineer","Scout"].includes(job):job==="Grower")));
    if(profile.parents) {
      const family=profile.parents.map(parent=>convictions(state,parent));
      for(const [index,key] of convictionKeys.entries()) values[index]=Math.round(values[index]*.75+(family[0][key]+family[1][key])*.125);
    }
    return Object.fromEntries(convictionKeys.map((key,i)=>[key,values[i]])) as Convictions;
  }
  function applicantProfile(state:Colony,id:number) {
    const applicant=state.recruitment.offers.find(offer=>offer.id===id);
    if(!applicant) return;
    const beliefs=convictions(state,id,applicant);
    const crewDistance=state.crew.reduce((sum,person)=>{
      const peer=convictions(state,person.id);
      return sum+convictionKeys.reduce((distance,key)=>distance+Math.abs(beliefs[key]-peer[key]),0);
    },0);
    const crew=Math.round(100*(1-crewDistance/(Math.max(1,state.crew.length)*convictionKeys.length*4)));
    const representation=100-25*Math.abs(beliefs.Representation-governments[governmentForm(state)].representation);
    const policy=state.government.policy;
    const regime=policy?Math.round((representation+beliefs[policies[policy].priority]*25)/2):representation;
    const vacancies=allRooms(state).reduce((sum,room)=>sum+(room?room.slots.filter((worker,slot)=>worker===null&&jobsFor(room)[slot]===applicant.job).length:0),0);
    return {aptitudes:aptitudes(state,id,applicant),convictions:beliefs,worldview:worldview(state.seed,id,applicant.job),
      crew,regime,synergy:Math.round((crew+regime)/2),vacancies};
  }
  function convictionSummary(state:Colony):Convictions {
    return Object.fromEntries(convictionKeys.map(key=>[key,Math.round(state.crew.reduce((sum,person)=>
      sum+convictions(state,person.id)[key],0)*25/Math.max(1,state.crew.length))])) as Convictions;
  }
  function individualApproval(state:Colony,id:number) {
    const score=convictions(state,id);
    const form=governments[governmentForm(state)];
    const policy=state.government.policy;
    const alignment=16-Math.abs(score.Representation-form.representation)*7+(policy?score[policies[policy].priority]*4:0);
    return Math.max(0,Math.min(100,Math.round(20+state.government.happiness*.55+alignment+
      (state.government.trust??0)-(state.freight?.missed??0)*6)));
  }
  const approval=(state:Colony)=>Math.round(state.crew.reduce((sum,person)=>sum+individualApproval(state,person.id),0)/Math.max(1,state.crew.length));
  function authorise(state:Colony,yes:number,total:number) {
    const form=governmentForm(state);
    const majority=yes*2>total;
    const passed=majority||form==="kaiser"||(form==="governor"&&yes*2===total);
    if(passed&&!majority) state.government.trust=Math.max(-28,(state.government.trust??0)-(form==="kaiser"?9:3));
    return passed;
  }
  const policyAvailable=(state:Colony,id:Policy)=>state.epoch>=policies[id].epoch&&
    (!policies[id].tech||state.tech.includes(policies[id].tech!));
  function freightBallots(state:Colony) {
    const kitsReady=state.resources.roverKit>=freightTerms.kits||staffedType(state,"roverWorks");
    const secure=state.resources.food>=upkeep(state).food*3&&state.resources.ice>=6;
    return state.crew.map(person=>{
      const score=convictions(state,person.id);
      if(!kitsReady) return {id:person.id,yes:false,reason:"Prove we can make the kits before accepting."};
      if(!secure&&score.Security>=2) return {id:person.id,yes:false,reason:"Protect our food and water reserves first."};
      const yes=secure||score.Discovery+score.Security>=score.Stewardship+2;
      return {id:person.id,yes,reason:yes?"A rail link gives the workshop a reliable buyer.":"Protect supplies for local projects."};
    });
  }

  function freightStage(deal:Freight) {
    if(!deal.yes) return "Rejected";
    if(!deal.built) return "Approved";
    if(deal.missed>=2) return "Terminated";
    if(deal.delivered>=freightTerms.weeks) return "Fulfilled";
    return "Shipping";
  }
  function processFreight(state:Colony,usage?:Stocks) {
    const deal=state.freight;
    if(!deal||freightStage(deal)!=="Shipping"||state.sol<deal.due) return;
    if(state.resources.roverKit>=freightTerms.kits) {
      state.resources.roverKit-=freightTerms.kits;
      if(usage) usage.roverKit=(usage.roverKit??0)+freightTerms.kits;
      state.resources.coin+=freightTerms.payment+(state.government.policy==="exports"?8:0);
      deal.delivered++;
      note(state,freightStage(deal)==="Fulfilled"?"Freight Cooperative contract fulfilled. The spur remains in service.":"Weekly rover kit delivery accepted by the Freight Cooperative.");
    } else {
      deal.missed++;
      note(state,freightStage(deal)==="Terminated"?"The Freight Cooperative terminated the contract after two missed deliveries.":"The Freight Cooperative recorded a missed delivery.");
    }
    deal.due+=freightTerms.interval;
  }
  function changeLeader(state:Colony,type:"election"|"recall") {
    const government=state.government;
    const former=government.leader;
    const successor=state.crew.filter(person=>person.id!==former&&!away(state,person.id))
      .sort((a,b)=>(b.xp-a.xp)+3*(Number(member(state,b.id).job==="Empath")-Number(member(state,a.id).job==="Empath"))||a.id-b.id)[0];
    const misses=state.freight?.missed??0;
    const support=approval(state);
    const supporters=state.crew.filter(person=>individualApproval(state,person.id)>=55).length;
    if(type==="election"&&misses) note(state,"Challengers cited missed Freight Cooperative deliveries in the election.");
    const replace=(type==="recall"?support<40:supporters*2<=state.crew.length)&&successor;
    if(type==="recall"&&!replace) return;
    if(replace) government.leader=successor.id;
    government.events.unshift({sol:state.sol,type,previous:former,leader:government.leader,happiness:government.happiness,votes:supporters,voters:state.crew.length,convictions:convictionSummary(state)});
    government.events.length=Math.min(16,government.events.length);
    if(type==="recall") government.lastRecall=state.sol;
    if(replace) {
      government.happiness=Math.min(100,government.happiness+9);
      note(state,member(state,government.leader).name+" took command "+(type==="election"?"in the annual election.":"after a vote of no confidence."));
    } else note(state,member(state,former).name+" retained command in the annual election.");
  }
  function govern(state:Colony,shortage:string[],tavern:boolean) {
    const government=state.government;
    const change=shortage.length?-Math.min(8,3+shortage.length):Math.sign(moraleTarget(state,tavern)-government.happiness);
    government.happiness=Math.max(0,Math.min(100,government.happiness+change));
    government.distressSols=government.happiness<=25?government.distressSols+1:0;
    if(state.sol>=government.nextElection) {
      changeLeader(state,"election");
      government.nextElection+=electionInterval;
    } else if(government.distressSols>=12 && (!government.lastRecall||state.sol-government.lastRecall>=56)) changeLeader(state,"recall");
    if(government.distressSols>=21&&government.happiness<=18&&state.crew.length>4&&
       (!government.lastDeparture||state.sol-government.lastDeparture>=28)) {
      const leaving=state.crew.filter(person=>person.id>=4&&person.id!==government.leader&&!away(state,person.id))
        .sort((a,b)=>a.xp-b.xp||b.id-a.id)[0];
      if(leaving) {
        for(const room of allRooms(state)) if(room) room.slots=room.slots.map(id=>id===leaving.id?null:id);
        delete state.conversations[leaving.id];
        state.crew=state.crew.filter(person=>person.id!==leaving.id);
        government.lastDeparture=state.sol;
        note(state,member(state,leaving.id).name+" left the colony after prolonged distress.");
      }
    }
  }
  const tradeOpen=(state:Colony)=>staffedType(state,"tradepost");
  function tradeQuote(state:Colony,trader:number,resource:string,side:"buy"|"sell") {
    const price=quote(state.seed,state.sol,state.epoch,trader,resource,side);
    if(price===undefined) return;
    const key=trader+"/"+resource+"/"+side;
    const used=state.market.period===marketWindow(state.sol)?state.market.used[key]??0:0;
    return {price,key,remaining:marketLimit-used};
  }
  function trade(state:Colony,trader:number,resource:string,side:"buy"|"sell",amount:number) {
    if((side!=="buy"&&side!=="sell")||!tradeOpen(state)||!Number.isInteger(amount)||amount<1||amount>marketLimit) return false;
    const offer=tradeQuote(state,trader,resource,side);
    if(!offer||offer.remaining<amount) return false;
    const volume=offer.price*amount;
    const debit:Stocks=side==="buy"?{coin:volume}:{[resource]:amount};
    const credit:Stocks=side==="buy"?{[resource]:amount}:{coin:volume};
    if(!canPay(state,debit)) return false;
    transfer(state,debit,-1);transfer(state,credit,1);
    const period=marketWindow(state.sol);
    if(state.market.period!==period) state.market={period,used:{}};
    state.market.used[offer.key]=(state.market.used[offer.key]??0)+amount;
    note(state,(side==="buy"?"Bought ":"Sold ")+amount+" "+resources[resource]+" for "+volume+" Coin · "+traders[trader].name+".");
    return true;
  }
  function bestTrade(state:Colony,resource:string,side:"buy"|"sell") {
    return visitors(state.sol).flatMap(trader=>{
      const offer=tradeQuote(state,trader,resource,side);
      return offer&&offer.remaining>0?[{trader,...offer}]:[];
    }).sort((a,b)=>side==="buy"?a.price-b.price:b.price-a.price)[0];
  }
  function setTradeOrder(state:Colony,resource:string,reserve:number,quantity:number) {
    if(!state.tech.includes("tradeRoutes")||!traders.some(trader=>trader.buys.includes(resource))||
      !Number.isSafeInteger(reserve)||reserve<0||!Number.isInteger(quantity)||quantity<1||quantity>marketLimit) return false;
    const orders=state.tradeOrders??=[];
    const old=orders.find(order=>order.resource===resource);
    if(old) Object.assign(old,{reserve,quantity});
    else orders.push({resource,reserve,quantity,last:-1});
    return true;
  }
  function processTradeOrders(state:Colony,usage?:Stocks) {
    if(!tradeOpen(state)) return;
    const window=marketWindow(state.sol);
    for(const order of state.tradeOrders??[]) {
      if(order.last===window) continue;
      const offer=bestTrade(state,order.resource,"sell");
      if(!offer) continue;
      const needs:Stocks=upkeep(state);
      const reserve=Math.max(order.reserve,(needs[order.resource]??0)*7);
      const quantity=Math.min(order.quantity,offer.remaining,Math.max(0,state.resources[order.resource]-reserve));
      if(quantity&&trade(state,offer.trader,order.resource,"sell",quantity)) {
        order.last=window;
        if(usage) usage[order.resource]=(usage[order.resource]??0)+quantity;
      }
    }
  }
  function dialogue(state:Colony) {
    const available=leaderEvents.filter(({id})=>id==="landing" ||
      (id==="first-survey" && state.firstReturn) || (id==="industrial" && state.epoch>=1) ||
      (id==="resonance" && state.epoch>=2) || (id==="contact" && state.complete));
    available.push(...campaignBriefs.filter(brief=>state.epoch>=brief.epoch &&
      (brief.id!=="concord"||state.campaign.concord)));
    for(const event of state.government.events.slice().reverse()) {
      const changed=event.previous!==event.leader;
      available.push({id:"command-"+event.sol,title:(event.type==="founding"?"Founding election":event.type==="recall"?"No-confidence vote":"Annual election")+" · Sol "+event.sol,
        line:changed?member(state,event.leader).name+" here. The vote was clear. I’ll ask the crew what they need before the next shift begins.":
          member(state,event.leader).name+" here. I’ve been asked to stay on. I want to hear from the people who voted the other way, too.",
        options:["Meet with the off-shift crew.","Start by checking supply reserves."],
        replies:["I’ll make time before the next handover.","I’ll ask each settlement to send in its numbers."]});
    }
    if(state.tech.includes("echo")) available.push({id:"archive-echo",title:"The Basin Register",
      line:"The new correlation ledger flags the same signal beneath several ruins. Compare two survey logs before deciding which site deserves a crew.",
      options:["Send the survey logs to all settlements.","Give the field crews the first briefing."],
      replies:["I’ll circulate the register with each observation dated.","I’ll ask the next crew to annotate the chart on their return."]});
    const month=Math.floor((state.sol-1)/28);
    for(let i=Math.max(1,month-11);i<=month;i++) {
      available.push({id:"month-"+i,title:"Month "+(i+1)+" briefing",...monthlyReports[(i-1)%monthlyReports.length]});
    }
    const year=Math.floor(state.sol/336);
    if(year) available.push({...leaderEvents[5],id:"year-eve-"+year,title:"Year "+year+" · New Year’s Eve"});
    return available;
  }
  const techName=(id:string)=>technologies.find(item=>item.id===id)?.name??id;
  function techRequirements(state:Colony,tech:Technology) {
    const requirements=tech.requires.map(id=>({label:techName(id),ok:state.tech.includes(id)}));
    if(tech.milestone==="ruins") requirements.push({label:"Survey a surface ruin",ok:ruinsSurveyed(state)});
    if(tech.milestone==="orbitalSurvey") requirements.push({label:"Survey an orbital destination",ok:
      destinations.some((destination,id)=>destination.epoch===3&&Boolean(state.campaign.status[id]))});
    return requirements;
  }
  const staffed=(state:Colony,room:Room,excluded:number[]=[])=>room.slots.some(id=>id!==null&&!away(state,id)&&!excluded.includes(id));
  const staffedType=(state:Colony,type:string)=>allRooms(state).some(room=>room?.type===type&&staffed(state,room));
  const serviceAge=(state:Colony,person:Person)=>Math.max(0,state.sol-(person.joined??(person.id<4?1:state.sol)));
  const familyPreference=(state:Colony,id:number)=>["Wants family","Open to family","Prefers no family"][Math.floor(seededRandom(state.seed+"/family-preference/"+id)()*3)];
  const chapterOpen=(state:Colony)=>state.tech.includes("chapterhouse")&&staffedType(state,"chapterhouse");
  const familyCost=(goal?:Aptitude):Stocks=>({food:24,ice:14,power:28,...(goal?{alloy:8}:{})});
  const appearance=(state:Colony,id:number):Appearance=>{
    const person=member(state,id);
    return person.appearance??portraitAppearance(id,state.seed,person.kind,person.portrait);
  };
  function ancestors(state:Colony,id:number):Set<number> {
    const result=new Set<number>([id]);
    for(const parent of member(state,id)?.parents??[]) {
      for(const ancestor of ancestors(state,parent)) result.add(ancestor);
    }
    return result;
  }
  function canPair(state:Colony,a:Person,b:Person) {
    const origins=[member(state,a.id).kind,member(state,b.id).kind];
    if(a.id===b.id||origins.includes("Synth")||origins.includes("Vesperan")&&origins[0]!==origins[1]) return false;
    const related=ancestors(state,a.id);
    if([...ancestors(state,b.id)].some(id=>related.has(id))) return false;
    return [a,b].every(person=>serviceAge(state,person)>=336&&serviceAge(state,person)<8*336&&
      familyPreference(state,person.id)!=="Prefers no family"&&!away(state,person.id));
  }
  function processLifeCycles(state:Colony) {
    for(const person of [...state.crew]) {
      if(serviceAge(state,person)===9*336) note(state,member(state,person.id).name+" intends to retire offworld in one year.");
      if(serviceAge(state,person)<10*336||away(state,person.id)||state.crew.length<=1) continue;
      if(person.id===state.government.leader) {
        const successor=state.crew.filter(peer=>peer.id!==person.id&&!away(state,peer.id)).sort((a,b)=>b.xp-a.xp||a.id-b.id)[0];
        if(!successor) continue;
        state.government.leader=successor.id;
        note(state,member(state,successor.id).name+" assumed command after retirement.");
      }
      for(const room of allRooms(state)) if(room) room.slots=room.slots.map(id=>id===person.id?null:id);
      delete state.conversations[person.id];
      (state.retired??={})[person.id]=state.sol;
      state.crew=state.crew.filter(peer=>peer.id!==person.id);
      note(state,member(state,person.id).name+" retired offworld.");
    }
    if(state.growth&&state.growth.due<=state.sol&&state.crew.length<capacity(state)) {
      const {parents,goal}=state.growth;
      const id=state.recruitment.nextId++;
      const origin=member(state,parents[0]).kind==="Vesperan"?"Vesperan":"Human";
      const child=arrival(state.seed,id,state.epoch,origin);
      const random=seededRandom(state.seed+"/child/"+id);
      const inherited=Object.fromEntries(skills.map(skill=>{
        const baseline=parents.map(parent=>aptitudes(state,parent)[skill]-(state.projects?.trained[parent]?.[skill]??0));
        return [skill,Math.max(8,Math.min(17,Math.round((baseline[0]+baseline[1])/2)+Math.floor(random()*3)-1+Number(skill===goal)))];
      }));
      const strongest=[...skills].sort((a,b)=>inherited[b]-inherited[a])[0];
      const preferredJobs=strongest==="Analysis"?["Analyst","Engineer"]:strongest==="Dexterity"?["Miner","Scout","Grower"]:["Empath"];
      const job=random()<.6?preferredJobs[Math.floor(random()*preferredJobs.length)]:child.job;
      const parentAppearance=parents.map(parent=>appearance(state,parent));
      const features={eyes:parentAppearance[Math.floor(random()*2)].eyes,hair:parentAppearance[Math.floor(random()*2)].hair,face:parentAppearance[Math.floor(random()*2)].face};
      const portrait=inheritedPortrait(id,state.seed,origin,features);
      state.generated[id]={name:child.name,job,trait:child.trait,kind:origin,parents,inherited,appearance:features,...(portrait?{portrait}:{})};
      state.crew.push({id,xp:0,ascended:false,joined:state.sol});
      delete state.growth;
      note(state,child.name+" completed a growth cycle and joined as an adult.");
    }
    if(state.familyRequests) state.familyRequests=state.familyRequests.filter(request=>request.parents.every(id=>state.crew.some(person=>person.id===id)));
    if(!chapterOpen(state)||(state.sol-1)%28!==0) return;
    const requests=(state.familyRequests??=[]).filter(request=>{
      const [a,b]=request.parents.map(id=>state.crew.find(person=>person.id===id));
      return a&&b&&canPair(state,a,b);
    });
    const reserved=new Set([...requests.flatMap(request=>request.parents),...(state.growth?.parents??[])]);
    if(state.government.happiness>=55&&capacity(state)>state.crew.length+Number(Boolean(state.growth))) {
      const candidates=state.crew.filter(person=>!reserved.has(person.id)).sort((a,b)=>a.id-b.id);
      for(const a of candidates) {
        if(requests.length>=3||reserved.has(a.id)) continue;
        const peers=candidates.filter(b=>!reserved.has(b.id)&&canPair(state,a,b));
        peers.sort((b,c)=>Number(member(state,a.id).job===member(state,c.id).job)-Number(member(state,a.id).job===member(state,b.id).job)||b.id-c.id);
        const b=peers[0];
        if(!b) continue;
        const random=seededRandom(state.seed+"/family-review/"+state.sol+"/"+a.id+"/"+b.id);
        if(random()>(familyPreference(state,a.id)==="Wants family"&&familyPreference(state,b.id)==="Wants family"?.8:.4)) continue;
        requests.push({parents:[a.id,b.id],sol:state.sol,...(state.chapterGoal&&random()<.75?{goal:state.chapterGoal}:{})});
        reserved.add(a.id);reserved.add(b.id);
        note(state,member(state,a.id).name+" and "+member(state,b.id).name+" submitted a family request.");
      }
    }
    state.familyRequests=requests;
  }
  const contactReady=(state:Colony)=>allRooms(state).some(room=>room?.type==="relay"&&
    room.slots.some(id=>id!==null&&!away(state,id)&&state.crew.find(person=>person.id===id)?.ascended));
  const developed=(state:Colony,epoch:number)=>destinations.filter((destination,id)=>destination.epoch===epoch&&state.campaign.status[id]===2).length;
  function gateRequirements(state:Colony) {
    const gate=gates[state.epoch];
    if(!gate) return [];
    const requirements=gate.tech.map(id=>({label:techName(id),ok:state.tech.includes(id)}));
    if(state.epoch===2) requirements.push(
      {label:"Complete First Contact",ok:state.complete},
      {label:"Develop two surface settlements",ok:Object.keys(state.sites).filter(id=>Number(id)<orbitalSiteBase).length>=2},
      {label:"Staff a Launch Complex",ok:staffedType(state,"launch")}
    );
    if(state.epoch===3) requirements.push(
      {label:"Establish two home-system settlements",ok:developed(state,3)>=2},
      {label:"Staff an Orbital Dock",ok:staffedType(state,"dock")}
    );
    if(state.epoch===4) requirements.push(
      {label:"Establish two settlements around other stars",ok:developed(state,4)>=2},
      {label:"Staff a Transit Gate",ok:staffedType(state,"gate")}
    );
    return requirements;
  }
  function crisisResolved(state:Colony,receivedIce:boolean) {
    if(state.epoch===0) return receivedIce;
    if(state.epoch===5) return state.campaign.concord;
    return gateRequirements(state).every(item=>item.ok);
  }
  const crisisPending=(state:Colony)=>state.epoch>(state.crisisBaseline??-1)&&
    !state.crisisReports?.some(report=>report.epoch===state.epoch);
  function recordCrisis(state:Colony,receivedIce=false) {
    if(state.government.founding||!crisisPending(state)||!crisisResolved(state,receivedIce)) return;
    (state.crisisReports??=[]).push({epoch:state.epoch,sol:state.sol,leader:state.government.leader});
  }
  const concordCost:Stocks={alloy:60,fuel:35,flux:18,science:85};
  function concordRequirements(state:Colony) {
    const galactic=["Cinder","Lyra"].map(galaxy=>({
      label:"Staff an Embassy in "+galaxy,
      ok:destinations.some((destination,id)=>destination.galaxy===galaxy&&state.sites[orbitalSiteBase+id]?.some(room=>
        room?.type==="embassy"&&staffed(state,room)))
    }));
    return [{label:"Concordat law",ok:state.tech.includes("concordat")},...galactic,
      {label:"Staff a Quantum Archive",ok:staffedType(state,"archive")},
      {label:"Adopt charters at four offworld settlements",ok:Object.keys(state.campaign.charters).length>=4}];
  }
  const baseBays=(site:number)=>site===homeSector?12:8;
  const siteDistricts=(state:Colony,site:number)=>state.districtPlans?.[site]??[];
  function districtRequirements(state:Colony,id:District) {
    const district=districts[id];
    const map=surface(state.seed);
    const explored=state.sectors.filter(status=>status>0).length;
    const surveyed=map.filter((terrain,index)=>terrain===district.terrain&&[1,2].includes(state.sectors[index])).length;
    return [
      {label:epochs[district.epoch]+" epoch",ok:state.epoch>=district.epoch},
      {label:"Charted tiles "+explored+" / "+district.tiles,ok:explored>=district.tiles},
      {label:district.terrain+" tiles surveyed "+surveyed+" / "+district.count,ok:surveyed>=district.count}
    ];
  }
  function districtAt(state:Colony,site:number,bay:number) {
    return siteDistricts(state,site)[Math.floor((bay-baseBays(site))/districtSize)];
  }
  function coinResearchCost(tech:Technology):Stocks {
    const {science,...materials}=tech.cost;
    return {...materials,coin:20+(science??0)*8};
  }
  function canBuild(state:Colony,type:string,site:number,bay?:number) {
    const district=bay===undefined?undefined:districtAt(state,site,bay);
    const room=rooms[type];
    return !!room && (type!=="recoveryForge"||Boolean(state.projects?.recovered)) && (!district||districts[district].buildings.includes(type)) && (type!=="hangar"||site===homeSector) &&
      (room.orbit!=="only"||site>=orbitalSiteBase) && (room.orbit!=="never"||site<orbitalSiteBase) &&
      eligible(state,room) && (!room.tech||state.tech.includes(room.tech));
  }
  function flightPlan(state:Colony,id:number,crew:number[]) {
    const destination=destinations[id];
    if(!destination || state.epoch<destination.epoch || state.campaign.status[id]===2 ||
       state.campaign.flights.some(flight=>flight.destination===id) || !crew.length||crew.length>3 ||
       new Set(crew).size!==crew.length || crew.some(id=>away(state,id)||!state.crew.some(person=>person.id===id))) return;
    const facilities=allRooms(state).filter((room):room is Room=>room!==null&&
      ["launch","dock","gate"].includes(room.type)&&staffed(state,room,crew));
    const needed=destination.epoch===5?"gate":destination.epoch===4?"dock":null;
    if((needed?!facilities.some(room=>room.type===needed):!facilities.some(room=>room.type!=="gate")) ||
       facilities.reduce((sum,room)=>sum+room.level,0)<=state.campaign.flights.length) return;
    const jobs=crew.map(id=>member(state,id).job);
    const goal=state.campaign.status[id]?"settle":"survey";
    const duration=Math.max(2,destination.range+(goal==="settle"?2:0)-
      Number(jobs.includes("Scout"))-Number(state.tech.includes("flightOps")));
    const supplies:Stocks={
      fuel:Math.max(2,destination.range+(goal==="settle"?4:0)-Number(jobs.includes("Engineer"))*2),
      food:Math.max(1,crew.filter(id=>member(state,id).kind!=="Synth").length*Math.ceil(duration/2)-Number(jobs.includes("Grower"))*2)
    };
    if(goal==="settle") supplies.alloy=Math.max(4,destination.range-Number(jobs.includes("Miner"))*2);
    const bonus=goal==="survey"?Number(jobs.includes("Analyst"))*3+Number(state.tech.includes("telemetry"))*2:0;
    return {goal,duration,supplies,bonus} as const;
  }
  function launchFlight(state:Colony,id:number,crew:number[]) {
    const plan=flightPlan(state,id,crew);
    if(!plan||!canPay(state,plan.supplies)) return false;
    transfer(state,plan.supplies,-1);
    state.campaign.flights.push({destination:id,crew:[...crew],departure:state.sol,arrives:state.sol+plan.duration,goal:plan.goal,bonus:plan.bonus});
    note(state,(plan.goal==="survey"?"Survey ship":"Settlement ship")+" launched for "+destinations[id].name+".");
    return true;
  }
  function resolveFlights(state:Colony) {
    for(const flight of state.campaign.flights.filter(item=>item.arrives<=state.sol)) {
      const id=flight.destination;
      state.campaign.status[id]=flight.goal==="settle"?2:1;
      if(flight.goal==="settle") {
        state.sites[orbitalSiteBase+id]=Array<Room|null>(8).fill(null);
        note(state,destinations[id].name+" joined the colony network. A settlement tab is open.");
      } else {
        state.resources.science+=flight.bonus;
        note(state,"Survey ship returned from "+destinations[id].name+". Settlement plans are available.");
      }
      for(const id of flight.crew) {
        const person=state.crew.find(member=>member.id===id);
        if(person) person.xp=Math.min(18,person.xp+2);
      }
    }
    state.campaign.flights=state.campaign.flights.filter(item=>item.arrives>state.sol);
  }
  const projectState=(state:Colony)=>state.projects??blankProjects();
  function constructionCost(state:Colony,type:string,site=homeSector):Stocks {
    const room=rooms[type];
    const generations=Math.max(0,state.epoch-(room.epoch??0));
    const rail=state.freight?.built&&state.freight.site===site&&freightStage(state.freight)!=="Terminated";
    const rate=Math.max(.5,1-generations*.12)*(rail ? .85 : 1);
    return Object.fromEntries(Object.entries(room.cost).map(([id,n])=>[id,Math.ceil(n*rate)]));
  }
  function researchMaterials(tech:Technology):Stocks {
    const {science,...materials}=tech.cost;
    return materials;
  }
  const researchPoints=(tech:Technology)=>Math.max(1,tech.cost.science??1);
  const commissioningPoints=(state:Colony)=>12+state.epoch*8;
  const commissioningReady=(state:Colony)=>!!state.projects?.commissioning&&
    state.sol>=state.projects.commissioning.ready&&
    (state.projects.commissioning.points??0)>=commissioningPoints(state);
  const hasResearchGoal=(state:Colony)=>Boolean(state.projects?.research)||
    Boolean(state.projects?.commissioning&&(state.projects.commissioning.points??0)<commissioningPoints(state));
  function buildDuration(type:string) {
    const spec=rooms[type];
    const materials=Object.values(spec.cost).reduce((sum,value)=>sum+value,0);
    return 1+(spec.epoch??0)+Math.floor(materials/25);
  }
  const upgradeDuration=(room:Room)=>room.level+Math.floor(buildDuration(room.type)/2);
  function commissioningCost(state:Colony):Stocks {
    const cost=gates[state.epoch]?.cost??{};
    return Object.fromEntries(Object.entries(cost).map(([id,n])=>[id,state.projects?.commissioning?Math.floor(n/2):Math.ceil(n/2)]));
  }
  function trainingCost(state:Colony,id:number,skill:Aptitude):Stocks {
    const points=state.projects?.trained[id]?.[skill]??0;
    return skill==="Analysis"?{science:30*(points+1),power:16}:
      skill==="Dexterity"?{fuel:12*(points+1),alloy:10}:{food:36*(points+1),coin:60};
  }
  const reliefShipment:Stocks={food:8,alloy:5,fuel:4,coin:8};
  const surveyStake:Stocks={alloy:35,fuel:12,coin:75};
  const skills:Aptitude[]=["Analysis","Dexterity","Rapport"];
  function progressProjects(state:Colony) {
    let discovery:{tech:Technology;commissioned:boolean}|undefined;
    const projects=state.projects;
    if(!projects) return;
    const tech=technologies.find(item=>item.id===projects.research);
    const contracted=tech&&projects.contracts?.includes(tech.id);
    if(tech&&!state.tech.includes(tech.id)&&(state.resources.science>0||contracted)) {
      const remaining=researchPoints(tech)-(projects.progress[tech.id]??0);
      const points=contracted?Math.min(remaining,Math.ceil(researchPoints(tech)/3)):
        Math.min(state.resources.science,remaining,Math.ceil(researchPoints(tech)/2));
      if(!contracted) state.resources.science-=points;
      projects.progress[tech.id]=(projects.progress[tech.id]??0)+points;
      if(projects.progress[tech.id]>=researchPoints(tech)) {
        state.tech.push(tech.id);
        delete projects.research;
        delete projects.progress[tech.id];
        if(projects.contracts) projects.contracts=projects.contracts.filter(id=>id!==tech.id);
        note(state,"Research complete · "+tech.name+".");
        discovery={tech,commissioned:Boolean(contracted)};
      }
    }
    if(!tech&&projects.commissioning) {
      const current=projects.commissioning.points??0;
      const used=Math.min(state.resources.science,Math.max(0,commissioningPoints(state)-current));
      projects.commissioning.points=current+used;
      state.resources.science-=used;
      if(used&&projects.commissioning.points>=commissioningPoints(state)) note(state,"Epoch commissioning research complete.");
    }
    const training=projects.training;
    if(training&&training.ready<=state.sol) {
      const scores=projects.trained[training.id]??={};
      scores[training.skill]=(scores[training.skill]??0)+1;
      delete projects.training;
      note(state,member(state,training.id).name+" completed "+training.skill+" training.");
    }
    const expedition=projects.expedition;
    if(expedition&&expedition.ready<=state.sol) {
      projects.recovered=expedition.success;
      delete projects.expedition;
      note(state,expedition.success?"The salvage crew recovered a fabrication rig blueprint.":"The salvage crew returned without a recoverable rig.");
    }
    return discovery;
  }
  function invested(room:Room):Stocks {
    if(room.invested) return {...room.invested};
    const value={...rooms[room.type].cost};
    for(let level=1;level<room.level;level++) {
      value.alloy=(value.alloy??0)+level*3;
      value.ore=(value.ore??0)+level*2;
    }
    return value;
  }
  const scrapValue=(room:Room):Stocks=>Object.fromEntries(Object.entries(invested(room))
    .filter(([,n])=>n>=2).map(([id,n])=>[id,Math.floor(n/2)]));
  const canScrap=(state:Colony,room:Room,index:number,site=homeSector)=>
    !(state.projects?.training?.site===site&&state.projects.training.bay===index)&&(room.type!=="hangar"||
    !fleet(state).some(id=>Math.floor(id/3)===index&&inUse(state,id)));
  const upgradeCost = (room: Room) => ({alloy:room.level*3,ore:room.level*2});
  const eligible = (state: Colony,item: {epoch?:number}) => state.epoch>=(item.epoch||0);
  function act(state: Colony, action: string, index: number, value?: string | number | Assignment, site=homeSector) {
    const siteRooms=layout(state,site);
    if(!siteRooms) return false;
    const room=siteRooms[index];
    const spend = (cost: Stocks) => {
      if(!canPay(state,cost)) return false;
      transfer(state,cost,-1);
      return true;
    };
    switch(action) {
      case "build":
        if(room!==null || typeof value!=="string" || !Object.hasOwn(rooms,value) || !canBuild(state,value,site,index) || !spend(constructionCost(state,value,site))) return false;
        siteRooms[index]={...newRoom(value),invested:constructionCost(state,value,site),buildDue:state.sol+buildDuration(value)};
        note(state,rooms[value].name+" construction started at "+siteName(site,state)+".");
        break;
      case "found-government": {
        if(!state.government.founding||typeof value!=="string"||!Object.hasOwn(governments,value)) return false;
        const government=state.government;
        government.form=value as GovernmentForm;
        government.founding=false;
        const previous=government.leader;
        const votes=new Map<number,number>();
        for(const voter of state.crew) {
          const values=convictions(state,voter.id);
          const ranked=[...state.crew].sort((a,b)=>{
            const fit=(id:number)=>convictionKeys.reduce((sum,key)=>sum+
              Math.abs(values[key]-convictions(state,id)[key]),0)+Math.abs(convictions(state,id).Representation-governments[governmentForm(state)].representation);
            return fit(a.id)-fit(b.id)||a.id-b.id;
          });
          votes.set(ranked[0].id,(votes.get(ranked[0].id)??0)+1);
        }
        government.leader=[...votes].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0][0];
        government.events.unshift({sol:state.sol,type:"founding",previous,leader:government.leader,happiness:government.happiness,
          votes:votes.get(government.leader),voters:state.crew.length,convictions:convictionSummary(state)});
        note(state,member(state,government.leader).name+" won the founding election.");
        break;
      }
      case "command-upgrade": {
        if(state.government.founding||typeof value!=="string"||!Object.hasOwn(commandUpgrades,value)) return false;
        const perk=value as CommandPerk;
        if(commandPerks(state).includes(perk)||!spend(commandUpgrades[perk].cost)) return false;
        const upgrades=state.government.upgrades??={};
        (upgrades[state.government.leader]??=[]).push(perk);
        note(state,member(state,state.government.leader).name+" earned "+commandUpgrades[perk].name+".");
        break;
      }
      case "enact-policy": {
        if(state.government.founding||typeof value!=="string"||!Object.hasOwn(policies,value)) return false;
        const id=value as Policy;
        const government=state.government;
        if(!policyAvailable(state,id)||government.policy===id||
           (government.lastPolicy!==undefined&&state.sol-government.lastPolicy<7)||!canPay(state,policies[id].cost)) return false;
        const yes=state.crew.filter(person=>convictions(state,person.id)[policies[id].priority]>=2).length;
        const passed=authorise(state,yes,state.crew.length);
        government.policyVote={yes,total:state.crew.length,passed};
        government.lastPolicy=state.sol;
        if(passed){spend(policies[id].cost);government.policy=id;}
        note(state,policies[id].name+(passed?" was enacted.":" was rejected."));
        break;
      }
      case "freight-vote": {
        if(!freightOpen(state)|| (state.freight&&state.freight.yes) ||
           (state.freight&&state.sol<state.freight.sol+7)) return false;
        const path=railPath(state.sectors,index);
        if(!path.length) return false;
        const votes=freightBallots(state);
        const supporters=votes.filter(vote=>vote.yes).length;
        const yes=governmentForm(state)==="council"&&supporters*2===votes.length?
          votes.some(vote=>vote.id===state.government.leader&&vote.yes):authorise(state,supporters,votes.length);
        state.freight={site:index,path,votes,yes,built:false,due:0,delivered:0,missed:0,sol:state.sol};
        note(state,yes?"The council approved the Freight Cooperative contract.":"The council rejected the freight offer.");
        break;
      }
      case "freight-build": {
        const deal=state.freight;
        if(!deal||freightStage(deal)!=="Approved"||!spend(spurCost)) return false;
        deal.built=true;
        deal.due=state.sol+freightTerms.interval;
        note(state,"The rail spur opened at "+siteName(deal.site,state)+". Weekly deliveries are now due.");
        break;
      }
      case "expand-district": {
        if(typeof value!=="string"||!Object.hasOwn(districts,value)) return false;
        const id=value as District;
        if(siteDistricts(state,site).includes(id)||districtRequirements(state,id).some(req=>!req.ok)||
           !spend(districts[id].cost)) return false;
        const plans=state.districtPlans??={};
        (plans[site]??=[]).push(id);
        siteRooms.push(...Array<null>(districtSize).fill(null));
        note(state,districts[id].name+" opened at "+siteName(site,state)+".");
        break;
      }
      case "rename":
        if(typeof value!=="string"||!value.trim()||value.trim().length>40) return false;
        (state.siteNames??={})[site]=value.trim();
        break;
      case "scrap":
        if(!room||!canScrap(state,room,index,site)) return false;
        transfer(state,scrapValue(room),1);
        if(room.type==="hangar") for(let slot=0;slot<3;slot++) {
          delete state.loadouts[index*3+slot];
          if(state.wear) delete state.wear[index*3+slot];
        }
        siteRooms[index]=null;
        note(state,rooms[room.type].name+" scrapped at "+siteName(site,state)+".");
        break;
      case "assign": {
        if(!value || typeof value!=="object") return false;
        const {slot,id}=value;
        if(!room || room.buildDue || (state.projects?.training?.site===site&&state.projects.training.bay===index) || (id!==null&&state.projects?.training?.id===id) || !Number.isInteger(slot) || slot<0 || slot>=room.slots.length || (id!==null && !state.crew.some(person=>person.id===id))) return false;
        for(const other of allRooms(state)) {
          if(other && id!==null) other.slots=other.slots.map(current=>current===id ? null : current);
        }
        room.slots[slot]=id;
        break;
      }
      case "upgrade":
        if(!room || room.buildDue || room.upgradeDue || room.level>=3 || !spend(upgradeCost(room))) return false;
        room.invested=invested(room);
        for(const [id,n] of Object.entries(upgradeCost(room))) room.invested[id]=(room.invested[id]??0)+n;
        room.upgradeDue=state.sol+upgradeDuration(room);
        break;
      case "fit": {
        if(typeof value!=="string" || !Object.hasOwn(modules,value) ||
           !fleet(state).includes(index) || inUse(state,index)) return false;
        const fitted=state.loadouts[index]??[];
        const next=modules[value];
        if(fitted.some(part=>modules[part].slot===next.slot) || !spend(next.cost)) return false;
        state.loadouts[index]=[...fitted,value];
        break;
      }
      case "remove-module":
        if(typeof value!=="string" || !fleet(state).includes(index) || inUse(state,index) ||
           !state.loadouts[index]?.includes(value)) return false;
        state.loadouts[index]=state.loadouts[index].filter(part=>part!==value);
        break;
      case "service-rover":
        if(!fleet(state).includes(index)||inUse(state,index)||!roverWear(state,index)||!spend(serviceCost(state,index))) return false;
        delete (state.wear??={})[index];
        note(state,"Rover "+(index+1)+" returned to full service.");
        break;
      case "chapter-goal": {
        if(!chapterOpen(state)||!state.tech.includes("geneEditing")||typeof value!=="string"||!skills.includes(value as Aptitude)) return false;
        const year=Math.floor((state.sol-1)/336);
        if(state.chapterVoteYear===year||state.chapterGoal===value) return false;
        const goal=value as Aptitude;
        const conviction=goal==="Analysis"?"Discovery":goal==="Dexterity"?"Security":"Stewardship";
        const yes=state.crew.filter(person=>convictions(state,person.id)[conviction]>=2).length;
        state.chapterVoteYear=year;
        if(!authorise(state,yes,state.crew.length)) {note(state,"The council rejected the Chapterhouse priority.");break;}
        state.chapterGoal=goal;
        note(state,"The council adopted "+goal+" as the Chapterhouse priority.");
        break;
      }
      case "family-start": {
        const request=state.familyRequests?.[index];
        if(!request||!chapterOpen(state)||state.growth||capacity(state)<=state.crew.length) return false;
        const [a,b]=request.parents.map(id=>state.crew.find(person=>person.id===id));
        if(!a||!b||!canPair(state,a,b)||!spend(familyCost(request.goal))) return false;
        state.growth={parents:request.parents,due:state.sol+14,goal:request.goal};
        state.familyRequests!.splice(index,1);
        note(state,"A Chapterhouse growth cycle has begun.");
        break;
      }
      case "recruit": {
        const candidate=state.recruitment.offers.find(offer=>offer.id===index);
        if(!candidate?.cost || state.crew.length+Number(Boolean(state.growth))>=capacity(state) || !spend(candidate.cost)) return false;
        state.generated[index]=candidate;
        state.recruitment.offers=state.recruitment.offers.filter(offer=>offer.id!==index);
        state.crew.push({id:index,xp:0,ascended:false,joined:state.sol});
        note(state,candidate.name+" joined the colony.");
        break;
      }
      case "research-coin":
      case "research": {
        const tech=technologies[index];
        if(!tech || state.tech.includes(tech.id) || !eligible(state,tech) || techRequirements(state,tech).some(item=>!item.ok)) return false;
        const projects=state.projects??=blankProjects();
        if(action==="research-coin") {
          if(!state.tech.includes("tradeRoutes")||projects.contracts?.includes(tech.id)) return false;
          const price=coinResearchCost(tech);
          if(Object.hasOwn(projects.progress,tech.id)) {
            for(const id of Object.keys(price)) if(id!=="coin") delete price[id];
          }
          if(!spend(price)) return false;
          (projects.contracts??=[]).push(tech.id);
          projects.progress[tech.id]??=0;
          projects.research=tech.id;
          note(state,"Research commissioned · "+tech.name+".");
        } else {
          if(projects.research===tech.id) return false;
          if(!Object.hasOwn(projects.progress,tech.id)) {
            if(!spend(researchMaterials(tech))) return false;
            projects.progress[tech.id]=0;
          }
          projects.research=tech.id;
          note(state,"Research selected · "+tech.name+".");
        }
        break;
      }
      case "advance": {
        const gate=gates[state.epoch];
        if(!gate || gateRequirements(state).some(item=>!item.ok)) return false;
        const projects=state.projects??=blankProjects();
        if(projects.commissioning&&!commissioningReady(state)) return false;
        if(!spend(commissioningCost(state))) return false;
        if(!projects.commissioning) {
          projects.commissioning={epoch:state.epoch,ready:state.sol+3+state.epoch,points:0};
          note(state,"Commissioning started for "+epochs[state.epoch+1]+".");
        } else {
          delete projects.commissioning;
          state.epoch++;
          note(state,"Vesper enters the "+epochs[state.epoch]+" epoch.");
        }
        break;
      }
      case "train": {
        const projects=state.projects??=blankProjects();
        const skill=value as Aptitude;
        const id=room?.slots[0];
        if(room?.type!=="academy"||id==null||away(state,id)||!skills.includes(skill)||
           projects.training||(projects.trained[id]?.[skill]??0)>=3||!spend(trainingCost(state,id,skill))) return false;
        projects.training={id,skill,site,bay:index,ready:state.sol+5+(projects.trained[id]?.[skill]??0)*2};
        break;
      }
      case "relief-network": {
        if(!state.campaign.concord) return false;
        const projects=state.projects??=blankProjects();
        const relief=projects.relief??={running:false,streak:0,record:0};
        relief.running=!relief.running;
        if(!relief.running) relief.streak=0;
        break;
      }
      case "prospect": {
        const projects=state.projects??=blankProjects();
        if(state.epoch<3||projects.expedition||projects.recovered||!spend(surveyStake)) return false;
        const success=seededRandom(state.seed+"/salvage/"+projects.attempts)()<.6;
        projects.attempts++;
        projects.expedition={ready:state.sol+7,success};
        note(state,"A contracted salvage crew departed. Return expected in seven sols.");
        break;
      }
      case "ascend": {
        const person=state.crew.find(member=>member.id===index);
        if(!state.tech.includes("resonanceStudies") || !person || person.ascended || level(person)<3 || !spend(ascensionCost)) return false;
        person.ascended=true;
        note(state,member(state,index).name+" became Resonant.");
        break;
      }
      case "leader": {
        const brief=dialogue(state)[index];
        if(!brief || (value!==0 && value!==1) || Object.hasOwn(state.leader,brief.id)) return false;
        state.leader[brief.id]=value;
        note(state,"Command archive · "+brief.title+".");
        break;
      }
      case "complete":
        if(state.complete || !state.campaign.core || !contactReady(state) || !spend(goal)) return false;
        state.complete=true;
        note(state,"First Contact. Vesper's relay received a reply from beneath the basin.");
        break;
      case "relief":
        if(state.government.lastRelief>0&&state.sol-state.government.lastRelief<28||state.government.happiness>=100||!spend(reliefCost)) return false;
        state.government.happiness=Math.min(100,state.government.happiness+16);
        state.government.lastRelief=state.sol;
        if(state.government.happiness>25) state.government.distressSols=0;
        note(state,"The crew paused for a communal meal and an open assembly.");
        break;
      case "charter":
        if(typeof value!=="string"||!Object.hasOwn(charters,value)||!state.tech.includes("compacts")||
           state.campaign.status[index]!==2||state.campaign.charters[index]) return false;
        state.campaign.charters[index]=value as Charter;
        note(state,destinations[index].name+" adopted a charter · "+charters[value as Charter].label+".");
        break;
      case "concord":
        if(state.epoch<5||state.campaign.concord||concordRequirements(state).some(item=>!item.ok)||!spend(concordCost)) return false;
        state.campaign.concord=true;
        note(state,"The Meridian Concord was ratified by settlements in three galaxies.");
        break;
      default: return false;
    }
    if(action!=="advance") recordCrisis(state);
    return true;
  }
  function valid(state: Colony): boolean {
    if(state?.crisisBaseline!==undefined&&(!Number.isInteger(state.crisisBaseline)||state.crisisBaseline< -1||state.crisisBaseline>state.epoch)) return false;
    if(state?.crisisReports!==undefined&&(!Array.isArray(state.crisisReports)||
      !state.crisisReports.every(report=>report&&Number.isInteger(report.epoch)&&report.epoch>=0&&report.epoch<=state.epoch&&
        Number.isSafeInteger(report.sol)&&report.sol>=1&&report.sol<=state.sol&&Number.isInteger(report.leader)&&
        (settlers[report.leader]||state.generated?.[report.leader]))||
      new Set(state.crisisReports.map(report=>report.epoch)).size!==state.crisisReports.length)) return false;
    if(state?.turnLength!==undefined&&![1,7,28,336].includes(state.turnLength)) return false;
    const deal=state?.freight;
    if(deal!==undefined&&(!deal||!Array.isArray(state.sectors)||!Number.isInteger(deal.site)||
       !Array.isArray(deal.path)||deal.path.length<2||new Set(deal.path).size!==deal.path.length||
       deal.path[0]!==homeSector||deal.path.at(-1)!==deal.site||
       !deal.path.every((id,i)=>i===0||([1,2,3].includes(state.sectors[id])&&adjacent(deal.path[i-1]).includes(id)))||
       state.sectors[deal.site]!==2||!Array.isArray(deal.votes)||!deal.votes.length||
       !deal.votes.every(vote=>vote&&Number.isInteger(vote.id)&&typeof vote.yes==="boolean"&&typeof vote.reason==="string")||
       typeof deal.yes!=="boolean"||typeof deal.built!=="boolean"||deal.built&&!deal.yes||
       ![deal.due,deal.delivered,deal.missed,deal.sol].every(n=>Number.isSafeInteger(n)&&n>=0)||
       deal.delivered>freightTerms.weeks||deal.missed>2)) return false;
    const projects=state?.projects;
    if(projects!==undefined&&(!projects||!projects.progress||!projects.trained||
       !Number.isSafeInteger(projects.attempts)||projects.attempts<0||typeof projects.recovered!=="boolean"||
       !Object.entries(projects.progress).every(([id,n])=>technologies.some(t=>t.id===id&&Number.isInteger(n)&&n>=0&&n<researchPoints(t)))||
       (projects.research!==undefined&&!Object.hasOwn(projects.progress,projects.research))||
       (projects.contracts!==undefined&&(!Array.isArray(projects.contracts)||!projects.contracts.every(id=>Object.hasOwn(projects.progress,id))))||
       !Object.values(projects.trained).every(scores=>scores&&Object.entries(scores).every(([skill,n])=>skills.includes(skill as Aptitude)&&Number.isInteger(n)&&n>=0&&n<=3))||
       (projects.commissioning&&(!Number.isSafeInteger(projects.commissioning.ready)||projects.commissioning.epoch!==state.epoch||
         (projects.commissioning.points!==undefined&&(!Number.isSafeInteger(projects.commissioning.points)||projects.commissioning.points<0||projects.commissioning.points>commissioningPoints(state)))))||
       (projects.training&&(!skills.includes(projects.training.skill)||!Number.isSafeInteger(projects.training.ready)||
         layout(state,projects.training.site)?.[projects.training.bay]?.type!=="academy"||
         layout(state,projects.training.site)?.[projects.training.bay]?.slots[0]!==projects.training.id))||
       (projects.relief&&(!Number.isSafeInteger(projects.relief.streak)||projects.relief.streak<0||
         !Number.isSafeInteger(projects.relief.record)||projects.relief.record<projects.relief.streak||
         typeof projects.relief.running!=="boolean"))||
       (projects.expedition&&(!Number.isSafeInteger(projects.expedition.ready)||typeof projects.expedition.success!=="boolean")))) return false;
    if(!state || typeof state.seed!=="string" || !state.seed.length || state.seed.length>40) return false;
    const map=surface(state.seed);
    if(state.siteNames!==undefined&&(!state.siteNames||!Object.entries(state.siteNames).every(([id,name])=>
      Number.isInteger(Number(id))&&(Number(id)===homeSector||Object.hasOwn(state.sites??{},id))&&typeof name==="string"&&name.trim().length>0&&name.length<=40))) return false;
    const government=state.government;
    const market=state.market;
    if(!government||(government.form!==undefined&&!Object.hasOwn(governments,government.form))||
       (government.policy!==undefined&&!Object.hasOwn(policies,government.policy))||
       (government.founding!==undefined&&typeof government.founding!=="boolean")||
       (government.policyVote&&(!Number.isSafeInteger(government.policyVote.yes)||!Number.isSafeInteger(government.policyVote.total)||
        government.policyVote.yes<0||government.policyVote.yes>government.policyVote.total||typeof government.policyVote.passed!=="boolean"))||
       (government.trust!==undefined&&(!Number.isInteger(government.trust)||government.trust < -28||government.trust>0))||
       !Number.isInteger(government.leader)||!Number.isInteger(government.happiness)||
       government.happiness<0||government.happiness>100||!Number.isSafeInteger(government.nextElection)||
       government.nextElection<state.sol||
       ![government.distressSols,government.lastRecall,government.lastDeparture,government.lastRelief].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=state.sol)||
       (government.upgrades!==undefined&&(!government.upgrades||!Object.values(government.upgrades).every(perks=>Array.isArray(perks)&&new Set(perks).size===perks.length&&perks.every(perk=>Object.hasOwn(commandUpgrades,perk)))))||
       !Array.isArray(government.events)||government.events.length>16||
       !market||!Number.isSafeInteger(market.period)||market.period<0||!market.used||
       !Object.values(market.used).every(n=>Number.isInteger(n)&&n>=0&&n<=marketLimit)) return false;
    const campaign=state.campaign;
    if(!campaign || typeof campaign.core!=="boolean" || typeof campaign.concord!=="boolean" ||
      !campaign.status || !campaign.charters || !Array.isArray(campaign.flights) ||
      !Object.entries(campaign.status).every(([id,status])=>/^(0|[1-9][0-9]*)$/.test(id)&&destinations[Number(id)]&&[1,2].includes(status)) ||
      !Object.entries(campaign.charters).every(([id,charter])=>campaign.status[Number(id)]===2&&Object.hasOwn(charters,charter))) return false;
    const selection=(values:unknown[],allowed:string[])=>values.every(value=>typeof value==="string"&&allowed.includes(value));
    const validPerson=(person:Settler)=>person && typeof person.name==="string"&&person.name.length<=70 &&
      selection([person.kind],["Human","Cyborg","Synth","Vesperan"]) && selection([person.job],classes) &&
      selection([person.trait],["Deliberate","Precise","Resourceful","Curious"]) &&
      (person.portrait===undefined||typeof person.portrait==="string"&&validRecruitPortrait(person.portrait,person.kind))&&
      (person.inherited===undefined||skills.every(skill=>Number.isInteger(person.inherited?.[skill])&&person.inherited![skill]>=8&&person.inherited![skill]<=17))&&
      (person.appearance===undefined||Object.keys(person.appearance).length===3&&["eyes","hair","face"].every(key=>typeof person.appearance![key as keyof Appearance]==="string"&&person.appearance![key as keyof Appearance].length<=20));
    if(!state.generated || !state.leader || !state.loadouts || typeof state.firstReturn!=="boolean" ||
      !Object.entries(state.generated).every(([id,person])=>validPerson(person)&&
        (person.parents===undefined||Array.isArray(person.parents)&&person.parents.length===2&&new Set(person.parents).size===2&&person.parents.every(parent=>Number.isInteger(parent)&&parent>=0&&parent<Number(id)&&member(state,parent)))) ||
      !Object.values(state.leader).every(choice=>choice===0||choice===1) ||
      !state.recruitment || !Number.isSafeInteger(state.recruitment.cycle) || !Number.isSafeInteger(state.recruitment.nextId) ||
      state.recruitment.nextId<9 || !Array.isArray(state.recruitment.offers) || state.recruitment.offers.length>8 ||
      !state.recruitment.offers.every(offer=>validPerson(offer) && Number.isSafeInteger(offer.id) &&
        offer.id>=9 && offer.id<state.recruitment.nextId && !state.generated[offer.id] && offer.cost &&
        (offer.priorityUntil===undefined||Number.isSafeInteger(offer.priorityUntil)&&offer.priorityUntil>=1) &&
        Object.entries(offer.cost).every(([key,amount])=>Object.hasOwn(resources,key)&&Number.isSafeInteger(amount)&&amount>0)) ||
      new Set(state.recruitment.offers.map(offer=>offer.id)).size!==state.recruitment.offers.length ||
      !Array.isArray(state.missions)) return false;
    if(state.districtPlans!==undefined&&(!state.districtPlans||!Object.entries(state.districtPlans).every(([key,ids])=>{
      const site=Number(key);
      const bays=layout(state,site);
      return String(site)===key&&Array.isArray(bays)&&Array.isArray(ids)&&new Set(ids).size===ids.length&&
        ids.every(id=>Object.hasOwn(districts,id)&&state.epoch>=districts[id].epoch)&&
        bays.slice(baseBays(site)).every((room,index)=>{
          const id=ids[Math.floor(index/districtSize)];
          return room===null||(room&&districts[id]?.buildings.includes(room.type));
        });
    }))) return false;
    if(!state || state.version!==1 || !["easy","standard"].includes(state.difficulty) || typeof state.aidReceived!=="boolean" || !Number.isSafeInteger(state.sol) || state.sol<1 ||
       !Number.isInteger(state.epoch) || !epochs[state.epoch] || typeof state.complete!=="boolean" ||
       !Object.keys(resources).every(key=>Number.isSafeInteger(state.resources?.[key]) && state.resources[key]>=0) ||
       !Array.isArray(state.crew) || !Array.isArray(state.rooms) || state.rooms.length!==baseBays(homeSector)+districtSize*siteDistricts(state,homeSector).length ||
       !Array.isArray(state.sectors) || state.sectors.length!==map.length ||
       !state.sites || !state.sectors.every((value,i)=>[0,1,2,3].includes(value) && (i===homeSector ? value===2 :
          (value===2)===Object.hasOwn(state.sites,i))) ||
       !destinations.every((_,id)=>(campaign.status[id]===2)===Object.hasOwn(state.sites,orbitalSiteBase+id)) ||
       !Object.entries(state.sites).every(([id,bays])=>/^[0-9]+$/.test(id) &&
          Number(id)!==homeSector && (Number(id)>=orbitalSiteBase?campaign.status[Number(id)-orbitalSiteBase]===2:state.sectors[Number(id)]===2) && Array.isArray(bays) && bays.length===baseBays(Number(id))+districtSize*siteDistricts(state,Number(id)).length &&
          bays.every(room=>room?.type!=="hangar")) ||
       !Array.isArray(state.tech) || !state.tech.every(id=>technologies.some(tech=>tech.id===id)) ||
       (state.conversations!==undefined && (!state.conversations || Array.isArray(state.conversations) ||
        typeof state.conversations!=="object" || !Object.entries(state.conversations).every(([id,choice])=>
          (choice===0 || choice===1) && state.crew.some(person=>String(person?.id)===id)))) ||
       !Array.isArray(state.log) || state.log.length>24 ||
       !state.log.every(item=>item && typeof item.text==="string" && item.text.length<=300 && Number.isSafeInteger(item.sol))) return false;
    const ids=new Set();
    for(const person of state.crew) {
      if(!person || !Number.isInteger(person.id) || !member(state,person.id) || ids.has(person.id) ||
         !Number.isInteger(person.xp) || person.xp<0 || person.xp>18 || typeof person.ascended!=="boolean" ||
         (person.joined!==undefined&&(!Number.isSafeInteger(person.joined)||person.joined<1||person.joined>state.sol))) return false;
      ids.add(person.id);
    }
    if(![0,1,2,3].every(id=>ids.has(id)||state.retired?.[id]!==undefined)||!ids.has(government.leader)||
      !government.events.every(event=>event&&["founding","election","recall"].includes(event.type)&&
        Number.isSafeInteger(event.sol)&&event.sol<=state.sol&&member(state,event.previous)&&member(state,event.leader)&&
        Number.isInteger(event.happiness)&&event.happiness>=0&&event.happiness<=100&&
        (event.convictions===undefined||(event.convictions&&convictionKeys.every(key=>
          Number.isInteger(event.convictions![key])&&event.convictions![key]>=0&&event.convictions![key]<=100)&&
          Object.keys(event.convictions).length===convictionKeys.length&&Number.isSafeInteger(event.votes)&&
          Number.isSafeInteger(event.voters)&&event.votes!>=0&&event.votes!<=event.voters!)))) return false;
    const assigned=new Set();
    for(const room of layouts(state).flat()) {
      if(room===null) continue;
      if(!room || (room.buildDue!==undefined&&(!Number.isSafeInteger(room.buildDue)||room.buildDue<=state.sol||(!Array.isArray(room.slots)||room.slots.some(id=>id!==null))))||
         (room.upgradeDue!==undefined&&(!Number.isSafeInteger(room.upgradeDue)||room.upgradeDue<=state.sol||room.level>=3||room.buildDue))||
         !Object.hasOwn(rooms,room.type) || !eligible(state,rooms[room.type]) ||
         ![1,2,3].includes(room.level) || !Array.isArray(room.slots) || room.slots.length!==jobsFor(room).length || (room.invested!==undefined&&(!room.invested||!Object.entries(room.invested).every(([id,n])=>Object.hasOwn(resources,id)&&Number.isSafeInteger(n)&&n>=0)))) return false;
      for(const id of room.slots) {
        if(id===null) continue;
        if(!ids.has(id) || assigned.has(id)) return false;
        assigned.add(id);
      }
    }
    const vehicles=fleet(state);
    if(state.retired!==undefined&&(!state.retired||!Object.entries(state.retired).every(([id,sol])=>member(state,Number(id))&&!ids.has(Number(id))&&Number.isSafeInteger(sol)&&sol>=1&&sol<=state.sol))) return false;
    if(state.wear!==undefined&&(!state.wear||!Object.entries(state.wear).every(([id,n])=>vehicles.includes(Number(id))&&Number.isInteger(n)&&n>=0&&n<=100))) return false;
    if(state.tradeOrders!==undefined&&(!Array.isArray(state.tradeOrders)||new Set(state.tradeOrders.map(order=>order.resource)).size!==state.tradeOrders.length||
      !state.tradeOrders.every(order=>order&&traders.some(trader=>trader.buys.includes(order.resource))&&Number.isSafeInteger(order.reserve)&&order.reserve>=0&&Number.isInteger(order.quantity)&&order.quantity>=1&&order.quantity<=marketLimit&&Number.isInteger(order.last)&&order.last>=-1&&order.last<=marketWindow(state.sol)))) return false;
    const validParents=(parents:number[])=>Array.isArray(parents)&&parents.length===2&&new Set(parents).size===2&&parents.every(id=>Number.isInteger(id)&&member(state,id)&&member(state,id).kind!=="Synth");
    if(state.chapterGoal!==undefined&&!skills.includes(state.chapterGoal)) return false;
    if(state.chapterVoteYear!==undefined&&(!Number.isInteger(state.chapterVoteYear)||state.chapterVoteYear<0||state.chapterVoteYear>Math.floor((state.sol-1)/336))) return false;
    if(state.familyRequests!==undefined&&(!Array.isArray(state.familyRequests)||!state.familyRequests.every(request=>request&&validParents(request.parents)&&Number.isSafeInteger(request.sol)&&request.sol>=1&&request.sol<=state.sol&&(!request.goal||skills.includes(request.goal))))) return false;
    if(state.growth!==undefined&&(!state.growth||!validParents(state.growth.parents)||!Number.isSafeInteger(state.growth.due)||state.growth.due<1||state.growth.goal!==undefined&&!skills.includes(state.growth.goal))) return false;
    if(!Object.entries(state.loadouts).every(([id,parts])=>vehicles.includes(Number(id)) &&
       Array.isArray(parts) && selection(parts,Object.keys(modules)) && new Set(parts.map(part=>modules[part].slot)).size===parts.length)) return false;
    const travelling=new Set<number>(), driving=new Set<number>(), targets=new Set<number>();
    let walking=false;
    for(const mission of state.missions) {
      if(!mission || !Number.isInteger(mission.target) || targets.has(mission.target) ||
        !Number.isSafeInteger(mission.arrives) || mission.arrives<=state.sol ||
        !Array.isArray(mission.crew) || !mission.crew.length || !Array.isArray(mission.fleet) ||
        mission.crew.length>2+mission.fleet.length*2 || mission.fleet.length>mission.crew.length ||
        !(mission.goal===missionGoal(state,mission.target) || (mission.goal==="core"&&state.tech.includes("deepAccess")&&[1,2].includes(state.sectors[mission.target])&&map[mission.target]==="ruin") ||
          (mission.goal==="survey" && !mission.route && canExplore(state,mission.target))) ||
        (mission.route!==undefined && (!Array.isArray(mission.route) || mission.route.length<(mission.goal==="core"?1:2) ||
          mission.route.at(-1)!==mission.target || state.sectors[mission.route[0]]!==2 ||
          !mission.route.slice(1).every((next,i)=>adjacent(mission.route![i]).includes(next)) ||
          !Number.isSafeInteger(mission.departure) || mission.departure!>state.sol ||
          mission.departure!>=mission.arrives)) ||
        !mission.bonus || !Object.entries(mission.bonus).every(([key,value])=>
          ["science","ore"].includes(key)&&Number.isInteger(value)&&value>=0&&value<=12)) return false;
      if(!mission.fleet.length) {
        if(walking) return false;
        walking=true;
      }
      targets.add(mission.target);
      for(const id of mission.crew) {if(!ids.has(id)||travelling.has(id)) return false; travelling.add(id);}
      for(const id of mission.fleet) {if(!vehicles.includes(id)||driving.has(id)) return false; driving.add(id);}
    }
    const destinationsInFlight=new Set<number>();
    for(const flight of campaign.flights) {
      const target=destinations[flight?.destination];
      if(!target||target.epoch>state.epoch||destinationsInFlight.has(flight.destination)||
         !Number.isSafeInteger(flight.departure)||!Number.isSafeInteger(flight.arrives)||
         flight.departure>state.sol||flight.arrives<=state.sol||!Array.isArray(flight.crew)||
         flight.crew.length<1||flight.crew.length>3||!Number.isInteger(flight.bonus)||flight.bonus<0||flight.bonus>5||
         (flight.goal==="survey"?campaign.status[flight.destination]!==undefined:
           flight.goal!=="settle"||campaign.status[flight.destination]!==1)) return false;
      destinationsInFlight.add(flight.destination);
      for(const id of flight.crew) {if(!ids.has(id)||travelling.has(id)) return false; travelling.add(id);}
    }
    return true;
  }
  function migrate(data:Colony) {
    if(!data || data.version!==1 || !Array.isArray(data.sectors)) return;
    if(!data.resources) return;
    const campaign=data.campaign??newCampaign();
    const difficulty=data.difficulty??"standard";
    const aidReceived=data.aidReceived??false;
    const resources={fuel:0,flux:0,coin:0,spice:0,roverKit:0,shipKit:0,...data.resources};
    const upgradeSlots=(layout:Colony["rooms"])=>Array.isArray(layout)?layout.map(room=>{
      if(!room||room.level!==3||!rooms[room.type]?.output||!Array.isArray(room.slots)||room.slots.length!==rooms[room.type].jobs.length) return room;
      return {...room,slots:[...room.slots,null]};
    }):layout;
    const migratedRooms=upgradeSlots(data.rooms);
    const government=data.government??foundingGovernment(data.sol);
    const market=data.market??{period:0,used:{}};
    if(data.seed!==undefined && data.sites!==undefined) {
      const updated={...data,rooms:migratedRooms,sites:Object.fromEntries(Object.entries(data.sites).map(([id,bays])=>[id,upgradeSlots(bays)])),campaign,resources,difficulty,aidReceived,government,market};
      return valid(updated)?migrateCrises(updated):undefined;
    }
    if(data.sectors.length!==localCount) return;
    const seed=data.seed??"Vesper Original";
    const regions=surface(seed).map((_,id)=>data.sectors[id]??0);
    const sites:Colony["sites"]={};
    for(const [id,status] of regions.entries()) {
      if(id!==homeSector && status===2) sites[id]=Array<Room|null>(8).fill(null);
    }
    const legacy:Colony={...data,rooms:migratedRooms,campaign,resources,difficulty,aidReceived,government,market,seed,sites,sectors:regions,generated:data.generated??{},missions:data.missions??[],
      loadouts:data.loadouts??{},firstReturn:data.firstReturn??false,
      leader:data.leader??(data.conversations?.[0]===undefined?{}:{landing:data.conversations[0]}),
      conversations:data.conversations??{},recruitment:data.recruitment??{cycle:-1,nextId:9,offers:[]}};
    if(!valid(legacy)) return;
    refreshOffers(legacy);
    return migrateCrises(legacy);
  }
  function migrateCrises(state:Colony) {
    for(const person of state.crew) person.joined??=person.id<4?1:state.sol;
    if(state.crisisReports===undefined&&state.crisisBaseline===undefined) {
      const alreadySupplied=surface(state.seed).some((type,id)=>type==="ice"&&state.sectors[id]===2);
      state.crisisBaseline=crisisResolved(state,alreadySupplied)?state.epoch:state.epoch-1;
    }
    return state;
  }
  return {resources,epochs,eras,destinations,orbitalSiteBase,charters,classes,species,rooms,technologies,gates,settlers,terrain,surface,yields,ascensionCost,goal,modules,
    fresh,easySupplies,canReceiveAid,setDifficulty,canPay,level,kind,capacity,layout,layouts,allRooms,siteName,districts,districtSize,baseBays,siteDistricts,districtAt,districtRequirements,coinResearchCost,projectState,constructionCost,researchMaterials,researchPoints,commissioningCost,commissioningPoints,commissioningReady,hasResearchGoal,buildDuration,upgradeDuration,trainingCost,surveyStake,reliefShipment,freightTerms,spurCost,freightOpen,freightStage,freightBallots,crewWorldview,railPath,governments,governmentForm,policies,policyAvailable,convictions,convictionSummary,individualApproval,approval,skills,jobsFor,operatingCost,aptitudes,candidates,assignmentBonus,staffingOpportunity,scrapValue,canScrap,production,tick,upkeep,canSurvey,canExplore,missionGoal,routeTo,upgradeCost,eligible,act,valid,migrate,member,away,recruitmentPower,recruitmentInterval,fleet,inUse,expeditionSpecialist,expeditionPerks,estimate,dispatch,dialogue,canCore,techName,techRequirements,gateRequirements,
    contactReady,canBuild,flightPlan,launchFlight,concordCost,concordRequirements,crisisPending,origins,recruitmentCost,requestRecruit,recruitmentOfferLimit,applicantProfile,commandUpgrades,commandPerks,reliefCost,moraleDrivers,moraleTarget,idleWorkers,tradeOpen,tradeQuote,trade,bestTrade,setTradeOrder,traders,visitors,marketPeriod,marketWindow,marketLot,marketLimit,roverWear,serviceCost,serviceAge,familyPreference,chapterOpen,familyCost,appearance,canPair};
})();





