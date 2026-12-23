import {flushSync} from "react-dom";
import {createRoot, type Root} from "react-dom/client";
import {Sim, type Colony} from "./sim";
import {CrewStories} from "./crew-stories";
import {portraitStyle} from "./portraits";
import {resourceIcons} from "./resource-icons";

type Props={state:Colony; selected:number};

function Amounts({values}:{values:Record<string,number>}) {
  return <span className="resource-list">{Object.entries(values).map(([id,amount])=>
    <span key={id} className="resource-amount" data-resource={id} title={Sim.resources[id]}>
      <span className="resource-icon" aria-hidden="true">{resourceIcons[id]}</span>
      <span>{amount}<span className="sr-only"> {Sim.resources[id]}</span></span>
    </span>)}</span>;
}

function Portrait({id,seed,origin}:{id:number;seed:string;origin:string}) {
  return <span className="portrait" style={portraitStyle(id,seed,origin)} aria-hidden="true"/>;
}

function Roster({state,selected}:Props) {
  const capacity=Sim.capacity(state);
  return <div className="pane">
    <h2>Crew roster</h2><p className="muted">{state.crew.length} / {capacity} berths occupied</p>
    <div className="roster">
      {state.crew.map(person=>{
        const {id}=person;
        const {name,job,kind:origin}=Sim.member(state,id);
        const assigned=Sim.allRooms(state).find(room=>room?.slots.includes(id));
        return <button key={id} className="crew-card" data-pick-crew={id} aria-pressed={selected===id}>
          <Portrait id={id} seed={state.seed} origin={origin}/>
          <span className="crew-card-copy">
            {id===state.government.leader && <span className="eyebrow">COLONY LEADER</span>}
            <strong>{name}</strong><span>{Sim.kind(state,person)} · {job}</span>
            <small>Level {Sim.level(person)} · {Sim.away(state,id)?"On expedition":assigned?Sim.rooms[assigned.type].name:"Unassigned"}</small>
          </span>
        </button>;
      })}
    </div>
    <h2 className="arrivals-title">Arrivals</h2>
    {state.tech.includes("comms") && <section className="campaign-objective">
      <h3>Recruitment transmission</h3>
      {state.recruitment.request?<p>Seeking {state.recruitment.request.kind||"any species"} · {state.recruitment.request.job}. Reply due sol {state.recruitment.request.due}.</p>:
        <div className="recruit-signal">
          <label>Profession<select id="recruit-role" defaultValue="Engineer">{Sim.classes.map(job=><option key={job}>{job}</option>)}</select></label>
          <label>Species<select id="recruit-origin"><option value="">Any species</option>{Sim.origins.map(kind=><option key={kind}>{kind}</option>)}</select></label>
          <button data-action="request-recruit" disabled={!Sim.canPay(state,Sim.recruitmentCost)}>Transmit · {<Amounts values={Sim.recruitmentCost}/>}</button>
        </div>}
    </section>}
    <p className="muted">Recruitment power {Sim.recruitmentPower(state)} · Open berths {Math.max(0,capacity-state.crew.length)} · Next arrivals in {Math.max(1,state.recruitment.cycle+Sim.recruitmentInterval(state)-state.sol)} sols.</p>
    <p className="muted">Build or upgrade housing, research Long-range communications, or train the Commander as a Recruitment liaison. Up to {Sim.recruitmentOfferLimit(state)} candidates per cycle.</p>
    <div className="arrivals">
      {!state.recruitment.offers.length && <p>The current candidates have joined. More will arrive in the next cycle.</p>}
      {state.recruitment.offers.map(person=>{
        const {id}=person;
        if(!person.cost) return null;
        return <article className="card arrival" key={id}>
          <Portrait id={id} seed={state.seed} origin={person.kind}/>
          <div><h3>{person.name}</h3><p>{person.kind} · {person.job}</p>
          <small>{person.trait} · {Sim.species[person.kind as keyof typeof Sim.species]}</small>
          <p><small>{person.priorityUntil!==undefined?"Requested arrival · ":""}{<Amounts values={person.cost}/>}</small></p>
          <button data-action="recruit" data-index={id} disabled={state.crew.length>=capacity || !Sim.canPay(state,person.cost)}>Recruit</button></div>
        </article>;
      })}
    </div>
  </div>;
}

function Dossier({state,selected}:Props) {
  const person=state.crew.find(member=>member.id===selected)??state.crew[0];
  const {id}=person;
  const {name:crewName,trait,kind:origin}=Sim.member(state,id);
  const kind=Sim.kind(state,person);
  const [name,bio]=(id===0&&id!==state.government.leader?["Mara Vale",CrewStories[0][1]]:CrewStories[id])??[crewName,"Recruited through the Vesper settlement network."];
  const needs=Object.fromEntries(Object.entries(Sim.upkeep(state)).filter(([,amount])=>amount));
  return <>
    <div className="dossier-head"><Portrait id={id} seed={state.seed} origin={origin}/><div>
      <p className="eyebrow">{id===state.government.leader?"COLONY LEADER":"CREW DOSSIER"}</p><h2>{name}</h2>
      <p className="muted">{kind} · {trait} · {person.xp} XP</p>
    </div></div>
    <p>{bio}</p>
    <p><small>Approval {Sim.individualApproval(state,id)}% · {Object.entries(Sim.convictions(state,id)).map(([key,value])=>key+" "+value+"/4").join(" · ")}</small></p>
    <p><small>Worldview · {Object.values(Sim.crewWorldview(state,id)).join(" / ")}</small></p>
    <p><small>{Object.entries(Sim.aptitudes(state,id)).map(([key,value])=>key+" "+value).join(" · ")}</small></p>
    <p><button data-resonant-help>What is a Resonant colonist?</button></p>
    {person.ascended && <p>Resonant · an ascended colonist attuned to the alien signal, gaining +2 output in Relays and Garden Domes and able to establish First Contact.</p>}
    {state.tech.includes("resonanceStudies") && !person.ascended && <p><button data-action="ascend" data-index={id} disabled={Sim.level(person)<3 || !Sim.canPay(state,Sim.ascensionCost)}>Transcend · {<Amounts values={Sim.ascensionCost}/>}</button><br/><small>Requires level 3. Resonant crew gain +2 output in Relays and Garden Domes and can staff the relay for First Contact.</small></p>}
    <p><small>Colony upkeep · {<Amounts values={needs}/>} per sol. Active crew gain XP when all rations are met.</small></p>
  </>;
}

let roster:Root|undefined, dossier:Root|undefined;
export function renderCrew(view:HTMLElement, detail:HTMLElement, props:Props) {
  roster??=createRoot(view);
  dossier??=createRoot(detail);
  flushSync(()=>{
    roster?.render(<Roster {...props}/>);
    dossier?.render(<Dossier {...props}/>);
  });
}
export function leaveCrew() {
  roster?.unmount();
  dossier?.unmount();
  roster=dossier=undefined;
}
