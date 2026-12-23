import {breakthroughQuotes} from "./breakthroughs";
import {crises} from "./crises";
import {epochAddresses} from "./epoch-addresses";
import {Sim} from "./sim";
import {drawAtlas, drawRoutes, drawSettlements, rowScale} from "./atlas";
import {planetWidth, planetHeight, sectors, sectorAt, homeSector} from "./world";
import {renderCrew, leaveCrew} from "./crew";
import {decode, openSave, restore, storeSave} from "./storage";
import {resourceIcons} from "./resource-icons";
import {directorate, researchTree} from "./directorate";
import {portraitStyle} from "./portraits";

const $ = selector => document.querySelector(selector);
const safe = value => String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
let state=Sim.fresh();
let started=false, startDifficulty="standard";
let currentView="hq", selectedRoom=2, selectedSector=13, selectedCrew=0, message="";
let turnReport="";
let db, pendingSave="", saveSequence=0;
let party=[], transport=[], selectedBrief="", selectedSite=homeSector;
let deepTask=false, researchFocus="", destinationFocus=0, flightCrew=[];
const homeCenter=sectors[homeSector].map(value=>value+.5);
const camera={center:[...homeCenter],size:76};
let suppressMapClick=false;
const timeGuide="<b>A sol is one local planetary day.</b> Rooms produce resources, the crew uses supplies, and staffed workers can gain XP each sol. Weeks are seven sols, months 28 sols and years 336 sols. Month turns open in Orbital and year turns in Galactic. Longer turns pause for critical events.";

function save() {
  const snapshot=JSON.stringify(state);
  if(snapshot===pendingSave) return;
  pendingSave=snapshot;
  const sequence=++saveSequence;
  storeSave(db,state).then(status=>{
    if(sequence!==saveSequence) return;
    if(status.startsWith("Autosave unavailable")) pendingSave="";
    $("#save-status").textContent=message||status;
  });
}
const icon=id=>`<span class="resource-icon" data-resource="${id}" aria-hidden="true">${resourceIcons[id]}</span>`;
const cost = values => `<span class="resource-list">${Object.entries(values).map(([id,amount])=>
  `<span class="resource-amount" data-resource="${id}" title="${Sim.resources[id]}">${icon(id)}
  <span>${amount}<span class="sr-only"> ${Sim.resources[id]}</span></span></span>`).join("")}</span>`;
const roomArt={
  hab:0,farm:1,dome:1,lab:2,fluxLab:2,archive:2,forge:3,synthforge:3,hangar:3,
  solar:5,refinery:5,mine:6,dock:6,tavern:0,spiceGarden:1,roverWorks:3,shipWorks:3,academy:2,chapterhouse:2,inductionForge:3,fluxArray:5,archiveGrid:2,recoveryForge:3,tradepost:6,relay:7,launch:7,embassy:7,gate:7
};
function cutaway(type,level,className) {
  const cell=roomArt[type]??6;
  return `<span class="${className}" aria-hidden="true"
    style="--room-image:url('${level>1?"building-cutaways-upgraded.png":"building-cutaways.png"}');--room-x:${cell%2*100}%;--room-y:${Math.floor(cell/2)*100/3}%"></span>`;
}
const action = (name,index,label,enabled=true,value="") =>
  `<button data-action="${name}" data-index="${index}" data-value="${value}" ${enabled?"":"disabled"}>${label}</button>`;
const setPressed = (selector,property,value) => document.querySelectorAll(selector).forEach(button=>{
  button.setAttribute("aria-pressed",String(button.dataset[property]===String(value)));
});

function landscape(id="landscape") {
  const canvas=document.getElementById(id);
  const ctx=canvas.getContext("2d");
  let seed=873;
  const rand=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
  function gradient(y0,y1,stops) {
    const fill=ctx.createLinearGradient(0,y0,0,y1);
    stops.forEach(([position,colour])=>fill.addColorStop(position,colour));
    return fill;
  }
  ctx.fillStyle=gradient(0,200,[[0,"#171727"],[.56,"#684858"],[1,"#e49970"]]);
  ctx.fillRect(0,0,1000,225);
  for(let i=0;i<165;i++){
    const x=rand()*1000,y=rand()*158;
    ctx.fillStyle=`rgba(255,224,202,${(1-y/158)*rand()*.65})`;
    ctx.fillRect(x,y,rand()*1.7+.3,1);
  }
  const glow=ctx.createRadialGradient(785,79,22,785,79,91);
  glow.addColorStop(0,"#ffc5a97d"); glow.addColorStop(1,"#ffc5a900");
  ctx.fillStyle=glow; ctx.fillRect(690,0,190,170);
  ctx.fillStyle=gradient(45,115,[[0,"#ffe2bc"],[1,"#a97476"]]);
  ctx.beginPath();ctx.arc(785,79,35,0,Math.PI*2);ctx.fill();
  for(let layer=0;layer<4;layer++){
    const height=116+layer*16;
    ctx.fillStyle=["#8a5660","#744653","#57373d","#40292b"][layer];
    ctx.beginPath();ctx.moveTo(0,height+7);
    for(let x=0;x<=1000;x+=20){
      const shape=14*Math.sin(x/79+layer*1.6)+10*Math.sin(x/31+layer*5);
      ctx.lineTo(x,height+shape+rand()*18);
    }
    ctx.lineTo(1000,235);ctx.lineTo(0,235);ctx.fill();
  }
  ctx.fillStyle=gradient(175,570,[[0,"#a96249"],[.26,"#704232"],[1,"#3d2929"]]);
  ctx.beginPath();ctx.moveTo(0,193);
  for(let x=0;x<=1000;x+=10) ctx.lineTo(x,193+7*Math.sin(x/106)+rand()*3);
  ctx.lineTo(1000,570);ctx.lineTo(0,570);ctx.fill();
  for(let i=0;i<5000;i++){
    const x=rand()*1000, y=204+rand()*366;
    ctx.fillStyle=i%3?"#d59b7620":"#1c131544";
    ctx.fillRect(x,y,rand()*7+1,rand()*2+1);
  }
  for(let i=0;i<24;i++){
    const x=rand()*1000,y=218+rand()*350,length=18+rand()*130;
    ctx.strokeStyle=i%2?"#cf8b6633":"#21171966";
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+length*.4,y-6);ctx.lineTo(x+length,y-4);ctx.stroke();
  }
  ctx.fillStyle="#221d22";ctx.fillRect(880,159,5,35);
  ctx.fillStyle="#db9f79";ctx.fillRect(881,156,3,4);
  ctx.strokeStyle="#564144";ctx.lineWidth=3;ctx.beginPath();
  ctx.moveTo(863,188);ctx.lineTo(882,167);ctx.lineTo(903,188);ctx.stroke();
}

function colony() {
  const local=Sim.layout(state,selectedSite);
  const localName=Sim.siteName(selectedSite,state);
  const workers=local.flatMap(room=>room?.slots.filter(id=>id!==null)??[]);
  const base=Sim.baseBays(selectedSite);
  const plans=Sim.siteDistricts(state,selectedSite);
  const district=Sim.districtAt(state,selectedSite,selectedRoom);
  const start=district?base+plans.indexOf(district)*Sim.districtSize:0;
  const count=district?Sim.districtSize:base;
  const buttons=local.slice(start,start+count).map((room,offset)=>{
    const i=start+offset;
    const selected=i===selectedRoom;
    return `<button class="room ${room?"":"empty"}" data-pick-room="${i}" aria-pressed="${selected}" aria-label="Deck ${Math.floor(i/4)+1}, bay ${i%4+1}, ${room?Sim.rooms[room.type].name:"empty"}" data-type="${room?.type||""}">
      ${room?`${cutaway(room.type,room.level,"room-art")}
      <b>${Sim.rooms[room.type].name}</b>
      <small>${room.buildDue?"Building · Sol "+room.buildDue:room.upgradeDue?"Upgrading · Sol "+room.upgradeDue:"Lv "+room.level}${!room.buildDue&&room.slots.length?` · <span class="workers" aria-label="${room.slots.filter(id=>id!==null).length} of ${room.slots.length} staffed">${room.slots.map(id=>id===null?"○":"●").join(" ")}</span>`:""}</small>`:"+ Build"}</button>`;
  }).join("");
  $("#view").innerHTML=`${Object.keys(state.sites).length?`<div class="settlement-nav" role="group" aria-label="Settlement tabs">
  ${[homeSector,...Object.keys(state.sites).map(Number)].map(id=>`<button data-site="${id}" aria-pressed="${id===selectedSite}">${safe(Sim.siteName(id,state))}</button>`).join("")}</div>`:""}
  <div class="settlement-nav"><button data-view="operations">Operations</button><button data-action="rename" data-index="0">Rename ${safe(localName)}</button>
    ${plans.length?`<button data-pick-room="0" aria-pressed="${selectedRoom>=0&&!district}">Core bays</button>`:""}
    ${plans.map((id,index)=>`<button data-pick-room="${base+index*Sim.districtSize}" aria-pressed="${district===id}">${Sim.districts[id].name}</button>`).join("")}
    <button data-pick-room="-1" aria-pressed="${selectedRoom===-1}">Expand settlement</button></div>
  <div class="scene"><canvas id="landscape" width="1000" height="570" aria-hidden="true"></canvas>
    <div class="scene-title"><p class="eyebrow">${selectedSite===homeSector?"MAIN SETTLEMENT":selectedSite>=Sim.orbitalSiteBase?
    Sim.destinations[selectedSite-Sim.orbitalSiteBase].galaxy.toUpperCase()+" GALAXY":"DEVELOPED SECTOR "+(selectedSite+1)}</p><h2>${safe(localName)}${district?" · "+Sim.districts[district].name:""}</h2></div>
    <div class="rooms" style="--decks:${count/4}">${buttons}</div></div><div class="strip">
  ${workers.length?`<b>Stationed crew</b> · ${workers.map(id=>safe(Sim.member(state,id).name)+(Sim.away(state,id)?" (away)":"")).join(", ")}`:"No workers stationed here."}
  <br>Build, upgrade or assign crew in a bay. Settlements share supplies and the crew roster.</div>`;
  landscape();
  if(selectedRoom===-1) {
    $("#detail").innerHTML=`<h2>Expand settlement</h2><p>Each district opens four bays for its listed buildings. Survey requirements count across the colony network.</p>
    <div class="cards">${Object.entries(Sim.districts).map(([id,spec])=>{
      const requirements=Sim.districtRequirements(state,id);
      const built=plans.includes(id);
      return `<section class="card"><h3>${spec.name}</h3>
        <p><small>${spec.buildings.map(type=>Sim.rooms[type].name).join(", ")}</small></p>
        ${built?"<p>District opened.</p>":`${checkList(requirements)}
        ${action("expand-district",0,"Open district · "+cost(spec.cost),requirements.every(req=>req.ok)&&Sim.canPay(state,spec.cost),id)}`}</section>`;
    }).join("")}</div>`;
    return;
  }
  const room=local[selectedRoom];
  const location=`<p class="eyebrow">DECK ${Math.floor(selectedRoom/4)+1} / BAY ${selectedRoom%4+1}</p>`;
  if(!room) {
    $("#detail").innerHTML=location+`<h2>Build a room</h2><div class="construction-list">${Object.entries(Sim.rooms).filter(([type])=>Sim.canBuild(state,type,selectedSite,selectedRoom)).map(([type,spec])=>
      `<div class="card"><h3>${spec.name}</h3>${cutaway(type,1,"room-preview")}<small>${spec.desc||"Produces "+Sim.resources[spec.output]+(spec.input?" · Uses "+cost(spec.input):"")}</small><br>
      <p><small>${Sim.buildDuration(type)} sol(s) to build</small></p>
      ${action("build",selectedRoom,cost(Sim.constructionCost(state,type,selectedSite)),Sim.canPay(state,Sim.constructionCost(state,type,selectedSite)),type)}</div>`).join("")}</div>`;
    return;
  }
  const spec=Sim.rooms[room.type];
  if(room.buildDue) {
    $("#detail").innerHTML=location+`<h2>${spec.name}</h2>${cutaway(room.type,room.level,"room-preview")}
      <p>Under construction. Opens on sol ${room.buildDue}.</p>
      <p>${action("scrap",selectedRoom,"Scrap · Recover "+cost(Sim.scrapValue(room)),Sim.canScrap(state,room,selectedRoom,selectedSite))}</p>`;
    return;
  }
  const production=Sim.production(state,room,local);
  const upgrade=Sim.upgradeCost(room);
  $("#detail").innerHTML=location+`<h2>${spec.name}</h2><p class="muted">Level ${room.level} of 3</p>${cutaway(room.type,room.level,"room-preview")}
  ${spec.output?`<p><b>${icon(spec.output)} ${production.total} ${Sim.resources[spec.output]}</b> / sol${spec.input?" · Uses "+cost(Sim.operatingCost(room)):""}</p>`:""}
  ${spec.beds?`<p>${spec.beds+room.level-1} crew berths</p>`:""}
  ${room.slots.map((id,slot)=>`<label class="slot"><small>${Sim.jobsFor(room)[slot]} slot</small><select data-slot="${slot}"><option value="">Unassigned</option>
  ${Sim.candidates(state,room,slot).map(person=>{
    const crew=Sim.member(state,person.id);
    const other=Sim.allRooms(state).find(candidate=>candidate?.slots.includes(person.id));
    const bonus=Sim.assignmentBonus(state,room,slot,person.id,local);
    const label=safe(crew.name)+" · "+safe(crew.job)+(bonus?" · +"+bonus+" "+Sim.resources[spec.output]+"/sol":"")+(Sim.away(state,person.id)?" (away)":"")+(other && (other!==room || person.id!==id) ? " (moves from "+Sim.rooms[other.type].name+")":"");
    return `<option value="${person.id}" ${person.id===id?"selected":""}>${label}</option>`;
  }).join("")}</select></label>`).join("")}
  ${production.bonuses.length?`<p><small>${production.bonuses.join("<br>")}</small></p>`:""}
  ${room.type==="hangar"?hangar(selectedRoom):""}
  ${room.type==="academy"?academyPanel(room):""}
  ${room.type==="chapterhouse"?'<p><button data-view="chapterhouse">Manage Chapterhouse</button></p>':""}
  ${room.upgradeDue?`<p>Upgrade completes on sol ${room.upgradeDue}. The room continues at its current level.</p>`:
    room.level<3?`<p>${action("upgrade",selectedRoom,"Upgrade · "+Sim.upgradeDuration(room)+" sol(s) · "+cost(upgrade),Sim.canPay(state,upgrade))}</p>`:""}
  <p>${action("scrap",selectedRoom,"Scrap · Recover "+cost(Sim.scrapValue(room)),Sim.canScrap(state,room,selectedRoom,selectedSite))}</p>`;
}

function academyPanel(room) {
  const projects=Sim.projectState(state);
  if(projects.training) return `<p>Training ends on sol ${projects.training.ready}.</p>`;
  const id=room.slots[0];
  if(id===null) return "<p>Assign a colonist to begin training.</p>";
  return `<section class="campaign-objective"><h3>Specialist training</h3>
    <p>Training keeps this colonist off duty. Each course grants one permanent point, with up to three courses per aptitude.</p>
    ${Sim.skills.map(skill=>{
      const price=Sim.trainingCost(state,id,skill);
      const points=projects.trained[id]?.[skill]??0;
      return `<p>${action("train",selectedRoom,skill+" · "+cost(price),points<3&&!Sim.away(state,id)&&Sim.canPay(state,price),skill)}</p>`;
    }).join("")}</section>`;
}
function hangar(bay) {
  return `<p>${Sim.fleet(state).filter(id=>Math.floor(id/3)===bay).length} rovers stationed here.</p><button data-view="vehicles">Open Vehicle Bay</button>`;
}

let selectedRover=null;
function vehicleBay() {
  const fleet=Sim.fleet(state);
  if(!fleet.includes(selectedRover)) selectedRover=fleet[0]??null;
  if(selectedRover===null) {
    $("#view").innerHTML='<div class="pane"><h2>Vehicle Bay</h2><p>Build a Transport Hangar at Vesper. Each completed level supplies one rover.</p><button data-view="colony">Open settlements</button></div>';
    $("#detail").innerHTML="<p>No rovers stationed.</p>";
    return;
  }
  const id=selectedRover,installed=state.loadouts[id]??[];
  const mission=state.missions.find(item=>item.fleet.includes(id));
  const wear=Sim.roverWear(state,id);
  $("#view").innerHTML=`<div class="pane"><header class="hq-heading"><div><p class="eyebrow">TRANSPORT HANGAR</p><h2>Vehicle Bay</h2></div><p>${fleet.length} rovers</p></header>
    <div class="settlement-nav">${fleet.map(rover=>`<button data-rover-pick="${rover}" aria-pressed="${rover===id}">Rover ${rover+1} · ${Sim.inUse(state,rover)?"Away":Sim.roverWear(state,rover)>=100?"Service due":"Ready"}</button>`).join("")}</div>
    <div class="rover-workshop ${installed.map(key=>"fitted-"+key).join(" ")}" aria-label="Rover fitting schematic">
      <div class="rover-model"><div class="rover-wheel front"></div><div class="rover-wheel rear"></div><div class="rover-hull"></div><div class="rover-cab"></div><div class="rover-instrument"></div><div class="rover-drone"></div></div>
      <span class="rover-label">ROVER ${id+1}</span>
    </div>
    <div class="vehicle-summary"><h3>Condition ${100-wear}%</h3><meter min="0" max="100" value="${100-wear}" aria-label="Rover condition"></meter>
      <p>${mission?"On expedition · Return sol "+mission.arrives:wear>=100?"Service required before dispatch.":"Available at Vesper."}</p>
      ${wear?action("service-rover",id,"Service · "+cost(Sim.serviceCost(state,id)),!mission&&Sim.canPay(state,Sim.serviceCost(state,id))):""}</div>
    <div class="vehicle-modules">${["chassis","instrument","support"].map(slot=>`<section class="hq-panel"><h3>${slot[0].toUpperCase()+slot.slice(1)}</h3>
      ${Object.entries(Sim.modules).filter(([,module])=>module.slot===slot).map(([key,module])=>{
        const fitted=installed.includes(key);
        return `<p><b>${module.name}</b><br><small>${module.desc}</small></p>${fitted?action("remove-module",id,"Remove module",!mission,key):action("fit",id,"Fit · "+cost(module.cost),!mission&&!installed.some(part=>Sim.modules[part].slot===slot)&&Sim.canPay(state,module.cost),key)}`;
      }).join("")}</section>`).join("")}</div></div>`;
  $("#detail").innerHTML=`<h2>Fleet readiness</h2><p>${fleet.filter(rover=>!Sim.inUse(state,rover)&&Sim.roverWear(state,rover)<100).length} of ${fleet.length} rovers ready for expedition.</p>
    <p>Expeditions add wear based on distance. Service restores condition. Fittings affect fieldwork, travel and survey samples.</p>
    <button data-hq-room="${Math.floor(id/3)}" data-hq-site="${homeSector}">Manage Hangar</button><p><button data-view="map">Plan expedition</button></p>`;
}

function operationsView() {
  const sites=[homeSector,...Object.keys(state.sites).map(Number)];
  $("#view").innerHTML=`<div class="pane"><header class="hq-heading"><h2>Settlement operations</h2><button data-view="colony">Colony view</button></header>
    <p class="muted">Gross production and staffing by building. Actual net changes depend on supplies and upkeep.</p>
    ${sites.map(site=>{
      const bays=Sim.layout(state,site), active=bays.filter(room=>room&&!room.buildDue);
      const vacancies=active.flatMap(room=>room.slots).filter(id=>id===null).length;
      return `<section class="hq-panel operations-site"><h3>${safe(Sim.siteName(site,state))}</h3>
        <p>${active.length} active buildings · ${vacancies} vacant slots · ${bays.filter(room=>room===null).length} free bays</p>
        <div class="operations-list">${bays.flatMap((room,bay)=>{
          if(!room) return [];
          const spec=Sim.rooms[room.type], output=Sim.production(state,room,bays).total;
          return [`<div class="operations-row"><span><b>${spec.name}</b><small>Level ${room.level} · ${room.buildDue?"Building":room.upgradeDue?"Upgrading":room.slots.filter(id=>id!==null&&!Sim.away(state,id)).length+"/"+room.slots.length+" working"}</small></span><span>${spec.output&&!room.buildDue?cost({[spec.output]:output})+" /sol":""}${spec.input?'<small>Uses '+cost(Sim.operatingCost(room))+'</small>':""}</span><button data-hq-room="${bay}" data-hq-site="${site}">Manage</button></div>`];
        }).join("")||"<p>No buildings yet.</p>"}</div>
        <button data-site="${site}">Open settlement</button></section>`;
    }).join("")}</div>`;
  $("#detail").innerHTML=`<h2>Network workforce</h2><p>${Sim.idleWorkers(state).length} unassigned crew.</p><p><button data-view="crew">Crew roster</button></p><p><button data-view="arrivals">Recruit staff</button></p>`;
}

const icons={unknown:"?",ice:"❆",ridge:"▲",ruin:"◈",dust:"≋",home:"◉"};
const missionNames={explore:"Explore",survey:"Survey",outpost:"Develop",core:"Deep core"};
const stageNames={0:"Uncharted",3:"Explored",1:"Surveyed",2:"Developed"};
const mapNavigation=page=>`<div class="map-navigation" role="group" aria-label="Map views">
  <button data-view="map" aria-pressed="${page==="map"}">Surface</button>
  <button data-view="stars" aria-pressed="${page==="stars"}">Star chart</button></div>`;
function planet() {
  const map=Sim.surface(state.seed);
  const displaySize=camera.size;
  const displayRow=displaySize*rowScale;
  const target=state.tech.includes("echo")?map.map((type,id)=>({type,id})).filter(({type,id})=>
    type==="ruin"&&[0,3].includes(state.sectors[id])).sort((a,b)=>{
      const distance=id=>Math.abs(sectors[id][0]-sectors[homeSector][0])+Math.abs(sectors[id][1]-sectors[homeSector][1]);
      return distance(a.id)-distance(b.id);
    })[0]?.id:undefined;
  $("#view").innerHTML=`<div class="pane planet-pane">
  ${mapNavigation("map")}
  <header class="map-header"><div><p class="eyebrow">PLANETARY CHART · SEED ${safe(state.seed)}</p><h2>Vesper</h2></div>
  <div class="map-tools" aria-label="Map controls">
    <button data-camera="out" aria-label="Zoom out" ${displaySize<=14?"disabled":""}>−</button>
    <button data-camera="in" aria-label="Zoom in" ${displaySize>=120?"disabled":""}>+</button>
    <button data-camera="fit">Fit planet</button>
    <button data-camera="home">Center on Vesper</button>
  </div></header>
  <p class="muted">Drag or scroll to pan. Chart a route to the frontier, survey its deposits, then develop a settlement.</p>
  ${state.epoch===0?crisisBriefing():""}
  ${target===undefined?"":`<p><button data-signal="${target}">Track nearest relic signal · Sector ${target+1}</button></p>`}
  <div class="planet-viewport" aria-label="Scrollable planetary chart">
    <div class="planet-world" style="--cell:${displaySize}px;--row-size:${displayRow}px;width:${planetWidth*displaySize}px;height:${planetHeight*displayRow}px">
      <div class="planet-art" id="atlas-art" aria-hidden="true"></div>
      <canvas id="planet-routes" aria-hidden="true"></canvas>
      <canvas id="planet-settlements" aria-hidden="true"></canvas>
      ${map.map((type,i)=>{
        const status=state.sectors[i], known=status>0, frontier=Sim.canExplore(state,i);
        const underway=state.missions.some(item=>item.target===i);
        const signal=state.tech.includes("echo")&&type==="ruin"&&[0,3].includes(status);
        const label=underway?"Expedition underway":signal?"Relic signal · sector "+(i+1):known?Sim.siteName(i,state)+" · "+stageNames[status]+" · "+Sim.terrain[type]:
          "Sector "+(i+1)+(frontier?" · Exploration frontier":" · Uncharted");
        const [x,y]=sectors[i];
        const pin=underway?"↗":signal?"◈":status===2?"":known?icons[type]:frontier?"?":"";
        return `<button class="planet-tile" style="--col:${x};--row:${y};--glyph:${Math.max(7,Math.min(16,displaySize*.47))}px" data-pick-sector="${i}" data-state="${status}" aria-pressed="${i===selectedSector}" aria-label="${safe(label)}" title="${safe(label)}" tabindex="${i===selectedSector?0:-1}">
        ${pin?`<span aria-hidden="true">${pin}</span>`:""}</button>`;
      }).join("")}
    </div>
  </div>
  <div class="map-legend"><span>▥ Settlement · one tower per district expansion</span><span>❆ Ice</span><span>▲ Ridges</span><span>≋ Dunes</span><span>◈ Ruins</span><span>? Frontier</span><span>↗ Expedition</span></div>
  ${state.missions.length?`<section class="mission-list"><h3>Expeditions underway</h3>${state.missions.map(mission=>
    `<p>${missionNames[mission.goal]} · ${safe(Sim.siteName(mission.target,state))} · Returns sol ${mission.arrives}<br><small>${mission.crew.map(id=>safe(Sim.member(state,id).name)).join(", ")}</small></p>`).join("")}</section>`:""}
  </div>`;
  drawAtlas($("#atlas-art"),map,state.sectors,state.seed);
  drawSettlements($("#planet-settlements"),state.sectors.flatMap((status,id)=>status===2?
    [{id,expansions:Sim.siteDistricts(state,id).length,capital:id===homeSector}]:[]));
  const viewport=$(".planet-viewport");
  viewport.scrollLeft=camera.center[0]*displaySize-viewport.clientWidth/2;
  viewport.scrollTop=camera.center[1]*displayRow-viewport.clientHeight/2;
  viewport.addEventListener("scroll",()=>{
    if(!viewport.isConnected) return;
    camera.center=[(viewport.scrollLeft+viewport.clientWidth/2)/displaySize,(viewport.scrollTop+viewport.clientHeight/2)/displayRow];
  });
  enableMapPan(viewport);
  const canCore=Sim.canCore(state,selectedSector);
  const goal=deepTask&&canCore?"core":Sim.missionGoal(state,selectedSector);
  const plan=Sim.estimate(state,selectedSector,party,transport,goal==="core");
  const currentRoutes=state.missions.filter(mission=>mission.route).map(mission=>({
    path:mission.route,
    progress:(state.sol-mission.departure)/(mission.arrives-mission.departure)
  }));
  const planned=plan?.route??Sim.routeTo(state,selectedSector,false,goal==="core")?.path;
  if(planned&&!state.missions.some(item=>item.target===selectedSector)) currentRoutes.push({path:planned});
  if(state.freight?.built) currentRoutes.unshift({path:state.freight.path,rail:true});
  drawRoutes($("#planet-routes"),currentRoutes);
  const status=state.sectors[selectedSector];
  const type=map[selectedSector];
  const active=state.missions.find(item=>item.target===selectedSector);
  const resource=Sim.resources[Sim.yields[type]];
  const output=type==="ice"?4:3;
  const surveyResult=resource&&type!=="ruin"?`Confirmed deposit. A developed site delivers ${output} ${resource} per sol.`:
    "Signal ruins confirmed. Development opens building bays here.";
  const text=status===0?"Terrain and reserves are uncharted.":status===3?"Terrain charted. Survey this sector to confirm deposits and investigate signals.":
    selectedSector===homeSector?"The main settlement and landing site.":status===1?surveyResult:
    resource&&type!=="ruin"?`Delivering ${output} ${resource} per sol, plus production from local buildings.`:"Open the settlement to manage buildings and staff.";
  $("#detail").innerHTML=`<p class="eyebrow">SECTOR ${selectedSector+1} · ${stageNames[status].toUpperCase()}</p>
  <h2>${status?safe(Sim.siteName(selectedSector,state)):"Uncharted terrain"}</h2>
  ${status&&selectedSector!==homeSector?`<p class="muted">${Sim.terrain[type]}</p>`:""}
  <p>${text}</p>
  ${state.freight?.built&&state.freight.path.includes(selectedSector)?'<p>Freight rail spur crosses this sector.</p>':""}
  ${canCore?`<div class="operation-options">
    <button data-operation="surface" aria-pressed="${!deepTask}">Surface</button>
    <button data-operation="core" aria-pressed="${deepTask}">Recover deep core</button></div>`:""}
  ${active?`<p>${missionNames[active.goal]} expedition returns on sol ${active.arrives}.</p>`:
    goal?planner(goal,plan):status!==2?"<p class='muted'>Explore a neighbouring sector to reach this tile.</p>":""}
  ${status===2?`<p><button data-site="${selectedSector}">Open settlement</button></p>`:""}`;
}

function enableMapPan(viewport) {
  let drag;
  viewport.addEventListener("pointerdown",event=>{
    if(event.pointerType!=="mouse" || event.button!==0) return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,left:viewport.scrollLeft,top:viewport.scrollTop,moved:false};
    suppressMapClick=false;
  });
  viewport.addEventListener("pointermove",event=>{
    if(!drag||drag.id!==event.pointerId||!event.buttons) return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(!drag.moved && Math.abs(dx)+Math.abs(dy)<7) return;
    if(!drag.moved) viewport.setPointerCapture(event.pointerId);
    drag.moved=true;
    suppressMapClick=true;
    viewport.classList.add("is-panning");
    viewport.scrollLeft=drag.left-dx;
    viewport.scrollTop=drag.top-dy;
  });
  function reset(){
    drag=undefined;
    viewport.classList.remove("is-panning");
  }
  viewport.addEventListener("pointerup",reset);
  viewport.addEventListener("pointercancel",reset);
}

function planner(goal,plan) {
  const availableFleet=Sim.fleet(state).filter(id=>!Sim.inUse(state,id)&&Sim.roverWear(state,id)<100);
  const availableCrew=state.crew.filter(person=>!Sim.away(state,person.id));
  const assigned=new Set(Sim.allRooms(state).flatMap(room=>room?.slots??[]));
  const teamSlots=2+2*transport.length;
  const labels={explore:"Chart terrain",survey:"Confirm deposits",outpost:"Establish settlement",core:"Recover the resonant core beneath these ruins"};
  return `<section class="expedition"><h3>${missionNames[goal]} expedition</h3>
    <p class="muted">${labels[goal]}. Crew return to their assigned rooms after the trip.</p>
    <fieldset><legend>Team · ${party.length}/${teamSlots}</legend>
      ${Array.from({length:Math.min(teamSlots,party.length+1)},(_,slot)=>{
        const selected=party[slot];
        const others=party.filter((_,index)=>index!==slot);
        const perks=id=>Sim.expeditionPerks(state,id,goal,others,transport);
        const specialistNeeded=!others.some(id=>Sim.member(state,id).job===Sim.expeditionSpecialist(goal));
        const candidates=availableCrew.filter(person=>!others.includes(person.id)).sort((a,b)=>
          Number(specialistNeeded)*(Number(Sim.member(state,b.id).job===Sim.expeditionSpecialist(goal))-Number(Sim.member(state,a.id).job===Sim.expeditionSpecialist(goal)))||
          perks(b.id).length-perks(a.id).length||Number(assigned.has(a.id))-Number(assigned.has(b.id))||b.xp-a.xp);
        return `<label class="slot"><small>Crew ${slot+1}</small><select data-team-slot="${slot}"><option value="">Unassigned</option>
          ${candidates.map(({id})=>`<option value="${id}" ${id===selected?"selected":""}>${safe(Sim.member(state,id).name)} · ${safe(Sim.member(state,id).job)}${perks(id).length?" · "+perks(id).join(", "):""}${assigned.has(id)?" · working":""}</option>`).join("")}</select></label>`;
      }).join("")}</fieldset>
    <fieldset><legend>Transport</legend><p class="muted">${state.missions.some(mission=>!mission.fleet.length)?"Foot team already deployed.":"Travel on foot or select available rovers."}</p>
      ${availableFleet.map(id=>`<label><input type="checkbox" data-rover="${id}" ${transport.includes(id)?"checked":transport.length>=party.length?"disabled":""}>
      <span>Rover ${id+1}${state.loadouts[id]?.length?" · "+state.loadouts[id].map(part=>Sim.modules[part].name).join(", "):""}</span></label>`).join("")||"<p>No ready rovers. <button data-view='vehicles'>Open Vehicle Bay</button></p>"}</fieldset>
    <p class="muted">Scouts speed up exploration, Analysts speed up surveys, and Miners speed up development. Tracks help on ice and ridges.</p>
    ${plan?`<p><b>${plan.duration} ${plan.duration===1?"sol":"sols"}</b> · Returns sol ${state.sol+plan.duration}<br>
    From ${safe(Sim.siteName(plan.route[0],state))} · ${plan.distance} tile${plan.distance===1?"":"s"}<br>${cost(plan.supplies)}${Object.keys(plan.bonus).length?"<br>Expected samples · "+cost(plan.bonus):""}</p>`:
      "<p>Choose an available team and transport to estimate the trip.</p>"}
    <p>${action("launch",selectedSector,"Dispatch expedition",plan&&Sim.canPay(state,plan.supplies))}</p></section>`;
}

function convictionChart(values) {
  return `<div class="conviction-chart" aria-label="Average colony convictions">
    ${Object.entries(values).map(([name,value])=>`<label>${name}
      <meter min="0" max="100" value="${value}" aria-label="${name} conviction"></meter><span>${value}%</span></label>`).join("")}</div>`;
}

function governancePanel() {
  const govt=state.government;
  if(govt.founding) return `<section class="campaign-objective"><h3>Founding election</h3>
    <p>Choose the charter for Vesper. Then the crew elects its first leader from among the founders.</p>
    ${convictionChart(Sim.convictionSummary(state))}
    <div class="cards">${Object.entries(Sim.governments).map(([id,form])=>`<section class="card"><h3>${form.name}</h3>
      <p>${form.description}</p>${action("found-government",0,"Elect under the "+form.name+" charter",true,id)}</section>`).join("")}</div>
    </section>`;
  const event=govt.events.find(item=>item.convictions);
  const recent=govt.lastPolicy!==undefined&&state.sol-govt.lastPolicy<7;
  return `<section class="campaign-objective"><h3>${Sim.governments[Sim.governmentForm(state)].name} government</h3>
    <p>Leader approval <b>${Sim.approval(state)}%</b>${govt.trust?" · "+govt.trust+" trust from overrides":""}</p>
    <p><small>Approval combines living conditions, political alignment, trust and freight commitments. Each colonist backs the incumbent at 55% individual approval.</small></p>
    ${event?`<details><summary>Election snapshot · Sol ${event.sol} · ${event.votes} of ${event.voters} votes</summary>
      ${convictionChart(event.convictions)}</details>`:convictionChart(Sim.convictionSummary(state))}
    <h3>Policy agenda</h3><p>Active policy · ${govt.policy?Sim.policies[govt.policy].name:"None"}</p>
    ${govt.policyVote?`<p>Last vote · ${govt.policyVote.yes} of ${govt.policyVote.total} supported · ${govt.policyVote.passed?"Enacted":"Rejected"}</p>`:""}
    <div class="cards">${Object.entries(Sim.policies).map(([id,policy])=>{
      const available=Sim.policyAvailable(state,id);
      return `<section class="card"><h3>${policy.name}</h3><p>${policy.description}</p>
        ${available?`<p>${cost(policy.cost)}</p>${action("enact-policy",0,"Put to vote",!recent&&govt.policy!==id&&Sim.canPay(state,policy.cost),id)}`:
        `<p><small>${Sim.epochs[policy.epoch]}${policy.tech?" · "+Sim.techName(policy.tech):""}</small></p>`}</section>`;
    }).join("")}</div>${recent?`<p>Next policy vote available on sol ${govt.lastPolicy+7}.</p>`:""}</section>`;
}

function crisisBriefing() {
  if(!Sim.crisisPending(state)) return "";
  const crisis=crises[state.epoch];
  const opening=state.epoch===0;
  const waterPlan=opening&&state.sectors[13]!==2;
  return `<section class="campaign-objective"><p class="eyebrow">${Sim.epochs[state.epoch].toUpperCase()} CRISIS</p>
    <h3>${crisis.name}</h3><p>${opening&&!waterPlan?"The ice outpost is ready. Its first shipment arrives next sol.":crisis.objective}</p>
    ${waterPlan?`<p>Water reserve <b>${state.resources.ice} Ice</b>. The starting crew and Hydroponics use 2 Ice per sol together. Send the survey with an Analyst and the development team with a Miner to save time. Week turns pause when the ice expedition returns.</p>
    <p><button data-signal="13">Open Sector 14</button></p>`:""}</section>`;
}

function leaderView() {
  if(state.government.founding) {
    $("#view").innerHTML=`<div class="pane">${governancePanel()}</div>`;
    $("#detail").innerHTML="<p>Elect a leader to begin the first turn.</p>";
    return;
  }
  const briefs=Sim.dialogue(state);
  const briefingDate=brief=>brief.id.startsWith("command-")?Number(brief.id.split("-").at(-1)):
    brief.id.startsWith("month-")?Number(brief.id.split("-").at(-1))*28+1:
    brief.id.startsWith("year-eve-")?Number(brief.id.split("-").at(-1))*336:0;
  const recentBriefs=[...briefs].reverse().sort((a,b)=>briefingDate(b)-briefingDate(a));
  const government=state.government;
  const commander=Sim.member(state,government.leader);
  const portrait=portraitStyle(government.leader,state.seed,commander.kind,commander.portrait);
  const selected=briefs.find(brief=>brief.id===selectedBrief)??recentBriefs.find(brief=>state.leader[brief.id]===undefined)??recentBriefs[0];
  const event=government.events.find(event=>selected.id==="command-"+event.sol);
  const speaker=event?Sim.member(state,event.leader).name:
    selected.id.startsWith("month-")?"Monthly command report":"Mara Vale · Founder’s journal";
  const distress=100-government.happiness;
  const cooldown=government.lastRelief>0?Math.max(0,government.lastRelief+28-state.sol):0;
  $("#view").innerHTML=`<div class="pane"><div class="dossier-head"><span class="portrait" aria-hidden="true" style="background-image:${portrait.backgroundImage};background-position:${portrait.backgroundPosition};background-size:${portrait.backgroundSize}"></span>
    <div><p class="eyebrow">VESPER COMMAND</p><h2>Commander ${safe(commander.name)}</h2><p class="muted">Command level ${1+Sim.commandPerks(state).length} · Month ${Math.floor((state.sol-1)/28)+1} · Sol ${state.sol}</p></div></div>
    <div class="dialogue"><p class="eyebrow">${safe(speaker)}</p><h3>${safe(selected.title)}</h3><blockquote>${safe(selected.line)}</blockquote>
    ${state.leader[selected.id]===undefined?`<div class="dialogue-options">${selected.options.map((option,i)=>
      action("leader",briefs.indexOf(selected),safe(option),true,String(i))).join("")}</div>`:
      `<div class="dialogue-reply"><p class="muted">You · ${safe(selected.options[state.leader[selected.id]])}</p><blockquote>${safe(selected.replies[state.leader[selected.id]])}</blockquote></div>`}
    </div>
    <section class="civic-panel"><header><h3>Colony morale</h3><span><b>${government.happiness}% happy</b> · ${distress}% distress</span></header>
      <meter min="0" max="100" low="26" high="55" optimum="100" value="${government.happiness}" aria-label="Colony happiness"></meter>
      <p>Annual election on sol <b>${government.nextElection}</b>. A majority of colonists must back the incumbent. Missed freight deliveries reduce each colonist’s approval.</p>
      ${government.distressSols?`<p class="bad">Severe distress for ${government.distressSols} consecutive sols.</p>`:""}
      <p>Sustainable happiness <b>${Sim.moraleTarget(state)}%</b></p>
      <details><summary>Living conditions</summary><ul>${Sim.moraleDrivers(state).filter(driver=>driver.delta).map(driver=>`<li>${driver.label} · ${driver.delta>0?"+":""}${driver.delta}</li>`).join("")}</ul><p class="muted">Base morale is 65%. Rationing causes an immediate drop. Otherwise morale moves one point per sol toward the sustainable level.</p></details>
      <p>${action("relief",0,"Communal meal · "+cost(Sim.reliefCost),!cooldown&&government.happiness<100&&Sim.canPay(state,Sim.reliefCost))}
      ${cooldown?`<small>Available again in ${cooldown} sols.</small>`:""}</p>
    </section>
    ${crisisBriefing()}
    <p><button id="epoch-briefing">Read ${Sim.epochs[state.epoch]} briefing</button></p>
    <details data-command-panel="training" class="campaign-objective"><summary>Commander training · Level ${1+Sim.commandPerks(state).length}</summary><div class="cards">${Object.entries(Sim.commandUpgrades).map(([id,perk])=>`<section class="card"><h3>${perk.name}</h3><p>${perk.desc}</p>${Sim.commandPerks(state).includes(id)?"<p>Acquired</p>":action("command-upgrade",0,"Train · "+cost(perk.cost),Sim.canPay(state,perk.cost),id)}</section>`).join("")}</div></details>
    <details data-command-panel="government" class="campaign-objective"><summary>Government and policies</summary>${governancePanel()}</details>
    <details data-command-panel="freight" class="campaign-objective"><summary>Freight Cooperative</summary>${freightCouncil()}</details>
    </div>`;
  $("#detail").innerHTML=`<h2>Command archive</h2><p class="muted">Briefings open at story milestones, after leadership votes, and each 28-sol month.</p>
    <div class="briefings">${[
      ...recentBriefs.map(brief=>({date:briefingDate(brief),html:`<button data-brief="${brief.id}" aria-pressed="${brief===selected}">${safe(brief.title)}${state.leader[brief.id]===undefined?" · New":""}</button>`})),
      ...(state.crisisReports??[]).slice().reverse().map(report=>({date:report.sol,html:`<button data-crisis-report="${report.epoch}">${crises[report.epoch].name} · Sol ${report.sol}</button>`}))
    ].sort((a,b)=>b.date-a.date).map(entry=>entry.html).join("")}</div>
    ${government.events.length?`<details><summary>Election history</summary><ol class="leadership-history">${government.events.slice(0,4).map(event=>
      `<li>Sol ${event.sol} · ${event.type==="founding"?"Founding election":event.type==="recall"?"Recall":"Election"}<br><b>${safe(Sim.member(state,event.leader).name)}</b>
       ${event.leader===event.previous?"retained command":"took command"} · ${event.happiness}% happiness</li>`).join("")}</ol></details>`:""}`;
}

function freightCouncil() {
  const deal=state.freight;
  const terms=Sim.freightTerms;
  const stage=deal?Sim.freightStage(deal):"Offer available";
  const canVote=Sim.freightOpen(state)&&(!deal||stage==="Rejected"&&state.sol>=deal.sol+7);
  const quotes={
    "Offer available":"Show us a workshop that can keep a weekly schedule, and we’ll bring our rail crews.",
    Rejected:"We’ll hold the offer for a week. Bring the council a plan it can support.",
    Approved:"Your vote gives us a mandate. Put up the construction materials and we’ll lay the spur.",
    Shipping:"A freight schedule is a promise. Our buyer will be here on the due sol.",
    Fulfilled:"Four deliveries, four payments. The spur has earned its place on the map.",
    Terminated:"Two missed pickups. Our buyers are cancelling the schedule and withdrawing the freight subsidy."
  };
  if(!Sim.freightOpen(state)&&!deal) return `<section class="campaign-objective"><h3>Outer Freight Cooperative</h3>
    <p>Research Market Logistics and Export Workshops in Industrial to receive the rail offer.</p></section>`;
  const sites=Object.keys(state.sites).map(Number).filter(site=>Sim.railPath(state.sectors,site).length);
  return `<section class="campaign-objective freight-council"><h3>Outer Freight Cooperative</h3>
    <p><strong>${stage}</strong></p><blockquote>${quotes[stage]}</blockquote>
    <p>Deliver ${cost({roverKit:terms.kits})} every seven sols for ${cost({coin:terms.payment})} per shipment. Four successful deliveries complete the deal. Two misses end it.</p>
    <p>The spur starts at Vesper and reduces new building costs at the connected settlement by 15% before rounding. The Cooperative withdraws that discount if the contract ends in default.</p>
    ${canVote?`<p>Put the route to a council vote. Every colonist votes. The charter determines how their votes are applied.</p>
      ${sites.length?sites.map(site=>`<p>${action("freight-vote",site,"Vote · "+safe(Sim.siteName(site,state)))}</p>`).join(""):
        "<p>Develop a second surface settlement along a charted route first.</p>"}`:""}
    ${deal?`<p>Destination · ${safe(Sim.siteName(deal.site,state))}</p>
      ${stage==="Rejected"?`<p>Next vote available on sol ${deal.sol+7}.</p>`:""}
      ${stage==="Approved"?`<p>${action("freight-build",0,"Build rail spur · "+cost(Sim.spurCost),Sim.canPay(state,Sim.spurCost))}</p>`:""}
      ${deal.built?`<p>Delivered ${deal.delivered} / ${terms.weeks} · Missed ${deal.missed}
        ${stage==="Shipping"?" · Next shipment sol "+deal.due:""}</p><p><button data-signal="${deal.site}">View rail on map</button></p>`:""}
      <details><summary>Recorded council vote · ${deal.votes.filter(vote=>vote.yes).length} for, ${deal.votes.filter(vote=>!vote.yes).length} against</summary>
      <ul>${deal.votes.map(vote=>{
        const person=Sim.member(state,vote.id);
        const view=person?Sim.convictions(state,vote.id):null;
        return `<li><strong>${safe(person?.name??"Former colonist")}</strong> · ${vote.yes?"For":"Against"}
          ${view?`<small> · ${Object.entries(view).map(([key,value])=>key+" "+value+"/4").join(" · ")}</small>`:""}<br>${safe(vote.reason)}</li>`;
      }).join("")}</ul></details>`:""}
  </section>`;
}

function tradeView() {
  const open=Sim.tradeOpen(state);
  const visitors=Sim.visitors(state.sol);
  const next=(Sim.marketWindow(state.sol)+1)*Sim.marketPeriod+1;
  const goods=[...new Set(visitors.flatMap(id=>[...Sim.traders[id].sells,...Sim.traders[id].buys]))]
    .filter(resource=>visitors.some(id=>Sim.tradeQuote(state,id,resource,"buy")||Sim.tradeQuote(state,id,resource,"sell")));
  $("#view").innerHTML=`<div class="pane exchange"><header class="hq-heading"><div><p class="eyebrow">VESPER EXCHANGE</p><h2>Trade</h2></div><strong>${cost({coin:state.resources.coin})}</strong></header>
    ${!state.tech.includes("tradeRoutes")?`<p>Research Market logistics to unlock Trade Posts.</p><button data-tech="tradeRoutes">Open research</button>`:!open?
      "<p>Build and staff a Trade Post to open the exchange.</p><button data-view='colony'>Open settlements</button>":
      `<p class="muted">Choose a commodity and a trader. Best available prices are listed first. Allotments reset on sol ${next}.</p>
      <div class="market-goods">${goods.map(resource=>marketCommodity(resource)).join("")}</div>`}
    </div>`;
  $("#detail").innerHTML=`<h2>Visiting traders</h2>${visitors.map(id=>`<section class="campaign-objective"><h3>${Sim.traders[id].name}</h3><p>${Sim.traders[id].note}</p></section>`).join("")}
    <h3>Standing sales</h3><p>Sell automatically once per market window, using the best available price. Food, ice and power sales retain at least seven sols of crew rations.</p>
    ${(state.tradeOrders??[]).map(order=>`<p>${Sim.resources[order.resource]} · up to ${order.quantity} · keep ${order.reserve}<br><button data-cancel-order="${order.resource}">Cancel sale order</button></p>`).join("")||"<p class='muted'>No standing orders.</p>"}`;
}

function marketCommodity(resource) {
  function sidePanel(side) {
    const quotes=Sim.visitors(state.sol).flatMap(trader=>{
      const offer=Sim.tradeQuote(state,trader,resource,side);
      return offer&&offer.remaining?[{trader,...offer}]:[];
    }).sort((a,b)=>side==="buy"?a.price-b.price:b.price-a.price);
    if(!quotes.length) return `<div class="market-side"><h4>${side==="buy"?"Buy":"Sell"}</h4><small>No available offer</small></div>`;
    return `<div class="market-side" data-quote-side="${side}" data-resource="${resource}">
      <h4>${side==="buy"?"Buy":"Sell"}</h4>
      <label>Trader<select data-quote-trader>${quotes.map((offer,i)=>`<option value="${offer.trader}">${Sim.traders[offer.trader].name} · ${offer.price}/unit${i===0?" · Best":""}</option>`).join("")}</select></label>
      <label>Quantity<input data-quote-quantity type="number" min="1" value="1" max="${Sim.marketLimit}"></label>
      <small data-quote-total></small><button data-market-action>${side==="buy"?"Buy":"Sell"}</button></div>`;
  }
  const standing=state.tradeOrders?.find(order=>order.resource===resource);
  const canSell=Sim.traders.some(trader=>trader.buys.includes(resource));
  return `<article class="market-commodity"><header><h3>${icon(resource)} ${Sim.resources[resource]}</h3><span><b>${state.resources[resource]}</b> in stock</span></header>
    <div class="market-sides">${sidePanel("buy")}${sidePanel("sell")}</div>
    ${canSell?`<details class="standing-sale"><summary>${standing?"Edit standing sale":"Create standing sale"}</summary><div class="market-order">
      <label>Keep in stock<input data-order-reserve type="number" min="0" value="${standing?.reserve??30}"></label>
      <label>Sell up to<input data-order-quantity type="number" min="1" max="${Sim.marketLimit}" value="${standing?.quantity??10}"></label>
      <button data-save-order="${resource}">Save order</button></div></details>`:""}</article>`;
}

function updateMarketQuote(panel) {
  const side=panel.dataset.quoteSide,resource=panel.dataset.resource;
  const trader=Number(panel.querySelector("[data-quote-trader]").value);
  const quantity=panel.querySelector("[data-quote-quantity]");
  const offer=Sim.tradeQuote(state,trader,resource,side);
  const max=offer?Math.min(offer.remaining,side==="buy"?Math.floor(state.resources.coin/offer.price):state.resources[resource]):0;
  quantity.max=String(Math.max(1,max));
  if(Number(quantity.value)>max&&max>0) quantity.value=String(max);
  const amount=Number(quantity.value);
  const valid=offer&&Number.isInteger(amount)&&amount>=1&&amount<=max;
  panel.querySelector("[data-quote-total]").textContent=offer?`${offer.price*amount} Coin · ${max} available`:"Offer unavailable";
  panel.querySelector("[data-market-action]").disabled=!valid;
}

function crewView() {
  renderCrew($("#view"),$("#detail"),{state,selected:selectedCrew});
}

function arrivalsView() {
  renderCrew($("#view"),$("#detail"),{state,selected:selectedCrew},true);
}

function chapterhouseView() {
  const ready=Sim.chapterOpen(state);
  const projects=state.familyRequests??[];
  const goal=state.chapterGoal;
  const capacity=Sim.capacity(state)-state.crew.length;
  const name=id=>safe(Sim.member(state,id).name);
  $("#view").innerHTML=`<div class="pane"><header class="hq-heading"><div><p class="eyebrow">LINEAGE AND MEDICINE</p><h2>Chapterhouse</h2></div><button data-view="crew">Crew roster</button></header>
    ${!state.tech.includes("chapterhouse")?`<p>Research Rapid Growth Tanks and the Lineage Chapterhouse in Interstellar.</p><button data-tech="chapterhouse">Open research</button>`:!ready?"<p>Build and staff a Lineage Chapterhouse to begin monthly family reviews.</p><button data-view='colony'>Open settlements</button>":`
    <section class="hq-panel"><h3>Council priority</h3><p>Current priority · ${goal??"None"}. A consenting family may opt into this programme for one additional starting aptitude point.</p>
      ${state.tech.includes("geneEditing")?`<div class="actions">${Sim.skills.map(skill=>action("chapter-goal",0,skill,goal!==skill&&state.chapterVoteYear!==Math.floor((state.sol-1)/336),skill)).join("")}</div><p><small>One council vote per colony year.</small></p>`:'<p>Requires Precision gene editing. <button data-tech="geneEditing">Open research</button></p>'}</section>
    <section class="hq-panel"><h3>Growth tanks</h3>${state.growth?`<p>${state.growth.parents.map(name).join(" and ")} · Arrival sol ${state.growth.due}</p>${state.growth.due<=state.sol?"<p>Awaiting an open berth.</p>":""}`:"<p>No growth cycle running. One cycle takes 14 sols.</p>"}</section>
    <section class="hq-panel"><h3>Family requests</h3><p>Reviews occur every 28 sols. Adult colonists choose whether to request a family based on service age, preferences, working relationships and living conditions.</p>
      ${projects.length?projects.map((request,index)=>{
        const [a,b]=request.parents.map(id=>state.crew.find(person=>person.id===id));
        const price=Sim.familyCost(request.goal);
        return `<article class="card"><h3>${request.parents.map(name).join(" & ")}</h3><p>${request.goal?"Accepted priority · "+request.goal:"Standard growth cycle"} · ${cost(price)}</p>
          ${action("family-start",index,"Fund growth cycle",!state.growth&&capacity>0&&a&&b&&Sim.canPair(state,a,b)&&Sim.canPay(state,price))}</article>`;
      }).join(""):"<p class='muted'>No pending requests. Keep housing and morale adequate.</p>"}</section>`}
    <section class="hq-panel"><h3>Service and retirement</h3><p>Colonists normally serve ten colony years. At year nine they prepare for offworld retirement. Crew away on missions retire after returning.</p>
      ${state.crew.filter(person=>Sim.serviceAge(state,person)>=9*336).map(person=>`<p>${name(person.id)} · Retirement due sol ${(person.joined??1)+10*336}</p>`).join("")||"<p>No crew approaching retirement.</p>"}
      ${Object.entries(state.retired??{}).map(([id,sol])=>`<p>${name(Number(id))} · Retired sol ${sol}</p>`).join("")}</section></div>`;
  $("#detail").innerHTML=`<h2>Family records</h2><p>Only organic Humans, Cyborgs and Vesperans can start a growth cycle. A Human–Cyborg pair has a Human child; implants are acquired.</p>
    <p>Inherited appearance and aptitudes are recorded in the Crew dossier. Children arrive as adult level-one recruits.</p><p>Open berths · ${Math.max(0,capacity-Number(Boolean(state.growth)))}</p>`;
}

function headquarters(forecast,shortages) {
  const idle=Sim.idleWorkers(state);
  const rooms=Sim.allRooms(state).filter(Boolean);
  const vacancies=rooms.flatMap(room=>room.slots).filter(id=>id===null).length;
  const berths=Sim.capacity(state)-state.crew.length;
  const projects=Sim.projectState(state);
  const tech=Sim.technologies.find(item=>item.id===projects.research);
  const commissioning=projects.commissioning;
  const final=state.epoch===Sim.epochs.length-1;
  const requirements=final?Sim.concordRequirements(state):Sim.gateRequirements(state);
  const met=requirements.filter(item=>item.ok).length;
  const need=Sim.upkeep(state);
  const delta=id=>forecast.resources[id]-state.resources[id];
  const priority=[];
  const add=(title,body,button,urgent=false)=>priority.push({title,body,button,urgent});
  const link=(view,label)=>`<button data-view="${view}">${label}</button>`;
  const roomLink=(types,label)=>{
    for(const site of [homeSector,...Object.keys(state.sites).map(Number)]) {
      const bay=Sim.layout(state,site).findIndex(room=>room&&!room.buildDue&&types.includes(room.type));
      if(bay>=0) return `<button data-hq-room="${bay}" data-hq-site="${site}">${label}</button>`;
    }
    return link("colony",label);
  };
  const supply=(id,productionTarget)=>{
    const net=delta(id);
    const days=net<0?Math.floor(state.resources[id]/-net):null;
    const reserve=need[id]>0?Math.floor(state.resources[id]/need[id]):null;
    const status=shortages.includes(id)?"Shortage next sol":days===null?"Stable at forecast rate":days+" sols at forecast rate";
    if((shortages.includes(id)||days!==null&&days<=5)&&!(id==="ice"&&state.epoch===0&&Sim.crisisPending(state)&&state.sectors[13]!==2)) add(Sim.resources[id]+" reserves",status,
      productionTarget,shortages.includes(id)||days<=2);
    return `<article class="hq-stat"><span>${icon(id)} ${Sim.resources[id]}</span><strong class="${shortages.includes(id)?"bad":net>=0?"good":""}">${state.resources[id]}</strong><small>${status} · ${net>=0?"+":""}${net}/sol</small>
      ${reserve===null?"":`<small>${reserve} sols of crew rations before production</small>`}</article>`;
  };
  if(state.government.founding) add("Founding election","Choose a government and elect your first commander.",link("leader","Elect leader"),true);
  const food=supply("food",roomLink(["farm","dome"],"Manage food production"));
  const ice=supply("ice",state.epoch===0&&state.sectors[13]!==2?`<button data-signal="13">Open ice field</button>`:link("colony","Manage supplies"));
  if(shortages.includes("power")||delta("power")<0&&state.resources.power<=-delta("power")*5)
    add("Power reserves","Power production needs attention.",roomLink(["solar","fluxArray"],"Manage power"),true);
  if(Sim.crisisPending(state)) add(crises[state.epoch].name,crises[state.epoch].objective,
    state.epoch===0&&state.sectors[13]!==2?`<button data-signal="13">Plan ice expedition</button>`:link(state.epoch===0?"map":"research","Review objective"),state.epoch===0&&shortages.includes("ice"));
  const opportunity=Sim.staffingOpportunity(state);
  if(opportunity) add("Staffing opportunity",safe(Sim.member(state,opportunity.person.id).name)+" fits a vacant "+Sim.rooms[Sim.layout(state,opportunity.site)[opportunity.bay].type].name+" slot.",
    `<button data-hq-room="${opportunity.bay}" data-hq-site="${opportunity.site}">Assign worker</button>`);
  else if(idle.length&&vacancies) add("Unassigned crew",idle.length+" idle workers and "+vacancies+" vacant slots.",link("colony","Review assignments"));
  if(vacancies&&!idle.length&&berths>0) add("Open work slots",vacancies+" slots can be staffed by new recruits.",link("arrivals","Review applicants"));
  if(vacancies&&!idle.length&&berths<=0) add("Housing capacity",vacancies+" vacant work slots but no free berths.",link("colony","Expand housing"));
  if(!Sim.hasResearchGoal(state)&&Sim.technologies.some(t=>!state.tech.includes(t.id)&&Sim.eligible(state,t)&&Sim.techRequirements(state,t).every(item=>item.ok)))
    add("Research idle","Choose a goal before the next sol.",link("research","Choose project"));
  if(!final&&met===requirements.length&&!commissioning) add("Epoch commissioning","All advancement requirements are met. Review the first instalment.",link("research","Begin commissioning"));
  if(!final&&Sim.commissioningReady(state)) add("Epoch ready for advancement","Commissioning research is finished. Review the final payment.",link("research","Review advancement"));
  if(state.government.happiness<55) add("Low morale","Improve living conditions and review political approval.",link("leader","Review morale"),true);
  if(state.familyRequests?.length&&!state.growth) add("Family requests",state.familyRequests.length+" families await a Chapterhouse decision.",link("chapterhouse","Review requests"));
  const serviceDue=Sim.fleet(state).filter(id=>Sim.roverWear(state,id)>=100).length;
  if(serviceDue) add("Rover service due",serviceDue+" vehicles need maintenance before dispatch.",link("vehicles","Service fleet"));
  const retiring=state.crew.filter(person=>Sim.serviceAge(state,person)>=9*336);
  if(retiring.length) add("Retirement planning",retiring.length+" crew approaching or awaiting retirement.",link("chapterhouse","Review service records"));
  const manufactured=["spice","roverKit","shipKit"].filter(id=>state.resources[id]>0||delta(id)>0);
  const surplus=Sim.tradeOpen(state)?[...new Set(Sim.visitors(state.sol).flatMap(id=>Sim.traders[id].buys))]
    .filter(id=>!manufactured.includes(id)&&state.resources[id]>0&&delta(id)>0):[];
  const goods=[...manufactured,...surplus];
  const trade=goods.length?goods.map(id=>`<div><span>${icon(id)} ${Sim.resources[id]}</span><b>${state.resources[id]}</b><small class="${delta(id)>0?"good":""}">${delta(id)>=0?"+":""}${delta(id)}/sol</small></div>`).join(""):"<p>No manufactured trade goods in stock.</p>";
  const researchTotal=tech?Sim.researchPoints(tech):0;
  const progress=tech?projects.progress[tech.id]??0:0;
  const payment=final?Sim.concordCost:Sim.commissioningCost(state);
  const missing=Object.fromEntries(Object.entries(payment).filter(([id,amount])=>state.resources[id]<amount)
    .map(([id,amount])=>[id,amount-state.resources[id]]));
  const work=[homeSector,...Object.keys(state.sites).map(Number)].flatMap(site=>Sim.layout(state,site).flatMap(room=>
    room&&(room.buildDue||room.upgradeDue)?[{due:room.buildDue??room.upgradeDue,name:Sim.rooms[room.type].name+" · "+Sim.siteName(site,state)}]:[]));
  const queue=[...work,...state.missions.map(mission=>({due:mission.arrives,name:missionNames[mission.goal]+" · "+Sim.siteName(mission.target,state)})),
    ...state.campaign.flights.map(flight=>({due:flight.arrives,name:Sim.destinations[flight.destination].name+" · "+flight.goal})),
    ...(state.growth?[{due:state.growth.due,name:"Chapterhouse growth cycle"}]:[]),
    ...(projects.training?[{due:projects.training.ready,name:"Specialist training"}]:[]),
    ...(state.recruitment.request?[{due:state.recruitment.request.due,name:"Recruitment response"}]:[])].sort((a,b)=>a.due-b.due);
  $("#view").innerHTML=`<div class="pane headquarters">
    <header class="hq-heading"><div><p class="eyebrow">${safe(Sim.siteName(homeSector,state))}</p><h2>Headquarters</h2></div><p class="muted">${state.crew.length} colonists · ${1+Object.keys(state.sites).length} settlements</p></header>
    <div class="hq-metrics">
      ${food}${ice}
      <article class="hq-stat"><span>Unassigned crew</span><strong>${idle.length}</strong><small>${vacancies} vacant worker slots</small></article>
      <article class="hq-stat"><span>Housing</span><strong>${Math.max(0,berths-Number(Boolean(state.growth)))} free</strong><small>${state.crew.length}/${Sim.capacity(state)} berths occupied${state.growth?" · 1 reserved":""}</small></article>
      <article class="hq-stat"><span>Happiness</span><strong class="${state.government.happiness<55?"bad":"good"}">${state.government.happiness}%</strong><small>Sustainable ${Sim.moraleTarget(state)}% · Approval ${Sim.approval(state)}%</small></article>
      <article class="hq-stat"><span>Recruitment</span><strong>${state.recruitment.offers.length} available</strong><small>${Sim.recruitmentPower(state)} broadcast power</small></article>
    </div>
    <section class="hq-panel"><h3>Priorities</h3>${priority.length?priority.sort((a,b)=>Number(b.urgent)-Number(a.urgent)).map(item=>`<article class="hq-priority"><div><strong class="${item.urgent?"bad":""}">${item.title}</strong><p>${item.body}</p></div>${item.button}</article>`).join(""):"<p>No immediate roadblocks in the current forecast.</p>"}</section>
    <div class="hq-progress">
      <section class="hq-panel"><h3>Research</h3>${tech?`<p><b>${tech.name}</b></p><progress value="${progress}" max="${researchTotal}"></progress><p>${progress}/${researchTotal} research points</p>`:commissioning&&!Sim.commissioningReady(state)?"<p>Epoch commissioning is the current goal.</p>":"<p>No technology selected.</p>"}</section>
      <section class="hq-panel"><h3>${final?"Concord":"Next epoch · "+Sim.epochs[state.epoch+1]}</h3>
        ${final&&state.campaign.concord?"<p class='good'>Concord ratified.</p>":`<progress value="${met}" max="${requirements.length||1}"></progress><p>${met}/${requirements.length} requirements met</p>
        ${requirements.filter(item=>!item.ok).map(item=>`<small class="hq-requirement">○ ${item.label}</small>`).join("")}`}
        ${!final?`<p>Commissioning · ${commissioning?.points??0}/${Sim.commissioningPoints(state)} points</p>`:""}
        ${!final||!state.campaign.concord?`<p><small>${final?"Concord cost":commissioning?"Final payment":"First payment"} ${cost(payment)}</small></p>
        ${Object.keys(missing).length?`<p class="bad"><small>Still needed ${cost(missing)}</small></p>`:""}`:""}</section>
    </div>
    <section class="hq-panel"><h3>Trade goods and surplus</h3><div class="hq-goods">${trade}</div>${goods.length?link("trade","Open exchange"):""}</section>
  </div>`;
  const queueEntry=item=>`<li><b>Sol ${item.due}</b><br>${safe(item.name)}</li>`;
  $("#detail").innerHTML=`<h2>Upcoming activity</h2>${queue.length?`<ol class="hq-queue">${queue.slice(0,6).map(queueEntry).join("")}</ol>
    ${queue.length>6?`<details><summary>${queue.length-6} more scheduled events</summary><ol class="hq-queue">${queue.slice(6).map(queueEntry).join("")}</ol></details>`:""}`:"<p class='muted'>No construction or expeditions pending.</p>"}
    ${state.government.founding?"":`<p>Next election · Sol <b>${state.government.nextElection}</b></p>`}`;
}

function setView(view) {
  const crewViews=["crew","arrivals"];
  if(crewViews.includes(currentView)&&!crewViews.includes(view)) leaveCrew();
  currentView=view;
}

function toggleGuide(button) {
  const guide=document.getElementById(button.getAttribute("aria-controls"));
  guide.hidden=!guide.hidden;
  button.setAttribute("aria-expanded",String(!guide.hidden));
}
const checkList=items=>`<ul class="requirements">${items.map(({label,ok})=>
  `<li class="${ok?"good":"muted"}">${ok?"✓":"○"} ${safe(label)}</li>`).join("")}</ul>`;

function research() {
  $("#view").innerHTML=directorate(state,researchFocus,action,cost);
  const gate=Sim.gates[state.epoch];
  const gateItems=Sim.gateRequirements(state);
  const commission=Sim.projectState(state).commissioning;
  const installment=Sim.commissioningCost(state);
  const eligibleToPay=gateItems.every(req=>req.ok)&&(!commission||Sim.commissioningReady(state))&&Sim.canPay(state,installment);
  const gatePanel=gate?`<section class="campaign-objective"><p class="eyebrow">NEXT EPOCH</p><h2>${Sim.epochs[state.epoch+1]}</h2><p>${gate.desc}</p>
    ${state.epoch===1?"<p>Build and staff a Forge to produce Alloy.</p>":""}${checkList(gateItems)}
    <p>Commissioning research · ${commission?.points??0} / ${Sim.commissioningPoints(state)} points.</p>
    <p><small>The Directorate uses available Science for commissioning when no technology goal is active.</small></p>
    <p>${commission?`Final payment · Earliest completion sol ${commission.ready}`:"First instalment"} ${cost(installment)}</p>
    <p>${action("advance",0,commission?"Complete commissioning":"Begin commissioning",eligibleToPay)}</p></section>`:"";
  const firstContact=state.epoch===2?`<section class="campaign-objective"><p class="eyebrow">STORY MILESTONE</p><h2>First Contact</h2>
    ${state.complete?"<p>Something beneath the basin answered. You can now turn the signal into an orbital programme.</p>":
    `${checkList([{label:"Recover a core at a surveyed ruin via Deep access",ok:state.campaign.core},
      {label:"Staff a Relay with a Resonant colonist",ok:Sim.contactReady(state)}])}
      <p><button data-resonant-help>How to create a Resonant colonist</button></p>
      <p>${cost(Sim.goal)}</p><p>${action("complete",0,"Broadcast",state.campaign.core&&Sim.contactReady(state)&&Sim.canPay(state,Sim.goal))}</p>`}</section>`:"";
  $("#detail").innerHTML=`${firstContact}${gatePanel}${state.epoch===5?concordPanel():""}`;
}

function concordPanel() {
  const items=Sim.concordRequirements(state);
  return `<section class="campaign-objective"><p class="eyebrow">CAMPAIGN OBJECTIVE</p><h2>The Meridian Concord</h2>
    ${state.campaign.concord?`<p class="good">Ratified across Meridian, Cinder and Lyra.</p>${reliefNetwork()}`:
    `${checkList(items)}<p>${cost(Sim.concordCost)}</p><p>${action("concord",0,"Ratify Concord",items.every(item=>item.ok)&&Sim.canPay(state,Sim.concordCost))}</p>`}</section>`;
}

function reliefNetwork() {
  const relief=Sim.projectState(state).relief;
  return `<h3>Relief network</h3><p>Supply all three galaxies for 30 consecutive sols. Shipments leave after local rations.</p>
    <p>Per sol ${cost(Sim.reliefShipment)}</p><p>Current series ${relief?.streak??0} sols · Record ${relief?.record??0}</p>
    <p>${action("relief-network",0,relief?.running?"Pause shipments":"Begin shipments")}</p>`;
}

function starView() {
  const chart=Sim.destinations;
  const selected=chart[destinationFocus];
  const status=state.campaign.status[destinationFocus]??0;
  const inFlight=state.campaign.flights.find(flight=>flight.destination===destinationFocus);
  const plan=Sim.flightPlan(state,destinationFocus,flightCrew);
  $("#view").innerHTML=`<div class="pane">${mapNavigation("stars")}<p class="eyebrow">VESPER NAVIGATION NETWORK</p><h2>Star chart</h2>
  <p class="muted">Survey a destination, establish a settlement, and connect it to the network. Space crews are away until their ship returns.</p>
  <div class="star-chart"><canvas id="star-routes" width="1000" height="610" aria-hidden="true"></canvas>
    <span class="star-region" style="--x:32%;--y:6%">MERIDIAN GALAXY</span>
    <span class="star-region" style="--x:76%;--y:43%">CINDER</span>
    <span class="star-region" style="--x:76%;--y:54%">LYRA</span>
    ${chart.map((destination,id)=>{
      const landed=state.campaign.status[id];
      const underway=state.campaign.flights.some(flight=>flight.destination===id);
      return `<button class="star-destination" style="--x:${destination.x}%;--y:${destination.y}%" data-destination="${id}" data-level="${landed??0}"
        aria-pressed="${id===destinationFocus}" aria-label="${destination.name}, ${underway?"in flight":landed===2?"settled":landed?"surveyed":state.epoch<destination.epoch?"locked":"uncharted"}">
        <b aria-hidden="true">${underway?"↗":landed===2?"◉":landed?"◆":state.epoch<destination.epoch?"○":"✦"}</b><span>${destination.name}</span></button>`;
    }).join("")}</div>
  ${state.campaign.flights.length?`<section class="mission-list"><h3>Ships underway</h3>${state.campaign.flights.map(flight=>
    `<p>${chart[flight.destination].name} · ${flight.goal==="settle"?"Settlement":"Survey"} · Returns sol ${flight.arrives}
      <br><small>${flight.crew.map(id=>safe(Sim.member(state,id).name)).join(", ")}</small></p>`).join("")}</section>`:""}</div>`;
  if(state.epoch>=3) {
    const projects=Sim.projectState(state);
    $("#view .pane").insertAdjacentHTML("beforeend",`<section class="campaign-objective"><h3>Salvage contract</h3>
      ${projects.recovered?"<p>Blueprint recovered. The fabrication rig is available to build.</p>":projects.expedition?
        `<p>Results due on sol ${projects.expedition.ready}.</p>`:
        `<p>Fund a seven-sol expedition. There is a 60% chance of recovering a fabrication rig blueprint. The stake pays for the expedition either way.</p>
        <p>${action("prospect",0,"Fund salvage · "+cost(Sim.surveyStake),Sim.canPay(state,Sim.surveyStake))}</p>`}</section>`);
  }
  drawStars();
  const charter=state.campaign.charters[destinationFocus];
  $("#detail").innerHTML=`<p class="eyebrow">${selected.galaxy.toUpperCase()} GALAXY / ${selected.system.toUpperCase()} SYSTEM</p>
  <h2>${selected.name}</h2><p>${selected.desc}</p>
  ${inFlight?`<p>Ship returning on sol ${inFlight.arrives}.</p>`:state.epoch<selected.epoch?
    `<p>Routes open in the ${Sim.epochs[selected.epoch]} epoch.</p>`:status===2?
    `<p>Network contribution · ${cost(selected.yield)} per sol.</p>
    <p><button data-site="${Sim.orbitalSiteBase+destinationFocus}">Open settlement</button></p>
    ${charter?`<p class="good">Charter · ${Sim.charters[charter].label}</p>`:state.tech.includes("compacts")?
      `<section class="campaign-objective"><h3>Adopt a charter</h3><p class="muted">Each charter is permanent.</p>
      ${Object.entries(Sim.charters).map(([id,item])=>`<p>${action("charter",destinationFocus,item.label,true,id)}<br>
      <small>${cost(item.yield)} per sol${item.beds?" · +"+item.beds+" berths":""}</small></p>`).join("")}</section>`:
      "<p class='muted'>Research Colonial compacts to adopt a charter.</p>"}`:
    `<p class="muted">${status?"Survey complete. This settlement would deliver "+cost(selected.yield)+" per sol.":"Survey to confirm the approach for a settlement ship."}</p>
    ${flightPlanner(plan,selected,status)}`}
  ${state.epoch===5?concordPanel():""}`;
}

function flightPlanner(plan,selected,status) {
  const crew=state.crew.filter(person=>!Sim.away(state,person.id));
  const facility=selected.epoch===5?"a Transit Gate":selected.epoch===4?"an Orbital Dock":"a Launch Complex or Orbital Dock";
  return `<section class="expedition">
    <h3>${status?"Settlement flight":"Survey flight"}</h3>
    <p class="muted">Keep a staff member at ${facility} for dispatch.</p>
    <fieldset><legend>Flight crew · ${flightCrew.length}/3</legend>
     ${crew.map(({id})=>{const person=Sim.member(state,id);return `<label><input type="checkbox" data-flight-crew="${id}" ${flightCrew.includes(id)?"checked":flightCrew.length===3?"disabled":""}>
       <span>${safe(person.name)} · ${safe(person.job)}</span></label>`;}).join("")||"<p>No crew available.</p>"}</fieldset>
     ${plan?`<p><b>${plan.duration} sols</b> · Returns sol ${state.sol+plan.duration}<br>${cost(plan.supplies)}</p>`:
       "<p class='muted'>Select crew and keep an eligible staffed facility available to calculate departure supplies.</p>"}
     <p>${action("flight",destinationFocus,"Launch ship",plan&&Sim.canPay(state,plan.supplies))}</p>
  </section>`;
}

function drawStars() {
  const canvas=$("#star-routes"),ctx=canvas.getContext("2d");
  let seed=91091;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<510;i++){
    const x=random()*canvas.width,y=random()*canvas.height,r=1+random()*1.7;
    ctx.fillStyle=`rgba(225,237,255,${random()*.55+.08})`;
    ctx.fillRect(x,y,r,r);
  }
  const origin={x:5,y:49};
  const point=destination=>[destination.x*canvas.width/100,destination.y*canvas.height/100];
  const parents=[origin,origin,origin,Sim.destinations[0],Sim.destinations[0],Sim.destinations[2],Sim.destinations[4],Sim.destinations[6],Sim.destinations[4],Sim.destinations[8]];
  Sim.destinations.forEach((destination,id)=>{
    const from=point(parents[id]), to=point(destination);
    const flight=state.campaign.flights.find(item=>item.destination===id);
    ctx.beginPath();ctx.moveTo(...from);ctx.lineTo(...to);
    ctx.strokeStyle=state.campaign.status[id]===2?"#7ed4b7":flight?"#ffd49f":"#627b9377";
    ctx.setLineDash(flight?[6,6]:[]);
    ctx.lineWidth=2;ctx.stroke();
    if(flight){
      const frac=(state.sol-flight.departure)/(flight.arrives-flight.departure);
      ctx.beginPath();ctx.arc(from[0]+(to[0]-from[0])*frac,from[1]+(to[1]-from[1])*frac,6,0,Math.PI*2);
      ctx.fillStyle="#ffdea9";ctx.fill();
    }
  });
  const [x,y]=point(origin);
  ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fillStyle="#ffbb85";ctx.fill();
}

function render() {
  const focused=document.activeElement;
  const commandPanels=[...document.querySelectorAll("[data-command-panel][open]")].map(panel=>panel.dataset.commandPanel);
  $("#step").disabled=Boolean(state.government.founding);
  $("#turn-length").value=String(state.turnLength??1);
  $("#turn-length").querySelector('[value="28"]').disabled=state.epoch<3;
  $("#turn-length").querySelector('[value="336"]').disabled=state.epoch<5;
  $("#step").textContent=({1:"End sol",7:"End week",28:"End month",336:"End year"})[state.turnLength??1];
  $("#turn-report").textContent=turnReport;
  $("#turn-report").hidden=!turnReport;
  const identity=focused?.matches("button")&&Object.entries(focused.dataset);
  setPressed("[data-view]","view",currentView);
  if(currentView==="stars") $("nav [data-view='map']").setAttribute("aria-pressed","true");
  if(currentView==="operations") $("nav [data-view='colony']").setAttribute("aria-pressed","true");
  if(currentView==="chapterhouse") $("nav [data-view='crew']").setAttribute("aria-pressed","true");
  $("#clock").textContent=`Sol ${String(state.sol).padStart(2,"0")} · ${Sim.epochs[state.epoch]} · ${state.difficulty==="easy"?"Easy":"Standard"}`;
  const forecast=structuredClone(state);
  const shortages=Sim.tick(forecast,true);
  $("#stocks").innerHTML=Object.entries(Sim.resources)
    .filter(([id])=>id!=="science")
    .filter(([id])=>id==="fuel"?state.epoch>=2:id==="flux"?state.epoch>=4:id==="coin"?state.tech.includes("tradeRoutes")||state.resources.coin>0:id==="spice"||id==="roverKit"?state.tech.includes("craftGoods"):id==="shipKit"?state.tech.includes("shipGoods"):true)
    .map(([id,label])=>{
    const delta=forecast.resources[id]-state.resources[id];
    return `<div class="stock"><span>${icon(id)} ${label}</span><strong>${state.resources[id]}</strong>
    <small class="${shortages.includes(id)||delta<0?"bad":delta>0?"good":""}">${shortages.includes(id)?"Shortage":(delta>0?"+":"")+delta+" / sol"}</small></div>`;
  }).join("");
  ({hq:()=>headquarters(forecast,shortages),colony,operations:operationsView,vehicles:vehicleBay,map:planet,crew:crewView,arrivals:arrivalsView,chapterhouse:chapterhouseView,leader:leaderView,research,stars:starView,trade:tradeView})[currentView]();
  if(currentView==="trade") document.querySelectorAll("[data-quote-side]").forEach(updateMarketQuote);
  $(".log").hidden=currentView!=="hq";
  for(const panel of commandPanels) {
    const restored=$(`[data-command-panel="${panel}"]`);
    if(restored) restored.open=true;
  }
  $("#log").innerHTML=state.log.slice(0,7).map(entry=>`<li><b>Sol ${entry.sol}</b> · ${safe(entry.text)}</li>`).join("");
  if(identity?.length && !focused.isConnected) {
    const replacement=Array.from(document.querySelectorAll("button")).find(button=>identity.every(([attr,value])=>button.dataset[attr]===value));
    if(replacement && !replacement.disabled) replacement.focus({preventScroll:true});
  }
  save();
}

document.addEventListener("click",event=>{
  const button=event.target.closest("button");
  if(!button || button.disabled) return;
  const {view,pickRoom,pickSector,pickCrew,brief,site,camera:cameraAction,tech,destination,operation,signal,deal,trader,commodity,quantity,action:name,index,value}=button.dataset;
  const previousCrisis=state.crisisReports?.at(-1);
  const previousEpoch=state.epoch;
  const wasFounding=Boolean(state.government.founding);
  if(button.hasAttribute("data-market-action")) {
    const panel=button.closest("[data-quote-side]");
    Sim.trade(state,Number(panel.querySelector("[data-quote-trader]").value),panel.dataset.resource,panel.dataset.quoteSide,Number(panel.querySelector("[data-quote-quantity]").value));
    render();return;
  }
  if(button.dataset.saveOrder!==undefined) {
    const panel=button.closest(".standing-sale");
    if(![...panel.querySelectorAll("input")].every(input=>input.reportValidity())) return;
    Sim.setTradeOrder(state,button.dataset.saveOrder,Number(panel.querySelector("[data-order-reserve]").value),Number(panel.querySelector("[data-order-quantity]").value));
    render();return;
  }
  if(button.dataset.cancelOrder!==undefined) {
    state.tradeOrders=state.tradeOrders?.filter(order=>order.resource!==button.dataset.cancelOrder);
    render();return;
  }
  if(button.dataset.roverPick!==undefined) {selectedRover=Number(button.dataset.roverPick);render();return;}
  if(button.hasAttribute("data-resonant-help")) {showResonantHelp();return;}
  if(button.id==="epoch-briefing") {showEpochBriefing();return;}
  if(button.dataset.crisisReport!==undefined) {
    showCrisis(state.crisisReports.find(report=>report.epoch===Number(button.dataset.crisisReport)));
    return;
  }
  if(button.id==="open-research-tree") {
    $("#research-tree-scroll").innerHTML=researchTree();
    $("#research-tree-dialog").showModal();
    return;
  }
  if(button.hasAttribute("data-difficulty-open")) {openDifficulty();return;}
  if(button.id==="briefing-toggle" || button.id==="time-help") {toggleGuide(button);return;}
  if(button.id==="enter") {
    if(!started){Sim.setDifficulty(state,startDifficulty);started=true;}
    setView("hq");
    $("#landing").hidden=true;
    $("#game-shell").hidden=false;
    render();
    $("[data-view='"+currentView+"']").focus();
    return;
  }
  if(button.id==="return-landing") {

    $("#landing").hidden=false;
    $("#game-shell").hidden=true;
    $("#enter").textContent="Return to colony";
    $("#enter").focus();
    return;
  }
  if(button.dataset.hqRoom!==undefined) {
    selectedSite=Number(button.dataset.hqSite);selectedRoom=Number(button.dataset.hqRoom);setView("colony");
  }
  else if(view) {setView(view);if(view==="leader") selectedBrief="";}
  else if(pickRoom!==undefined) selectedRoom=Number(pickRoom);
  else if(pickSector!==undefined) {
    if(suppressMapClick && event.detail>0) {suppressMapClick=false;return;}
    suppressMapClick=false;
    selectedSector=Number(pickSector);party=[];transport=[];deepTask=false;
  } else if(site!==undefined) {
    selectedSite=Number(site);selectedRoom=0;setView("colony");
  } else if(cameraAction) {
    suppressMapClick=false;
    if(cameraAction==="home"){
      camera.size=76;camera.center=[...homeCenter];selectedSector=homeSector;party=[];transport=[];
    } else if(cameraAction==="fit") {
      const viewport=$(".planet-viewport");
      camera.size=Math.min(viewport.clientWidth/planetWidth,viewport.clientHeight/(planetHeight*rowScale));
      camera.center=[planetWidth/2,planetHeight/2];
    } else camera.size=Math.max(Math.min(14,camera.size),Math.min(120,camera.size*(cameraAction==="in"?1.25:.8)));
  }
  else if(pickCrew!==undefined) selectedCrew=Number(pickCrew);
  else if(brief!==undefined) selectedBrief=brief;

  else if(tech!==undefined) {
    setView("research");
    researchFocus=tech;
    const tree=$("#research-tree-dialog");
    if(tree.open) tree.close();
  }
  else if(signal!==undefined) {
    setView("map");selectedSector=Number(signal);camera.center=sectors[selectedSector].map(n=>n+.5);party=[];transport=[];deepTask=false;
  }
  else if(deal!==undefined) Sim.trade(state,Number(trader),commodity,deal,Number(quantity));
  else if(destination!==undefined) {destinationFocus=Number(destination);flightCrew=[];}
  else if(operation!==undefined) {deepTask=operation==="core";party=[];transport=[];}
  else if(name==="launch") {
    if(Sim.dispatch(state,Number(index),party,transport,deepTask)) {party=[];transport=[];deepTask=false;}
  } else if(name==="flight") {
    if(Sim.launchFlight(state,Number(index),flightCrew)) flightCrew=[];
  } else if(name==="request-recruit") {
    Sim.requestRecruit(state,$("#recruit-role").value,$("#recruit-origin").value);
  } else if(name==="advance") {
    if(Sim.act(state,name,0)) {researchFocus="";}
  } else if(name==="expand-district") {
    const firstBay=Sim.layout(state,selectedSite).length;
    if(Sim.act(state,name,0,value,selectedSite)) selectedRoom=firstBay;
  } else if(name==="rename") {
    const title=prompt("Settlement name (up to 40 characters)",Sim.siteName(selectedSite,state));
    if(title?.trim()) Sim.act(state,"rename",0,title.slice(0,40),selectedSite);
  } else if(name==="scrap") {
    if(confirm("Scrap this building and release its workers?")) Sim.act(state,"scrap",Number(index),undefined,selectedSite);
  } else if(name==="leader") {
    selectedBrief=Sim.dialogue(state)[Number(index)].id;
    Sim.act(state,name,Number(index),Number(value));
  } else if(name) Sim.act(state,name,Number(index),value,selectedSite);
  else if(button.id==="step") {
    const vacancy=Sim.staffingOpportunity(state);
    if(vacancy&&!confirm(Sim.member(state,vacancy.person.id).name+" is unassigned and fits a vacant "+Sim.rooms[Sim.layout(state,vacancy.site)[vacancy.bay].type].name+" slot. End the turn anyway? Cancel opens the building.")) {
      selectedSite=vacancy.site;selectedRoom=vacancy.bay;setView("colony");
      render();
      $(`[data-slot="${vacancy.slot}"]`)?.focus();
      return;
    }
    if(!Sim.hasResearchGoal(state)&&!confirm("No research goal is selected. New research points will be lost on this turn. End the turn anyway? Cancel opens Research.")) {
      setView("research");
      render();
      $("[data-view='research']").focus();
      return;
    }
    let discovery;
    const length=state.turnLength??1;
    let advanced=0;
    turnReport="";
    while(advanced<length&&!discovery) {
      const iceExpedition=state.epoch===0&&Sim.crisisPending(state)&&state.missions.find(mission=>mission.target===13);
      const crewCount=state.crew.length;
      const requests=state.familyRequests?.length??0;
      const election=state.government.nextElection;
      const expeditions=state.missions.length+state.campaign.flights.length;
      const due=state.crew.some(person=>Sim.serviceAge(state,person)===9*336-1);
      const shortfall=Sim.tick(state,false,undefined,result=>{discovery=result;});
      advanced++;
      const interruption=shortfall.length?"Supply shortage":crewCount!==state.crew.length?"Crew roster changed":
        requests!==(state.familyRequests?.length??0)?"Chapterhouse requests changed":election!==state.government.nextElection?"Election completed":
        expeditions!==state.missions.length+state.campaign.flights.length?"Expedition returned":due?"Retirement notice":null;
      if(length>7&&interruption) {
        turnReport=interruption+" · "+advanced+" of "+length+" sols advanced.";
        break;
      }
      if(state.crisisReports?.at(-1)!==previousCrisis||iceExpedition?.arrives===state.sol) break;
    }
    const report=state.crisisReports?.at(-1);
    if(discovery||report!==previousCrisis) {
      render();
      if(discovery) {
        if(report!==previousCrisis) $("#breakthrough-dialog").addEventListener("close",()=>showCrisis(report),{once:true});
        showBreakthrough(discovery,length-advanced);
      } else showCrisis(report,length-advanced);
      return;
    }
  }
  else if(button.id==="restart") {
    if(!confirm("Replace this colony with a new one? Export your current save to keep a copy.")) return;
    const input=prompt("Enter a map seed, or leave blank for a random map.","");
    if(input===null) return;
    state=Sim.fresh(input.trim().slice(0,40)||undefined,state.difficulty);turnReport="";
    party=[];transport=[];selectedBrief="";selectedSite=homeSector;deepTask=false;destinationFocus=0;flightCrew=[];researchFocus="";camera.center=[...homeCenter];
    setView("hq"); selectedRoom=2;selectedSector=13;selectedCrew=0;message="";
  } else if(button.id==="export") {
    const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:"application/json"}));
    const link=document.createElement("a");
    link.href=url;link.download="distant-meridian-sol-"+state.sol+".json";link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    return;
  } else if(button.id==="import") {$("#save-file").click();return;}
  else return;
  if(wasFounding&&name==="found-government"&&!state.government.founding) setView("hq");
  render();
  const report=state.crisisReports?.at(-1);
  if(button.id!=="restart"&&report!==previousCrisis) showCrisis(report);
  else if(state.epoch!==previousEpoch&&name==="advance" || wasFounding&&name==="found-government"&&!state.government.founding) showEpochBriefing();
});

document.addEventListener("keydown",event=>{
  const tile=event.target.closest("[data-pick-sector]");
  const shifts={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
  if(!tile || !Object.hasOwn(shifts,event.key)) return;
  event.preventDefault();
  const [dx,dy]=shifts[event.key];
  const [x,y]=sectors[Number(tile.dataset.pickSector)];
  const next=sectorAt(x+dx,y+dy);
  if(next===undefined) return;
  suppressMapClick=false;
  $(`[data-pick-sector="${next}"]`).click();
  $(`[data-pick-sector="${next}"]`).focus({preventScroll:true});
  $(`[data-pick-sector="${next}"]`).scrollIntoView({block:"nearest",inline:"nearest"});
});

document.addEventListener("change",async event=>{
  const {target}=event;
  if(target.id==="turn-length") {
    state.turnLength=target.value==="336"&&state.epoch>=5?336:target.value==="28"&&state.epoch>=3?28:target.value==="7"?7:1;
    render();
  } else if(target.matches("[data-quote-trader],[data-quote-quantity]")) {
    updateMarketQuote(target.closest("[data-quote-side]"));
  } else if(target.matches("[data-flight-crew]")) {
    const id=Number(target.dataset.flightCrew);
    flightCrew=target.checked?[...flightCrew,id]:flightCrew.filter(member=>member!==id);
    render();
    $(`[data-flight-crew="${id}"]`)?.focus({preventScroll:true});
  } else if(target.matches("[data-team-slot]")) {
    const slot=Number(target.dataset.teamSlot);
    if(target.value==="") party.splice(slot,1);
    else party[slot]=Number(target.value);
    transport=transport.slice(0,party.length);
    party=party.slice(0,2+transport.length*2);
    render();
    $(`[data-team-slot="${slot}"]`)?.focus({preventScroll:true});
  } else if(target.matches("[data-rover]")) {
      const id=Number(target.dataset.rover);
      transport=target.checked?[...transport,id]:transport.filter(rover=>rover!==id);
      party=party.slice(0,2+transport.length*2);
    render();
    $(`[data-rover="${id}"]`)?.focus({preventScroll:true});
  } else if(target.matches("[data-slot]")) {
    Sim.act(state,"assign",selectedRoom,{slot:Number(target.dataset.slot),id:target.value===""?null:Number(target.value)},selectedSite);
    const slot=target.dataset.slot;
    render();
    $(`[data-slot="${slot}"]`)?.focus({preventScroll:true});
  } else if(target.id==="save-file" && target.files.length) {
    try {
      const file=target.files[0];
      if(file.size>2000000) throw Error();
      const data=decode(JSON.parse(await file.text()));
      if(!data) throw Error();
      if(confirm("Replace the current colony with this save?")) {
        state=data;turnReport="";syncDifficulty();party=[];transport=[];selectedBrief="";selectedSite=homeSector;deepTask=false;destinationFocus=0;flightCrew=[];researchFocus="";camera.center=[...homeCenter];setView("hq");selectedRoom=2;selectedSector=13;selectedCrew=0;message="Save imported";pendingSave="";
      }
    } catch {message="Import failed. Choose a valid Distant Meridian save.";}
    target.value="";
    render();
  }
});

function showCrisis(report,remaining=0) {
  const crisis=crises[report.epoch];
  const leader=Sim.member(state,report.leader);
  const portrait=portraitStyle(report.leader,state.seed,leader.kind,leader.portrait);
  $("#crisis-title").textContent=crisis.name;
  $("#crisis-content").innerHTML=`<div class="dossier-head">
    <span class="portrait" aria-hidden="true" style="background-image:${portrait.backgroundImage};background-position:${portrait.backgroundPosition};background-size:${portrait.backgroundSize}"></span>
    <div><p class="eyebrow">COMMAND RECORD · SOL ${report.sol}</p><p>${safe(leader.name)}</p></div>
    </div><blockquote>${safe(crisis.account)}</blockquote>
    ${remaining?`<p class="muted">The turn paused with ${remaining} sols left unplayed.</p>`:""}`;
  $("#crisis-dialog").showModal();
}

function showEpochBriefing() {
  const leader=Sim.member(state,state.government.leader);
  const portrait=portraitStyle(state.government.leader,state.seed,leader.kind,leader.portrait);
  $("#epoch-title").textContent=Sim.epochs[state.epoch]+" · "+Sim.eras[state.epoch].subtitle;
  $("#epoch-content").innerHTML=`<div class="dossier-head">
    <span class="portrait" aria-hidden="true" style="background-image:${portrait.backgroundImage};background-position:${portrait.backgroundPosition};background-size:${portrait.backgroundSize}"></span>
    <div><p class="eyebrow">COMMAND BRIEFING · SOL ${state.sol}</p><p>${safe(leader.name)}</p></div>
    </div><blockquote>${safe(epochAddresses[state.epoch])}</blockquote>`;
  $("#epoch-dialog").showModal();
}

function resonantInstructions() {
  return `<p>A Resonant colonist has learned to attune to the alien signal. They gain +2 output in Relays and Garden Domes and can operate the Relay for First Contact.</p>
    <ol><li>Complete <b>Resonance studies</b> in Research (Resonance epoch).</li>
      <li>In Crew, choose a colonist at <b>level 3 or higher</b>. Staffed workers earn XP when rations are met.</li>
      <li>Select <b>Transcend</b> in their dossier. It costs ${cost(Sim.ascensionCost)}. Available Science: <b>${state.resources.science}</b>. Available Relics: <b>${state.resources.relic}</b>. Surplus research points from an active project can fund this cost.</li>
      <li>Build a Resonance Relay in Settlements and assign the new Resonant colonist to a slot. Recover a core via Deep access and then use the First Contact panel in Research to broadcast.</li></ol>`;
}

function showResonantHelp() {
  $("#resonant-content").innerHTML=resonantInstructions();
  $("#resonant-dialog").showModal();
}

function showBreakthrough({tech,researcher,commissioned},remaining) {
  const author=researcher===undefined?undefined:Sim.member(state,researcher);
  const portrait=author?portraitStyle(researcher,state.seed,author.kind,author.portrait):null;
  $("#breakthrough-title").textContent=tech.name;
  $("#breakthrough-content").innerHTML=`<div class="dossier-head">
    ${portrait?`<span class="portrait" aria-hidden="true" style="background-image:${portrait.backgroundImage};background-position:${portrait.backgroundPosition};background-size:${portrait.backgroundSize}"></span>`:""}
    <div><p class="eyebrow">${commissioned?"COMMISSION DISPATCH":"RESEARCH BREAKTHROUGH"}</p><p>${safe(author?.name??(commissioned?"Contract research team":"Directorate archive"))}</p></div>
    </div><blockquote>${safe(breakthroughQuotes[tech.id]??tech.desc)}</blockquote>
    <p>${safe(tech.desc)}</p>${tech.id==="resonanceStudies"?resonantInstructions():""}${remaining?`<p class="muted">The turn stopped after this discovery. ${remaining} sols were left unplayed.</p>`:""}`;
  $("#breakthrough-dialog").showModal();
}

function initTitleMusic() {
  const track=$("#title-music");
  const button=$("#title-music-toggle");
  const status=$("#title-music-status");
  let enabled=false;
  let attempt=0;
  track.volume=.35;

  function stop() {
    attempt++;
    track.pause();
    button.setAttribute("aria-pressed","false");
  }

  async function play() {
    const current=++attempt;
    status.hidden=true;
    try {
      await track.play();
      if(current===attempt) button.setAttribute("aria-pressed","true");
    } catch {
      if(current!==attempt) return;
      enabled=false;
      stop();
      status.textContent="Title track unavailable. Add title-theme.mp3 beside index.html and reload.";
      status.hidden=false;
    }
  }

  button.addEventListener("click",()=>{
    enabled=!enabled;
    if(enabled) void play();
    else stop();
  });
  $("#enter").addEventListener("click",stop);
  $("#return-landing").addEventListener("click",()=>{
    if(enabled) void play();
  });
}

function syncDifficulty() {
  const mode=started?state.difficulty:startDifficulty;
  document.querySelectorAll("[data-difficulty-open]").forEach(button=>{
    button.textContent="Difficulty · "+(mode==="easy"?"Easy":"Standard");
  });
}

function openDifficulty() {
  const mode=started?state.difficulty:startDifficulty;
  $("#difficulty-form").elements.difficulty.value=mode;
  $("#difficulty-supplies").innerHTML=cost(Sim.easySupplies);
  $("#difficulty-note").textContent=state.aidReceived?"This colony has already received its supply drop.":
    Sim.canReceiveAid(state)?"Easy can deliver these supplies to this colony once.":
    "Supply drops are available during Pioneer and Industrial.";
  $("#difficulty-dialog").showModal();
}

function init() {
  initTitleMusic();
  $("#breakthrough-research").addEventListener("click",()=>{
    $("#breakthrough-dialog").close();
    setView("research");
    researchFocus="";
    render();
    $("[data-view='research']").focus();
  });
  const enter=$("#enter");
  $("#difficulty-cancel").addEventListener("click",()=>$("#difficulty-dialog").close());
  $("#difficulty-form").addEventListener("submit",event=>{
    event.preventDefault();
    const mode=new FormData(event.currentTarget).get("difficulty");
    if(started) {
      Sim.setDifficulty(state,mode);
      if(!$("#game-shell").hidden) render();else save();
    } else startDifficulty=mode;
    syncDifficulty();
    $("#difficulty-dialog").close();
  });
  enter.disabled=true;
  const difficultyButton=$("#landing [data-difficulty-open]");
  difficultyButton.disabled=true;
  landscape("landing-art");
  $("#briefing").innerHTML=timeGuide;
  $("#game-time-guide").innerHTML=timeGuide;
  const saveTimeout=new Promise(resolve=>setTimeout(resolve,2000));
  Promise.race([openSave,saveTimeout]).then(async connection=>{
    db=connection;
    const saved=await restore(db);
    if(saved) {
      state=saved;
      started=true;
      enter.textContent="Continue · Sol "+state.sol;
    }
    enter.disabled=false;
    difficultyButton.disabled=false;
    syncDifficulty();
  });
}
init();

