export type Stocks=Record<string,number>;
export type Branch="Industry"|"Life & society"|"Exploration"|"Signals";
export type Technology={id:string;name:string;epoch:number;branch:Branch;cost:Stocks;requires:string[];desc:string;milestone?:"ruins"|"orbitalSurvey"};

export const epochs=[
  {name:"Pioneer",subtitle:"The last supply crate",story:"Four crew and a landing manifest. Secure water, grow food, and learn what the basin can supply.",color:"#e5a377"},
  {name:"Industrial",subtitle:"A settlement that can stand alone",story:"Run furnaces, connect outposts, and build enough surplus to investigate the signal beneath Vesper.",color:"#e5be79"},
  {name:"Resonance",subtitle:"A voice below the basin",story:"Translate the signal, investigate surveyed ruins, and build the equipment that will carry Vesper into orbit.",color:"#cf9df0"},
  {name:"Orbital",subtitle:"Ports above the weather",story:"Establish stations and fuel depots in your home system. Let crews in orbit take over when the surface closes its launch window.",color:"#8cddf9"},
  {name:"Interstellar",subtitle:"A network of distant suns",story:"Build a fold fleet and establish the first settlements under other stars. Decide how each colony contributes to the network.",color:"#a6dec1"},
  {name:"Galactic",subtitle:"A route across the dark",story:"Open a gate beyond the home galaxy. Two distant galaxies must be able to sustain their own ports and representation before the Concord is ratified.",color:"#ffd69d"}
];

const tech=(id:string,name:string,epoch:number,branch:Branch,cost:Stocks,requires:string[],desc:string,
  milestone?:Technology["milestone"]):Technology=>({id,name,epoch,branch,cost,requires,desc,milestone});

export const technologies:Technology[]=[
  tech("recycling","Closed-loop irrigation",0,"Life & society",{science:8},[],"Hydroponics and Garden Domes produce two extra Food."),
  tech("habSystems","Habitat systems",0,"Life & society",{science:10,ore:5},[],"Adds two berths to the settlement network."),
  tech("metallurgy","Field metallurgy",0,"Industry",{science:12,ore:6},[],"Required for the Industrial epoch and its Forge."),
  tech("grid","Grid storage",0,"Industry",{science:10,ore:8},[],"Solar Arrays supply two extra Power per sol."),
  tech("surveyMethods","Survey methods",0,"Exploration",{science:9},[],"Reduces Food carried by surface expeditions by one."),
  tech("biomes","Controlled biomes",1,"Life & society",{science:20,ore:12},["habSystems","recycling"],"Garden Domes gain three Food per sol."),
  tech("comms","Long-range communications",1,"Life & society",{science:18,power:12},["habSystems"],"Send a recruitment message requesting a profession and, optionally, a species."),
  tech("tradeRoutes","Market logistics",1,"Life & society",{science:16,ore:8},["metallurgy"],"Unlocks staffed Trade Posts. Visiting traders exchange supplies for Galactic Coin."),
  tech("fabrication","Precision fabrication",1,"Industry",{science:20,alloy:5},["metallurgy"],"Forges gain two Alloy per sol."),
  tech("remote","Remote sensing",1,"Exploration",{science:16,power:10},["surveyMethods"],"Survey missions with ground sonar return three extra Science."),
  tech("echo","Basin echo correlation",1,"Exploration",{science:12,power:6},["remote"],"Marks uncollected surface ruins on the planetary map. Explore and survey a marked ruin to recover its relic."),
  tech("hospitality","Settlement hospitality",1,"Life & society",{science:10,food:6},["habSystems"],"Unlocks a staffed tavern. A shared meal and drinks lift morale when food and water are available."),
  tech("craftGoods","Export workshops",1,"Industry",{science:14,ore:8},["metallurgy"],"Unlocks spice growing and rover kits for export."),
  tech("shipGoods","Orbital ship fitting",3,"Industry",{science:26,alloy:8},["orbHab","craftGoods"],"Unlocks the yard that makes ship components for export."),
  tech("signal","Signal translation",1,"Signals",{science:20,relic:1},["surveyMethods"],"Required for Resonance. Decodes the recurring signal from beneath Vesper."),
  tech("deepAccess","Deep access",2,"Exploration",{science:26,alloy:6},["remote","signal"],"Unlocks a crewed core expedition into any surveyed ruin. A recovered core can power First Contact.","ruins"),
  tech("resonanceStudies","Resonance studies",2,"Signals",{science:24,alloy:4},["signal"],"Unlocks transcendence and adds two Science to staffed Relays."),
  tech("phageTherapy","Phage therapeutics",2,"Life & society",{science:24,food:12,power:8},["biomes"],"Improves preventive colony healthcare, raising sustainable happiness by five points."),
  tech("massDriver","Mass-driver launch",2,"Industry",{science:32,alloy:10},["fabrication","grid"],"Unlocks the Launch Complex and the Orbital epoch."),
  tech("propellant","Cryogenic propellant",2,"Industry",{science:22,alloy:5},["fabrication"],"Unlocks a refinery that converts Ice and Power into Fuel."),
  tech("orbHab","Orbital habitats",3,"Life & society",{science:38,alloy:12},["massDriver"],"Unlocks the Orbital Dock and adds three berths across the network."),
  tech("geneEditing","Precision gene editing",3,"Life & society",{science:42,alloy:8,power:16},["phageTherapy","orbHab"],"Enables optional council-funded aptitude programmes at the future Chapterhouse."),
  tech("telemetry","Deep-space telemetry",3,"Exploration",{science:36,power:24},["remote","massDriver"],"Survey flights return two extra Science.","orbitalSurvey"),
  tech("flightOps","Flight operations",3,"Industry",{science:30,fuel:8},["propellant"],"Shaves one sol off flights."),
  tech("foldDrive","Fold drive",3,"Exploration",{science:55,alloy:16,fuel:10},["orbHab","telemetry","propellant"],"Unlocks the Interstellar epoch and flights to neighbouring systems."),
  tech("compacts","Colonial compacts",4,"Life & society",{science:46,alloy:14},["orbHab"],"Unlocks the Embassy and charters for offworld colonies."),
  tech("growthTanks","Rapid Growth Tanks",4,"Life & society",{science:54,alloy:18,power:24},["orbHab","biomes"],"Enables adult growth cycles at a Lineage Chapterhouse."),
  tech("chapterhouse","Lineage Chapterhouse",4,"Life & society",{science:46,alloy:12,food:20},["growthTanks","compacts"],"Unlocks staffed family reviews and growth cycles. Precision gene editing adds optional council lineage priorities."),
  tech("synthesis","Matter synthesis",4,"Industry",{science:48,alloy:15},["foldDrive","fabrication"],"Unlocks the Synthesis Foundry, which converts Ore and Fuel into Alloy."),
  tech("fluxPhysics","Flux physics",4,"Signals",{science:50,flux:4},["foldDrive","resonanceStudies"],"Unlocks the Flux Laboratory. Exposed interstellar deposits supply Flux."),
  tech("gateEngineering","Gate engineering",4,"Exploration",{science:62,alloy:24,flux:8},["fluxPhysics","flightOps"],"Unlocks the Transit Gate and the Galactic epoch."),
  tech("deepCharters","Autonomous charters",5,"Life & society",{science:58,alloy:18},["compacts"],"Doubles charter income from established colonies."),
  tech("archive","Quantum archives",5,"Signals",{science:65,flux:8},["gateEngineering","fluxPhysics"],"Unlocks the Quantum Archive, a research centre fuelled by Flux."),
  tech("concordat","Concordat law",5,"Life & society",{science:75,flux:12},["deepCharters","archive"],"Allows a staffed, cross-galaxy network to ratify the Concord.")
];

export const gates:{tech:string[];cost:Stocks;desc:string}[]=[
  {tech:["metallurgy"],cost:{ore:16,power:10},desc:"Establish local manufacturing."},
  {tech:["signal"],cost:{alloy:10,power:18},desc:"Turn the decoded signal into a new line of research."},
  {tech:["massDriver","propellant"],cost:{alloy:22,power:30,fuel:8},desc:"Put a reusable ship into orbit."},
  {tech:["foldDrive"],cost:{alloy:28,fuel:18},desc:"Open the first routes beyond the home system."},
  {tech:["gateEngineering"],cost:{alloy:38,fuel:26,flux:10},desc:"Establish a gate that can bridge the distance between galaxies."}
];

export type Destination={name:string;system:string;galaxy:string;epoch:number;x:number;y:number;range:number;yield:Stocks;desc:string};
export const destinations:Destination[]=[
  {name:"Vesper Orbital",system:"Vesper",galaxy:"Meridian",epoch:3,x:12,y:49,range:2,yield:{power:5},desc:"A dry dock above the basin, where ships can refit outside the dust season."},
  {name:"Ione",system:"Vesper",galaxy:"Meridian",epoch:3,x:23,y:26,range:3,yield:{ice:4,fuel:2},desc:"Vesper’s ice moon. Tankers skim over crevasses illuminated from below."},
  {name:"Kepler Belt",system:"Vesper",galaxy:"Meridian",epoch:3,x:23,y:73,range:4,yield:{ore:6,alloy:2},desc:"A field of iron-rich asteroids. A refinery could make the belt a shipbuilding centre."},
  {name:"Aster Reach",system:"Aster",galaxy:"Meridian",epoch:4,x:43,y:19,range:6,yield:{food:5,science:2},desc:"A dormant biosphere takes root around shallow geothermal vents."},
  {name:"Hinge",system:"Halden",galaxy:"Meridian",epoch:4,x:49,y:51,range:7,yield:{flux:3},desc:"Two planets share a narrow resonance corridor. Fractured moons shed Flux into the inner orbit."},
  {name:"Tern Anchorage",system:"Tern",galaxy:"Meridian",epoch:4,x:45,y:82,range:8,yield:{alloy:3,fuel:3},desc:"A sheltered harbour inside the wreckage of a moon."},
  {name:"Ember Threshold",system:"Cauter",galaxy:"Cinder",epoch:5,x:75,y:24,range:10,yield:{flux:4,power:6},desc:"The gate emerges beside a chain of red stars, where fresh Flux condenses in a cooling nebula."},
  {name:"Copper Verge",system:"Mere",galaxy:"Cinder",epoch:5,x:88,y:12,range:12,yield:{alloy:5,ore:8},desc:"A metal-rich world whose first settlers build against the tide of copper dust."},
  {name:"Lyra Haven",system:"Eider",galaxy:"Lyra",epoch:5,x:76,y:72,range:11,yield:{food:8,fuel:4},desc:"A blue-white archipelago with sheltered landing sites scattered through an endless ocean."},
  {name:"Far Chorus",system:"Serein",galaxy:"Lyra",epoch:5,x:89,y:88,range:13,yield:{science:7,flux:3},desc:"A quiet system where the signal pattern first heard on Vesper can be measured in starlight."}
];

export const orbitalSiteBase=1000;
export const charters={
  trade:{label:"Trade port",yield:{fuel:2,alloy:1}},
  academy:{label:"Research enclave",yield:{science:4}},
  habitat:{label:"Civilian settlement",yield:{food:4},beds:2}
};

export const campaignBriefs=[
  {id:"orbital",epoch:3,title:"After the first launch",line:"I used to listen for a rover at the end of the shift. Tonight we watched a crew come over the horizon three times before they called down. It’s going to take me a while to get used to a colony I can’t walk across.",options:["Keep a watch at Vesper.","Give orbital crews their own command."],replies:["We’ll write down who’s listening, so they know somebody is.","I’ll ask them to set the rota. They know the work better than we do."]},
  {id:"interstellar",epoch:4,title:"A message sent under another sun",line:"The Aster crew named their first shelter after our old galley. They sent a picture. The view through the window looked nothing like home.",options:["Ask what they need.","Ask what they want to call themselves."],replies:["I’ll leave room on the next flight. We should find out what they can make there, too.","I’ll put whatever they choose on our charts."]},
  {id:"galactic",epoch:5,title:"Beyond the Meridian",line:"The final gate checks came back this morning. The crew wanted to know which flag they should take through. I told them to bring a blank one and ask when they get there.",options:["Start by opening a port.","Ask each settlement to send a delegate."],replies:["Make sure the second ship carries things the first crew asked for.","I’ll tell the home settlements to send delegates too."]},
  {id:"concord",epoch:5,title:"A place at the table",line:"Vesper, Cinder and Lyra signed in the same hour. I’m taking the evening shift on the Relay. Someone still has to answer when the next place calls.",options:["I’ll take the watch with you.","Send the news to the original landing crew."],replies:["Bring a second mug. The kettle in the Relay still works.","I’ll attach a picture of the lander. I think they’d like to see it again."]}
];
