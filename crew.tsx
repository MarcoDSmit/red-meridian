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

function Portrait({id,seed,origin,reference}:{id:number;seed:string;origin:string;reference?:string}) {
  return <span className="portrait" style={portraitStyle(id,seed,origin,reference)} aria-hidden="true"/>;
}

function Roster({state,selected}:Props) {
  const capacity=Sim.capacity(state);
  return <div className="pane">
    <h2>Crew roster</h2><p className="muted">{state.crew.length} / {capacity} berths occupied</p>
    <p><button data-view="chapterhouse">Chapterhouse and family records</button></p>
    <div className="roster">
      {state.crew.map(person=>{
        const {id}=person;
        const {name,job,kind:origin}=Sim.member(state,id);
        const assigned=Sim.allRooms(state).find(room=>room?.slots.includes(id));
        return <button key={id} className="crew-card" data-pick-crew={id} aria-pressed={selected===id}>
          <Portrait id={id} seed={state.seed} origin={origin} reference={Sim.member(state,id).portrait}/>
          <span className="crew-card-copy">
            {id===state.government.leader && <span className="eyebrow">COLONY LEADER</span>}
            <strong>{name}</strong><span>{Sim.kind(state,person)} · {job}</span>
            <small>Level {Sim.level(person)} · {Sim.away(state,id)?"On expedition":assigned?Sim.rooms[assigned.type].name:"Unassigned"}</small>
          </span>
        </button>;
      })}
    </div>
  </div>;
}

function Arrivals({state}:Props) {
  const capacity=Sim.capacity(state);
  return <div className="pane">
    <h2>Arrivals</h2>
    <p className="muted">{state.crew.length} / {capacity} berths occupied</p>
    {state.tech.includes("comms") && <section className="campaign-objective">
      <h3>Recruitment transmission</h3>
      {state.recruitment.request?<p>Seeking {state.recruitment.request.kind||"any species"} · {state.recruitment.request.job}. Reply due sol {state.recruitment.request.due}.</p>:
        <div className="recruit-signal">
          <label>Profession<select id="recruit-role" defaultValue="Engineer">{Sim.classes.map(job=><option key={job}>{job}</option>)}</select></label>
          <label>Species<select id="recruit-origin"><option value="">Any species</option>{Sim.origins.map(kind=><option key={kind}>{kind}</option>)}</select></label>
          <button data-action="request-recruit" disabled={!Sim.canPay(state,Sim.recruitmentCost)}>Transmit · {<Amounts values={Sim.recruitmentCost}/>}</button>
        </div>}
    </section>}
    <p className="muted">Recruitment power {Sim.recruitmentPower(state)} · Open berths {Math.max(0,capacity-state.crew.length-Number(Boolean(state.growth)))} · Next arrivals in {Math.max(1,state.recruitment.cycle+Sim.recruitmentInterval(state)-state.sol)} sols.</p>
    <p className="muted">Build or upgrade housing, research Long-range communications, or train the Commander as a Recruitment liaison. Up to {Sim.recruitmentOfferLimit(state)} candidates per cycle.</p>
    <div className="arrivals">
      {!state.recruitment.offers.length && <p>The current candidates have joined. More will arrive in the next cycle.</p>}
      {state.recruitment.offers.map(person=>{
        const {id}=person;
        const profile=Sim.applicantProfile(state,id);
        if(!person.cost||!profile) return null;
        return <article className="card applicant" key={id}>
          <div className="dossier-head">
            <Portrait id={id} seed={state.seed} origin={person.kind} reference={person.portrait}/>
            <div><h3>{person.name}</h3><p>{person.kind} · {person.job} · Level 1</p>
            <small>{person.trait} · {Sim.species[person.kind as keyof typeof Sim.species]}</small></div>
          </div>
          <dl className="applicant-stats">{Object.entries(profile.aptitudes).map(([skill,value])=>
            <div key={skill}><dt>{skill}</dt><dd>{value}</dd></div>)}</dl>
          <p className="muted"><b>Ideology</b> · {Object.values(profile.worldview).join(" / ")}</p>
          <dl className="applicant-convictions">{Object.entries(profile.convictions).map(([belief,value])=>
            <div key={belief}><dt>{belief}</dt><dd>{value}/4</dd></div>)}</dl>
          <div className="applicant-synergy">
            <strong>Overall synergy {profile.synergy}%</strong>
            <meter min={0} max={100} value={profile.synergy} aria-label="Overall synergy"/>
            <small>Crew fit {profile.crew}% · Regime fit {profile.regime}%</small>
          </div>
          <p className="muted">{profile.vacancies?profile.vacancies+" matching vacant work slot"+(profile.vacancies===1?"":"s"):"No matching vacant work slots"}</p>
          <p><small>{person.priorityUntil!==undefined?"Requested arrival · ":""}<Amounts values={person.cost}/></small></p>
          <button data-action="recruit" data-index={id} disabled={state.crew.length+Number(Boolean(state.growth))>=capacity || !Sim.canPay(state,person.cost)}>Recruit</button>
        </article>;
      })}
    </div>
  </div>;
}

function RecruitmentOverview({state}:Props) {
  const policy=state.government.policy;
  return <section>
    <h2>Recruitment assessment</h2>
    <p>Current regime · <b>{Sim.governments[Sim.governmentForm(state)].name}</b></p>
    <p>Active policy · {policy?Sim.policies[policy].name:"None"}</p>
    <p><b>Crew fit</b> measures how closely the applicant's four convictions align with each current crew member.</p>
    <p><b>Regime fit</b> compares their preference for representation with the current government and, when enacted, their support for its policy priority.</p>
    <p><b>Overall synergy</b> averages the two percentages. Aptitudes and vacant job slots help judge their operational value separately.</p>
    <p>These are estimates of political compatibility and reflect the current roster and policies.</p>
  </section>;
}

function Dossier({state,selected}:Props) {
  const person=state.crew.find(member=>member.id===selected)??state.crew[0];
  const {id}=person;
  const {name:crewName,trait,kind:origin}=Sim.member(state,id);
  const kind=Sim.kind(state,person);
  const [name,bio]=(id===0&&id!==state.government.leader?["Mara Vale",CrewStories[0][1]]:CrewStories[id])??[crewName,"Recruited through the Vesper settlement network."];
  return <>
    <div className="dossier-head"><Portrait id={id} seed={state.seed} origin={origin} reference={Sim.member(state,id).portrait}/><div>
      <p className="eyebrow">{id===state.government.leader?"COLONY LEADER":"CREW DOSSIER"}</p><h2>{name}</h2>
      <p className="muted">{kind} · {trait} · {person.xp} XP</p>
    </div></div>
    <p>{bio}</p>
    <p><small>Approval {Sim.individualApproval(state,id)}% · {Object.entries(Sim.convictions(state,id)).map(([key,value])=>key+" "+value+"/4").join(" · ")}</small></p>
    <p><small>Worldview · {Object.values(Sim.crewWorldview(state,id)).join(" / ")}</small></p>
    <p><small>{Object.entries(Sim.aptitudes(state,id)).map(([key,value])=>key+" "+value).join(" · ")}</small></p>
    <p><small>Active service · {Math.floor(Sim.serviceAge(state,person)/336)} years, {Sim.serviceAge(state,person)%336} sols</small></p>
    {origin!=="Synth"&&<p><small>Family preference · {Sim.familyPreference(state,id)}{Sim.member(state,id).parents&&" · Parents: "+Sim.member(state,id).parents!.map(parent=>Sim.member(state,parent).name).join(" & ")}</small></p>}
    {origin!=="Synth"&&<p><small>Recorded appearance · {Object.entries(Sim.appearance(state,id)).map(([key,value])=>key+" "+value).join(" · ")}</small></p>}
    <p><button data-resonant-help>What is a Resonant colonist?</button></p>
    {person.ascended && <p>Resonant · an ascended colonist attuned to the alien signal, gaining +2 output in Relays and Garden Domes and able to establish First Contact.</p>}
    {state.tech.includes("resonanceStudies") && !person.ascended && <p><button data-action="ascend" data-index={id} disabled={Sim.level(person)<3 || !Sim.canPay(state,Sim.ascensionCost)}>Transcend · {<Amounts values={Sim.ascensionCost}/>}</button><br/><small>Requires level 3. Resonant crew gain +2 output in Relays and Garden Domes and can staff the relay for First Contact.</small></p>}
    <p><small>Active crew gain XP when all rations are met.</small></p>
  </>;
}

let roster:Root|undefined, dossier:Root|undefined;
export function renderCrew(view:HTMLElement, detail:HTMLElement, props:Props, arrivals=false) {
  roster??=createRoot(view);
  dossier??=createRoot(detail);
  flushSync(()=>{
    roster?.render(arrivals?<Arrivals {...props}/>:<Roster {...props}/>);
    dossier?.render(arrivals?<RecruitmentOverview {...props}/>:<Dossier {...props}/>);
  });
}
export function leaveCrew() {
  roster?.unmount();
  dossier?.unmount();
  roster=dossier=undefined;
}
