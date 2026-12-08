import {Sim} from "./sim";

const branches={
  "Industry":{mark:"⚙",tone:"#b16b50"},
  "Life & society":{mark:"✿",tone:"#699179"},
  "Exploration":{mark:"⌖",tone:"#6588a9"},
  "Signals":{mark:"◈",tone:"#9c79ad"}
};

const researched=(state,id)=>state.tech.includes(id);
function bookStatus(state,tech) {
  if(researched(state,tech.id)) return "catalogued";
  return Sim.eligible(state,tech)&&Sim.techRequirements(state,tech).every(req=>req.ok)?"available":"locked";
}

function link(state,id) {
  const tech=Sim.technologies.find(item=>item.id===id);
  const status=bookStatus(state,tech);
  return `<button class="reading-link" data-tech="${id}" data-book-status="${status}">
    <strong>${tech.name}</strong><small>${Sim.epochs[tech.epoch]} · ${status==="catalogued"?"Collected":status==="available"?"Ready to research":"Locked"}</small></button>`;
}

export function library(state, age, chosen, action, cost) {
  const era=Sim.eras[age];
  const volumes=Sim.technologies.filter(tech=>tech.epoch===age);
  const status=bookStatus(state,chosen);
  const next=Sim.technologies.filter(tech=>tech.requires.includes(chosen.id));
  const fieldRequirements=Sim.techRequirements(state,chosen).slice(chosen.requires.length);
  return `<div class="pane research-programme" style="--era-color:${era.color}">
    <header class="library-heading">
      <div><p class="eyebrow">VESPER ARCHIVE</p><h2>Research Library</h2></div>
      <p class="library-progress">${state.tech.length} / ${Sim.technologies.length} volumes collected</p>
    </header>
    <div class="epoch-tabs" role="group" aria-label="Library epochs">${Sim.eras.map((item,index)=>
      `<button data-era="${index}" aria-pressed="${age===index}">${item.name}${state.epoch===index?" · Current":""}</button>`).join("")}</div>
    <section class="era-intro"><p class="eyebrow">${era.name.toUpperCase()}</p><h3>${era.subtitle}</h3><p>${era.story}</p></section>
    <div class="library-shelves">${Object.entries(branches).filter(([branch])=>volumes.some(tech=>tech.branch===branch)).map(([branch,theme])=>{
      const books=volumes.filter(tech=>tech.branch===branch);
      return `<section class="library-shelf" style="--book-tone:${theme.tone}">
        <h3><span aria-hidden="true">${theme.mark}</span> ${branch}</h3>
        <div class="shelf-volumes">${books.map(tech=>{
          const stateName=bookStatus(state,tech);
          const label=stateName==="catalogued"?"Collected":stateName==="available"?"Ready":"Locked";
          return `<button class="library-book" data-tech="${tech.id}" data-book-status="${stateName}" aria-pressed="${chosen===tech}">
            <span class="book-glyph" aria-hidden="true">${stateName==="catalogued"?"◆":theme.mark}</span>
            <strong>${tech.name}</strong><small>${label}</small>
          </button>`;
        }).join("")}</div></section>`;
    }).join("")}</div>
    <section class="reading-desk" aria-label="Research dependencies">
      <div class="reading-column"><h3>Read first</h3>
        ${chosen.requires.length?chosen.requires.map(id=>link(state,id)).join(""):"<p>No prerequisite volumes.</p>"}
        ${fieldRequirements.map(req=>`<p class="field-requirement">${req.ok?"✓":"○"} ${req.label}</p>`).join("")}</div>
      <div class="open-volume">
        <p class="eyebrow">${chosen.branch.toUpperCase()}</p><h3>${chosen.name}</h3><p>${chosen.desc}</p>
        ${status==="catalogued"?'<p class="volume-seal">✓ In the collection</p>':
          `<p class="volume-price">${cost(chosen.cost)}</p>${age>state.epoch?`<p>Opens in ${era.name}.</p>`:""}
          <p>${action("research",Sim.technologies.indexOf(chosen),"Research volume",status==="available"&&Sim.canPay(state,chosen.cost))}</p>`}
      </div>
      <div class="reading-column"><h3>Unlocks</h3>
        ${next.length?next.map(tech=>link(state,tech.id)).join(""):"<p>No dependent volumes.</p>"}
      </div>
    </section>
  </div>`;
}
