import {Sim} from "./sim";

const byId=id=>Sim.technologies.find(tech=>tech.id===id);
const ready=(state,tech)=>!state.tech.includes(tech.id)&&Sim.eligible(state,tech)&&
  Sim.techRequirements(state,tech).every(requirement=>requirement.ok);
const materialsFor=(projects,tech)=>Object.hasOwn(projects.progress,tech.id)?{}:Sim.researchMaterials(tech);

function nextResearch(state, projects, available) {
  const priority=new Map();
  function visit(id,distance) {
    if((priority.get(id)??Infinity)<=distance) return;
    priority.set(id,distance);
    for(const requirement of byId(id).requires) visit(requirement,distance+1);
  }
  const goals=Sim.gates[state.epoch]?.tech??["concordat"];
  for(const id of goals) if(!state.tech.includes(id)) visit(id,0);
  return [...available].sort((a,b)=>
    Number(Sim.canPay(state,materialsFor(projects,b)))-Number(Sim.canPay(state,materialsFor(projects,a))) ||
    (priority.get(a.id)??100)-(priority.get(b.id)??100) ||
    remaining(a)-remaining(b)
  )[0];

  function remaining(tech) {
    return Sim.researchPoints(tech)-(projects.progress[tech.id]??0);
  }
}

function dossier(state,projects,tech,action,cost) {
  const active=projects.research===tech.id;
  const complete=state.tech.includes(tech.id);
  const isReady=ready(state,tech);
  const paid=Object.hasOwn(projects.progress,tech.id);
  const materials=materialsFor(projects,tech);
  const coin=Sim.coinResearchCost(tech);
  if(paid) for(const key of Object.keys(coin)) if(key!=="coin") delete coin[key];
  const points=Sim.researchPoints(tech);
  const progress=projects.progress[tech.id]??0;
  const index=Sim.technologies.indexOf(tech);
  const unmet=Sim.techRequirements(state,tech).filter(requirement=>!requirement.ok);
  return `<h3>${tech.name}</h3><p>${tech.desc}</p>
    ${complete?"<p>Research complete.</p>":`
      ${tech.epoch>state.epoch?`<p>Opens in ${Sim.epochs[tech.epoch]}.</p>`:""}
      ${unmet.length?`<ul>${unmet.map(req=>`<li>${req.label}</li>`).join("")}</ul>`:""}
      ${unmet.some(req=>!tech.requires.some(id=>Sim.techName(id)===req.label))&&tech.milestone?
        `<button data-view="${tech.milestone==="ruins"?"map":"stars"}">${tech.milestone==="ruins"?"Open Planetary map":"Open Star chart"}</button>`:""}
      <p>${progress} / ${points} research points</p>
      <progress value="${progress}" max="${points}" aria-label="Research progress"></progress>
      ${Object.keys(materials).length?`<p>Project materials ${cost(materials)}</p>`:""}
      <div class="research-actions">
        ${action("research",index,active?"Research in progress":"Set research goal",!active&&isReady&&Sim.canPay(state,materials))}
        ${state.tech.includes("tradeRoutes")?action("research-coin",index,"Commission · "+cost(coin),isReady&&!projects.contracts?.includes(tech.id)&&Sim.canPay(state,coin)):""}
      </div>`}`;
}

export function directorate(state,focus,action,cost) {
  const projects=Sim.projectState(state);
  const available=Sim.technologies.filter(tech=>ready(state,tech));
  const active=byId(projects.research);
  const featured=active??nextResearch(state,projects,available);
  const selected=byId(focus);
  const alternatives=available.filter(tech=>tech!==featured);
  return `<div class="pane directorate">
    <header class="directorate-heading"><h2>Research Directorate</h2><button id="open-research-tree">View research tree</button></header>
    <section class="research-panel research-featured">
      <p class="eyebrow">${active?"Active research":"Recommended next"}</p>
      ${featured?dossier(state,projects,featured,action,cost):"<p>No projects are ready. Open the tree to see their prerequisites.</p>"}
    </section>
    <section class="research-panel">
      <h3>Available research</h3>
      ${alternatives.length?`<ul class="research-options">${alternatives.map(tech=>
        `<li><button data-tech="${tech.id}" aria-pressed="${selected===tech}">${tech.name}</button></li>`).join("")}</ul>`:"<p>No other projects are ready.</p>"}
      ${selected&&selected!==featured?`<div class="research-selection">${dossier(state,projects,selected,action,cost)}</div>`:""}
    </section>
  </div>`;
}

export function researchTree() {
  const positions=new Map();
  const labels=[];
  const pitchX=260, pitchY=135, cardWidth=216;
  let columnOffset=0, rowCount=0;
  for(const [epoch,name] of Sim.epochs.entries()) {
    const rowsByColumn=[];
    labels.push(`<h3 style="left:${columnOffset*pitchX+16}px">${name}</h3>`);
    function place(tech) {
      if(positions.has(tech.id)) return positions.get(tech.id);
      const column=Math.max(columnOffset,...tech.requires.map(id=>
        (positions.get(id)??place(byId(id))).column+1));
      const row=rowsByColumn[column]??0;
      rowsByColumn[column]=row+1;
      rowCount=Math.max(rowCount,row+1);
      const position={column,x:column*pitchX+16,y:row*pitchY+57};
      positions.set(tech.id,position);
      return position;
    }
    Sim.technologies.filter(tech=>tech.epoch===epoch).forEach(place);
    columnOffset=rowsByColumn.length;
  }
  const width=columnOffset*pitchX, height=rowCount*pitchY+57;
  const edges=Sim.technologies.flatMap(tech=>tech.requires.map(id=>{
    const from=positions.get(id), to=positions.get(tech.id);
    const start=from.x+cardWidth, end=to.x, middle=(start+end)/2;
    return `<path d="M ${start} ${from.y+45} C ${middle} ${from.y+45}, ${middle} ${to.y+45}, ${end} ${to.y+45}" marker-end="url(#research-arrow)"/>`;
  })).join("");
  return `<div class="research-tree-board" style="width:${width}px;height:${height}px">
    <svg width="${width}" height="${height}" aria-hidden="true">
      <defs><marker id="research-arrow" viewBox="0 0 8 8" refX="8" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8Z"/></marker></defs>
      ${edges}
    </svg>
    ${labels.join("")}
    ${[...Sim.technologies].sort((a,b)=>a.epoch-b.epoch).map(tech=>{
      const {x,y}=positions.get(tech.id);
      return `<button data-tech="${tech.id}" class="research-tree-node" style="left:${x}px;top:${y}px;width:${cardWidth}px"
        ${tech.requires.length?`aria-description="Requires ${tech.requires.map(Sim.techName).join(", ")}"`:""}>
        <strong>${tech.name}</strong><small>${tech.desc}</small></button>`;
    }).join("")}
  </div>`;
}
