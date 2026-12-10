import {Sim} from "./sim";

function status(state,tech) {
  if(state.tech.includes(tech.id)) return "Complete";
  if(!Sim.eligible(state,tech)||Sim.techRequirements(state,tech).some(req=>!req.ok)) return "Locked";
  return "Ready";
}

const byId=id=>Sim.technologies.find(tech=>tech.id===id);

function node(state,tech,selected=false) {
  const phase=status(state,tech);
  return `<button class="research-node" data-tech="${tech.id}" data-research-status="${phase}" aria-pressed="${selected}">
    <span class="research-status"><i aria-hidden="true"></i>${phase} · ${Sim.epochs[tech.epoch]}</span>
    <strong>${tech.name}</strong>
  </button>`;
}

export function directorate(state,age,chosen,action,cost) {
  const era=Sim.eras[age];
  const epochProjects=Sim.technologies.filter(tech=>tech.epoch===age);
  const phase=status(state,chosen);
  const index=Sim.technologies.indexOf(chosen);
  const proceeds=Sim.technologies.filter(tech=>tech.requires.includes(chosen.id));
  const evidence=Sim.techRequirements(state,chosen).slice(chosen.requires.length);
  const coin=Sim.coinResearchCost(chosen);
  const projects=Sim.projectState(state);
  const active=projects.research===chosen.id;
  const progress=projects.progress[chosen.id]??0;
  const points=Sim.researchPoints(chosen);
  const paid=Object.hasOwn(projects.progress,chosen.id);
  const materials=paid?{}:Sim.researchMaterials(chosen);
  if(paid) for(const id of Object.keys(coin)) if(id!=="coin") delete coin[id];
  const branchNames=[...new Set(epochProjects.map(tech=>tech.branch))];
  return `<div class="pane directorate" data-research-era="${age}" style="--era-color:${era.color}">
    <header class="directorate-heading">
      <div><p class="eyebrow">VESPER COLONY</p><h2>Research Directorate</h2></div>
      <span>${state.tech.length} / ${Sim.technologies.length} complete</span>
    </header>
    <div class="epoch-tabs" role="group" aria-label="Research epochs">${Sim.eras.map((item,id)=>
      `<button data-era="${id}" aria-pressed="${age===id}">${item.name}${state.epoch===id?" · Current":""}</button>`).join("")}</div>
    <div class="directorate-context"><p>${projects.research?"Active research · "+Sim.techName(projects.research):"Select a goal to direct newly generated research points."}</p><b>${era.subtitle}</b><p>${era.story}</p></div>
    <div class="directorate-workspace">
      <div class="directorate-chart">
        <h3>Dependency chart</h3>
        <div class="research-path">
          <section><h4>Requires</h4>${chosen.requires.length?chosen.requires.map(id=>node(state,byId(id))).join(""):"<p>No prerequisite projects.</p>"}</section>
          <div class="path-arrow" aria-hidden="true">→</div>
          <section><h4>Selected</h4>${node(state,chosen,true)}</section>
          <div class="path-arrow" aria-hidden="true">→</div>
          <section><h4>Unlocks</h4>${proceeds.length?proceeds.map(tech=>node(state,tech)).join(""):"<p>No dependent projects.</p>"}</section>
        </div>
        <div class="directorate-projects">${branchNames.map(branch=>`<section><h4>${branch}</h4>
          ${epochProjects.filter(tech=>tech.branch===branch).map(tech=>node(state,tech,chosen===tech)).join("")}</section>`).join("")}</div>
      </div>
      <section class="research-dossier" aria-labelledby="dossier-title">
        <p class="eyebrow">${chosen.branch.toUpperCase()} / ${phase.toUpperCase()}</p>
        <h3 id="dossier-title">${chosen.name}</h3><p>${chosen.desc}</p>
        ${evidence.map(req=>`<p class="research-evidence">${req.ok?"✓":"○"} ${req.label}
          ${req.ok?"":`<button data-view="${chosen.milestone==="ruins"?"map":"stars"}">${chosen.milestone==="ruins"?"Open Planetary map":"Open Star chart"}</button>`}</p>`).join("")}
        ${phase==="Complete"?"":`<div class="research-funding">
          ${age>state.epoch?`<p>Opens in ${era.name}.</p>`:""}
          <div><p>${progress} / ${points} research points</p>
            <progress value="${progress}" max="${points}" aria-label="Research progress"></progress>
            ${Object.keys(materials).length?`<p>Project materials ${cost(materials)}</p>`:""}
            ${action("research",index,active?"Research in progress":"Set research goal",!active&&phase==="Ready"&&Sim.canPay(state,materials))}</div>
          ${state.tech.includes("tradeRoutes")?`<div><p>${cost(coin)}</p>${action("research-coin",index,"Commission with Coin",phase==="Ready"&&!projects.contracts?.includes(chosen.id)&&Sim.canPay(state,coin))}</div>`:""}
        </div>`}
      </section>
    </div>
  </div>`;
}
