import landingMap from "./vesper-landmarks.json" with {type:"json"};

export const legacyMap = [
  "ridge","dust","ice","ridge","ruin",
  "dust","ruin","ridge","ice","dust",
  "ice","ridge","home","ice","ridge",
  "ridge","dust","dust","ruin","ice",
  "ruin","ice","ridge","dust","ridge"
];

export function seededRandom(label:string) {
  let bits=2166136261;
  for(const char of label) bits=Math.imul(bits^char.codePointAt(0)!,16777619);
  return ()=>{
    bits=(Math.imul(bits,1664525)+1013904223)>>>0;
    return bits/4294967296;
  };
}

export const planetWidth=36;
export const planetHeight=20;
export const homeSector=12;
export const localCount=25;
export const textureTypes=["dust","ridge","ice","ruin"] as const;
type Point=[number,number];

const left=Math.floor(planetWidth/2)-2;
const top=Math.floor(planetHeight/2)-2;
const local:Point[]=Array.from({length:localCount},(_,i)=>[left+i%5,top+Math.floor(i/5)]);
const outer:Point[]=[];
for(let y=0;y<planetHeight;y++) {
  for(let x=0;x<planetWidth;x++) {
    if(x<left || x>=left+5 || y<top || y>=top+5) outer.push([x,y]);
  }
}
export const sectors=[...local,...outer];
const coordinates=new Map(sectors.map(([x,y],id)=>[x+y*planetWidth,id]));
export function sectorAt(x:number,y:number) {
  if(x<0 || y<0 || x>=planetWidth || y>=planetHeight) return undefined;
  return coordinates.get(x+y*planetWidth);
}
export function adjacent(id:number) {
  const point=sectors[id];
  if(!point) return [];
  const [x,y]=point;
  return [sectorAt(x,y-1),sectorAt(x+1,y),sectorAt(x,y+1),sectorAt(x-1,y)].filter((value):value is number=>value!==undefined);
}

const authoredTerrain=landingMap.layers.find(layer=>layer.name==="Terrain overrides")?.data??[];
const landmarkObjects=landingMap.layers.find(layer=>layer.name==="Landmarks")?.objects??[];
export const landmarks=new Map(landmarkObjects.map(point=>[
  Math.floor(point.x/landingMap.tilewidth)+Math.floor(point.y/landingMap.tileheight)*landingMap.width,
  point.name
]));

const maps=new Map<string,string[]>();
export function surface(seed:string) {
  const cached=maps.get(seed);
  if(cached) return cached;
  const random=seededRandom(seed);
  const known=legacyMap.slice();
  if(seed!=="Vesper Original"){
    const indices=known.map((_,i)=>i).filter(i=>![11,12,13].includes(i));
    for(let i=indices.length-1;i>0;i--) {
      const j=Math.floor(random()*(i+1));
      const a=indices[i],b=indices[j];
      [known[a],known[b]]=[known[b],known[a]];
    }
  }
  for(const [id,tile] of authoredTerrain.entries()) {
    if(tile>0 && id!==homeSector) known[id]=textureTypes[tile-1]??known[id];
  }
  const elevation=Array.from({length:8},()=>Array.from({length:12},random));
  const map=sectors.map(([x,y],id)=>{
    if(id<localCount) return known[id];
    const gx=x/4,gy=y/4, ix=Math.floor(gx),iy=Math.floor(gy);
    const fx=gx-ix,fy=gy-iy;
    const a=elevation[iy][ix]*(1-fx)+elevation[iy][ix+1]*fx;
    const b=elevation[iy+1][ix]*(1-fx)+elevation[iy+1][ix+1]*fx;
    const height=a*(1-fy)+b*fy;
    if(random()<.038) return "ruin";
    if(height>.70 || (y<3 || y>planetHeight-4) && height>.42) return "ice";
    if(height<.39) return "ridge";
    return "dust";
  });
  if(maps.size>=20) maps.clear();
  maps.set(seed,map);
  return map;
}

const first=["Ada","Ari","Cato","Dara","Eli","Iris","Juno","Kiran","Leif","Mina","Noor","Oren","Rhea","Tari","Uma","Zev"];
const last=["Adebayo","Avery","Chen","Costa","Doyle","Idris","Khan","Liu","Morgan","Nakamura","Quinn","Rao","Silva","Tal","Vega","Wu"];
const alien=["Aven","Irri","Kes","Liri","Neris","Orv","Ryll","Sava","Tern","Veth"];
const synth=["Argon","Beryl","Cinder","Delta","Flint","Glyph","Haze","Ion","Lumen","Vector"];
export function arrival(seed:string,id:number,epoch:number,requestedKind?:string) {
  const rand=seededRandom(seed+"/crew/"+id);
  const pick=<T>(values:T[])=>values[Math.floor(rand()*values.length)];
  const kind=requestedKind||pick(epoch===0?["Human","Human","Cyborg"]:["Human","Cyborg","Synth","Vesperan"]);
  const name=kind==="Synth"?pick(synth)+"-"+id:kind==="Vesperan"?pick(alien)+" of "+pick(["the Flats","the Rift","the Reed","Glass Reach","the Ridge"]):pick(first)+" "+pick(last);
  const job=pick(["Engineer","Miner","Grower","Analyst","Scout","Empath"]);
  const trait=pick(["Deliberate","Precise","Resourceful","Curious"]);
  return {id,name,kind,job,trait,cost:kind==="Synth"?{power:8,ore:4}:{food:6,ore:3}};
}

export const leaderEvents=[
  {id:"landing",title:"After touchdown",line:"I used to take orders down a mine shaft. Now four people are waiting for mine. I’d like the night shift to have a vote when we start making decisions here.",options:["Everyone gets a vote.","First we secure enough supplies."],replies:["I’ll put an assembly on the roster. Both shifts.","Agreed. I’ll put the assembly in the log so we remember to come back to it."]},
  {id:"first-survey",title:"First expedition home",line:"I listened for the shuttle radio long after the crew had checked in. I think waiting for people gets harder when you’re the one who sent them out.",options:["Ask the crew for a debrief.","Give them the evening off."],replies:["Tomorrow I’ll ask what they wish we’d packed.","I’ll take the watch. They’ve earned it."]},
  {id:"industrial",title:"The first furnace",line:"I can hear the new machinery through the Habitat wall. I keep thinking about what we ought to make for ourselves once we’ve made everything we need.",options:["Ask the crew what they miss.","Start with better quarters."],replies:["I’ll pin up a list. I suspect there’ll be requests for a proper oven.","Quiet doors would be a good place to start."]},
  {id:"resonance",title:"A voice below",line:"When Tess plays the translated signal, the room goes still. I want to know whether we’re hearing a message or the remains of someone who tried to leave one.",options:["Give the research team time.","Ask the whole colony to listen."],replies:["I’ll put their regular shifts on hold when they need it.","We’ll play the original first, before anyone offers an interpretation."]},
  {id:"contact",title:"After First Contact",line:"We spent months preparing to say hello. I don’t think anyone prepared for how it feels to hear hello back.",options:["Keep the channel open.","Take time to agree on a reply."],replies:["I’ll set a watch so nobody has to sit there alone.","I’d like everyone who built the Relay to be there."]},
  {id:"year-eve",title:"New Year’s Eve",line:"Back home my shift marked the year by turning out the work lamps for a minute. Have a look through the dome tonight. It’s clear over the basin.",options:["Let’s mark it together.","Leave a lamp on for the field crews."],replies:["I’ll put a kettle on. No speeches unless someone volunteers.","I know exactly which window faces their route."]}
];

export const monthlyReports=[
  {line:"We’ve had time to learn what wears out here. Filters, glove seals, patience. Ask the crew which one they want me to fix first.",options:["Keep spare parts on hand.","Review the shift rota."],replies:["I’ll ask each room to name the one spare it can’t do without.","I’ll start with the people who keep covering the late shift."]},
  {line:"Someone has been leaving handwritten maps in the galley. I like seeing where people go when they’re off duty.",options:["Put them in the expedition archive.","Leave them by the galley door."],replies:["With the authors’ names, if they’re willing.","Good. Crew coming in for breakfast can add to them."]},
  {line:"The first evening here I counted the people who made it off the lander. Lately I’ve been counting how many seats we need around the dinner table.",options:["Make space for new arrivals.","Ask the crew how they’re settling in."],replies:["I’ll measure the far end of the Habitat.","I’ll start by asking who hasn’t had an evening off in a while."]}
];
