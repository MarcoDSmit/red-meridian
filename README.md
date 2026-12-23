# Distant Meridian

Open `index.html` in a browser to read the mission briefing and enter the colony. The included build runs locally without an installation or internet connection.

## Difficulty and research

Open **Difficulty** on the title screen or in the colony. **Easy** provides a one-time delivery of 18 Ore, 18 Ice, 24 Food, 20 Power, and 10 Alloy during Pioneer or Industrial. Existing early colonies can receive it without restarting. Switching modes keeps whatever you already received. Standard uses the original supplies.

Open **Research** to browse the **Research Directorate**. Select a project to trace its dependencies, review its dossier and fund it with Science or Galactic Coin.

The colony cross-section and room previews use the supplied `building-cutaways.png` and `building-cutaways-upgraded.png` sheets. Level 2 and 3 rooms use the second sheet.

## First landing

1. Open **Planetary map** and pick sector 14, immediately east of Vesper. Send an exploration team, advance until it returns, then send a survey. After the survey returns, dispatch a development expedition to open the Glasswater Ice Field settlement and start ice deliveries.
2. Select **End sol** to advance one day, or choose **One week** to advance seven sols per turn.
3. Examine a room in **Settlements** to see its staffing, inputs and bonuses. Move workers into the slots that match their classes. An assignment moves a colonist out of their current room.
4. Open **Crew** for dossiers and recurring arrivals. Build or upgrade Habitats and Garden Domes to increase recruitment power. Visit **Commander** for monthly briefings and story conversations with Mara Vale.
5. Survey ruins for relics. Complete Field Metallurgy in **Research** and gather the Industrial stockpile. Build a Forge for 12 Ore and 4 Power, then staff it to convert 3 Ore and 2 Power per sol into Alloy. Translate the signal to enter Resonance.

## The campaign

**Research** shows prerequisites and milestone checklists for all six epochs. Science comes from staffed research rooms. New technologies unlock facilities, expeditions and production bonuses.

| Epoch | Objective |
| --- | --- |
| Pioneer | Establish food, water and power, and research metallurgy. |
| Industrial | Build Forges, develop settlements, and translate the signal. Long-range communications lets you commission a recruit by profession and species. |
| Resonance | Research Deep access and send a core expedition from the Planetary map at a surveyed ruin. Research Resonance studies, transcend a level-3 colonist and staff a Relay for First Contact. Build and staff a Launch Complex and a Propellant Refinery. |
| Orbital | Use the Star chart to launch crewed surveys and settlement flights. Settle two home-system destinations, build a staffed Orbital Dock, and research the Fold drive. |
| Interstellar | Settle two destinations around other stars, use interstellar Flux to build a Transit Gate, and adopt optional charters for settled locations. |
| Galactic | Establish settlements in Cinder and Lyra. Staff an Embassy in each, staff a Quantum Archive, adopt four charters across the network, and ratify the Meridian Concord. |

Flight crews are unavailable at their usual work stations until the flight returns. Keep at least one other worker at an eligible launch facility. Fuel comes from Propellant Refineries and some colonies. Hinge supplies the first offworld source of Flux. Established sites use the same settlement tabs and shared crew pool as surface settlements. Saves from earlier versions continue in their original epoch. An existing First Contact still counts.

Crew food, ice and Synth power have per-sol upkeep. Shortages halt XP growth for that sol. Forge placement beside a Mine and Garden Dome placement beside a Habitat improve output.

The game reads saves from the first version at the same file location and browser profile, then uses IndexedDB when available. **Export save** downloads a portable backup, and **Import save** restores it. Automatic turns stop when the tab is hidden, the briefing is open, or a worker assignment menu has focus.

## Expeditions and world seeds

The 36 × 20 planetary chart scrolls in both directions. Drag with the mouse, use the scrollbars, or swipe on touch. Zoom in for local routes or select **Fit planet** for the whole chart. Arrow keys move between sectors when a tile has focus. Enter a seed when creating a colony to reuse that surface layout. Older saves retain their survey history and developed sectors within the larger chart.

**Explore** charts a frontier sector. **Survey** confirms deposits or recovers a relic from ruins. **Develop** opens eight building bays and a settlement tab. Vesper Landing has twelve bays. All settlements share resources and crew. Assigning a worker at another settlement moves them out of their old slot. Developed sites also serve as expedition origins. Vesper Landing houses the common rover fleet.

Transport Hangars hold one rover per level. Fit tracks, one instrument (sonar or a drill), and survey drones from the hangar panel. Select the rovers during expedition planning. More rovers carry larger teams and shorten travel on longer trips. Away crew stop working in rooms until they return. Expedition supplies are paid at departure.

## Development

Run `npm ci` once, then `npm run dev` for the Vite development server. Run `npm run build` to type-check the TypeScript modules and refresh the browser bundle for `index.html`. The development server has its own browser storage. Use a save export to move a colony between the development server and the file version.

The simulation, persistence and terrain rendering are TypeScript modules. React renders the crew roster and dossiers. PixiJS renders the terrain when WebGL is available, with a Canvas fallback.

## Terrain authoring

Open `vesper-landmarks.json` in Tiled. The portable copy for this workspace is at `.tools/tiled/PFiles/Tiled/tiled.exe`. The game imports the **Terrain overrides** tile layer and **Landmarks** object layer for the landing region. Outside that region the seed generates dust plains, ridge belts, ice fields and ruins. The offline bundle contains the textures and map data.

`planet-textures.png` is an original terrain atlas generated with the built-in imagegen tool. The generation prompt was:

> One square reusable planetary game terrain texture atlas, exactly four equally sized quadrants in a clean two by two arrangement with no gutters or borders. Each quadrant is a broad, straight-down orthographic local terrain texture with no horizon, no UI, no lettering, no icons, no buildings, no objects crossing the midlines. Top left muted warm red Mars dust plains with windblown striations. Top right warm grey charcoal basalt ridges, volcanic scree and eroded exposed dark geology. Bottom left blue-grey frost sheets with dusty cracked ice, no water. Bottom right dark purple-brown impact crater debris with oxidized rock. Fine-grained painterly cartography, organic geological details, overhead diffuse light from northwest, subtle shadows, moderately low contrast so symbols will remain legible above it. Coherent sophisticated grounded sci-fi art direction. No props, no labels. Exactly 2x2 terrain sample atlas.

## Portrait art

The two supplied sheets, `crew-recruits-a.png` and `crew-recruits-b.png`, add 18 faces for recruit offers and generated crew. The colony seed and recruit ID determine the face from the recruit’s original species pool, so it remains stable when hired, transcended or loaded from a save.

The workspace asset `crew-portraits.png` is an original portrait atlas made with the built-in imagegen tool. The generation prompt was:

> Single production-ready game portrait atlas, exactly 3 columns by 3 rows, square canvas, all nine square cells equal and tightly joined edge to edge, each head centered in its own cell, shoulders in lower third, no frames, no gutters, no text. Grounded hand-painted science fiction graphic novel character headshots, frontier work clothes with warm rust orange rim lights against dark desaturated backgrounds, each face clearly distinct. Row 1: weathered white woman expedition commander with brown cropped hair, Chinese male engineer with dark hair and glasses, Black Nigerian woman hydroponics lead with braided hair. Row 2: South Asian woman scientist with short dark hair, androgynous cyborg with visible jaw prosthetic, sentient robot with angular pale ceramic head and amber optical sensors. Row 3: calm Vesperan alien diplomat with violet gills and indigo skin, sturdy green Vesperan miner with broad geometric skull, lithe charcoal sentient robot with luminous violet optic. Consistent face size, head and shoulders, no scenery or props.

## Title music

Place an MP3 export of the [ElevenLabs title track](https://elevenlabs.io/music/songs/I20TxbpGGL22jS203qcU) beside `index.html` and name it `title-theme.mp3`. Select **Title music** on the briefing screen to start or stop the loop. Playback pauses when you enter the colony.

## Leadership and trade

**Commander** shows colony happiness, distress, the next election, and the command archive. Every 336 sols the colony votes. At 55% happiness or above the incumbent keeps their mandate. Prolonged severe distress can trigger a vote of no confidence or cause a non-founding, off-duty recruit to leave if more than four crew remain. Supply reserves and staffed Garden Domes improve morale. A communal meal gives an immediate lift and is available every 28 sols.

In the Industrial epoch, research **Market logistics**, build a **Trade Post**, and assign a worker. Open **Trade** to see two visiting traders. Sell supplies for Galactic Coin and spend it with either trader. Price quotes and trade allotments reset every seven sols. Coin stays in the colony treasury.

## Offline construction balance

From PowerShell with Node 26 installed, run `./balance.ps1 -Sols 60 -RepeatPercent 15 -DistancePercent 8`. Add `-Save path-to-export.json` to test a copy of an existing colony. The script runs the game simulation offline and prints JSON for baseline, repeat premium, and repeat plus hauling premium. It reports construction spending, calendar waits, rationing, and average operating consumption per sol. It never writes to the save.

The experimental policy charges each additional building of the same type within a settlement, plus a hauling premium per tile from Vesper or the nearest other developed site with a Habitat. Habitats stand in for supply depots in the experiment. The scripted build order keeps existing staff assignments fixed so all three curves can be compared under the same policy.

## Turns and colony projects

Choose **One sol** or **One week** beside End Turn. A week runs seven daily updates in sequence. Time advances when you end a turn.

In Research Directorate, choose a research goal to direct newly produced points into it. New Science without an active goal is lost. Surplus from active research stays in an internal reserve and can contribute to later goals. A weekly turn stops early when a breakthrough is announced. Project progress and paid materials are retained when you switch goals. Coin commissions still take time and progress while selected. Epoch commissioning is paid in two instalments with a waiting period before the final payment.

Orbital unlocks Specialist Academies and seven-sol salvage contracts. Training takes a colonist off duty and grants a permanent aptitude point. Salvage stakes are spent at departure, and the outcome is fixed then. Established building designs become cheaper in later epochs. Advanced alternatives require more materials and operating supplies. After ratifying the Concord, the relief network can consume supplies each sol to build a delivery record across the three galaxies.

Construction takes at least one sol. The build menu shows the duration, and new facilities start operating after completion. An upgrade keeps the room operating at its current level until the work ends. Epoch commissioning also requires research points. When commissioning is underway, Science goes toward it whenever no technology goal is selected.
