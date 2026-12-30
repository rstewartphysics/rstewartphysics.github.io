/* sbd-project-checks.js: "Check my board" for a project (SPEC-ELEC-APPS 4, 4.3).

   Loaded after sbd-engine.js and sbd-project.js.  It adds one function and
   changes nothing the one-board apps use:

     SBD.project.check(model) -> { summary, messages: [{ code, level, label, text, tab,
                                                          board, part }] }

   `model` is what SBD.project.build() returns (a project file is built first).
   `tab` is the name of the board the message belongs to; `board` its number;
   `part` the item to light, `link` / `wire` / `cut` the wire or hole to light when it is not a part;
   `key` names the fault without its wording, so the page can tell a fault that moved from one that
   is fixed.  `notes` (same shape, level 4) are tips, never counted as problems.
   Messages come level 1 first, then in board and part order, then dead-end legs, wires to nowhere
   and lead colours.

   A cut missing under a chip joins nets that have nothing to do with each other, so the other checks
   run on a copy of the board with those cuts made (C12 says they are missing).  The same is done for
   one stray cut that breaks a supply track (C33).  Without this a single slip is blamed on good parts.

   Every word a pupil reads is in WORDS, and nowhere else. */

(function (root) {
  "use strict";
  var SBD = root.SBD, P = SBD.project;

  var LEVEL = { C1: 1, C2: 1, C3: 1, C4: 1, C5: 1, C6: 1, C7: 1, C16: 1,
                C8: 2, C9: 2, C10: 2, C11: 2, C15: 2, C22: 2, C20: 3, C21: 2,
                C12: 2, C13: 1, C14: 2, C17: 2, C18: 3, C23: 2, C24: 1, C25: 1, C26: 2, C27: 2, C28: 3, C29: 1, C30: 3, C31: 1, C32: 1, C33: 2, C34: 1, C35: 2, C36: 3, C38: 2, C39: 2, C40: 2, C41: 1, C42: 3, C43: 2, C44: 2, C45: 2, C46: 1, C47: 2, N: 4 };
  var LEVEL_BREAD = { C37: 2 };      // the check only a breadboard has

  /* ---------------------------------------------------------------- words
     One table.  {V} is the supply as the pupil typed it ("+5 V").  Where the
     three stage 4 projects worded one check differently the fullest wording
     is here; stage4/STATUS-checks.md lists each clash under "For merge". */
  var STRIP = {
    summary: { none: "Checks: no problems found", one: "Checks: 1 problem found", many: "Checks: {n} problems found" },

    C1: { link:  "{V} and 0 V are joined by the link {link} (board {b}). This is a short circuit. Check where both ends of that link should go.",
          wire:  "{V} and 0 V are joined through wire {n}. It goes from {from} on board {fb} to {to} on board {tb}. This is a short circuit. Check where wire {n} ends.",
          sw:    "{V} and 0 V are joined when {id} is on. This is a short circuit. A switch must not go straight across the supply.",
          many:  "{V} and 0 V are joined. This is a short circuit. It is caused by one of these: {list}. Take out the one that should not be there.",
          plain: "{V} and 0 V are joined. This is a short circuit. Find the link or leg that joins them." },

    C12: { all:  "{id} has no cuts under it. Each pin is joined to the pin opposite it. Cut tracks {first} to {last} between the two rows of pins.",
           some: "{id} needs cuts on tracks {tracks}. The pins opposite each other on these tracks are joined. Cut each track between the two rows of pins.",
           one:  "{id} needs a cut on track {track}. Pins {a} and {b} are joined by the track. Cut it between the two rows of pins.",
           short: " This joins {V} to 0 V: a short circuit." },
    C13: { all: "{id} lies along the tracks, so the pins on each side are all joined together. Turn it so that it sits across the tracks." },

    C14: { track: "Both legs of {id} are on track {t} (board {b}), so the current goes past it. Turn {id}, or move one leg to another track.",
           net:   "Both legs of {id} are on the same connection, so the current goes past it. Check the links beside it.",
           legs:  "{id}'s {l1} and {l2} are both on track {t} (board {b}), so they are joined. Turn {id}, or cut the track between them.",
           all:   "All the legs of {id} are on track {t} (board {b}), so they are joined. Turn {id}.",
           sw:    "Both sides of {id} are on the same connection, so the switch does nothing." },

    C18: { diagonal: "The link {link} (board {b}) runs at an angle. A link wire must run straight: along a track, or straight across the tracks.",
           body:     "The link {link} (board {b}) runs under {id}. You could not solder it there. Take it round the part.",
           over:     "The links {link} and {other} (board {b}) lie on top of each other. Move one of them." },
    /* the same rules, said when the link is drawn */
    link: { diagonal: "A link wire must run straight. {a} to {b} is at an angle. Pick a hole on the same track, or in the same column.",
            body:     "That link would run under {id}. You could not solder it there. Take it round the part.",
            place:    "{id} does not fit there. It would sit on the link {link}.",
            over:     "That link would lie on top of the link {other}. Move it along." },

    C23: { led: "{id} is the wrong way round. Its cathode (\u2212) faces {V} and its anode (+) faces 0 V. Turn it round.",
           out: "{id} cannot light. Its anode (+) faces 0 V and its cathode (\u2212) is joined to {ic} pin {pin}. Either turn it round, or take it from {V} to pin {pin}. Check your circuit diagram.",
           low: "{id} cannot light. Its anode (+) is on 0 V. The anode goes to the {V} side.",
           high: "{id} cannot light. Its cathode (\u2212) is on {V}. The cathode goes to the 0 V side.",
           either: "{id} cannot light. Its cathode (\u2212) is on {V}. Either take the cathode to 0 V, or turn {id} the other way. Check your circuit diagram.",
           eitherLow: "{id} cannot light. Its anode (+) is on 0 V. Either take the anode to {V}, or turn {id} the other way. Check your circuit diagram.",
           faces: "{id} cannot light. Its cathode (\u2212) faces {V}. The cathode goes to the 0 V side.",
           common: "{id} cannot light. Its common leg (pin {pin}) is a {sign} leg, but it is on {rail}. It goes to {to}.",
           diode: "{id} is the wrong way round, so no current can get to {list}. Turn {id} round: the band goes to the 0 V side.",
           diodeLegs: "{id} stops the current getting to {list}. Check which way round {id} goes and where its legs go.",
           buzzer: "{id} is the wrong way round. Its + leg faces 0 V. Turn it round.",
           buzzerLegs: "{id} cannot sound. Its + leg faces 0 V. The + leg goes to the {V} side. Check where both its legs go.",
           npn: "{id} is the wrong way round. Its {leg} is on {rail}. Turn it round: the collector goes to the load and the emitter goes to 0 V.",
           npnLeg: "{id}'s {leg} is on {rail}. The collector goes to the load and the emitter goes to 0 V. Check your circuit diagram.",
           highLeg: "{id}'s {leg} is on {rail}. Check your circuit diagram.",
           mosfetLeg: "{id}'s {leg} is on {rail}. The drain goes to the load and the source goes to 0 V. Check your circuit diagram.",
           mosfetGate: "{id} is the wrong way round. Its gate is on 0 V. Turn it round: the gate goes to the signal and the source goes to 0 V.",
           mosfet: "{id} is the wrong way round. Its {leg} is on {rail}. Turn it round: the drain goes to the load and the source goes to 0 V." },

    C24: { rail: "{id} pin {pin} is an output, but it is joined straight to {rail}. This can damage the chip.",
           outs: "{a} and {b} are both outputs, and they are joined together. When one is on and the other is off, this can damage the chips.",
           discharge: "{id} pin 7 (discharge) is joined straight to {V}. This can damage the chip. There must be a resistor between them.",
           zero: "{id} pin 7 (discharge) is joined straight to {V}, because {r} is 0 \u03a9. This can damage the chip. {r} needs a bigger value.",
           pot: "{r} can be turned down to 0 \u03a9, and then it joins {id} pin 7 (discharge) straight to {V}. This can damage the chip. Put a fixed resistor in series too.",
           link: " Check where the link {link} should go.", wire: " Check wire {n}." },

    C25: { closed: "{ids} {is} closed until you press {it}, so {it} {joins} {V} straight to 0 V. This is a short circuit. A resistor or a load is missing, or a wire is in the wrong place.",
           button: "Pressing {ids} joins {V} straight to 0 V. This is a short circuit. A resistor or a load is missing, or a wire is in the wrong place.",
           sw:     "Changing {ids} over joins {V} straight to 0 V. This is a short circuit. A resistor or a load is missing, or a wire is in the wrong place." },

    C26: { none:  "There is no supply. Add a battery or a bench supply.",
           half:  "There is no {rail} supply lead. Add one, or add a battery or a bench supply.",
           board: "There is no supply on this board. Join {V} and 0 V to it from board {sb}." },

    C27: { all: "{id} is turned the wrong way for its holes, so some of its legs are joined together. Turn it back." },
    C28: { all: "The planner does not know the chip \"{value}\", so it cannot check {id}." },
    C29: { leads:  "The supply leads look swapped, so {ids} {seem} to be the wrong way round. Swap the two supply leads first.",
           or:     " Or the supply leads are swapped. Check them first.",
           board:  "Check the supply leads: + and 0 V look swapped on this board. {ids} would then be the wrong way round.",
           chip:   " Or the supply leads to this board are swapped. Check them first.",
           rails:  "The supply leads look swapped. {id}'s + lead is in a \u2212 rail and its \u2212 lead is in a + rail. Swap the two leads.",
           rail:   "{id}'s {lead} lead is in a {pol} rail. Move it to a {right} rail." },
    C30: { all: "The link {link} (board {b}) has both ends on the same track, so it does nothing. Move one end, or take it out." },
    C33: { all: "The cut at {cut} (board {b}) breaks the {rail} track. The legs past the cut have lost {rail}. Mend the cut, or join the two parts of the track with a link." },

    N: { links:   "The links {list} (board {b}) join the same two tracks. One of them is enough.",
         parts:   "{list} are in parallel: both ends of each are on the same two connections. Check that this is what you want.",
         colours: "{colour} links are used for {n} different signals (board {b}): {list}. A colour for each signal makes the board easier to follow.",
         tps:     "{list} are on the same connection, so they always read the same. One test point is enough." },

    // a turned 74-series chip puts pin 14 and pin 7 on the wrong rails; a turned 555 does not (pins 4 and 5 land there)
    C2: { logic: "{id} is the wrong way round. Pin {vcc} is on 0 V and pin {gnd} is on {V}. Turn it round: the notch goes the other way.",
          power: "{id}'s supply is the wrong way round. Pin {vcc} is on 0 V and pin {gnd} is on {V}. This can damage the chip. Pin {vcc} goes to {V} and pin {gnd} goes to 0 V.",
          other: "{id} is the wrong way round. Turn it round so the notch is at the other end. Pin {vcc} goes to {V} and pin {gnd} goes to 0 V." },

    C3: { reverse: "{id}'s stripe (\u2212 leg) can be at a higher voltage than its + leg. This can damage {id}. The stripe goes to the 0 V side. Check where both its legs go.",
          check: "{id}'s + leg is on 0 V. The + leg goes to the {V} side. Check where both its legs go.",
          plus:  "{id} is the wrong way round. Its + leg is on 0 V. Turn it round: the stripe (\u2212 leg) goes to 0 V.",
          between: "{id}'s stripe (\u2212 leg) is on the {V} side. It goes to the 0 V side. Turn it, or check where its legs go.",
          minus: "{id}'s stripe (\u2212 leg) is on {V}. This can damage {id}. The stripe goes to the 0 V side." },

    C31: { all: "{id} has no load. When {id} switches on, it joins {V} straight to 0 V. There must be a load between {V} and the {leg} of {id}." },
    C32: { now: "{id} goes straight across {load}, and it joins {V} straight to 0 V when {load} is on. This is a short circuit. Take {id} out.",
           bothCoil: "Current can go through {load} both ways, so {id} must not go straight across it. When it goes one way, {id} joins {V} straight to 0 V. This is a short circuit. Take {id} out.",
           both: "{load} can run both ways, so {id} must not go straight across it. When {load} runs one way, {id} joins {V} straight to 0 V. This is a short circuit. Take {id} out.",
           diode: "{id} joins {V} straight to 0 V. This is a short circuit. Check which way round {id} goes and where its legs go.",
           preset: "{id} can be turned down to 0 \u03a9, and then it joins {V} straight to 0 V. Check where its legs go. If they are right, it needs a fixed resistor in series.",
           presetOn: "{id} can be turned down to 0 \u03a9, and then {q} joins {V} straight to 0 V when it switches on. Check where the legs of {id} go. If they are right, it needs a fixed resistor in series.",
           speaker: "{id} is straight across the supply. Too much current will flow. Check your circuit diagram for what goes in series with it." },
    C34: { all: "{id} is too small for {led}. The current would be about {mA} mA, and {led} could burn out. Use {min} \u03a9 or more.",
           base: "{id} is too small. Too much current can flow into {q}'s base. Check its value. About 1 k\u03a9 is usual.",
           opamp: "{id} is very small for a base resistor. {ic} cannot give the current it asks for. Check its value. About 1 k\u03a9 is usual." },
    C35: { all: "{id} is joined straight to pin {pin} of {ic}. {ic} cannot supply enough current for it. It needs a transistor to switch it on." },
    C36: { all: "{led} will be very dim. Check that it is joined to the right resistor. Its current goes through {id}, which is {value}. About {use} \u03a9 is usual." },

    C4: { preset: "{id} has no fixed resistor in series. {vr} can be turned down to 0 \u03a9, and then {id} will burn out. Put a resistor in series too.",
          led:    "{id} has no resistor in series. Too much current will flow and it will burn out.",
          colour: "{id}'s {colour} leg has no resistor in series. Too much current will flow and the {colour} part will burn out." },

    C46: { coil: "{id} is a {rated} V relay, but its coil gets about {v} V. The coil can overheat and burn out. Use a relay that matches your supply.",
           lamp: "{id} is a {rated} V lamp, but it gets about {v} V. It can burn out. Use a lamp that matches your supply." },

    // which way it can run is not proved by the board as it stands, and nobody but the pupil can say what was meant: no advice on which way round
    C47: { none:       "Check which way {id} can run. If it runs both ways, never put one diode straight across it. If it only runs one way, it needs a diode across it: ask your teacher to check it.",
           fitted:     "Check which way {id} can run. If it runs both ways, {d} must not go straight across it. If it only runs one way, ask your teacher to check {d}.",
           four:       "Check which way {id} can run. It has the four diodes for running both ways, but now it can only run one way.",
           coil:       "Check which way current can go through {id}. If it can go both ways, never put one diode straight across it. If it only goes one way, it needs a diode across it: ask your teacher to check it.",
           coilFitted: "Check which way current can go through {id}. If it can go both ways, {d} must not go straight across it. If it only goes one way, ask your teacher to check {d}." },

    C5: { relay: "{id} has no diode across its coil. When the relay switches off, the coil can damage the transistor. Fit a diode across the coil, with the band to {lead}.",
          load:  "{id} has no diode across it. When {id} switches off, it can damage the transistor. Fit a diode across {id}, with the band to {lead}.",
          none:  "{id} has no diode across it. When {id} switches off, it can damage other parts. {d} is on the board, but it is not across {id}. Check where the legs of {d} and {id} go.",
          half:  "{d} is not across {id}. One leg of {d} is joined to {id}, but the other is not. Check where the legs of {d} and {id} go.",
          idle:  "{id} never passes any current, and there is no load beside it. Check your circuit diagram for a part across {id}.",
          free:  "{id} has no diode across it. When {id} switches off, it can damage other parts. Fit a diode across {id}, with the band to {lead}." },

    C6: { both: "{load} cannot run. {load} and {id} are both on 0 V. The other end of {load}, and the band of {id}, go to the {V} side.",
          all: "{id} is across the {load} the wrong way round. {when} shorts the supply. Turn {id} round: the band goes to {lead}.",
          npn: "When the transistor turns on, it", sw: "When the switch is on, it", relay: "When the relay switches on, it", on: "It" },

    C7: { base: "{id}'s base has no resistor. Too much current can flow into the base. It needs a resistor in series with it.",
          past: "{id}'s base has a resistor, {r}, but {x} is joined straight to the base too. The current goes past {r}, and too much can flow into the base. Check where {x} goes.",
          relay: "{id}'s base is joined straight to {x}'s contact, with no resistor between them. Too much current can flow into the base. Check where the base of {id} and {x} go.",
          preset: "{id}'s base has no fixed resistor. {vr} can be turned down to 0 \u03a9, and then too much current flows into the base. Put a resistor in series too.",
          gate: "{id}'s gate has no resistor. It is good practice to put one between the gate and the signal that drives it. It stops a rush of current each time the MOSFET switches." },

    C8: { vcc:  "{id} has no power. Pin {pin} (+V) is not joined to {V}.",
          gnd:  "{id} has no power. Pin {pin} (0 V) is not joined to 0 V.",
          wire: " Check the wire that brings {rail} from board {b}." },

    C9: { track: "{leg} is on track {t} (board {b}), but nothing else is joined to it. A part or a link is missing there, or a cut is in the wrong place.",
          spare: "{leg} is joined to nothing. That is fine if {id} is used as a variable resistor. It is good practice to join it to pin 2 (the wiper).",
          lead:  "{leg} is joined to nothing.",
          side:  "{legs} are joined to nothing else, so {id} does nothing when it is pressed.",
          clip:  "{legs} are joined to nothing else.",
          common: "{id}'s pins 5 and 6 are joined to nothing, so {id}'s contacts do nothing. Check where they go.",
          contacts: "{id}'s pins 1 and 10 are joined to nothing, so {id}'s contacts do nothing. Check where they go." },

    C10: { loose:    "{id} pin {pin} is a gate input joined to nothing. It can switch on its own. A part or a link is missing.",
           opamp:    "{id} pin {pin} is an input joined to nothing. The op-amp needs a voltage on both inputs. A part or a link is missing.",
           timer:    "{id} pin {pin} ({name}) is an input joined to nothing. The timer will not run without it. A part or a link is missing.",
           pullup:   "{id} pin {pin} ({name}) has nothing to hold it at a voltage when {sw} is up. Join a pull-up resistor from this track to {V}.",
           enable:   "{id} pin {pin} ({name}) has nothing to hold it at a voltage when {sw} is off. Join a pull-down resistor from this track to 0 V.",
           side:     "{leg} is joined to nothing, so nothing holds {id} pin {pin} at a voltage when {sw} is changed over. Join that leg to {to}, or use a pull-{way} resistor.",
           hold:     "{id} pin {pin} ({name}) has no resistor to bring it to a voltage. The timer will not run. A part or a link is missing.",
           pullupNC: "{id} pin {pin} ({name}) has nothing to hold it at a voltage while {sw} is pressed. Join a pull-up resistor from this track to {V}.",
           reset:    "{id} pin 4 (reset) is joined to nothing, so the timer can reset by accident. It goes to {V}, or to your reset switch.",
           toggle:   "{id} pin {pin} is joined to a switch ({sw}), but nothing pulls it {way}. When the switch is off, the input can switch on its own. Join a pull-{way} resistor from this track to {to}.",
           button:   "{id} pin {pin} is joined to a push button ({sw}), but nothing pulls it {way}. When the button is up, the input can switch on its own. Join a pull-{way} resistor from this track to {to}.",
           buttonNC: "{id} pin {pin} is joined to a push-to-break switch ({sw}), but nothing pulls it {way}. While {sw} is pressed, the input can switch on its own. Join a pull-{way} resistor from this track to {to}.",
           far:      "{r} is on {id} pin {pin}, but its other end is not joined to {V} or to 0 V. The input can switch on its own. A part or a link is missing there.",
           gate:       "{id}'s gate is joined to a push button ({sw}), but nothing pulls it {way}. When the button is up, the MOSFET can {act}. Join a pull-{way} resistor from this track to {to}.",
           gateNC:     "{id}'s gate is joined to a push-to-break switch ({sw}), but nothing pulls it {way}. While {sw} is pressed, the MOSFET can {act}. Join a pull-{way} resistor from this track to {to}.",
           gateToggle: "{id}'s gate is joined to a switch ({sw}), but nothing pulls it {way}. When the switch is off, the MOSFET can {act}. Join a pull-{way} resistor from this track to {to}.",
           held: "Nothing holds {id} pin {pin} at a voltage when {sw} is off. The input can switch on its own. A part or a link is missing, or one is in the wrong place.",
           pad: "Nothing holds {id} pin {pin} at a voltage when the wire {pad} is not joined. The input can switch on its own. It needs a pull-down resistor to 0 V, or a pull-up resistor to {V}." },

    C11: { all: "{id} pin {pin} is an output, but it is not joined to anything. Its signal goes nowhere." },

    C15: { all: "Wire {n} goes to {pad} (board {b}), but nothing else is joined to {pad}. The signal stops there." },

    C16: { all: "{id} is a 74-series chip on {volts} V. These chips need 5 V.",
           timer: "{id} is a 555 timer on {volts} V. It takes 16 V at most." },

    C20: { redOff:    "The red {what} is not on {V}. Red is only for {V}.",
           blackOff:  "The black {what} is not on 0 V. Black is only for 0 V.",
           needRed:   "The {colour} {what} is on {V}, so it has to be red.",
           needBlack: "The {colour} {what} is on 0 V, so it has to be black.",
           note:      " A part's own leads into a terminal strip can keep their colours.",
           pad: "lead on pad {id} (board {b})", lead: "lead of {id} in {hole} (board {b})",
           link: "link {link} (board {b})", wire: "wire {n}" },

    C21: { many:   "{id} has spare gates with loose inputs (pins {pins}). Join each of these pins to 0 V.",
           one:    "{id} has a spare gate with loose inputs (pins {pins}). Join each of these pins to 0 V.",
           single: "{id} has a spare gate with a loose input (pin {pins}). Join this pin to 0 V." },

    C22: { all: "{id} is an IRF520. It needs about 10 V on its gate, but this circuit has {volts} V. Use a logic-level MOSFET." },

    C38: { all: "{legs} {are} on track {t} (board {b}), but nothing joins {them} to {rail}. No current can flow. A part or a link is missing, or one is in the wrong place.",
           net: "{legs} are joined together, but nothing joins them to {rail}. No current can flow. A part or a link is missing, or one is in the wrong place.",
           off: "Nothing joins {legs} to {rail}. No current can flow. A part or a link is missing, or one is in the wrong place." },

    C39: { reset: "{id} pin 4 (reset) is on 0 V, so the timer is held off. It goes to {V}, or to your reset switch.",
           apart: "{id} pin {pin} ({name}) is not joined to the timing capacitor and its resistor, so the timer will not run. Check where it goes.",
           low:   "{id} pin 2 (trigger) is on 0 V, so the timer is triggered all the time. Check where it goes.",
           rest:  "{r} holds {id} pin 2 (trigger) at 0 V, so the timer is triggered all the time. {r} goes to {V}.",
           high:  "{id} pin 2 (trigger) is on {V}, so the timer never starts. Check where it goes.",
           over:  "{id} pin 6 (threshold) is on {V}, so the timer cannot run. It goes to the timing capacitor.",
           never: "{id} pin 6 (threshold) is on 0 V, so the timer never stops. It goes to the timing capacitor.",
           cap:   "{id} has no timing capacitor on pin 6. The timer will not run without one. A part or a link is missing, or one is in the wrong place.",
           feed:  "Nothing joins {id} pin 7 (discharge) to {V}, so the timing capacitor cannot charge. A part or a link is missing, or one is in the wrong place.",
           empty: "{id} pin 7 (discharge) is joined to nothing, so the timing capacitor cannot empty. The timer will not run. A part or a link is missing, or one is in the wrong place." },

    // a transistor or an input that only one rail can reach, so it never changes
    C44: { start: "Only {r}'s own contact joins {id}'s base to {V}, so nothing can switch {id} on first. A part or a link is missing, or one is in the wrong place.",
           base: "Nothing joins {id}'s base to {V}, so {id} never switches on. A part or a link is missing, or one is in the wrong place.",
           lit:  "Nothing can switch {id} off: its base always gets current from {V}. Check your circuit diagram for a part from here to 0 V.",
           dark: "Nothing joins {id}'s base to 0 V. {id} can be slow to switch off, or stay on. Check your circuit diagram for a part from here to 0 V.",
           tie:  "{id} pin {pin} only goes to {rail}, through {r}, so it never changes. That is fine if you do not need this input.",
           off:  "Nothing joins {id}'s gate to {V}, so {id} never switches on. A part or a link is missing, or one is in the wrong place.",
           on:   "Nothing joins {id}'s gate to 0 V, so {id} never switches off. A part or a link is missing, or one is in the wrong place.",
           pin:  "Nothing joins {id} pin {pin} to {rail}, so this input never changes. A part or a link is missing, or one is in the wrong place.",
           none: "Nothing joins {id} pin {pin} to {V} or to 0 V. The input can switch on its own. A part or a link is missing, or one is in the wrong place.",
           legs: " Or the {a} and {b} are swapped. Check the legs of {id}.",
           tied: "{id}'s {leg} is joined straight to {rail}, so {id} never switches {way}. Check where it should go.",
           out:  "{id} pin {pin} is joined straight to {rail}, so pin {o} never changes. Check where pin {pin} should go." },

    // legs that must not be on the same connection, or a part that a switch or a link takes the current past
    C45: { legs: "{id}'s {a} and {b} are joined together, so {id} cannot switch as it should. They go to different places. Check the legs of {id}.",
           opamp: "{id} pins 2 and 3 are joined together, so the op-amp cannot compare them. They go to different places.",
           back: "{id} pin 6 (output) is joined to pin {pin}, so it changes the voltage that pin {pin} is there to measure. Check where pin {pin} goes.",
           press: "When {sw} is {on}, it joins {id} pin {pin} ({what}) straight to {rail}. This can damage the chip. Check where {sw} and pin {pin} go.",
           past: "{sw} joins {V} straight to {id}'s {leg}, past the load. Check where {sw} and {id}'s {leg} go.",
           bare: "{sw} joins {V} straight to {id}'s {leg}, with no load between them. Check where {sw} and {id}'s {leg} go.",
           cross: "{id} is straight across the supply. It would take about {W} W, and most resistors are made for 0.25 W. Check where its legs go.",
           join: "{ic} pin {pin} (an output) is joined straight to {id}'s {leg}. When {id} switches on, it joins this pin to 0 V. This can damage the chip. Check where each one goes.",
           sink: "{ic} pin 7 (discharge) is joined straight to {id}'s {leg}, so {ic} can take the current for the load. They go to different places. Check where each one goes.",
           skip: "{ic} pin {pin} is joined straight to {id}'s {leg}. It goes to the {gate} of {id}, through a resistor." },

    C40: { one:  "{ids} will not light well. It needs about {need} V, but the supply is {volts} V.",
           diode: "{ids} will not light well. With the diode in series it needs about {need} V, but the supply is {volts} V.",
           many: "{ids} are in series and will not light well. Together they need about {need} V, but the supply is {volts} V. Put fewer in series." },

    C41: { hot:  "{id} is straight across the supply. It would take about {W} W and get too hot. Check where its legs go, and its value.",
           timer: "{id} is too small. Each time {ic} pin 7 goes to 0 V, {id} is straight across the supply. It would take about {W} W and get too hot. Check its value.",
           part: "Too much current can flow through {id}. This can damage it. Check what its legs are joined to, and the values of the parts beside it.",
           pin: "Too much current can flow at {id} pin {pin}. This can damage the chip. Check what pin {pin} is joined to.",
           zero: "{id} is 0 \u03a9, so it joins {V} straight to 0 V. This is a short circuit. Check its value." },

    C42: { none: "{id} has no value, so the current through it was not checked. Type its value.",
           bad:  "The planner cannot read {id}'s value, \"{value}\", so the current through it was not checked. Type it like this: 330 \u03a9 or 4.7 k\u03a9." },

    C43: { button: "{r} and {sw} both go to {rail}, so pressing {sw} changes nothing. One of them goes to {other}. Check your circuit diagram.",
           sw:     "{r} and {sw} both go to {rail}, so changing {sw} over changes nothing. One of them goes to {other}. Check your circuit diagram.",
           timer:  "{r} and {sw} both go to {rail}, so {sw} changes nothing. To trigger the timer, {r} goes to {V} and {sw} goes to 0 V." },

    legs: { top: "top leg", bottom: "bottom leg", left: "left leg", right: "right leg", middle: "middle leg",
            plus: "+ leg", minus: "\u2212 leg", anode: "anode (+)", cathode: "cathode (\u2212)", band: "cathode (band)",
            diodeAnode: "anode", b: "base", c: "collector", e: "emitter", g: "gate", d: "drain", s: "source",
            wiper: "pin 2 (wiper)", pin: "pin {pin}", clip: "clip {pin}", way: "way {pin}",
            plusLead: "+ lead", minusLead: "\u2212 lead", colourLead: "{colour} lead", lead: "lead {pin}" },
    loads: { relay: "coil", motor: "motor", solenoid: "solenoid", buzzer: "buzzer" },
    names: { on: " on track {t}", link: "link {link} (board {b})", wire: "wire {n}", at: "{a}-{b}" }
  };

  /* The same table for a breadboard: only what is said differently.  C12 (cuts) and C13 (along the tracks) are one
     fault here, C13.  C33 (a stray cut) cannot happen.  C37 is a breadboard's own: a stripboard has no rails. */
  var BREAD = {
    C1:  { link:  "{V} and 0 V are joined by the jumper wire {link} (board {b}). This is a short circuit. Check where both ends of that wire should go.",
           plain: "{V} and 0 V are joined. This is a short circuit. Find the jumper wire or leg that joins them." },
    C13: { all: "{id} is not across the centre channel, so some of its pins are joined together. Move it so that one row of pins is in row e and the other row is in row f." },
    C14: { track: "Both legs of {id} are in {t} (board {b}), so the current goes past it. Turn {id}, or move one leg to another column.",
           net:   "Both legs of {id} are on the same connection, so the current goes past it. Check the jumper wires beside it.",
           legs:  "{id}'s {l1} and {l2} are both in {t} (board {b}), so they are joined. Turn {id}, or move it so that each leg is in its own column.",
           all:   "All the legs of {id} are in {t} (board {b}), so they are joined. Turn {id}." },
    C18: { diagonal: "The jumper wire {link} (board {b}) runs at an angle. A jumper wire must run straight: along a row, or up and down a column.",
           body:     "The jumper wire {link} (board {b}) runs over {id}. Take it round the part.",
           over:     "The jumper wires {link} and {other} (board {b}) lie on top of each other. Move one of them." },
    link: { diagonal: "A jumper wire must run straight. {a} to {b} is at an angle. Pick a hole in the same row, or in the same column.",
            body:     "That jumper wire would run over {id}. Take it round the part.",
            place:    "{id} does not fit there. It would sit on the jumper wire {link}.",
            over:     "That jumper wire would lie on top of the jumper wire {other}. Move it along." },
    C24: { link: " Check where the jumper wire {link} should go." },
    C27: { all: "{id} is turned the wrong way, so its two sides are joined together all the time. Turn it back." },
    C30: { all: "The jumper wire {link} (board {b}) has both ends in {t}. These holes are joined already, so it does nothing. Move one end, or take it out." },
    C37: { one:  "The {rail} (board {b}) has a leg in it, but nothing joins the rail to the supply.",
           many: "The {rail} (board {b}) has {n} legs in it, but nothing joins the rail to the supply.",
           none: "The {rail} (board {b}) has a jumper wire in it, but nothing joins the rail to the supply.",
           here: " Join it to {V} with a jumper wire.", far: " Join it to {V} from board {sb}." },
    N: { links:   "The jumper wires {list} (board {b}) make the same connection. One of them is enough.",
         colours: "{colour} jumper wires are used for {n} different signals (board {b}): {list}. A colour for each signal makes the board easier to follow." },
    C9: { track: "{leg} is in {t} (board {b}), but nothing else is joined to it. A part or a jumper wire is missing there." },
    C10: { enable:   "{id} pin {pin} ({name}) has nothing to hold it at a voltage when {sw} is off. Join a pull-down resistor from this column to 0 V.",
           pullup:   "{id} pin {pin} ({name}) has nothing to hold it at a voltage when {sw} is up. Join a pull-up resistor from this column to {V}.",
           toggle:   "{id} pin {pin} is joined to a switch ({sw}), but nothing pulls it {way}. When the switch is off, the input can switch on its own. Join a pull-{way} resistor from this column to {to}.",
           button:   "{id} pin {pin} is joined to a push button ({sw}), but nothing pulls it {way}. When the button is up, the input can switch on its own. Join a pull-{way} resistor from this column to {to}.",
           pullupNC: "{id} pin {pin} ({name}) has nothing to hold it at a voltage while {sw} is pressed. Join a pull-up resistor from this column to {V}.",
           buttonNC: "{id} pin {pin} is joined to a push-to-break switch ({sw}), but nothing pulls it {way}. While {sw} is pressed, the input can switch on its own. Join a pull-{way} resistor from this column to {to}.",
           gate:       "{id}'s gate is joined to a push button ({sw}), but nothing pulls it {way}. When the button is up, the MOSFET can {act}. Join a pull-{way} resistor from this column to {to}.",
           gateNC:     "{id}'s gate is joined to a push-to-break switch ({sw}), but nothing pulls it {way}. While {sw} is pressed, the MOSFET can {act}. Join a pull-{way} resistor from this column to {to}.",
           gateToggle: "{id}'s gate is joined to a switch ({sw}), but nothing pulls it {way}. When the switch is off, the MOSFET can {act}. Join a pull-{way} resistor from this column to {to}.",
           held: "Nothing holds {id} pin {pin} at a voltage when {sw} is off. The input can switch on its own. A part or a jumper wire is missing, or one is in the wrong place." },
    C38: { all: "{legs} {are} in {t} (board {b}), but nothing joins {them} to {rail}. No current can flow. A part or a jumper wire is missing, or one is in the wrong place.",
           net: "{legs} are joined together, but nothing joins them to {rail}. No current can flow. A part or a jumper wire is missing, or one is in the wrong place.",
           off: "Nothing joins {legs} to {rail}. No current can flow. A part or a jumper wire is missing, or one is in the wrong place." },
    C20: { link: "jumper wire {link} (board {b})" },
    names: { on: " in {t}", link: "jumper wire {link} (board {b})", at: "{a} to {b}" }
  };
  Object.keys(STRIP).forEach(function (k) {
    var o = {}; [STRIP[k], BREAD[k] || {}].forEach(function (t) { Object.keys(t).forEach(function (w) { o[w] = t[w].replace(/A part or a link is missing/, "A part or a jumper wire is missing"); }); }); BREAD[k] = o;
  });

  /* Which table is in use.  Everything below runs to the end for one project before another starts, so the way in
     (check, linkFaults, linkProblem, legWords) sets it once from the project's board type. */
  var WORDS = STRIP, bread = null;
  function use(model) { bread = model.proj.boardType === "breadboard" ? model.boards[0].board : null; WORDS = bread ? BREAD : STRIP; return model; }
  function hole(ref) { return bread ? P.holeWords(bread, ref) : ref; }
  function linkName(l) { return fill(WORDS.names.at, { a: hole(l.a), b: hole(l.b) }); }

  /* C34: the most current a base may be given, in amps.
     BASE_MAX   a BC547 is rated at 100 mA through its collector and 200 mA for a short pulse into its base (its data sheet), and the
                current out of its emitter is both together.  Half the 100 mA is taken as the limit.  At 5 V to 12 V that is also about
                where a 0.25 W base resistor reaches its rating (5 V: 86 ohms, 0.22 W).  Bigger transistors stand more, but no class
                circuit needs it: 330 ohms to 10 kilohms gives 0.5 mA to 34 mA at 12 V or less.
     GATE_MAX   a 74HC output is rated at 25 mA at most (its data sheet, absolute maximum).
     OPAMP_MAX  a 741 limits itself to about 25 mA and is safe shorted (its data sheet), so this is only a thing to put right. */
  var BASE_MAX = 0.05, GATE_MAX = 0.025, OPAMP_MAX = 0.025;

  function fill(text, v) {
    return text.replace(/\{(\w+)\}/g, function (_, k) { return v[k] === undefined ? "{" + k + "}" : String(v[k]); });
  }

  /* --------------------------------------------------------------- chips */
  var SUPPLY_PINS = { "555": { vcc: "8", gnd: "1" }, "741": { vcc: "7", gnd: "4" } };
  function chipInfo(part) {
    if (!part || part.kind !== "chip" || !part.chip) return null;
    var gates = SBD.GATES[part.chip] || null;
    if (!gates && !SUPPLY_PINS[part.chip]) return null;
    var n = part.pins.length, sp = SUPPLY_PINS[part.chip] || { vcc: "14", gnd: "7" };
    var outs = gates ? gates.map(function (g) { return g.out; }) : (SBD.DRIVER_PINS[part.chip] || []);
    return { logic: !!gates, gates: gates || [], vcc: sp.vcc, gnd: sp.gnd, outs: outs,
             // the pin that sits in x's hole when the chip is turned round
             turned: function (x) { return String((Number(x) - 1 + n / 2) % n + 1); } };
  }

  /* The project file again, from the normalised copy the model holds: the
     short-circuit search (C1) takes one link or wire out and builds again. */
  function toFile(proj) {
    var s = proj.supply;
    return {
      app: proj.app, v: proj.v, title: proj.title, name: proj.name, boardType: proj.boardType,
      supply: (s.part || s.switch) ? { volts: s.volts, part: s.part, switch: s.switch } : s.volts,
      boards: proj.boards.map(function (b) {
        return { name: b.name, size: { tracks: b.rows, holes: b.cols },
                 parts: b.parts.map(function (p) {
                   return { id: p.id, footprint: p.footprint, at: p.at, rot: p.rot, value: p.value, type: p.type,
                            socket: p.socket, colour: p.colour, stub: p.stub };
                 }),
                 links: b.links.slice(), cuts: b.cuts.slice(), testpoints: b.testpoints.slice(),
                 offBoard: b.offBoard.map(function (o) {
                   return { id: o.id, kind: o.kindName, value: o.value, leads: o.leads.map(function (l) { return Object.assign({}, l); }) };
                 }) };
      }),
      mend: proj.mend, tried: proj.tried, strips: proj.strips.slice(), wires: proj.wires.slice(), netNames: proj.netNames
    };
  }

  /* ------------------------------------------------- cuts missing under a chip (C12) */
  function shorted(m) { return m.supply.pos !== null && m.supply.pos === m.supply.neg; }
  function letter(h) { return bread ? P.netWords(bread, SBD.ref(h)) : SBD.rowLetter(h.r); }
  function listOf(a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
  function uncut(model) {
    var out = [];
    if (bread) {        // right only with a row of pins on each side of the centre channel
      model.proj.boards.forEach(function (b, bi) { b.parts.forEach(function (p) {
        var fp = SBD.FOOTPRINTS[p.footprint]; if (!fp || fp.kind !== "dil") return;
        var rows = SBD.cellsOf(fp, SBD.parseRef(p.at), p.rot || 0, bread).pins.map(function (q) { return q.hole.r; });
        if (rows.indexOf(-1) >= 0) return;                        // it does not fit there at all: C17 says so
        if (!rows.every(function (r) { return r === 6 || r === 7; })) out.push({ id: p.id, board: b.index, along: true, pairs: [], cuts: [] });
      }); });
      return out;
    }
    model.proj.boards.forEach(function (b, bi) {
      var B = model.boards[bi];
      b.parts.forEach(function (p) {
        var fp = SBD.FOOTPRINTS[p.footprint];
        if (!fp || fp.kind !== "dil") return;
        if (p.rot % 180) { out.push({ id: p.id, board: b.index, along: true, pairs: [], cuts: [] }); return; }
        var hole = {}, N = fp.pinCount, e = { id: p.id, board: b.index, n: N / 2, pairs: [], cuts: [] };
        SBD.cellsOf(fp, SBD.parseRef(p.at), p.rot || 0).pins.forEach(function (q) { hole[q.pin] = q.hole; });
        for (var i = 1; i <= N / 2; i++) {
          var a = hole[i], z = hole[N + 1 - i], na = B.top.nodeOf.get(SBD.hid(a)), nz = B.top.nodeOf.get(SBD.hid(z));
          if (na === undefined || na !== nz) continue;
          var lo = Math.min(a.c, z.c), h = { r: a.r, c: lo + 1 };
          if (B.top.linkAt.has(SBD.hid(h))) h = { r: a.r, c: lo + 2 };
          e.pairs.push({ a: Math.min(i, N + 1 - i), b: Math.max(i, N + 1 - i), track: letter(a), r: a.r }); e.cuts.push(SBD.ref(h));
        }
        /* Two inputs left joined under the chip on purpose, so that one link ties both.  Told by what
           is left if the track were cut: a run of chip inputs and supply pins, with nothing of its own to drive it. */
        if (e.pairs.length < e.n) {
          var keep = e.pairs.map(function (q, i) {
            var g = (chipInfo(model.parts[p.id]) || { gates: [] }).gates;
            var input = function (n) { return g.some(function (x) { return x.in.indexOf(String(n)) >= 0; }); };
            if (!input(q.a) || !input(q.b)) return true;
            var after = rebuilt(model, function (f) { f.boards[bi].cuts.push(e.cuts[i]); });
            return ![q.a, q.b].some(function (n) {
              var net = after.netOf(p.id + "." + n), on = net ? net.pins : [];
              return on.length > 1 && on.every(function (x) {
                var c = model.pins[x].comp, ci = chipInfo(model.parts[c]);
                return ci && (ci.outs.indexOf(model.pins[x].pin) < 0 || model.isNeg(c + "." + ci.vcc));   // a turned chip's outputs are elsewhere
              });
            });
          });
          e.cuts = e.cuts.filter(function (c, i) { return keep[i]; }); e.pairs = e.pairs.filter(function (c, i) { return keep[i]; });
        }
        e.pairs.sort(function (x, y) { return x.r - y.r; });
        if (e.pairs.length) out.push(e);
      });
    });
    return out;
  }
  /* C37: the rails of a breadboard with something in them that nothing joins to the supply.  A board that the supply
     does not reach at all is C26's. */
  function dryRails(model) {
    var out = [], sup = model.supply; if (!bread || sup.pos === null || sup.neg === null) return out;
    var home = sup.part && model.parts[sup.part] ? model.parts[sup.part].board : model.pins[sup.plus].board;
    model.boards.forEach(function (B, bi) {
      if (B.index !== home && !Object.keys(model.pins).some(function (id) { return model.pins[id].board === B.index && (model.isPos(id) || model.isNeg(id)); })) return;
      bread.rails.forEach(function (rail) {
        var legs = [], ends = 0, r = rail.r, at = null, c, k, who;
        for (c = 1; c <= B.cols; c++) {
          k = SBD.hid({ r: r, c: c }); if (!at && B.top.nodeOf.has(k)) at = SBD.ref({ r: r, c: c });
          who = B.top.pinAt.get(k) || B.leadAt.get(k); if (who) legs.push(who); if (B.top.linkAt.has(k)) ends++;
        }
        if ((!legs.length && !ends) || model.fedAt(B.index, at)) return;
        var W = WORDS.C37, V = rail.pol === "+" ? sup.label : "0 V";
        out.push({ board: B.index, at: at, plus: rail.pol === "+", r: r, part: legs.length ? model.pins[legs[0]].comp : null,
                   link: legs.length ? null : model.proj.boards[bi].links.filter(function (x) { return SBD.parseRef(x.a).r === r || SBD.parseRef(x.b).r === r; })[0],
                   text: fill(legs.length > 1 ? W.many : legs.length ? W.one : W.none, { rail: rail.where + " " + rail.pol + " rail", b: B.index, n: legs.length }) +
                         fill(B.index === home ? W.here : W.far, { V: V, sb: home }) });
      });
    });
    return out;
  }
  function rebuilt(model, edit) { var f = toFile(model.proj); edit(f); return P.build(f); }

  /* ---------------------------------------------------------------- check */
  /* Supply leads in the wrong rails of a breadboard.  If the rest is wired to the rails' own colours, swapping the leads
     puts it right, and the lead is the fault: say so, and check the rest as if they were swapped.  If the rest is wired
     to suit, the circuit works, so it is only a thing to tidy. */
  function crossed(model) {
    var id = model.supply.part, out = {}; if (!bread || !id) return null;
    model.proj.boards.forEach(function (b) { b.offBoard.forEach(function (o) { if (o.id === id) o.leads.forEach(function (l) {
      var r = l.at && bread.rails.filter(function (x) { return x.r === SBD.parseRef(l.at).r; })[0], pol = l.pin === "+" ? "+" : "-"; if (r) out[pol] = (r.pol === "+") === (pol === "+"); }); }); });
    return out["+"] === false && out["-"] === false ? "both" : out["+"] === false ? "+" : out["-"] === false ? "-" : null;
  }
  function check(model) {
    if (!model || !model.nets) model = P.build(model);
    use(model);
    var x = crossed(model), r = checkOne(model); if (!x) { if (!bread) return leadsFirst(model, r); delete r.faces; return r; }
    var id = model.supply.part, p = model.parts[id], level = 3, W = WORDS.C29, name = function (s) { return s === "+" ? "+" : "\u2212"; }, other = function (s) { return s === "+" ? "-" : "+"; };
    if (x === "both") {
      var put = rebuilt(model, function (f) { f.boards.forEach(function (b) { b.offBoard.forEach(function (o) { if (o.id === id) { var t = o.leads[0].at; o.leads[0].at = o.leads[1].at; o.leads[1].at = t; } }); }); }), r2 = checkOne(put);
      var worse = function (q) { return q.messages.filter(function (y) { return y.level < 3; }).length; }, d = worse(r) - worse(r2);
      // a part turned to suit the swapped leads evens the count, so the legs on the rails are asked too
      var e = r.faces, sure = d > 0 || (e && e.back.length && e.back.length >= e.good.length); if (sure) level = 1;
      if (sure || (!d && r2.messages.length < r.messages.length)) r = r2;
    }
    var m = { code: "C29", level: level, label: P.LEVELS[level], text: fill(x === "both" ? W.rails : W.rail, { id: id, lead: name(x), pol: name(other(x)), right: name(x) }),
              tab: model.boards[p.board - 1].name, board: p.board, part: id, key: ["C29", p.board, id, "rails"].join("|") };
    var at = r.messages.filter(function (q) { return q.level < level; }).length, S = WORDS.summary;
    delete r.faces; r.messages.splice(at, 0, m); r.summary = r.messages.length === 1 ? S.one : fill(S.many, { n: r.messages.length });
    return r;
  }
  /* A stripboard has no marked rails, so swapped supply leads are told by the parts: the legs that go on a rail are all on the
     wrong one, or the red and black links are.  Then the rest is checked as if the leads were swapped, so nothing that is right
     is blamed.  When only one part says so, the message about that part names the leads too. */
  function leadsFirst(model, r) {
    var id = model.supply.part, e = r.faces, S = WORDS.summary; delete r.faces;
    if (!e || !e.back.length || r.shorted || !model.parts[id]) return r;
    /* With no colours to go by, two legs more on the wrong side than on the right one: that is one slip with the leads, or two or more with the parts. */
    var sure = e.wrong > e.right ? e.back.length >= e.good.length : !e.right && !e.wrong && e.weight >= 2;
    if (!sure) {
      if (e.right || (e.good.length && !e.firm)) return r;
      r.messages.forEach(function (m) { if (/^C(2|3|6|8|23)$/.test(m.code) && e.back.indexOf(m.part) >= 0 && !/supply leads/.test(m.text) && !(m.code === "C2" && e.firm.indexOf(m.part) < 0 && model.parts[m.part].rot)) m.text += WORDS.C29.or; });
      return r;
    }
    var put = checkOne(rebuilt(model, function (f) { f.boards.forEach(function (b) { b.offBoard.forEach(function (o) { if (o.id === id && o.leads.length > 1) { var t = o.leads[0].at; o.leads[0].at = o.leads[1].at; o.leads[1].at = t; } }); }); }));
    var worse = function (q) { return q.messages.filter(function (m) { return m.level < 3; }).length; };
    if (put.shorted || (e.wrong <= e.right && worse(put) > worse(r))) return r;
    delete put.faces;
    var p = model.parts[id], ids = e.back;
    put.messages.unshift({ code: "C29", level: 1, label: P.LEVELS[1], text: fill(WORDS.C29.leads, { ids: listOf(ids), seem: ids.length > 1 ? "seem" : "seems" }), tab: model.boards[p.board - 1].name, board: p.board, part: id, key: ["C29", p.board, id, "leads"].join("|") });
    put.summary = put.messages.length === 1 ? S.one : fill(S.many, { n: put.messages.length });
    return put;
  }
  function checkOne(model) {
    var un = uncut(model), work = model, first = [];
    if (un.some(function (u) { return u.cuts.length; }))
      work = rebuilt(model, function (f) { un.forEach(function (u) { f.boards[u.board - 1].cuts = f.boards[u.board - 1].cuts.concat(u.cuts); }); });
    /* An unfed rail is one mistake.  The other checks run on a copy with it fed, so what hangs on it is not blamed too. */
    var dry = shorted(model) ? [] : dryRails(model), fed = null;
    if (dry.length) { fed = rebuilt(model, function (f) { f.mend = dry; }); if (!shorted(fed)) work = fed; }
    var tab = function (b) { return model.boards[b - 1].name; };
    var put = function (code, level, b, part, text, x) {
      var m = { code: code, level: level, label: P.LEVELS[level], text: text, tab: tab(b), board: b, part: part || null };
      Object.keys(x || {}).forEach(function (k) { m[k] = x[k]; });
      first.push(m);
    };
    var bySlip = shorted(model) && !shorted(work);
    un.forEach(function (u) {
      if (u.along) { put("C13", LEVEL.C13, u.board, u.id, fill(WORDS.C13.all, { id: u.id })); return; }
      var t = u.pairs.map(function (q) { return q.track; }), W = WORDS.C12;
      var makes = bySlip && shorted(rebuilt(work, function (f) { var b = f.boards[u.board - 1]; b.cuts = b.cuts.filter(function (c) { return u.cuts.indexOf(c) < 0; }); }));
      put("C12", makes ? 1 : LEVEL.C12, u.board, u.id, (u.pairs.length === u.n ? fill(W.all, { id: u.id, first: t[0], last: t[t.length - 1] }) :
        u.pairs.length === 1 ? fill(W.one, { id: u.id, track: t[0], a: u.pairs[0].a, b: u.pairs[0].b }) : fill(W.some, { id: u.id, tracks: listOf(t) })) +
        (makes ? fill(W.short, { V: model.supply.label }) : ""));
    });
    model.errors.forEach(function (e) { put("C17", LEVEL.C17, e.board, null, String(e.msg).replace(/\b([A-Za-z]+\d+)\.[\w+\u2212-]+/g, "$1").replace(/\s*\u2014\s*.*$/, "."), { slot: e.msg }); });

    dry.forEach(function (d) { put("C37", LEVEL_BREAD.C37, d.board, d.part, d.text, { slot: "rail" + d.r, link: d.link || undefined }); });

    var along = {}; un.forEach(function (u) { if (u.along) along[u.id] = true; });
    var res = wiring(work, along);
    /* C33: one stray cut in a supply track.  It is named when mending it clears two faults or more. */
    if (!bread && !shorted(work)) work.proj.boards.forEach(function (b, bi) {
      var B = work.boards[bi], under = {};
      b.parts.forEach(function (p) { var fp = SBD.FOOTPRINTS[p.footprint]; if (fp && fp.kind === "dil") SBD.cellsOf(fp, SBD.parseRef(p.at), p.rot || 0).body.forEach(function (h) { under[SBD.ref(h)] = 1; }); });
      b.cuts.forEach(function (c) {
        var h = SBD.parseRef(c); if (under[c] || h.r >= B.rows || h.c < 2 || h.c >= B.cols) return;
        var side = [-1, 1].map(function (d) { var n = work.netAt(b.index, SBD.ref({ r: h.r, c: h.c + d })); return n && n.pins[0]; });
        if (!side[0] || !side[1]) return;
        var rail = function (id) { return work.isPos(id) ? work.supply.label : work.isNeg(id) ? "0 V" : null; }, r0 = rail(side[0]), r1 = rail(side[1]);
        if (!r0 === !r1) return;
        var mended = rebuilt(work, function (f) { f.boards[bi].cuts.splice(f.boards[bi].cuts.indexOf(c), 1); });
        if (shorted(mended)) return;
        var r2 = wiring(mended, along), bad = function (r) { return r.messages.filter(function (m) { return m.level < 3; }).length; };
        if (bad(res) - bad(r2) < 2) return;
        put("C33", LEVEL.C33, b.index, null, fill(WORDS.C33.all, { cut: c, b: b.index, rail: r0 || r1 }), { cut: c });
        work = mended; B = work.boards[bi]; res = r2;
      });
    });

    var out = first.concat(res.messages), order = out.map(function (m, i) { return { m: m, i: i }; });
    order.sort(function (a, b) { return (a.m.after || a.m.level) - (b.m.after || b.m.level) || a.i - b.i; });
    out = order.map(function (o) { return o.m; });
    out.concat(res.notes).forEach(function (m) {
      m.key = [m.code, m.board, m.part || "", m.slot || (m.link ? m.link.a + "-" + m.link.b : m.wire ? "w" + m.wire : m.cut || "")].join("|"); delete m.slot; delete m.after;
    });
    var n = out.length, S = WORDS.summary;
    return { summary: n === 0 ? S.none : n === 1 ? S.one : fill(S.many, { n: n }), messages: out, notes: res.notes, shorted: shorted(model), faces: res.faces };
  }

  /* The checks on the wiring itself.  `along`: chips lying along the tracks, whose nets mean nothing. */
  function wiring(model, along, trial) {        // trial: a copy with one more joint, tried by noPath() below
    var parts = model.parts, pins = model.pins, sup = model.supply, V = sup.label;
    var out = [], notes = [], seq = 0;
    var boardName = function (n) { var B = model.boards[n - 1]; return B ? B.name : null; };
    /* x: what to light and what tells this fault from another like it: { link: {a, b}, wire: n, cut, slot, level }.
       x.soft: worked out from what the circuit lacks.  A leg joined to nothing (C9) explains it, so it waits until that is put right. */
    function add(code, phase, board, part, text, x) {
      var level = (x && x.level) || LEVEL[code], m = { code: code, level: level, label: code === "C47" ? P.LEVELS.ask : P.LEVELS[level], text: text,
                 tab: boardName(board), board: board, part: part || null, phase: phase, seq: seq++ };
      if (x && x.soft) m.soft = 1;
      if (x && x.load) { m.load = x.load; m.wait = x.wait; }
      if (x && x.near) m.near = x.near;
      if (code === "C44" && part && /^(npn|mosfet)$/.test(parts[part].kind)) m.fixed = (x && x.fixed) || "on";      // the page heads the list with it
      if (code === "C44" && x && x.fixed && !m.fixed) m.fixed = x.fixed;
      if (x) ["link", "wire", "cut", "slot"].forEach(function (k) { if (x[k]) m[k] = x[k]; });
      out.push(m);
    }
    function note(board, part, text, slot, link) {
      notes.push({ code: "N", level: 4, label: "Note", text: text, tab: boardName(board), board: board, part: part || null, slot: slot, link: link });
    }
    /* The parts on the same track as this one, and on the next one along.  The rails are left out. */
    function beside(id) {
      var near = {}, on = function (p, fn) { parts[p].pins.forEach(function (q) { if (!model.isPos(q) && !model.isNeg(q)) netPins(q).forEach(function (y) { if (pins[y].comp !== id) fn(pins[y].comp); }); }); };
      on(id, function (c) { near[c] = 1; if (parts[c].kind !== "chip") on(c, function (d) { near[d] = 1; }); });
      return near;
    }
    // the parts joined to this one, near or far, without going through a rail or a chip; and the supply
    function circuitOf(id) {
      var seen = {}, got = {}; got[sup.part] = 1;
      (function walk(c) { if (got[c] && c !== id) return; got[c] = 1; if (/^(chip|supply)$/.test(parts[c].kind)) return;
        parts[c].pins.forEach(function (q) { var r = model.closedOf(q); if (seen[r] || model.isPos(q) || model.isNeg(q)) return; seen[r] = 1; byRoot[r].forEach(function (y) { if (!got[pins[y].comp]) walk(pins[y].comp); }); }); })(id);
      return got;
    }
    function done() {
      /* what is worked out about a capacitor depends on the parts beside it, so it waits until they are right */
      out = out.filter(function (m) { return !m.near || !out.some(function (x) { return x.code !== "C3" && x.level < 3 && m.near[x.part]; }); });
      if (out.some(function (m) { return m.code === "C9" && m.level < 3; })) out = out.filter(function (m) { return !m.soft; });
      // these say more about the same fault: where the way to the rail is missing, or that an input or an output is wrong
      if (out.some(function (m) { return /^C(24|38|39)$/.test(m.code); })) out = out.filter(function (m) { return m.code !== "C44"; });
      if (out.some(function (m) { return m.code === "C23" && /^(npn|mosfet)$/.test((parts[m.part] || {}).kind); })) out = out.filter(function (m) { return m.code !== "C44"; });
      out = out.filter(function (m) { return m.code !== "C44" || !m.soft || !out.some(function (x) { return x.code === "C10" && x.part === m.part; }); });
      // a missing wire or a loose leg on a load's circuit comes before anything about its diode, which may have to change with it
      out.forEach(function (m) { if (!m.load) return; var on = circuitOf(m.load); if (out.some(function (x) { return x.level < 3 && /^C(8|9|38)$/.test(x.code) && on[x.part]; })) m.after = 2.5; });
      out = out.filter(function (m) { return !m.wait || !m.after; });
      out.sort(function (a, b) { return (a.after || a.level) - (b.after || b.level) || a.phase - b.phase || a.seq - b.seq; });
      out.forEach(function (m) { delete m.phase; delete m.seq; delete m.soft; delete m.near; delete m.load; delete m.wait; });
      return { messages: out, notes: notes, faces: trial ? null : faces() };
    }
    /* Which way round the supply is, as the polarised parts say.  Every part with a + and a - side is asked, whatever it is, with the
       other parts taken to pass current both ways, so one part turned round does not hide what the next one says.  weight: how many
       more say back than good; each colour of an LED counts.  firm: a leg that turning the part would not put there. */
    function faces() {
      if (shorted(model) || sup.pos === null || sup.neg === null) return null;
      var f = { back: [], good: [], firm: "", weight: 0, right: colours[supplyBoard] || 0, wrong: against[supplyBoard] || 0 }, firm = [];
      Object.keys(parts).forEach(function (id) {
        var p = parts[id], x = function (a) { return id + "." + a; }, ci = chipInfo(p), bad = 0, good = 0, hard = false;
        if (dead[id] || along[id]) return;
        var on = function (up, dn) { var g = (up && model.isPos(up)) || (dn && model.isNeg(dn)), w = (up && model.isNeg(up)) || (dn && model.isPos(dn)); if (g && !w) good++; else if (w && !g) bad++; };
        var ask = function (up, dn) { var g = toRail(up, true, id) && toRail(dn, false, id), w = toRail(up, false, id) && toRail(dn, true, id); if (g && !w) good++; else if (w && !g) bad++; };
        if (ci) { if (model.isPos(x(ci.vcc)) && model.isNeg(x(ci.gnd))) good++; else if (model.isNeg(x(ci.vcc)) && model.isPos(x(ci.gnd))) bad++; hard = bad && !ci.logic; }
        else if (p.kind === "npn") { on(null, x("e")); hard = bad; if (!bad && !good) ask(x("c"), x("e")); }
        else if (p.kind === "mosfet") { on(null, x("s")); hard = bad; if (!bad && !good) ask(x("d"), x("s")); }
        else if (p.kind === "diode") { if (guards(id)) on(x("k"), x("a")); else ask(x("a"), x("k")); }
        else if (p.kind === "ecap") on(x("+"), x("-"));
        else if (p.kind === "led") ask(x("a"), x("k"));
        else if (p.kind === "led-rgb") { var L = MULTI_LED[p.footprint] || MULTI_LED["led-rgb-sq"], m = p.footprint !== "led-rgb-sq"; L.colours.forEach(function (c) { if (m) ask(x(c[0]), x(L.common)); else ask(x(L.common), x(c[0])); }); }
        else if (p.kind === "buzzer") ask(x("+"), x("-"));
        else return;
        f.weight += bad - good;
        if (bad > good) f.back.push(id); else if (good) f.good.push(id);
        if (hard) firm.push(id);
      });
      f.firm = firm.join(); return f;
    }
    // this net gets to that rail through the parts on the way, chips left out, whichever way round they are
    function toRail(pinId, up, own) {
      var seen = {}, hit = false;
      (function walk(id) {
        var root = model.closedOf(id); if (hit || seen[root]) return; seen[root] = 1;
        if (model.isPos(id) || model.isNeg(id)) { hit = up ? model.isPos(id) : model.isNeg(id); return; }
        byRoot[root].forEach(function (q) {
          var p = partOf(q), c = pins[q].comp, pn = pins[q].pin; if (c === own || /^(chip|pad|strip|terminal|supply|capacitor|ecap|button|switch)$/.test(p.kind)) return;
          if (/^(b|g)$/.test(pn)) return;
          p.pins.forEach(function (x) { if (x !== q && !/^(b|g)$/.test(pins[x].pin) && (p.kind !== "relay" || (/^(2|9)$/.test(pn) && /^(2|9)$/.test(pins[x].pin)))) walk(x); });
        });
        throws.forEach(function (t) { if (model.closedOf(t[0]) === root) walk(t[1]); else if (model.closedOf(t[1]) === root) walk(t[0]); });
      })(pinId);
      return hit;
    }
    // a diode that is there to protect: across a load, or from a rail to a transistor's collector or drain
    function guards(d) {
      var a = model.closedOf(d + ".a"), k = model.closedOf(d + ".k");
      return byRoot[a].concat(byRoot[k]).some(function (q) {
        var p = partOf(q); if (/^(npn|mosfet)$/.test(p.kind)) return /^[cd]$/.test(pins[q].pin);
        return /^(motor|relay|solenoid|lamp|buzzer)$/.test(p.kind) && p.pins.some(function (x) { return model.closedOf(x) === (model.closedOf(q) === a ? k : a); });
      });
    }
    /* What the circuit would do with some legs put somewhere else: { pin: pin | "+" | "-" }.  Used before any advice to turn or move a part.
       goes(id): the part passes a working current in some state.  Nothing can be said of a circuit with no model, so it says yes. */
    var trials = {};
    function tryOut(moves) {
      var key = JSON.stringify(moves); if (trials[key]) return trials[key];
      var m = rebuilt(model, function (f) { f.tried = Object.assign({}, f.tried, moves); }), t = trials[key] = { model: m, goes: function () { return false; } };
      if (shorted(m)) return t;
      var dc = P.solve(m), r = wiring(m, along, {}), size = function (st, id) { return Object.keys(st.i).filter(function (k) { return k === id || k.indexOf(id + ":") === 0; }).reduce(function (a, k) { return Math.max(a, Math.abs(st.i[k])); }, 0); };
      t.said = r.messages; t.dc = dc;
      t.goes = function (id) { return !dc || !dc.states.length || dc.states.some(function (st) { return size(st, id) > (/^(motor|solenoid|relay|lamp|loudspeaker)$/.test(parts[id].kind) ? 0.01 : 0.0008); }); };
      return t;
    }
    /* A part with one leg on the wrong rail: would it work with that leg taken to the other rail, or with the part turned round? */
    function cures(id, leg, rail) {
      if (trial) return {}; var o = {}; o[id + "." + leg] = rail; var t = tryOut(o);
      return { turn: turnHelps(id), move: !!t.said && t.goes(id) && !t.said.some(function (m) { return m.part === id && m.level < 3; }) };
    }
    function ends(id) { var p = parts[id], n = p.pins.length, o = {}, ci = chipInfo(p); p.pins.forEach(function (q) { var x = pins[q].pin; o[q] = id + "." + (ci ? ci.turned(x) : (p.footprint === "mosfet-3" ? { g: "s", d: "d", s: "g" } : { a: "k", k: "a", "+": "-", "-": "+", c: "e", e: "c", d: "s", s: "d", g: "g", b: "b" })[x]); }); return o; }
    /* Turning this part puts it right: its own fault goes, no new damage comes, and `works` (parts) pass a current. */
    function turnHelps(id, works) {
      if (trial) return true;
      var t = tryOut(ends(id)); if (!t.said) return false;
      return !t.said.some(function (m) { return (m.part === id && m.level < 3) || (m.level === 1 && !out.some(function (x) { return x.code === m.code && x.part === m.part; }) && m.code !== "C5" && !(m.code === "C3" && coupled(m.part, true))); }) &&
             (works || [id]).every(t.goes);
    }

    var netPins = function (id) { var n = model.netOf(id); return n ? n.pins : []; };
    var alone = function (id) { return netPins(id).length < 2; };
    var ownOnly = function (id) { var c = pins[id].comp; return netPins(id).every(function (q) { return pins[q].comp === c; }); };
    var partOf = function (pinId) { return parts[pins[pinId].comp]; };
    var supplyBoard = sup.part && parts[sup.part] ? parts[sup.part].board : sup.plus ? pins[sup.plus].board : 1;

    /* C1: reported alone (SPEC 4.3 rule 5).  Nothing else means anything on a shorted supply. */
    if (shorted(model)) {
      var c1 = culprit(model, shorted);
      if (c1.length > 1) add("C1", 0, c1[0].board, null, fill(WORDS.C1.many, { V: V, list: c1.map(nameOf).join(", ") }), { link: c1[0].link, wire: c1[0].wire && c1[0].wire.n });
      else if (!c1.length) add("C1", 0, supplyBoard, sup.part, fill(WORDS.C1.plain, { V: V }));
      else if (c1[0].link) add("C1", 0, c1[0].board, null, fill(WORDS.C1.link, { V: V, link: linkName(c1[0].link), b: c1[0].board }), { link: c1[0].link });
      else if (c1[0].sw) add("C1", 0, c1[0].board, c1[0].sw, fill(WORDS.C1.sw, { V: V, id: c1[0].sw }));
      else { var w1 = c1[0].wire; add("C1", 0, pins[w1.from].board, null, fill(WORDS.C1.wire, {
        V: V, n: w1.n, from: pins[w1.from].comp, fb: pins[w1.from].board, to: pins[w1.to].comp, tb: pins[w1.to].board }), { wire: w1.n }); }
      return done();
    }

    /* Chips the wrong way round (rule 4): found by where the turned supply pins land. */
    var back = {};
    Object.keys(parts).forEach(function (id) {
      var ci = chipInfo(parts[id]);
      if (!ci) return;
      var vcc = id + "." + ci.vcc, gnd = id + "." + ci.gnd;
      if (!along[id] && !(model.isPos(vcc) && model.isNeg(gnd)) &&
          model.isPos(id + "." + ci.turned(ci.vcc)) && model.isNeg(id + "." + ci.turned(ci.gnd))) back[id] = true;
    });
    /* C29: on a board whose supply leads are swapped every chip looks turned round.  The link colours say which it is:
       red links on 0 V and black links on +V mean the supply is swapped, not the chips. */
    var swapped = {}, colours = {}, against = {};
    model.proj.boards.forEach(function (b) {
      var turned = b.parts.filter(function (p) {
        return back[p.id] || (p.kind === "ecap" && (model.isNeg(p.id + ".+") || model.isPos(p.id + ".-")));
      }).map(function (p) { return p.id; });
      var right = 0, wrong = 0, chips = 0;
      b.parts.forEach(function (p) { var ci = chipInfo(parts[p.id]); if (ci && !back[p.id] && model.isPos(p.id + "." + ci.vcc) && model.isNeg(p.id + "." + ci.gnd)) right++; if (back[p.id]) chips++; });
      b.links.forEach(function (l) {
        var n = model.netAt(b.index, l.a) || model.netAt(b.index, l.b); if (!n) return;
        var pos = model.isPos(n.pins[0]), neg = model.isNeg(n.pins[0]);
        if (l.colour === "red") { if (pos) right++; if (neg) wrong++; }
        if (l.colour === "black") { if (neg) right++; if (pos) wrong++; }
      });
      colours[b.index] = right; against[b.index] = wrong; if (!turned.length || (!bread && b.index === supplyBoard)) return;
      if (wrong > right || (!right && !wrong && turned.length > 1)) swapped[b.index] = turned;
      else if (!right && chips) swapped[-b.index] = turned;        // nothing on the board says which: name both causes
    });
    var swappedBoards = Object.keys(swapped).map(Number).filter(function (b) { return b > 0; });
    swappedBoards.forEach(function (b) {
      // the supply's own board first: put that right and the boards it feeds come right too
      if (b !== supplyBoard && swapped[supplyBoard]) return;
      add("C29", 0, b, b === supplyBoard ? sup.part : null, fill(WORDS.C29.board, { ids: listOf(swapped[b]) }));
    });

    var isOutput = function (pinId) {
      var p = pins[pinId], ci = chipInfo(parts[p.comp]);
      return !!ci && !back[p.comp] && ci.outs.indexOf(p.pin) >= 0;
    };
    var fedFromBack = function (pinId) { return netPins(pinId).some(function (q) { return back[pins[q].comp]; }); };

    /* A net that is meant to be a supply rail but is cut off from the supply (a wire left out).
       C8 reports the chip; C10 and C20 stand down on it (rule 8). */
    function meantSupply(pinId) {
      if (model.isPos(pinId) || model.isNeg(pinId)) return false;
      return netPins(pinId).some(function (q) {
        var p = partOf(q), ci = chipInfo(p);
        if (p.kind === "pad" && /^(\+|0 V)/.test(String(p.value || ""))) return true;
        return !!ci && (pins[q].pin === ci.vcc || pins[q].pin === ci.gnd);
      });
    }

    /* Switches as joints: [pin, pin] for each way a switch or button can close.  A supply switch is already closed in
       the model.  A changeover's lever goes to one side or the other, never both, so a path uses each switch once. */
    var throws = [];
    Object.keys(parts).forEach(function (id) {
      var p = parts[id], x = function (a) { return id + "." + a; };
      if (p.kind === "button") throws.push(p.footprint === "button-4" ? [x("1"), x("2"), id] : p.offBoard ? [p.pins[0], p.pins[1], id] : [x("1"), x("3"), id]);
      else if (p.kind === "switch" && !p.offBoard) throws.push([x("c"), x("1"), id], [x("c"), x("2"), id]);
      else if (p.kind === "switch" && p.pins.length === 3) throws.push([x("2"), x("1"), id], [x("2"), x("3"), id]);
      else if (p.kind === "relay") throws.push([x("5"), x("1"), id], [x("5"), x("10"), id]);
      else if (p.kind === "switch" && p.signal) throws.push([p.pins[0], p.pins[1], id]);
    });
    throws = throws.filter(function (t) { return pins[t[0]] && pins[t[1]]; });
    var opens = function (id) { return parts[id].kind === "button" && /break/i.test(parts[id].kindName || ""); };      // closed until it is pressed
    /* every pin reached from here through switches alone, with the switches on the way: fn(pin, [switch ids]) */
    function throughSwitches(pinId, fn) {
      var walk = function (id, used, seen) {
        var root = model.closedOf(id);
        if (seen.indexOf(root) >= 0 || used.length > 3) return;
        fn(id, used);
        if (used.length && (model.isPos(id) || model.isNeg(id))) return;      // a rail ends the path
        throws.forEach(function (t) {
          if (used.indexOf(t[2]) >= 0) return;
          if (model.closedOf(t[0]) === root) walk(t[1], used.concat(t[2]), seen.concat(root));
          if (model.closedOf(t[1]) === root) walk(t[0], used.concat(t[2]), seen.concat(root));
        });
      };
      walk(pinId, [], []);
    }

    /* Can this gate output go high, or low?  Worked out from the rails its inputs can get to.  In doubt, yes. */
    function canBe(q, up) {
      var c = pins[q].comp, ci = chipInfo(parts[c]), g = ci && ci.logic && ci.gates.filter(function (x) { return x.out === pins[q].pin; })[0], n = /(\d\d)$/.exec(parts[c].chip || ""); if (!g || !n) return true;
      n = n[1]; var can = function (x, hi) { var p = c + "." + x; return alone(p) || reach(p, hi) || !reach(p, !hi); }, all = function (hi) { return g.in.every(function (x) { return can(x, hi); }); }, any = function (hi) { return g.in.some(function (x) { return can(x, hi); }); };
      if (n === "04") return can(g.in[0], !up);
      if (n === "08" || n === "00") return (n === "08") === up ? all(true) : any(false);
      if (n === "32" || n === "02") return (n === "32") === up ? any(true) : all(false);
      return true;
    }
    // the switches that join this net to a rail with nothing else on the way
    function throwsFrom(pinId) {
      var l = []; throughSwitches(pinId, function (at, used) { if (used.length === 1 && (model.isPos(at) || model.isNeg(at))) l.push({ sw: used[0], pos: model.isPos(at) }); }); return l;
    }

    /* C4 and C7 (SPEC 4.1): a leg is unprotected when its net goes straight to a source: +V, 0 V,
       a chip output, a lead from outside the project, or the switched side of a transistor.  A switch on the way
       limits nothing.  A wire to another board is part of the net, so a resistor over there counts.
       Returns what it reaches: { pos, neg, any } directly, and the same through switches. */
    function sources(pinId, base, side, deep) {         // side: "a" or "k" of an LED.  An npn's collector or a MOSFET's drain only takes current
      var own = pins[pinId].comp, r = { pos: false, neg: false, any: false, viaPos: false, viaNeg: false };
      throughSwitches(pinId, function (at, used) {
        if (model.isPos(at)) { if (used.length) r.viaPos = true; else r.pos = true; return; }
        if (model.isNeg(at)) { if (used.length) r.viaNeg = true; else r.neg = true; return; }
        if (netPins(at).some(function (q) {
          if (pins[q].comp === own) return false;
          var k = partOf(q).kind, pn = pins[q].pin;
          if (isOutput(q) && side && !canBe(q, side === "a")) return false;
          if (isOutput(q) || (k === "pad" && !model.wires.some(function (w) { return w.from === q || w.to === q; }))) return true;
          if (base && (k === "npn" || (k === "pnp" && pn === "e") || (k === "mosfet" && pn === "d"))) return false;            // these only take current, or pass on what a load lets through (a Darlington pair)
          if (side && !deep && (k === "npn" || k === "mosfet") && pn === (side === "a" ? (k === "npn" ? "e" : "s") : (k === "npn" ? "c" : "d"))) {
            var c = pins[q].comp + ".", on = c + (k === "npn" ? "b" : "g"), z = sources(c + (side === "a" ? (k === "npn" ? "c" : "d") : (k === "npn" ? "e" : "s")), false, side, true);
            return reach(on, true) && (side === "a" ? z.pos || z.viaPos || z.any : z.neg || z.viaNeg || z.any); }
          if (side && k !== "led") { if (k === "npn") return pn === (side === "a" ? "e" : "c"); if (k === "pnp") return pn === (side === "a" ? "c" : "e"); return k === "mosfet" && pn === (side === "a" ? "s" : "d"); }
          if ((k === "npn" || k === "pnp") && (pn === "c" || pn === "e")) return true;
          return k === "mosfet" && (pn === "d" || pn === "s");
        })) r.any = true;
      });
      return r;
    }
    // an LED: current can go in at its anode and out at its cathode with nothing to limit it
    function unprotected(a, k) {
      var A = sources(a, false, "a"), K = sources(k, false, "k");
      return (A.any || A.pos || A.viaPos) && (K.any || K.neg || K.viaNeg);
    }
    // a base or gate: a switch down to 0 V only turns it off, so that does not count
    // A lead from another board drives it too, unless a resistor is on the way.
    function driven(pinId) {
      var r = sources(pinId, true), on = netPins(pinId);
      return r.pos || r.any || r.viaPos || (on.some(function (q) { return partOf(q).kind === "pad"; }) &&
             !on.some(function (q) {
               return RESISTIVE[partOf(q).kind] && partOf(q).pins.some(function (x) {
                 if (x === q || model.isNeg(x)) return false;
                 var far = sources(x); return alone(x) || far.pos || far.any || far.viaPos;
               });
             }));
    }

    /* C23: can this net be pulled up to +V, or down to 0 V, through the parts that conduct?  LEDs and diodes pass
       current one way only.  A chip output can do either.  own: the part asking. */
    function pulls(pinId, own, up, noChip) {
      var seen = {}, hit = false;
      var walk = function (id) {
        var root = model.closedOf(id);
        if (hit || seen[root]) return;
        seen[root] = 1;
        if (up ? model.isPos(id) : model.isNeg(id)) { hit = true; return; }
        if (model.isPos(id) || model.isNeg(id)) return;
        netPins(id).forEach(function (q) {
          var p = partOf(q), c = pins[q].comp, k = p.kind, pn = pins[q].pin, go = function (x) { if (pins[c + "." + x]) walk(c + "." + x); };
          if (hit || c === own) return;
          if (isOutput(q)) { if (!noChip) hit = true; return; }
          if (k === "resistor" || k === "ldr" || k === "thermistor" || k === "preset" || k === "lamp" || k === "motor" || k === "solenoid" || k === "loudspeaker" || k === "fuse")
            p.pins.forEach(function (x) { if (x !== q) walk(x); });
          else if (k === "led" || k === "diode") { if (up ? pn === "k" : pn === "a") go(up ? "a" : "k"); }
          else if (k === "npn") { if (up ? pn === "e" : pn === "c") go(up ? "c" : "e"); else if (!up && pn === "b") go("e"); }
          else if (k === "mosfet") { if (up ? pn === "s" : pn === "d") go(up ? "d" : "s"); }
          else if (k === "relay") { if (pn === "2") go("9"); if (pn === "9") go("2"); }
        });
        throws.forEach(function (t) { if (model.closedOf(t[0]) === root) walk(t[1]); else if (model.closedOf(t[1]) === root) walk(t[0]); });
      };
      walk(pinId);
      return hit;
    }
    function facesBack(id, plus, minus) {
      var up = function (x) { return pulls(id + "." + x, id, true); }, dn = function (x) { return pulls(id + "." + x, id, false); };
      return up(minus) && dn(plus) && !(up(plus) && dn(minus));
    }

    /* Can this net get to +V (up), or to 0 V?  Unlike pulls(), it gives every doubt to the pupil, so that "nothing joins it" is
       never said of a right board: a capacitor passes current while it charges, and a pad, a screw terminal or a chip the
       planner does not know may join it to anything.
         o.own    the part asking, left out          o.either  a diode to try both ways round
         o.rest   with nothing pressed: buttons and on/off switches open (a charged capacitor counts as a level)
         o.off    a transistor on the way is off
         o.always through no switch and no relay contact: what is there whatever the circuit is doing
         o.start  through no contact that a relay has to close first; o.relays is filled with those relays
         o.pads   filled with the loose pads met: a wire that may be joined to nothing yet
         o.seen   filled with the nets walked        o.sw      filled with the switches passed over */
    var byRoot = {}; Object.keys(pins).forEach(function (id) { var r = model.closedOf(id); (byRoot[r] = byRoot[r] || []).push(id); });
    var loosePad = function (q) { return !model.wires.some(function (w) { return w.from === q || w.to === q; }); };
    function reach(pinId, up, o) {
      o = o || {}; var seen = o.seen || {}, hit = false;
      var walk = function (id) {
        var root = model.closedOf(id); if (hit || seen[root]) return;
        if (up ? model.isPos(id) : model.isNeg(id)) { hit = true; return; }
        if (model.isPos(id) || model.isNeg(id)) return;
        seen[root] = 1;
        byRoot[root].forEach(function (q) {
          var p = partOf(q), c = pins[q].comp, k = p.kind, pn = pins[q].pin, go = function (x) { if (pins[c + "." + x]) walk(c + "." + x); }, all = function () { p.pins.forEach(function (x) { if (x !== q) walk(x); }); };
          if (hit || c === o.own) return;
          switch (k) {
            case "resistor": case "ldr": case "thermistor": case "preset": case "lamp": case "motor": case "solenoid": case "loudspeaker": case "fuse": case "led-bi": all(); return;
            case "capacitor": case "ecap": if (o.steady) return; if (o.rest) hit = true; else all(); return;
            case "led": case "diode": if (c === o.either || (up ? pn === "k" : pn === "a")) all(); return;
            case "buzzer": if (up ? pn !== "+" : pn === "+") all(); return;
            case "led-rgb": var com = (MULTI_LED[p.footprint] || {}).common, minus = p.footprint !== "led-rgb-sq"; if ((pn === com) === (up === minus)) { if (pn === com) all(); else go(com); } return;
            case "npn": if (o.off) return; if (up && pn === "e") { go("c"); go("b"); } else if (!up && pn !== "e") go("e"); return;
            case "pnp": if (up && pn !== "e") go("e"); else if (!up && pn === "e") { go("c"); go("b"); } return;
            case "mosfet": if (pn === "d") go("s"); if (pn === "s") go("d"); return;
            case "relay": if (pn === "2") go("9"); if (pn === "9") go("2"); return;
            case "button": case "switch": return;               // below, by their joints
            case "strip": if (!Object.keys(pins).some(function (x) { return pins[x].to === q; })) hit = true; return;
            case "pad": if (loosePad(q)) { if (o.pads) o.pads.push(c); else hit = true; } return;
            case "chip":
              var ci = chipInfo(p);
              if (!ci || back[c] || along[c] || isOutput(q) || (p.chip === "555" && (pn === "5" || (pn === "7" && !up)))) hit = true;
              return;
            default: hit = true;
          }
        });
        throws.forEach(function (t) {
          var a = model.closedOf(t[0]) === root, z = model.closedOf(t[1]) === root; if (a === z || t[2] === o.own) return;
          var two = parts[t[2]].kind === "relay" || (parts[t[2]].pins.length === 3 && parts[t[2]].kind === "switch" && parts[t[2]].pins.every(function (x) { return !alone(x); }));
          if (o.always || (o.start && /\.10$/.test(t[1]) && parts[t[2]].kind === "relay")) { if (o.relays && /\.10$/.test(t[1])) o.relays.push(t[2]); return; }
          if (o.rest && !two) { (o.sw = o.sw || []).push(t[2]); return; }
          walk(a ? t[1] : t[0]);
        });
      };
      walk(pinId); return hit;
    }

    /* C14: a part whose legs are joined to each other.  By the track itself, or round by links. */
    var dead = {};
    function sameTrack(a, b) {
      var p = pins[a], q = pins[b], B = model.boards[p.board - 1];
      return !!p.hole && !!q.hole && p.board === q.board && B.top.nodeOf.get(SBD.hid(p.hole)) !== undefined &&
             B.top.nodeOf.get(SBD.hid(p.hole)) === B.top.nodeOf.get(SBD.hid(q.hole));
    }
    function shortedPart(id, p) {
      var x = function (a) { return id + "." + a; }, v = { id: id, b: p.board };
      if (p.kind === "button" && !p.offBoard) {
        if (p.footprint === "button-4") {
          if (!model.sameNet(x("1"), x("2"))) return false;
          add(sameTrack(x("1"), x("2")) ? "C27" : "C14", 1, p.board, id, fill(sameTrack(x("1"), x("2")) ? WORDS.C27.all : WORDS.C14.sw, v)); return true;
        }
        if (p.rot % 180) { add("C27", 1, p.board, id, fill(WORDS.C27.all, v)); return true; }
        if (!model.sameNet(x("1"), x("3"))) return false;
        add("C14", 1, p.board, id, fill(WORDS.C14.sw, v)); return true;
      }
      if ((p.kind === "relay" || p.kind === "fuse") && !p.offBoard && p.rot % 180) { add("C27", 1, p.board, id, fill(WORDS.C27.all, v)); return true; }
      if (p.kind === "npn" || p.kind === "pnp" || p.kind === "mosfet" || (p.kind === "switch" && !p.offBoard)) {
        for (var i = 0; i < p.pins.length; i++) for (var j = i + 1; j < p.pins.length; j++) if (sameTrack(p.pins[i], p.pins[j])) {
          v.l1 = legWords(model, p.pins[i]); v.l2 = legWords(model, p.pins[j]); v.t = letter(pins[p.pins[i]].hole);
          add("C14", 1, p.board, id, fill(WORDS.C14.legs, v)); return true;
        }
        return false;
      }
      if (p.kind === "preset" && p.pins.length > 2 && p.pins.every(function (x) { return x === p.pins[0] || sameTrack(p.pins[0], x); })) {
        v.t = letter(pins[p.pins[0]].hole); add("C14", 1, p.board, id, fill(WORDS.C14.all, v)); return true; }
      if (p.pins.length !== 2 || p.kind === "supply" || p.kind === "strip" || p.kind === "terminal" || p.kind === "pad" || p.kind === "chip" || p.kind === "fuse") return false;
      if (!model.sameNet(p.pins[0], p.pins[1])) return false;
      if (sameTrack(p.pins[0], p.pins[1])) { v.t = letter(pins[p.pins[0]].hole); add("C14", 1, p.board, id, fill(p.kind === "button" || p.kind === "switch" ? WORDS.C14.sw : WORDS.C14.track, v)); }
      else add("C14", 1, p.board, id, fill(p.kind === "button" || p.kind === "switch" ? WORDS.C14.sw : WORDS.C14.net, v));
      return true;
    }

    /* C26: boards the supply does not reach.  A board that only holds switches or terminals needs none. */
    var unfed = {};
    if (Object.keys(parts).some(function (id) { return parts[id].kind !== "pad" && parts[id].kind !== "supply"; })) {
      if (sup.pos === null || sup.neg === null) {
        var one = sup.pos !== null ? "0 V" : sup.neg !== null ? "+V" : null;
        add("C26", 0, supplyBoard, null, one ? fill(WORDS.C26.half, { rail: one }) : WORDS.C26.none);
        model.boards.forEach(function (B) { unfed[B.index] = true; });
      } else model.boards.forEach(function (B) {
        var here = Object.keys(pins).filter(function (id) { return pins[id].board === B.index; });
        var needs = here.some(function (id) { return ["pad", "button", "switch", "terminal", "strip", "supply", "fuse"].indexOf(partOf(id).kind) < 0; });
        if (!needs || here.some(function (id) { return model.isPos(id) || model.isNeg(id); })) return;
        unfed[B.index] = true;
        if (B.index !== supplyBoard) add("C26", 0, B.index, null, fill(WORDS.C26.board, { V: V, sb: supplyBoard }));
        else unfed[B.index] = false;
      });
    }

    /* C25: a way through switches alone from +V to 0 V */
    if (sup.plus && sup.pos !== null && sup.neg !== null) {
      var told = {};
      throughSwitches(sup.plus, function (at, used) {
        if (!used.length || !model.isNeg(at)) return;
        var ids = used.slice().sort(), k = ids.join(); if (told[k]) return; told[k] = 1;
        var act = ids.filter(function (i) { return !opens(i); }), one = ids.length === 1;      // what has to be pressed or changed over to make it
        if (!act.length) { add("C25", 1, parts[ids[0]].board, ids[0], fill(WORDS.C25.closed, { ids: listOf(ids), V: V, is: one ? "is" : "are", it: one ? "it" : "them", joins: "" }).replace("so it  ", "so it joins ").replace("so them  ", "so they join "), { slot: k }); return; }
        add("C25", 1, parts[act[0]].board, act[0], fill(act.every(function (i) { return parts[i].kind === "button"; }) ? WORDS.C25.button : WORDS.C25.sw, { ids: listOf(act), V: V }), { slot: k });
      });
    }

    /* C24: chip outputs joined to a rail, or to each other */
    var wrongLinks = {}, onRail = {};      // onRail: a rail an output is tied to, so the colours on it mean nothing
    (function () {
      var seen = {};
      Object.keys(pins).filter(function (id) { return isOutput(id) && !along[pins[id].comp]; }).forEach(function (id) {
        var q = pins[id], rail = model.isPos(id) ? V : model.isNeg(id) ? "0 V" : null, text, mate = null;
        if (!rail) {
          mate = netPins(id).filter(function (x) { return x !== id && isOutput(x) && !sameJob(id, x); })[0];
          if (!mate || seen[mate]) return;
        }
        seen[id] = 1; if (rail) onRail[rail] = 1;
        var bad = function (m) { return !m.pins[id] || shorted(m) || (rail ? m.isPos(id) || m.isNeg(id) : m.sameNet(id, mate)); };
        var c = culprit(model, bad)[0], v = { id: q.comp, pin: q.pin, rail: rail };
        text = rail ? fill(WORDS.C24.rail, v) : fill(WORDS.C24.outs, { a: q.comp + " pin " + q.pin, b: (pins[mate].comp === q.comp ? "" : pins[mate].comp + " ") + "pin " + pins[mate].pin });
        if (c && c.link) { wrongLinks[c.board + "|" + c.link.a + "-" + c.link.b] = 1; text += fill(WORDS.C24.link, { link: linkName(c.link) }); }
        else if (c && c.wire) text += fill(WORDS.C24.wire, { n: c.wire.n });
        add("C24", 1, q.board, q.comp, text, { slot: q.pin });
      });
    })();
    // two gates of one chip with the same inputs may share an output, for more current
    function sameJob(a, b) {
      if (pins[a].comp !== pins[b].comp) return false;
      var g = (SBD.GATES[partOf(a).chip] || []), of = function (id) { var h = g.filter(function (x) { return x.out === pins[id].pin; })[0]; return h ? h.in.map(function (i) { return model.closedOf(pins[id].comp + "." + i); }).sort().join() : id; };
      return of(a) === of(b);
    }

    var RESISTIVE = { resistor: 1, preset: 1, ldr: 1, thermistor: 1 };

    /* C43: a switch and a resistor on an input that both go to the same rail, and nothing else on it.  The input never changes.
       which: "timer" for a 555 pin that a switch pulls down, "base" for a transistor's base.  A resistor in the way to the pin is passed. */
    function stuck(pin, slot, which, from) {
      var p = pins[pin], start = from || pin, rail = null, sw = null, res = [], on = netPins(start), side = function (x) { return model.isPos(x) ? "+" : model.isNeg(x) ? "-" : null; };
      var plain = function (q) { var o = partOf(q); return q === start || (o.kind === "chip" && chipInfo(o) && !isOutput(q)) || (o.kind === "mosfet" && pins[q].pin === "g"); };
      var rest = on.filter(function (q) { return !plain(q); });
      if (!from && rest.length === 1 && partOf(rest[0]).kind === "resistor") {
        var far = partOf(rest[0]).pins.filter(function (x) { return x !== rest[0]; })[0];
        if (!side(far) && !alone(far)) return stuck(pin, slot, which, far);
      }
      var ok = rest.every(function (q) {
        var o = partOf(q), at;
        if (o.kind === "resistor") at = side(o.pins.filter(function (x) { return x !== q; })[0]);
        else if (o.kind === "button" || (o.kind === "switch" && (o.signal || (!o.offBoard && o.pins.some(alone))))) {
          throws.forEach(function (t) { if (t[2] === o.id) at = at || (model.sameNet(t[0], q) ? side(t[1]) : side(t[0])); });
        }
        if (!at || (rail && rail !== at)) return false;
        rail = at; if (o.kind === "resistor") res.push(o.id); else sw = o.id; return true;
      });
      if (!ok || !sw || !res.length) return false;
      add("C43", 1, p.board, res[0], fill(which === "timer" ? WORDS.C43.timer : parts[sw].kind === "button" ? WORDS.C43.button : WORDS.C43.sw, { V: V, sw: sw, r: res[0], rail: rail === "+" ? V : "0 V", other: rail === "+" ? "0 V" : V }), { slot: slot });
      return true;
    }
    /* A resistor that is on the board, on the right pin, but whose other end goes nowhere */
    var excused = {};
    function farLoose(pin) {
      return netPins(pin).map(function (q) {
        var o = partOf(q), x = o.kind === "resistor" && o.pins.filter(function (y) { return y !== q; })[0];
        return x && !model.isPos(x) && !model.isNeg(x) && (alone(x) || (!reach(x, true, { own: o.id }) && !reach(x, false, { own: o.id }))) ? x : null;
      }).filter(Boolean)[0];
    }
    /* C10: nothing holds an input while its switch is open.  A switch to +V needs a pull-down and a switch to 0 V a pull-up. */
    function pullWords(sws) {
      var side = {}, sw = sws[0];
      throws.forEach(function (t) { if (sws.indexOf(t[2]) >= 0) [t[0], t[1]].forEach(function (x) { if (model.isPos(x)) side.pos = 1; if (model.isNeg(x)) side.neg = 1; }); });
      if (!sw || !side.pos === !side.neg) return { sw: sw };
      return { sw: sw, known: true, way: side.pos ? "down" : "up", to: side.pos ? "0 V" : V, act: side.pos ? "stay on" : "switch on its own" };
    }
    /* C44: an input that only one rail can reach.  Returns the rail that is missing, "none" for both, or null. */
    function oneRail(pin) {
      var u = reach(pin, true), d = reach(pin, false);
      return u && d ? null : u ? "-" : d ? "+" : "none";
    }
    function never(pin, id, n) {
      var miss = oneRail(pin); if (!miss) return false;
      add("C44", 1, pins[pin].board, id, fill(miss === "none" ? WORDS.C44.none : WORDS.C44.pin, { id: id, pin: n, V: V, rail: miss === "+" ? V : "0 V" }), { slot: n, soft: 1 });
      return true;
    }

    function chipChecks(id, p, ci) {
      var vcc = id + "." + ci.vcc, gnd = id + "." + ci.gnd, b = p.board, powered = false;
      if (back[id]) {
        // a chip drawn with its notch at the top has not been turned, so the supply is the other suspect
        if (!swapped[b]) add("C2", 1, b, id, fill(ci.logic ? WORDS.C2.logic : WORDS.C2.other, { id: id, vcc: ci.vcc, gnd: ci.gnd, V: V }) + (swapped[-b] && !p.rot ? WORDS.C29.chip : ""));
      } else if (!unfed[b]) {
        var far = function (rail) { return supplyBoard !== b ? fill(WORDS.C8.wire, { rail: rail, b: supplyBoard }) : ""; };
        // one line per chip (rule 6)
        if (model.isNeg(vcc) && model.isPos(gnd) && !swapped[b]) add("C2", 1, b, id, fill(WORDS.C2.power, { id: id, vcc: ci.vcc, gnd: ci.gnd, V: V }));
        else if (!model.isPos(vcc)) add("C8", 1, b, id, fill(WORDS.C8.vcc, { id: id, pin: ci.vcc, V: V }) + far(V));
        else if (!model.isNeg(gnd)) add("C8", 1, b, id, fill(WORDS.C8.gnd, { id: id, pin: ci.gnd }) + far("0 V"));
        else powered = true;
      }
      if (ci.logic && sup.volts !== null && sup.volts > 5)
        add("C16", 1, b, id, fill(WORDS.C16.all, { id: id, volts: String(sup.volts) }));
      if (p.chip === "555" && sup.volts > 16) add("C16", 1, b, id, fill(WORDS.C16.timer, { id: id, volts: String(sup.volts) }));
      // C2 says it all: no C10, C11 or C21 (rule 4).  A chip with no power gets its C8 line and
      // nothing else: its gate messages would only repeat the same fault.
      if (back[id] || !powered) return;

      if (p.chip === "555" && model.isPos(id + ".7")) add("C24", 1, b, id, fill(WORDS.C24.discharge, { id: id, V: V }), { slot: "7" });
      else if (p.chip === "555") netPins(id + ".7").some(function (q) {
        var o = partOf(q), ends = o.pins.filter(function (x) { return x !== q; }), wiper = function (x) { return pins[x].pin === "w" || (o.offBoard && pins[x].pin === "2"); };
        var zero = o.kind === "resistor" && P.ohms(o.value) === 0 && ends.some(model.isPos), pot = o.kind === "preset" && ends.some(function (x) { return model.isPos(x) && (wiper(x) || netPins(id + ".7").some(function (y) { return pins[y].comp === o.id && wiper(y); })); });
        if (zero || pot) add("C24", 1, b, o.id, fill(zero ? WORDS.C24.zero : WORDS.C24.pot, { id: id, V: V, r: o.id }), { slot: "7" });
        return zero || pot;
      });
      if (!ci.logic) {
        if (p.chip === "741" && !alone(id + ".2") && model.sameNet(id + ".2", id + ".3")) add("C45", 1, b, id, fill(WORDS.C45.opamp, { id: id }), { slot: "in" });
        /* the output straight on an input: right on pin 2, for a follower, unless pin 2 has a divider of its own */
        else if (p.chip === "741") ["2", "3"].some(function (x) {
          var q = id + "." + x; if (!model.sameNet(q, id + ".6") || model.isPos(q) || model.isNeg(q)) return false;
          var side = {}; netPins(q).forEach(function (y) { var o = partOf(y); if (RESISTIVE[o.kind]) o.pins.forEach(function (z) { if (z !== y) { if (model.isPos(z)) side.p = 1; if (model.isNeg(z)) side.n = 1; } }); });
          if (x === "2" && !(side.p && side.n)) return false;
          add("C45", 1, b, id, fill(WORDS.C45.back, { id: id, pin: x }), { slot: x }); return true;
        });
        if (p.chip === "741") ["2", "3"].forEach(function (x) {
          var q = id + "." + x;
          if (alone(q)) add("C10", 1, b, id, fill(WORDS.C10.opamp, { id: id, pin: x }), { slot: x });
          else if (!model.isPos(q) && !model.isNeg(q)) never(q, id, x);
        });
        if (p.chip === "555") {
          [["2", "trigger"], ["6", "threshold"]].forEach(function (t) {
            var pin = id + "." + t[0], v = { id: id, pin: t[0], name: t[1], V: V };
            if (alone(pin)) { add("C10", 1, b, id, fill(WORDS.C10.timer, v), { slot: t[0] }); return; }
            if (model.isPos(pin) || model.isNeg(pin)) {
              if (t[0] === "2") add("C39", 1, b, id, fill(model.isPos(pin) ? WORDS.C39.high : WORDS.C39.low, v), { slot: "2" });
              else if (model.sameNet(pin, id + ".2")) return;
              else if (model.isPos(pin)) add("C39", 1, b, id, fill(WORDS.C39.over, v), { slot: "6" });
              else if (!alone(id + ".7") && timed(id + ".7")) add("C39", 1, b, id, fill(WORDS.C39.never, v), { slot: "6" });
              return;
            }
            if (t[0] === "6" && model.sameNet(pin, id + ".2")) return;
            var on = netPins(pin);
            if (t[0] === "2" && stuck(pin, "2", model.sameNet(pin, id + ".6") ? "" : "timer")) return;
            if (on.some(function (q) {
              var k = partOf(q).kind;
              return RESISTIVE[k] || (q !== pin && isOutput(q)) || k === "npn" || k === "mosfet" || k === "switch" || k === "diode" ||
                     (k === "pad" && !model.wires.some(function (w) { return w.from === q || w.to === q; }));
            })) { if (t[0] === "2") never(pin, id, "2"); return; }
            var sw = on.filter(function (q) { return partOf(q).kind === "button"; })[0], pw = pullWords(sw ? [pins[sw].comp] : []);
            if (pw.way === "up") { v.sw = pw.sw; add("C10", 1, b, id, fill(opens(v.sw) ? WORDS.C10.pullupNC : WORDS.C10.pullup, v), { slot: t[0], soft: 1 }); }
            else if (reach(pin, true) || reach(pin, false)) add("C39", 1, b, id, fill(WORDS.C39.apart, v), { slot: t[0] });
            else add("C10", 1, b, id, fill(WORDS.C10.hold, v), { slot: t[0], soft: 1 });
          });
          if (alone(id + ".4")) add("C10", 1, b, id, fill(WORDS.C10.reset, { id: id, V: V }), { slot: "4", level: 3 });
          else if (netPins(id + ".4").some(function (q) { return netPins(id + ".1").indexOf(q) >= 0; })) add("C39", 1, b, id, fill(WORDS.C39.reset, { id: id, V: V }), { slot: "4" });
          else if (!model.isPos(id + ".4") && !stuck(id + ".4", "4")) {
            var held4 = { rest: true, sw: [] }, pw4;
            if (!reach(id + ".4", true, held4) && !reach(id + ".4", false, { rest: true }) && (pw4 = pullWords(held4.sw)).way === "up")
              add("C10", 1, b, id, fill(opens(pw4.sw) ? WORDS.C10.pullupNC : WORDS.C10.pullup, { id: id, pin: "4", name: "reset", sw: pw4.sw, V: V }), { slot: "4", soft: 1 });
            else if (pw4 && pw4.way === "down") add("C10", 1, b, id, fill(WORDS.C10.enable, { id: id, pin: "4", name: "reset", sw: pw4.sw }), { slot: "4", soft: 1 });
            else if (!reach(id + ".4", true)) never(id + ".4", id, "4");
            else if (!reach(id + ".4", false)) {
              var up4 = netPins(id + ".4").filter(function (q) { return partOf(q).kind === "resistor"; })[0];
              if (up4) add("C44", 1, b, id, fill(WORDS.C44.tie, { id: id, pin: "4", r: pins[up4].comp, rail: V }), { slot: "4", level: 3, soft: 1 });
            }
          }
          timing(id, b);
        }
        // the 555: timing pins wired, output joined to nothing (rule 2).  The 741 is left out.
        if (p.chip === "555" && alone(id + ".3") &&
            ["2", "6", "7"].every(function (x) { return !alone(id + "." + x); }))
          add("C11", 1, b, id, fill(WORDS.C11.all, { id: id, pin: "3" }), { slot: "3" });
        return;
      }
      var loose = [];
      // a gate with nothing on its output, and its inputs joined only to each other or to the inputs of more gates like it
      var idle = function (x) { return x.every(function (pin) { return !alone(pin) && netPins(pin).every(function (q) {
        var c = chipInfo(partOf(q)), g = c && c.logic && c.gates.filter(function (y) { return y.in.indexOf(pins[q].pin) >= 0; })[0]; return !!g && alone(pins[q].comp + "." + g.out); }); }); };
      ci.gates.forEach(function (g) {
        var ins = g.in.map(function (x) { return id + "." + x; }), o = id + "." + g.out;
        if (ins.every(alone) && alone(o)) { loose = loose.concat(g.in); return; }   // spare: C21 only (rule 1)
        // a spare gate whose inputs go only to its own output is no better than one with loose inputs
        if (!alone(o) && ins.concat(o).every(function (x) { return netPins(x).every(function (q) { return q === o || ins.indexOf(q) >= 0; }); })) { loose = loose.concat(g.in); return; }
        if (alone(o) && idle(ins)) { loose = loose.concat(g.in); return; }
        // a tied spare gate (inputs on 0 V or +V, output open) is quiet (rule 1).  Tied through a resistor of
        // its own, or one it shares with other spare gates, counts too: the net holds only gate inputs and resistors that go to 0 V.
        var tied = function (pin) {
          if (model.isNeg(pin) || model.isPos(pin)) return true;
          var rest = netPins(pin).filter(function (q) { var c = chipInfo(partOf(q)); return !(c && c.logic && c.gates.some(function (y) { return y.in.indexOf(pins[q].pin) >= 0; })); });
          return rest.length > 0 && rest.every(function (q) {
            var r = partOf(q);
            return r.kind === "resistor" && r.pins.some(function (x) { return x !== q && (model.isNeg(x) || model.isPos(x)); });
          });
        };
        ins.forEach(function (pin, i) {
          if (fedFromBack(pin)) return;
          if (alone(pin)) { add("C10", 1, b, id, fill(WORDS.C10.loose, { id: id, pin: g.in[i] }), { slot: g.in[i] }); return; }
          if (model.isPos(pin) || model.isNeg(pin)) {
            if (!alone(o) && fixes(p.chip, model, pin) && !netPins(pin).some(function (q) { return partOf(q).kind === "switch"; })) add("C44", 1, b, id, fill(WORDS.C44.out, { id: id, pin: g.in[i], o: g.out, rail: model.isPos(pin) ? V : "0 V" }), { slot: g.in[i], fixed: "on" });
            return;
          }
          if (meantSupply(pin)) return;
          if (netPins(pin).some(function (q) { return q !== pin && isOutput(q); })) return;
          if (alone(o) && ins.every(tied)) return;                 // a spare gate, tied through a resistor
          if (stuck(pin, g.in[i])) return;
          var far = farLoose(pin); if (far) { excused[far] = 1; add("C10", 1, b, pins[far].comp, fill(WORDS.C10.far, { r: pins[far].comp, id: id, pin: g.in[i], V: V }), { slot: g.in[i] }); return; }
          var rest = { rest: true, sw: [] };
          if (!reach(pin, true, rest) && !reach(pin, false, { rest: true }) && rest.sw.length) {
            var w = pullWords(rest.sw), k = parts[w.sw]; w.id = id; w.pin = g.in[i];
            /* a changeover switch with one side loose: that side may be what is missing */
            var spareLeg = w.known && k.kind === "switch" && k.pins.length === 3 && k.pins.filter(alone)[0];
            if (spareLeg) { w.leg = w.sw + "'s " + legWords(model, spareLeg); add("C9", 1, k.board, w.sw, fill(WORDS.C10.side, w), { slot: pins[spareLeg].pin }); return; }
            add("C10", 1, b, id, fill(!w.known ? WORDS.C10.held : k.kind !== "button" ? WORDS.C10.toggle : opens(w.sw) ? WORDS.C10.buttonNC : WORDS.C10.button, w), { slot: g.in[i], soft: 1 }); return; }
          var pads = []; if (!rest.sw.length && !reach(pin, true, { rest: true, pads: pads }) && !reach(pin, false, { rest: true, pads: [] }) && pads.length) {
            add("C10", 1, b, id, fill(WORDS.C10.pad, { id: id, pin: g.in[i], pad: pads[0], V: V }), { slot: g.in[i], soft: 1 }); return; }
          /* tied to one rail by a resistor alone: right for an input that is not needed, unless it fixes the gate's output */
          if (tied(pin) && !fixes(p.chip, model, pin)) {
            var by = netPins(pin).filter(function (q) { return partOf(q).kind === "resistor"; })[0], hi = partOf(by).pins.some(model.isPos);
            if (!alone(o)) add("C44", 1, b, id, fill(WORDS.C44.tie, { id: id, pin: g.in[i], r: pins[by].comp, rail: hi ? V : "0 V" }), { slot: g.in[i], level: 3, soft: 1 });
            return;
          }
          never(pin, id, g.in[i]);
        });
        if (alone(o) && !ins.some(alone) && !ins.every(tied))
          add("C11", 1, b, id, fill(WORDS.C11.all, { id: id, pin: g.out }), { slot: g.out });
      });
      if (loose.length) {
        loose.sort(function (x, y) { return x - y; });
        add("C21", 1, b, id, fill(loose.length === 1 ? WORDS.C21.single : ci.gates[0].in.length === loose.length ? WORDS.C21.one : WORDS.C21.many,
                                  { id: id, pins: loose.join(", ") }));
      }
    }

    /* Does this input, held at one level, hold the gate's output too?  A NOT gate always; AND at 0, OR at 1. */
    function fixes(chip, m, pin) {
      var up = m.isPos(pin) || (!m.isNeg(pin) && netPins(pin).some(function (q) { return partOf(q).kind === "resistor" && partOf(q).pins.some(m.isPos); }));
      return /04$/.test(chip) || (/0[08]$/.test(chip) && !up) || (/(32|02)$/.test(chip) && up);
    }

    /* C39: a 555 with its timing resistors on pins 6 and 7 needs a capacitor there, and a way to charge it.  A 555 with
       pin 7 free, or not joined to pin 6 through resistors, is not being used as a timer, so nothing is said. */
    function drains(from, id) {
      var seen = {}, hit = false;
      (function walk(x) {
        var root = model.closedOf(x); if (hit || seen[root] || model.isPos(x)) return; if (model.isNeg(x)) { hit = true; return; } seen[root] = 1;
        byRoot[root].forEach(function (q) { var o = partOf(q); if (isOutput(q) || (o.kind === "pad" && loosePad(q)) || o.kind === "npn" || o.kind === "mosfet" || o.kind === "strip" || o.kind === "terminal") hit = true; if (RESISTIVE[o.kind] || o.kind === "diode") o.pins.forEach(function (y) { if (y !== q) walk(y); }); });
        throws.forEach(function (t) { if (model.closedOf(t[0]) === root) walk(t[1]); else if (model.closedOf(t[1]) === root) walk(t[0]); });
      })(from);
      return hit;
    }
    // a capacitor and a way to charge it on this net: the timing parts of a 555
    function timed(pin) { return !model.isPos(pin) && !model.isNeg(pin) && byRoot[model.closedOf(pin)].some(function (q) { return /cap$|^capacitor$/.test(partOf(q).kind); }) && reach(pin, true); }
    function timing(id, b) {
      var six = id + ".6", seven = id + ".7", zone = {}, cap = false, open = false;
      /* pin 7 left out: the capacitor on pin 6 charges and has no way to empty.  A timer that charges and empties through its
         output does not use pin 7, and nor does a divider with a capacitor across it. */
      if (alone(seven) && !alone(six) && !model.isPos(six) && !model.isNeg(six)) {
        var caps = byRoot[model.closedOf(six)].some(function (q) { return /cap$|^capacitor$/.test(partOf(q).kind); });
        if (caps && !drains(six, id)) add("C39", 1, b, id, fill(WORDS.C39.empty, { id: id }), { slot: "7", soft: 1 });
        return;
      }
      if (alone(six) || alone(seven) || model.isPos(seven) || model.isNeg(seven) || model.isPos(six) || model.isNeg(six)) return;
      (function walk(x) {
        var root = model.closedOf(x); if (zone[root] || model.isPos(x) || model.isNeg(x)) return; zone[root] = 1;
        byRoot[root].forEach(function (q) {
          var o = partOf(q); if (o.kind === "capacitor" || o.kind === "ecap") cap = true;
          if ((o.kind === "pad" && loosePad(q)) || o.kind === "terminal" || o.kind === "strip") open = true;
          if (RESISTIVE[o.kind] || o.kind === "diode") o.pins.forEach(function (y) { if (y === q) return; if (alone(y)) open = true; walk(y); });
        });
        throws.forEach(function (t) { if (model.closedOf(t[0]) === root) walk(t[1]); else if (model.closedOf(t[1]) === root) walk(t[0]); });
      })(six);
      if (open || !zone[model.closedOf(seven)] || out.some(function (m) { return m.code === "C10" && m.part === id && m.slot === "6"; })) return;
      if (!cap) add("C39", 1, b, id, fill(WORDS.C39.cap, { id: id }), { slot: "cap", soft: 1 });
      if (!reach(seven, true)) add("C39", 1, b, id, fill(WORDS.C39.feed, { id: id, V: V }), { slot: "7", soft: 1 });
    }

    /* The common leg and the colour legs of each multi-colour LED, as its data sheet numbers them. */
    var MULTI_LED = {
      "led-rgb-sq": { common: "1", colours: [["4", "red"], ["3", "green"], ["2", "blue"]] },
      "led-rgb-rd": { common: "2", colours: [["1", "red"], ["3", "blue"], ["4", "green"]] },
      "led-bi-3":   { common: "2", colours: [["1", "red"], ["3", "green"]] }
    };
    var diodes = Object.keys(parts).filter(function (id) { return parts[id].kind === "diode"; });
    function railed(x) { return model.isPos(x) || model.isNeg(x); }
    /* Which way can current go through a load?  Worked from the states of what joins its two ends to the rails: a switch or a relay
       contact in one position at a time, a transistor that is on, and passing current only the way its type does.
       routes() lists the ways from one end to a rail, each with the nets it uses and the position each device has to be in.  Two of
       them can happen together when no device is needed in two positions and they share no net (sharing one would be a short).
         try.net, try.up  a net taken as joined to that rail        try.loose  nets that may yet go to either rail */
    var ROUTE_STEPS = 4000, LOW_OHMS = 100;      // a series resistor below this still lets a load run
    function loadPins(id) { var p = parts[id]; return p.kind === "relay" ? [id + ".2", id + ".9"] : /^(motor|solenoid|buzzer)$/.test(p.kind) && p.pins.length === 2 ? p.pins : null; }
    function device(id) {        // relays with their coils side by side change over together
      var c = [id + ".2", id + ".9"]; return parts[id].kind !== "relay" || alone(c[0]) || alone(c[1]) ? id : "coil " + c.map(function (q) { return pins[q].net; }).sort().join(" ");
    }
    /* every step out of a net: fn(pin it leads to, device or null, position).  up: towards +V, so against the current; null: either way */
    function steps(root, up, own, fn) {
      byRoot[root].forEach(function (q) {
        var c = pins[q].comp, p = parts[c], k = p.kind, pn = pins[q].pin, to; if (c === own) return;
        if (k === "fuse" || (k === "resistor" && P.ohms(p.value) <= LOW_OHMS)) p.pins.forEach(function (y) { if (y !== q) fn(y, null); });
        else if (k === "diode") { if (up !== null && pn === (up ? "k" : "a")) fn(c + (up ? ".a" : ".k"), null); }
        else if (k === "npn" || k === "pnp") {
          if (pn === "b") return;
          to = pn === "c" ? "e" : "c"; if (up === null || pn === ((k === "npn") === up ? "e" : "c")) fn(c + "." + to, c, 1);
        }
        else if (k === "mosfet" && pn !== "g") fn(c + (pn === "d" ? ".s" : ".d"), c, 1);      // backwards it passes current through its own diode
      });
      throws.forEach(function (t, i) { if (parts[t[2]].kind === "relay" || t[2] !== own) {
        if (model.closedOf(t[0]) === root) fn(t[1], device(t[2]), t[1].split(".").pop()); else if (model.closedOf(t[1]) === root) fn(t[0], device(t[2]), t[1].split(".").pop()); } });
    }
    function routes(from, up, own, t, count) {
      var out = [], past = {}; loadPins(own).forEach(function (q) { if (q !== from) past[model.closedOf(q)] = 1; });      // the way past the load itself is not a way to it
      (function walk(id, nets, set) {
        var root = model.closedOf(id); if (nets[root] || count.n > ROUTE_STEPS) return; count.n++;
        if (model.isPos(id) || model.isNeg(id)) { if (up ? model.isPos(id) : model.isNeg(id)) out.push({ nets: nets, set: set }); return; }
        if (t.loose && t.loose[root]) { out.push({ nets: nets, set: set }); return; }
        if (root === t.net) { if (up === t.up) out.push({ nets: nets, set: set }); return; }
        nets = Object.assign({}, nets); nets[root] = 1;
        byRoot[root].forEach(function (q) { var c = partOf(q).chip, s; if (!isOutput(q) || (c === "555" && pins[q].pin === "7" && up)) return; s = Object.assign({}, set); s[q] = up; out.push({ nets: nets, set: s }); });
        steps(root, up, own, function (y, dev, at) {
          if (dev !== null && set[dev] !== undefined && set[dev] !== at) return;
          var s = set; if (dev !== null) { s = Object.assign({}, set); s[dev] = at; } walk(y, nets, s);
        });
      })(from, past, {});
      return out;
    }
    /* { fwd: from its first pin to its second, rev: the other way, lost: too many ways to go through them all } */
    function runs(id, t) {
      var x = loadPins(id), ends = x.map(function (q) { return String(model.closedOf(q)); }), count = { n: 0 }, r = x.map(function (q) { return { up: routes(q, true, id, t, count), dn: routes(q, false, id, t, count) }; });
      var pairs = r[0].up.length * r[1].dn.length + r[1].up.length * r[0].dn.length;
      if (count.n > ROUTE_STEPS || pairs > 200000) return { lost: true };
      var meet = function (l, m) { return l.some(function (y) { return m.some(function (z) {
        return !Object.keys(y.nets).some(function (n) { return z.nets[n] && n !== ends[0] && n !== ends[1]; }) && !Object.keys(y.set).some(function (d) { return z.set[d] !== undefined && z.set[d] !== y.set[d]; }); }); }); };
      return { fwd: meet(r[0].up, r[1].dn), rev: meet(r[1].up, r[0].dn), up: r.map(function (q) { return q.up.length > 0; }), dn: r.map(function (q) { return q.dn.length > 0; }) };
    }
    // the nets an end gets to through its devices, with the devices that lead into each
    function around(from, own) {
      var into = {}, seen = {};
      (function walk(id) {
        var root = model.closedOf(id); if (seen[root] || railed(id)) return; seen[root] = 1;
        steps(root, null, own, function (y, dev) { var r = model.closedOf(y); if (railed(y)) return; if (dev !== null && !seen[r]) (into[r] = into[r] || []).push(dev); walk(y); });
      })(from);
      return into;
    }
    /* way[id]: "two", current can go through it both ways; "open", it could with one more link, open[id]; "one"; "lost", too many states to
       say.  now[id]: what runs() found.  band[id]: the lead a diode's band goes to, only where that is certain.  An end wired straight to
       a rail makes it so, whatever is still to be joined.  A motor with neither end on a rail may be meant to run both ways, so there it
       is left out.  For the others it is enough that they run one way, and that no loose contact could change that. */
    var way = {}, now = {}, band = {}, open = {}, cut = {};
    Object.keys(parts).forEach(function (id) {
      var x = loadPins(id); if (!x || alone(x[0]) || alone(x[1]) || model.sameNet(x[0], x[1])) return;
      var r = now[id] = runs(id, {}), solid = model.straightTo(x[0], true) || model.straightTo(x[1], false) ? 0 : model.straightTo(x[1], true) || model.straightTo(x[0], false) ? 1 : null;
      way[id] = r.lost ? "lost" : r.fwd && r.rev ? "two" : "one"; if (r.lost) { if (solid !== null) band[id] = x[solid]; return; } if (way[id] === "two") return;
      cut[id] = x.filter(function (q, i) { return !r.up[i] && !r.dn[i]; })[0];
      if (solid !== null) { band[id] = x[solid]; return; }
      if (parts[id].kind !== "motor" && (r.fwd || r.rev) && !unfinished(id)) band[id] = x[r.fwd ? 0 : 1];
      var A = around(x[0], id), B = around(x[1], id);
      Object.keys(A).some(function (n) {
        if (!B[n] || !byRoot[n] || x.some(function (q) { return n === String(model.closedOf(q)); }) || !A[n].some(function (d) { return B[n].some(function (e) { return e !== d; }); })) return false;
        return [true, false].some(function (up) { var t = runs(id, { net: model.closedOf(byRoot[n][0]), up: up }); if (!t.fwd || !t.rev) return false; way[id] = "open"; delete band[id]; open[id] = { net: byRoot[n], up: up }; return true; });
      });
    });
    // it can run both ways, or it is not certain that it cannot
    function unsure(id) { return !!way[id] && (way[id] === "two" || !band[id]); }
    /* it runs one way now, but with the contacts and legs of its drive that have nothing on them joined to a rail it could run both ways */
    function unfinished(id) {
      var x = loadPins(id), C = Object.assign({}, around(x[0], id), around(x[1], id)), blank = { n: 0 }, loose = {}, r;
      Object.keys(C).forEach(function (n) {
        var on = byRoot[n]; if (!on || x.some(function (y) { return model.sameNet(y, on[0]); })) return;
        if (on.every(function (y) { return /^(button|switch|relay|npn|pnp|mosfet|fuse|diode)$/.test(partOf(y).kind); }) && !routes(on[0], true, id, {}, blank).length && !routes(on[0], false, id, {}, blank).length) loose[model.closedOf(on[0])] = 1; });
      r = runs(id, { loose: loose }); return !!r.lost || (r.fwd && r.rev);
    }
    function across(id) { var x = loadPins(id); return diodes.filter(function (d) { return (model.sameNet(d + ".a", x[0]) && model.sameNet(d + ".k", x[1])) || (model.sameNet(d + ".a", x[1]) && model.sameNet(d + ".k", x[0])); }); }
    function toItsRail(d, x) { return (model.sameNet(d + ".a", x) && model.isPos(d + ".k")) || (model.sameNet(d + ".k", x) && model.isNeg(d + ".a")); }
    // four diodes, one from each end to each rail, look after a load whichever way it runs
    function caged(id) { return loadPins(id).every(function (x) { return [".k", ".a"].every(function (e) { return diodes.some(function (d) { return toItsRail(d, x) && railed(d + e); }); }); }); }
    // the load that can run both ways, or has all four, and whose lead this diode joins to a rail
    function clamp(d) { return Object.keys(way).filter(function (id) { return (unsure(id) || caged(id)) && loadPins(id).some(function (x) { return (model.sameNet(d + ".a", x) && railed(d + ".k")) || (model.sameNet(d + ".k", x) && railed(d + ".a")); }); })[0]; }
    // a diode from the lead of such a load to anywhere but its other lead: it is there to block, whether or not its rail is joined yet
    function bridges(d) { return Object.keys(way).some(function (id) { if (!unsure(id) && !caged(id)) return false; var on = function (x) { return loadPins(id).some(function (y) { return model.sameNet(d + "." + x, y); }); }; return on("a") !== on("k"); }); }
    function loadChecks(id, p, a, k) {
      var x = loadPins(id), over = across(id), buzzer = p.kind === "buzzer", motor = p.kind === "motor", r = now[id], about = { load: id };
      if (!way[id]) return;            // a loose leg, or both on one net: another message names it, and nothing can be told of a diode yet
      if (unsure(id)) {
        // a diode from a lead to the wrong rail, where the lead does get to the other rail
        diodes.forEach(function (d) { if (clamp(d) === id && x.some(function (q, i) { return (model.isNeg(d + ".k") && model.sameNet(d + ".a", q) && (r.up || [])[i]) || (model.isPos(d + ".a") && model.sameNet(d + ".k", q) && (r.dn || [])[i]); }))
          add("C32", 1, parts[d].board, d, fill(WORDS.C32.diode, { id: d, V: V }), about); });
        var shorts = over.filter(function (d) { return model.sameNet(d + ".a", x[0]) ? r.fwd : r.rev; });
        shorts.forEach(function (d) { add("C32", 1, parts[d].board, d, fill(way[id] !== "two" ? WORDS.C32.now : motor ? WORDS.C32.both : WORDS.C32.bothCoil, { id: d, load: id, V: V }), about); });
        if (way[id] === "two" || shorts.length || buzzer || sup.pos === null || sup.neg === null) return;
        if (over.length ? (r.fwd || r.rev) && (!motor || !unfinished(id)) : caged(id) && !((r.fwd || r.rev) && motor)) return;
        // for a coil, a missing link is enough to say
        add("C47", 1, p.board, id, fill(WORDS.C47[!over.length && caged(id) ? "four" : motor ? (over.length ? "fitted" : "none") : over.length ? "coilFitted" : "coil"], { id: id, d: over[0] }), { load: id, wait: !motor });
        return;
      }
      if (!over.length && (buzzer || caged(id))) return;
      // both leads the same colour: the track it is on says which
      var lead = id + "'s " + legWords(model, band[id]); if (x.every(function (q) { return legWords(model, q) === legWords(model, x[0]); })) lead += fill(WORDS.names.on, { t: letter(pins[band[id]].hole) });
      var driver = [a, k].some(function (x) { return netPins(x).some(function (q) { return /^(npn|pnp|mosfet)$/.test(partOf(q).kind); }); });
      if (!over.length) {
        /* a diode that has one leg on this load and the other somewhere else.  A leg on a rail is shared by others, so it does not count. */
        var own = diodes.filter(function (d) { return !clamp(d); }), near = own.filter(function (d) { return ["a", "k"].some(function (x) { var q = d + "." + x; return !model.isPos(q) && !model.isNeg(q) && (model.sameNet(q, a) || model.sameNet(q, k)); }); })[0] ||
                   own.filter(function (d) { return alone(d + ".a") !== alone(d + ".k") && ["a", "k"].some(function (x) { return model.sameNet(d + "." + x, a) || model.sameNet(d + "." + x, k); }); })[0];
        /* on a rail with this load, and only ever blocking: it is there for a load, and it is across none */
        near = near || own.filter(function (d) {
          return ((model.isPos(d + ".k") && (model.isPos(a) || model.isPos(k))) || (model.isNeg(d + ".a") && (model.isNeg(a) || model.isNeg(k)))) && !Object.keys(parts).some(function (o) {
            var l = parts[o]; if (!/^(motor|relay|solenoid)$/.test(l.kind)) return false;
            var x = o + "." + (l.kind === "relay" ? "2" : pins[l.pins[0]].pin), y = o + "." + (l.kind === "relay" ? "9" : pins[l.pins[1]].pin);
            return (model.sameNet(d + ".a", x) && model.sameNet(d + ".k", y)) || (model.sameNet(d + ".a", y) && model.sameNet(d + ".k", x)); });
        })[0];
        var idle = !near && own.filter(function (d) { return !Object.keys(parts).some(function (o) { var l = parts[o]; if (!/^(motor|relay|solenoid)$/.test(l.kind)) return false;
          var x = o + "." + (l.kind === "relay" ? "2" : pins[l.pins[0]].pin), y = o + "." + (l.kind === "relay" ? "9" : pins[l.pins[1]].pin); return (model.sameNet(d + ".a", x) && model.sameNet(d + ".k", y)) || (model.sameNet(d + ".a", y) && model.sameNet(d + ".k", x)); }); })[0];
        if (idle) add("C5", 1, p.board, id, fill(WORDS.C5.none, { d: idle, id: id }), about);
        else if (near) add("C5", 1, p.board, near, fill(WORDS.C5.half, { d: near, id: id }), { slot: id, soft: 1, load: id });
        else add("C5", 1, p.board, id, fill(p.kind === "relay" ? WORDS.C5.relay : driver ? WORDS.C5.load : WORDS.C5.free, { id: id, lead: lead }), { load: id, wait: !x.some(function (q) { return model.straightTo(q, true) || model.straightTo(q, false); }) });
      }
      var beside = [a, k].reduce(function (l, x) { var on = netPins(x).map(function (q) { return partOf(q).kind; }); return on.indexOf("supply") < 0 ? l.concat(on) : l; }, []);
      var by = driver ? "npn" : beside.some(function (z) { return z === "switch" || z === "button"; }) ? "sw" : p.kind !== "relay" && beside.indexOf("relay") >= 0 ? "relay" : "on";
      over.forEach(function (d) {
        if (!((model.isPos(d + ".a") && !model.isPos(d + ".k")) || (model.isNeg(d + ".k") && !model.isNeg(d + ".a")) || model.sameNet(d + ".a", band[id]))) return;
        var both = model.isNeg(d + ".k") && !turnHelps(d, [id]);      // the load is on 0 V as well, so turning the diode would not make it run
        add("C6", 1, parts[d].board, d, fill(both ? WORDS.C6.both : WORDS.C6.all, { id: d, load: both ? id : WORDS.loads[p.kind], V: V, lead: lead, when: WORDS.C6[by] }), both ? { level: 2, load: id } : about);
      });
    }

    /* An electrolytic that has its stripe above its + leg in some state of the circuit.  Both legs must be held at a voltage, or nothing is
       said.  Up to about 1 V the wrong way does no harm to an aluminium one (makers' guides give 1 V to 1.5 V). */
    var solved; function dc() { if (solved === undefined) solved = trial ? null : P.solve(model); return solved; }
    function reversed(t, id) { return !!t.dc && t.dc.states.some(function (st) { return st.fixed(id + ".+") && st.fixed(id + ".-") && st.v(id + ".-") - st.v(id + ".+") > 1.2; }); }

    /* From one transistor's collector or drain to another's base, as in a two-transistor astable.  The base stays under 1 V and the
       collector goes up to the supply, so the + leg goes to the collector.  No steady state of the circuit shows this.
       wait: whether or not the collector can get to the supply yet. */
    function coupled(id, wait) {
      var base = netPins(id + ".+").filter(function (q) { return partOf(q).kind === "npn" && pins[q].pin === "b" && model.isNeg(pins[q].comp + ".e"); })[0];
      return !!base && netPins(id + ".-").some(function (q) { return /^(npn|mosfet)$/.test(partOf(q).kind) && /^[cd]$/.test(pins[q].pin) && pins[q].comp !== pins[base].comp; }) && (wait || reach(id + ".-", true, { own: id }));
    }
    // turned round, it has its voltage the right way in every state, and a timer that needs it has it
    function turnsWell(id) { if (trial) return true; var t = tryOut(ends(id)); return turnHelps(id, []) && !reversed(t, id) && !(t.said || []).some(function (m) { return m.code === "C39"; }); }
    // a transistor with its load on the emitter side: the load limits the base current, so the base needs no resistor of its own
    function gentle(id) { return !model.isNeg(id + ".e") && !!dc() && dc().states.length > 0 && dc().states.every(function (st) { return (st.i[id + ".b"] || 0) <= BASE_MAX; }); }

    // is there anything on the project that is there to change an output?
    var changes = Object.keys(parts).some(function (id) { var k = parts[id].kind; return /^(ldr|thermistor|preset|button|relay)$/.test(k) || (k === "switch" && parts[id].signal !== false && throws.some(function (t) { return t[2] === id; })) || (k === "chip" && !!chipInfo(parts[id])); });
    function partChecks(id) {
      var p = parts[id], b = p.board, ci = chipInfo(p), pin = function (x) { return id + "." + x; };
      if (along[id]) return;
      if (ci) { chipChecks(id, p, ci); return; }
      if (p.kind === "chip") { add("C28", 1, b, id, fill(WORDS.C28.all, { id: id, value: p.value || "" })); return; }
      if (shortedPart(id, p)) { dead[id] = true; return; }
      var joined = function (x, y, a, z) {
        if (alone(pin(x)) || !model.sameNet(pin(x), pin(y)) || model.isPos(pin(x)) || model.isNeg(pin(x))) return false;
        add("C45", 1, b, id, fill(WORDS.C45.legs, { id: id, a: a, b: z }), { slot: x }); return true;
      };
      // its load leg gets to both rails and its control leg does not: they may have been changed over
      var legsSwapped = function (y, a, z) { return !alone(pin(y)) && !model.isPos(pin(y)) && !model.isNeg(pin(y)) && ((reach(pin(y), true, { own: id }) && reach(pin(y), false, { own: id })) || netPins(pin(a.charAt(0))).some(function (q) { return /^(led|motor|solenoid|relay|lamp|buzzer)$/.test(partOf(q).kind); })) ? fill(WORDS.C44.legs, { id: id, a: a, b: z }) : ""; };
      // its emitter or source is on +V and its other leg goes on towards 0 V: it is on the + side, with its load below it
      var highSide = function (y, z) { return model.isPos(pin(y)) && !railed(pin(z)) && !alone(pin(z)) && reach(pin(z), false, { own: id }); };
      switch (p.kind) {
        case "ecap":
          if (swapped[b]) break;
          if (model.isNeg(pin("+"))) add("C3", 1, b, id, fill(!alone(pin("-")) && reach(pin("-"), true, { own: id }) && turnsWell(id) ? WORDS.C3.plus : WORDS.C3.check, { id: id, V: V }));
          else if (model.isPos(pin("-"))) add("C3", 1, b, id, fill(WORDS.C3.minus, { id: id, V: V }));
          else if (facesBack(id, "+", "-") && turnsWell(id)) add("C3", 1, b, id, fill(WORDS.C3.between, { id: id, V: V }), { soft: 1, near: beside(id) });
          else if (coupled(id)) add("C3", 1, b, id, fill(WORDS.C3.between, { id: id, V: V }), { soft: 1, near: beside(id) });
          else if (reversed({ dc: dc() }, id)) add("C3", 1, b, id, fill(WORDS.C3.reverse, { id: id, V: V }), { near: beside(id) });
          break;
        case "led":
          /* with its anode on 0 V or its cathode on +V it can never light, whatever is in series with it */
          var none = model.isNeg(pin("a")) ? "low" : model.isPos(pin("k")) ? "high" : null, onDriver = netPins(pin(none === "low" ? "k" : "a")).some(function (q) { return /^(npn|mosfet)$/.test(partOf(q).kind); });
          /* its anode only gets to 0 V through a chip's output: an LED from +V turned round, or one to 0 V with its cathode in the wrong place */
          var faced = facesBack(id, "a", "k"), turn = faced && !(none === "low" && onDriver) && pulls(pin("a"), id, false, true);
          var gateOut = netPins(pin("k")).filter(isOutput)[0];
          var both = none && faced ? cures(id, none === "low" ? "a" : "k", none === "low" ? "+" : "-") : {};
          if (both.move && both.turn) add("C23", 1, b, id, fill(none === "low" ? WORDS.C23.eitherLow : WORDS.C23.either, { id: id, V: V }), { soft: 1 });
          else if (both.move) add("C23", 1, b, id, fill(WORDS.C23[none], { id: id, V: V }));
          else if (turn && gateOut) add("C23", 1, b, id, fill(WORDS.C23.out, { id: id, V: V, ic: pins[gateOut].comp, pin: pins[gateOut].pin }), { soft: 1 });
          else if (turn && turnHelps(id)) add("C23", 1, b, id, fill(WORDS.C23.led, { id: id, V: V }) , { soft: 1 });
          else if (none || faced) add("C23", 1, b, id, fill(WORDS.C23[none || "faces"], { id: id, V: V }));
          else if (unprotected(pin("a"), pin("k"))) add("C4", 1, b, id, fill(WORDS.C4.led, { id: id }));
          break;
        case "led-bi":         // two legs, red and green back to back: one check, as a plain LED
          if (unprotected(pin("1"), pin("2")) || unprotected(pin("2"), pin("1"))) add("C4", 1, b, id, fill(WORDS.C4.led, { id: id }));
          break;
        case "led-rgb":        // every colour leg is checked against the common leg (C4)
          var legs = MULTI_LED[p.footprint] || MULTI_LED["led-rgb-sq"];
          var cm = pin(legs.common), minus = p.footprint !== "led-rgb-sq";       // the round and the 2-colour ones share the cathode
          if (minus ? model.isPos(cm) || (pulls(cm, id, true) && !pulls(cm, id, false)) : model.isNeg(cm) || (pulls(cm, id, false) && !pulls(cm, id, true))) {
            add("C23", 1, b, id, fill(WORDS.C23.common, { id: id, pin: legs.common, sign: minus ? "\u2212" : "+", rail: minus ? V : "0 V", to: minus ? "0 V" : V })); break; }
          legs.colours.forEach(function (c) {
            if (minus ? unprotected(pin(c[0]), cm) : unprotected(cm, pin(c[0])))
              add("C4", 1, b, id, fill(WORDS.C4.colour, { id: id, colour: c[1] }), { slot: c[1] });
          });
          break;
        case "relay":
          loadChecks(id, p, pin("2"), pin("9"));
          break;
        case "diode":           // one that only ever blocks is there to protect a load
          var on = byRoot[model.closedOf(pin("a"))], ka = model.closedOf(pin("k"));
          if (!bridges(id) && !alone(pin("a")) && !alone(pin("k")) && !["a", "k"].every(function (x) { return netPins(pin(x)).some(function (q) { return partOf(q).kind === "supply"; }); }) && facesBack(id, "a", "k") && reach(pin("k"), true, { own: id, rest: false }) &&
              !on.some(function (q) { return pins[q].comp !== id && partOf(q).kind !== "chip" && partOf(q).kind !== "supply" && partOf(q).pins.some(function (x) { return model.closedOf(x) === ka; }); }))
            add("C5", 1, b, id, fill(WORDS.C5.idle, { id: id }), { slot: "idle", level: 3, soft: 1 });
          break;
        case "buzzer":
          if (facesBack(id, "+", "-")) add("C23", 1, b, id, fill(!(model.isNeg(pin("+")) && cures(id, "+", "+").move) && turnHelps(id) ? WORDS.C23.buzzer : WORDS.C23.buzzerLegs, { id: id, V: V }), { soft: 1 });
          if (p.pins.length === 2) loadChecks(id, p, pin("+"), pin("-"));
          break;
        case "motor": case "solenoid":
          if (p.pins.length === 2) loadChecks(id, p, p.pins[0], p.pins[1]);
          break;
        case "npn": case "pnp":
          if (p.kind === "npn" && (model.isNeg(pin("c")) || model.isPos(pin("e"))))
            add("C23", 1, b, id, fill(model.isNeg(pin("c")) && !model.isNeg(pin("e")) && !alone(pin("e")) && reach(pin("e"), true, { own: id, off: true }) && turnHelps(id) ? WORDS.C23.npn : highSide("e", "c") ? WORDS.C23.highLeg : WORDS.C23.npnLeg, { id: id, leg: model.isNeg(pin("c")) ? "collector" : "emitter", rail: model.isNeg(pin("c")) ? "0 V" : V }));
          if (joined("b", "c", "base", "collector")) { /* said */ }
          else if (driven(pin("b")) && !gentle(id)) {
            /* it has its resistor, and something else reaches the base without going through it */
            var br = netPins(pin("b")).filter(function (q) { var o = partOf(q), x = o.kind === "resistor" && o.pins.filter(function (y) { return y !== q; })[0]; return x && !model.isNeg(x) && !alone(x) && !model.sameNet(x, q) && reach(x, true, { own: o.id }); })[0];
            var bx = br && (model.isPos(pin("b")) ? null : (throwsFrom(pin("b")).filter(function (h) { return h.pos; }).map(function (h) { return h.sw; })[0] || netPins(pin("b")).filter(isOutput).map(function (q) { return pins[q].comp + " pin " + pins[q].pin; })[0]));
            var hold = throwsFrom(pin("b")).filter(function (h) { return h.pos && parts[h.sw].kind === "relay"; }).map(function (h) { return h.sw; })[0];
            add("C7", 1, b, id, fill(bx ? WORDS.C7.past : hold ? WORDS.C7.relay : WORDS.C7.base, { id: id, r: br && pins[br].comp, x: bx || hold }));
          }
          else if (p.kind === "npn" && !alone(pin("b"))) {
            if (model.isNeg(pin("b"))) add("C44", 1, b, id, fill(WORDS.C44.tied, { id: id, leg: "base", rail: "0 V", way: "on" }), { slot: "b" });
            else if (!stuck(pin("b"), "b") && !reach(pin("b"), true)) add("C44", 1, b, id, fill(WORDS.C44.base, { id: id, V: V }) + legsSwapped("c", "base", "collector"), { slot: "b", soft: 1 });
            else if ((function () { var h = { start: true, relays: [] }; if (reach(pin("b"), true, h)) return false; h = h.relays.filter(function (r) { return model.sameNet(r + ".9", pin("c")) || model.sameNet(r + ".2", pin("c")); })[0];
              if (h) add("C44", 1, b, id, fill(WORDS.C44.start, { id: id, r: h, V: V }), { slot: "b", soft: 1 }); return !!h; })()) { /* said */ }
            else if (!model.isPos(pin("c")) && reach(pin("b"), true, { rest: true, always: true, off: true, own: id }) && !reach(pin("b"), false, { own: id })) {
              /* an LDR or a thermistor to the base can switch a transistor without a divider, but only just */
              var up = {}; reach(pin("b"), false, { own: id, seen: up });
              var senses = Object.keys(up).some(function (r) { return byRoot[r].some(function (q) { return /^(ldr|thermistor)$/.test(partOf(q).kind); }); });
              add("C44", 1, b, id, fill(senses ? WORDS.C44.dark : WORDS.C44.lit, { id: id, V: V }) + (senses ? "" : legsSwapped("c", "base", "collector")), { slot: "b", level: senses || !changes ? 3 : 2, soft: 1, fixed: senses ? "may" : "on" });
            }
          }
          break;
        case "mosfet":
          if (model.isNeg(pin("d")) || model.isPos(pin("s")))
            add("C23", 1, b, id, fill(model.isNeg(pin("d")) && !model.isNeg(pin("s")) && !alone(pin("s")) && reach(pin("s"), true, { own: id, off: true }) && turnHelps(id) ? WORDS.C23.mosfet : highSide("s", "d") ? WORDS.C23.highLeg : WORDS.C23.mosfetLeg, { id: id, leg: model.isNeg(pin("d")) ? "drain" : "source", rail: model.isNeg(pin("d")) ? "0 V" : V }));
          var gate = pin("g"), at = { rest: true, sw: [] };
          if (joined("g", "d", "gate", "drain")) { /* said */ }
          else if (model.isNeg(gate) && p.footprint === "mosfet-3" && !railed(pin("s")) && !alone(pin("s")) && turnHelps(id)) add("C23", 1, b, id, fill(WORDS.C23.mosfetGate, { id: id }));
          else if (model.isPos(gate) || model.isNeg(gate)) add("C44", 1, b, id, fill(WORDS.C44.tied, { id: id, leg: "gate", rail: model.isPos(gate) ? V : "0 V", way: model.isPos(gate) ? "off" : "on" }), { slot: "g" });
          else if (driven(gate)) add("C7", 1, b, id, fill(WORDS.C7.gate, { id: id }), { level: 3 });
          if (model.sameNet(gate, pin("d")) || alone(gate) || model.isPos(gate) || model.isNeg(gate) || stuck(gate, "g")) { /* said already */ }
          else if (!reach(gate, true, at) && !reach(gate, false, { rest: true }) && at.sw.length) {
            var pw = pullWords(at.sw), sw = pw.sw; pw.id = id;
            if (pw.known) add("C10", 1, b, id, fill(parts[sw].kind !== "button" ? WORDS.C10.gateToggle : opens(sw) ? WORDS.C10.gateNC : WORDS.C10.gate, pw), { slot: "g", soft: 1 });
            else if (oneRail(gate)) add("C44", 1, b, id, fill(oneRail(gate) === "-" ? WORDS.C44.on : WORDS.C44.off, { id: id, V: V }), { slot: "g", soft: 1 });
          } else {
            /* held on by plain resistors alone: it may be meant, so it is advice.  With a sensor or a switch in the way it is a fault. */
            var lost = oneRail(gate), plain = lost === "-" && !changes;
            if (lost) add("C44", 1, b, id, fill(lost === "-" ? WORDS.C44.on : WORDS.C44.off, { id: id, V: V }) + legsSwapped("d", "gate", "drain"), plain ? { slot: "g", level: 3, soft: 1 } : { slot: "g", soft: 1 }); }
          if (/IRF520/i.test(String(p.value || "")) && sup.volts !== null && sup.volts < 7)
            add("C22", 1, b, id, fill(WORDS.C22.all, { id: id, volts: String(sup.volts) }));
          break;
      }
    }
    model.proj.boards.forEach(function (b) {
      b.parts.forEach(function (p) { partChecks(p.id); });
      b.offBoard.forEach(function (o) { partChecks(o.id); });
    });

    currents();

    /* C31, C32, C34 and the rest of C4: every way the current can go from a source to 0 V with no load on it.
       An LED drops about 2 V (3 V if blue or white), a diode or a base about 0.7 V.  A preset counts as 0 ohms, because it can be
       turned there, an LDR as 400 ohms and a thermistor as a tenth of its value, which is about as low as they go.
       Motors, lamps, buzzers and coils are loads, so a path stops at them.  Capacitors pass no steady current. */
    function valueWords(v) { v = String(v).trim(); return /^[\d.]+\s*[kKM]?$/.test(v) ? v.replace(/\s*([kKM]?)$/, " $1") + "\u03a9" : v; }
    function currents() {
      if (sup.pos === null || sup.neg === null) return;
      var told = {}, lit = {}, faint = {}, spare = {}, joints = [], outs = [], steps = 0, had = function (code, id) { return out.some(function (m) { return m.code === code && m.part === id; }); };
      var joint = function (id, a, b, x) { if (pins[a] && pins[b]) joints.push({ id: id, a: model.closedOf(a), b: model.closedOf(b), kind: x.kind, key: id + (x.colour ? ":" + x.colour : ""), name: x.colour ? id + "'s " + x.colour + " part" : id, v: x.v || 0, r: x.r || 0, vr: x.vr }); };
      throws.forEach(function (t) { joint(t[2], t[0], t[1], { kind: "switch" }); joint(t[2], t[1], t[0], { kind: "switch" }); });
      Object.keys(parts).forEach(function (id) {
        var p = parts[id], x = function (a) { return id + "." + a; }, r, both = function (a, b, o) { joint(id, a, b, o); joint(id, b, a, o); };
        if (dead[id]) return;
        if (p.kind === "led") joint(id, x("a"), x("k"), { kind: "led", v: /blue|white/i.test(String(p.value || "")) ? 3 : 2 });
        else if (p.kind === "led-bi") both(p.pins[0], p.pins[1], { kind: "led", v: 2 });
        else if (p.kind === "led-rgb") { var L = MULTI_LED[p.footprint] || MULTI_LED["led-rgb-sq"], cc = p.footprint !== "led-rgb-sq"; L.colours.forEach(function (c) { joint(id, x(cc ? c[0] : L.common), x(cc ? L.common : c[0]), { kind: "led", v: c[1] === "blue" ? 3 : 2, colour: c[1] }); }); }
        else if (p.kind === "ldr") both(p.pins[0], p.pins[1], { kind: "sensor", r: 400 });
        else if (p.kind === "thermistor") both(p.pins[0], p.pins[1], { kind: "sensor", r: (P.ohms(p.value) || 1e4) / 10 });
        else if (p.kind === "diode") joint(id, x("a"), x("k"), { kind: "diode", v: 0.7 });
        else if (p.kind === "npn") { joint(id, x("c"), x("e"), { kind: "on" }); joint(id, x("b"), x("e"), { kind: "base", v: 0.7 }); }
        else if (p.kind === "mosfet") joint(id, x("d"), x("s"), { kind: "on" });
        else if (p.kind === "loudspeaker") both(p.pins[0], p.pins[1], { kind: "speaker" });
        else if (p.kind === "resistor") { r = P.ohms(p.value); if (!isNaN(r)) both(p.pins[0], p.pins[1], { kind: "resistor", r: r }); }
        else if (p.kind === "preset") { var w = p.pins.filter(function (q) { return /\.(w|2)$/.test(q) && (pins[q].pin === "w" || p.offBoard); })[0]; p.pins.forEach(function (q) { if (w && q !== w) both(w, q, { kind: "preset", vr: id }); }); }
        else if (chipInfo(p) && !back[id] && !along[id]) chipInfo(p).outs.forEach(function (o) { outs.push(x(o)); });
      });
      var high = {}, low = {}, from0 = {}; high[sup.pos] = V; low[sup.neg] = "0 V";
      outs.forEach(function (o) { var r = model.closedOf(o); if (r !== sup.pos && r !== sup.neg) { high[r] = low[r] = o; from0[r] = o; } });
      /* C34 for a base: worked out for every way a current can get into it, whatever drives it */
      function baseCheck(way, from, volts, sum) {
        way.forEach(function (j, n) {
          if (j.kind !== "base" || !sum || told["b" + j.id] || had("C7", j.id)) return;
          var res = way.slice(0, n).filter(function (k) { return k.kind === "resistor"; }), r = res[res.length - 1], o = from0[from], chip = o && partOf(o).chip; if (!r) return;
          if (o && !canBe(o, true)) return;
          var max = chip === "741" ? OPAMP_MAX : o && chip !== "555" ? GATE_MAX : BASE_MAX; if (volts / sum <= max) return;
          told["b" + j.id] = 1; if (chip !== "741") told[r.id] = 1;
          if (chip === "741") add("C34", 3, parts[r.id].board, r.id, fill(WORDS.C34.opamp, { id: r.id, ic: pins[o].comp }), { level: 3 });
          else add("C34", 1, parts[r.id].board, r.id, fill(WORDS.C34.base, { id: r.id, q: j.id }));
        });
      }
      function found(way, from, to) {
        var of = function (k) { return way.filter(function (j) { return j.kind === k; }); }, led = of("led")[0], on = of("on"), sum = 0, volts = sup.volts === null ? 5 : sup.volts, rail = from === sup.pos && to === sup.neg;
        way.forEach(function (j) { sum += j.r; volts -= j.v; });
        of("led").forEach(function (j) { if (!spare[j.key] || spare[j.key].volts < volts) spare[j.key] = { volts: volts, id: j.id, need: way.reduce(function (a, k) { return a + k.v; }, 0), with: of("led").map(function (k) { return k.key; }), names: of("led").map(function (k) { return k.name; }) }; });
        baseCheck(way, from, volts, sum);
        if (led) {
          if (on.some(function (j) { return !reach(j.id + (parts[j.id].kind === "npn" ? ".b" : ".g"), true); }) || (from0[from] && !canBe(from0[from], true)) || (from0[to] && !canBe(from0[to], false))) return;      // that transistor or output never lets the current through
          var id = led.id, b = parts[id].board, vr = of("preset")[0], res = of("resistor");
          if (had("C4", id) || had("C23", id)) return;
          if (!sum) { if (volts > 0.2) add("C4", 1, b, id, fill(vr ? WORDS.C4.preset : WORDS.C4.led, { id: id, vr: vr && vr.vr })); return; }
          /* C36: under 1 mA by every way the current can go, and the resistor beside the LED is the reason */
          lit[led.key] = Math.max(lit[led.key] || 0, volts / sum);
          var k = way.indexOf(led), near = [way[k - 1], way[k + 1]].filter(function (j) { return j && j.kind === "resistor" && volts / j.r < 0.001; })[0];
          if (near && volts > 0.2) faint[led.key] = { id: near.id, name: led.name, use: [270, 330, 390, 470, 560, 680, 820, 1000].filter(function (r) { return volts / r <= 0.012; })[0] || 1000 };
          if (volts / sum > 0.0305 && res.length && !told[res[0].id]) { told[res[0].id] = 1;
            var min = [100, 120, 150, 180, 220, 270, 330, 390, 470, 560, 680, 820, 1000].filter(function (r) { return volts / r <= 0.02; })[0] || 1000;
            add("C34", 1, parts[res[0].id].board, res[0].id, fill(WORDS.C34.all, { id: res[0].id, led: led.name, mA: Math.round(volts / sum * 1000), min: min })); }
          return;
        }
        if (rail && of("resistor").length && of("resistor").length + of("switch").length === way.length) {
          if (!sum) { var z = of("resistor")[0].id; if (!told[z]) { told[z] = 1; add("C41", 1, parts[z].board, z, fill(WORDS.C41.zero, { id: z, V: V })); } return; }
          of("resistor").forEach(function (j) { var W = Math.pow(volts / sum, 2) * j.r; if (W < 0.26 || told[j.id]) return; told[j.id] = 1;
            if (W < 0.32 && of("resistor").length === 1) { add("C45", 1, parts[j.id].board, j.id, fill(WORDS.C45.cross, { id: j.id, W: W.toFixed(1) }), { slot: "cross", level: 1 }); return; }
            add("C41", 1, parts[j.id].board, j.id, fill(WORDS.C41.hot, { id: j.id, W: W < 1 ? W.toFixed(1) : W < 100 ? String(Math.round(W)) : "100" })); });
          return;
        }
        if (!sum && rail && of("preset").length && !of("speaker").length && !of("diode").length && !of("on").length) {
          var pot = of("preset")[0].id, q0 = of("base")[0]; if (told[pot] || (q0 && had("C7", q0.id))) return; told[pot] = 1;
          if (q0) add("C7", 1, parts[q0.id].board, q0.id, fill(WORDS.C7.preset, { id: q0.id, vr: pot }));
          else add("C32", 1, parts[pot].board, pot, fill(WORDS.C32.preset, { id: pot, V: V }));
          return;
        }
        if (!sum && rail && of("preset").length && on.length === 1 && !of("base").length && !of("diode").length && !of("speaker").length && !told[of("preset")[0].id]) {
          var pq = of("preset")[0].id; told[pq] = 1; add("C32", 1, parts[pq].board, pq, fill(WORDS.C32.presetOn, { id: pq, q: on[0].id, V: V })); return;
        }
        if (sum || !rail || of("preset").length || of("diode").some(function (j) { return had("C6", j.id); })) return;
        if (of("speaker").length) { if (!on.length && !of("diode").length && !told[of("speaker")[0].id]) { told[of("speaker")[0].id] = 1; add("C32", 1, parts[of("speaker")[0].id].board, of("speaker")[0].id, fill(WORDS.C32.speaker, { id: of("speaker")[0].id })); } return; }
        if (on.length) {
          // two transistors one above the other are not always on together, unless nothing else is joined between them
          for (var i = 0; i < way.length - 1; i++) if (on.length > 1 && model.nets.some(function (n) { return model.closedOf(n.pins[0]) === way[i].b && n.pins.length > 2; }) && !(way[i + 1].kind === "base")) return;
          var q = on[0].id; if (told[q] || had("C23", q) || had("C45", q) || of("diode").some(function (j) { return had("C32", j.id); })) return; told[q] = 1;
          var by = of("switch")[0], lg = parts[q].kind === "npn" ? "collector" : "drain", dn = q + "." + lg.charAt(0);
          if (by) { add("C45", 1, parts[q].board, q, fill(netPins(dn).some(function (x) { return pins[x].comp !== q && partOf(x).pins.length === 2 && partOf(x).pins.some(model.isPos); }) ? WORDS.C45.past : WORDS.C45.bare, { sw: by.id, V: V, id: q, leg: lg }), { slot: "past", level: 1 }); return; }
          add("C31", 1, parts[q].board, q, fill(WORDS.C31.all, { id: q, V: V, leg: parts[q].kind === "npn" ? "collector" : "drain" })); return;
        }
        var d = of("diode")[0]; if (!d || of("base").length || told[d.id] || had("C6", d.id) || had("C32", d.id)) return; told[d.id] = 1;
        add("C32", 1, parts[d.id].board, d.id, fill(WORDS.C32.diode, { id: d.id, V: V }));
      }
      Object.keys(high).forEach(function (from) {
        (function walk(at, way, seen) {
          if (way.length > 8 || ++steps > 20000) return;
          joints.forEach(function (j) {
            if (j.a !== at || seen.indexOf(j.b) >= 0 || way.some(function (k) { return k.id === j.id && k.kind !== "base"; })) return;
            var next = way.concat(j);
            if (low[j.b] && !(low[j.b] !== "0 V" && !next.some(function (k) { return k.kind === "led"; }))) found(next, from, j.b);
            if (j.b !== sup.pos && j.b !== sup.neg) walk(j.b, next, seen.concat(j.b));
          });
        })(from, [], [from]);
      });
      /* a 555's discharge pin puts whatever feeds it straight across the supply */
      if (sup.volts !== null) Object.keys(parts).forEach(function (id) {
        if (parts[id].chip !== "555" || back[id] || along[id] || model.isPos(id + ".7") || model.isNeg(id + ".7")) return;
        netPins(id + ".7").forEach(function (q) {
          var o = partOf(q), r = o.kind === "resistor" ? P.ohms(o.value) : 0, z = pins[q].comp, W = sup.volts * sup.volts / r; if (!r || W < 0.26 || told[z] || !o.pins.some(model.isPos)) return; told[z] = 1;
          add("C41", 1, o.board, z, fill(WORDS.C41.timer, { id: z, ic: id, W: W < 1 ? W.toFixed(1) : W < 100 ? String(Math.round(W)) : "100" })); });
      });
      /* a switch that joins a chip's output straight to a rail */
      var sinks = function (o) { return pins[o].pin === "7" && partOf(o).chip === "555" && !back[pins[o].comp]; };      // a 555's pin 7 only ever pulls down to 0 V
      Object.keys(pins).filter(function (o) { return isOutput(o) || sinks(o); }).forEach(function (o) {
        if (model.isPos(o) || model.isNeg(o) || along[pins[o].comp]) return;
        throwsFrom(o).forEach(function (h) { if (told[o] || (sinks(o) && !h.pos)) return; told[o] = 1;
          add("C45", 1, pins[o].board, pins[o].comp, fill(WORDS.C45.press, { sw: h.sw, on: parts[h.sw].kind === "button" ? (opens(h.sw) ? "up" : "pressed") : "on", id: pins[o].comp, pin: pins[o].pin, what: sinks(o) ? "discharge" : "an output", rail: h.pos ? V : "0 V" }), { slot: pins[o].pin, level: 1 }); });
      });
      /* an output on a transistor's collector or drain: the transistor pulls it down to 0 V each time it switches on */
      Object.keys(pins).filter(function (o) { return (isOutput(o) || sinks(o)) && !model.isPos(o) && !model.isNeg(o) && !along[pins[o].comp]; }).forEach(function (o) {
        netPins(o).forEach(function (q) {
          var t = partOf(q), np = t.kind === "npn"; if (!/^(npn|mosfet)$/.test(t.kind) || pins[q].pin !== (np ? "c" : "d") || told["o" + t.id]) return;
          var ctl = t.id + (np ? ".b" : ".g"), v = { ic: pins[o].comp, pin: pins[o].pin, id: t.id, leg: np ? "collector" : "drain", gate: np ? "base" : "gate" };
          var end = t.id + (np ? ".e" : ".s"), down = false; throughSwitches(end, function (at) { if (model.isNeg(at)) down = true; });
          if (!down || had("C45", t.id)) return; told["o" + t.id] = 1;
          if (sinks(o)) { var heavy = netPins(o).some(function (y) { return /^(motor|solenoid|relay|lamp|buzzer)$/.test(partOf(y).kind); }); add("C45", 1, t.board, t.id, fill(WORDS.C45.sink, v), { slot: "out", level: heavy ? 1 : 2 }); return; }
          if (alone(ctl) || !reach(ctl, true)) add("C45", 1, t.board, t.id, fill(WORDS.C45.skip, v), { slot: "out" });
          else add("C45", 1, t.board, t.id, fill(WORDS.C45.join, v), { slot: "out", level: 1 });
        });
      });
      /* C40: every way through the LED leaves it no voltage */
      Object.keys(spare).forEach(function (id) {
        var s = spare[id]; if (sup.volts === null || s.volts > 0.001 || told["v" + id] || s.with.some(function (x) { return had("C4", spare[x].id) || had("C23", spare[x].id) || spare[x].volts > 0.001; })) return;
        s.with.forEach(function (x) { told["v" + x] = 1; }); var ids = s.names.slice().sort();
        add("C40", 1, parts[s.id].board, s.id, fill(ids.length > 1 ? WORDS.C40.many : s.need > 3 ? WORDS.C40.diode : WORDS.C40.one, { ids: listOf(ids), need: String(Math.round(s.need * 10) / 10), volts: String(sup.volts) }));
      });
      Object.keys(parts).forEach(function (id) {
        var p = parts[id]; if (p.kind !== "resistor" || dead[id] || !isNaN(P.ohms(p.value))) return;
        var v = String(p.value || "").trim(); add("C42", 3, p.board, id, fill(v ? WORDS.C42.bad : WORDS.C42.none, { id: id, value: v }));
      });
      Object.keys(faint).forEach(function (id) {
        var f = faint[id], p = parts[f.id]; if (lit[id] < 0.001) add("C36", 3, p.board, f.id, fill(WORDS.C36.all, { id: f.id, led: f.name, value: valueWords(p.value), use: f.use }));
      });
      /* C35: a load that needs more current than a gate or a 741 gives.  A 555 can drive a small one. */
      Object.keys(parts).forEach(function (id) {
        var p = parts[id]; if (["motor", "solenoid", "relay", "lamp"].indexOf(p.kind) < 0) return;
        var legs = p.kind === "relay" ? [id + ".2", id + ".9"] : p.pins;
        legs.some(function (l) { var o = pins[l] && netPins(l).filter(function (q) { return isOutput(q) && partOf(q).chip !== "555" && !model.isPos(q) && !model.isNeg(q); })[0]; if (!o) return false;
          var tr = netPins(l).filter(function (q) { return /^(npn|mosfet)$/.test(partOf(q).kind) && /^[cd]$/.test(pins[q].pin); })[0];
          if (tr) return true;      // said above
          add("C35", 1, p.board, id, fill(WORDS.C35.all, { id: id, pin: pins[o].pin, ic: pins[o].comp })); return true; });
      });
    }

    /* C9: a leg alone on its net.  Never on chip pins (C11 covers outputs), a relay's unused
       contact, a pad, or the end of a wire (C15 covers those) (rule 3). */
    var wireEnd = {};
    model.wires.forEach(function (w) { if (w.from) wireEnd[w.from] = w; if (w.to) wireEnd[w.to] = w; });
    Object.keys(pins).forEach(function (id) {
      var q = pins[id], p = parts[q.comp];
      if (excused[id] || wireEnd[id] || p.kind === "chip" || p.kind === "pad" || dead[q.comp]) return;
      if (!alone(id)) {
        /* a button's two joined legs, or a fuse clip's, with nothing else on them.  Said once, on the first of the pair. */
        if (p.offBoard || !ownOnly(id) || netPins(id)[0] !== id || (p.kind !== "button" && p.kind !== "fuse")) return;
        add("C9", 2, q.board, q.comp, fill(p.kind === "button" ? WORDS.C9.side : WORDS.C9.clip,
          { id: q.comp, legs: q.comp + "'s " + listOf(netPins(id).map(function (x) { return legWords(model, x); })).replace(/pin (\S+) and pin/, "pins $1 and").replace(/clip (\S+) and clip/, "clips $1 and") }), { slot: q.pin });
        return;
      }
      if (p.kind === "relay" && (q.pin === "1" || q.pin === "10")) return;
      /* a changeover switch used as on/off: its spare side is meant to be free */
      if (p.kind === "switch" && p.pins.length === 3) {
        var mid = q.comp + (p.offBoard ? ".2" : ".c");
        if (id !== mid && !alone(mid) && p.pins.some(function (x) { return x !== id && x !== mid && !alone(x); })) return;
      }
      var leg = q.comp + "'s " + legWords(model, id);
      if (p.kind === "preset" && p.pins.length === 3) {              // used by its wiper and one end: that works
        var wip = p.pins.filter(function (x) { return pins[x].pin === "w" || (p.offBoard && pins[x].pin === "2"); })[0];
        if (wip && id !== wip && p.pins.every(function (x) { return x === id || !alone(x); })) { add("C9", 2, q.board, q.comp, fill(WORDS.C9.spare, { leg: leg, id: q.comp }), { slot: q.pin, level: 3 }); return; }
      }
      if (q.ref) add("C9", 2, q.board, q.comp, fill(WORDS.C9.track, { leg: leg, t: letter(q.hole), b: q.board }), { slot: q.pin });
      else add("C9", 2, q.board, q.comp, fill(WORDS.C9.lead, { leg: leg }), { slot: q.pin });
    });

    /* A relay with something on one side of its contacts and nothing on the other.  With nothing on either, it has no use for them yet. */
    Object.keys(parts).forEach(function (id) {
      var p = parts[id], at = function (x) { return id + "." + x; }; if (p.kind !== "relay" || dead[id] || !pins[at("5")] || !pins[at("10")]) return;
      var free = function (x) { return !pins[at(x)] || (!wireEnd[at(x)] && (alone(at(x)) || ownOnly(at(x)))); }, common = free("5") && free("6"), sides = free("1") && free("10");
      if (common !== sides) add("C9", 2, p.board, id, fill(common ? WORDS.C9.common : WORDS.C9.contacts, { id: id }), { slot: common ? "5" : "10" });
    });

    /* C15: a wire that ends on a pad with nothing else on its track (rule 7). */
    function localAlone(id) {
      var q = pins[id], B = model.boards[q.board - 1];
      if (!q.hole || !B) return false;
      var cu = B.copper(q.hole);
      return !Object.keys(pins).some(function (x) {
        var o = pins[x];
        return x !== id && o.board === q.board && o.hole && B.copper(o.hole) === cu;
      });
    }
    model.wires.forEach(function (w) {
      [w.to, w.from].forEach(function (end) {
        if (end && pins[end] && localAlone(end))
          add("C15", 3, pins[end].board, pins[end].comp, fill(WORDS.C15.all, { n: w.n, pad: pins[end].comp, b: pins[end].board }), { slot: "w" + w.n });
      });
    });

    /* C20: anything soldered to a board is red only on +V and black only on 0 V (rule 8).
       A part's own leads into a terminal strip (`to`) are not looked at. */
    var OWN_LEADS = { buzzer: 1, motor: 1, solenoid: 1 };   // made with a red and a black lead; driven from a signal, not a rail
    function colourRule(pinId, colour, what, board, part, note, x) {
      if (!colour || meantSupply(pinId) || swapped[board] || sup.pos === null || sup.neg === null || onRail[model.isPos(pinId) ? V : model.isNeg(pinId) ? "0 V" : ""]) return;
      var pos = model.isPos(pinId), neg = model.isNeg(pinId), v = { what: what, colour: colour, V: V }, t = null;
      if (colour === "red" && !pos) t = WORDS.C20.redOff;
      else if (colour === "black" && !neg) t = WORDS.C20.blackOff;
      else if (pos && colour !== "red") t = WORDS.C20.needRed;
      else if (neg && colour !== "black") t = WORDS.C20.needBlack;
      if (t) add("C20", 4, board, part, fill(t, v) + (note ? WORDS.C20.note : ""), x);
    }
    model.proj.boards.forEach(function (b) {
      b.parts.forEach(function (p) {
        if (p.kind === "pad") colourRule(p.id + ".1", p.colour, fill(WORDS.C20.pad, { id: p.id, b: b.index }), b.index, p.id, true);
      });
      b.offBoard.forEach(function (o) {
        o.leads.forEach(function (l) {
          if (OWN_LEADS[o.kind] && (l.pin === "+" || l.pin === "-")) return;
          if (l.at) colourRule(o.id + "." + l.pin, l.colour, fill(WORDS.C20.lead, { id: o.id, hole: hole(l.at), b: b.index }), b.index, o.id, true, { slot: l.pin });
        });
      });
      b.links.forEach(function (l) {
        var net = model.netAt(b.index, l.a) || model.netAt(b.index, l.b);
        if (net && !wrongLinks[b.index + "|" + l.a + "-" + l.b]) colourRule(net.pins[0], l.colour, fill(WORDS.C20.link, { link: linkName(l), b: b.index }), b.index, null, false, { link: l });
      });
    });
    model.wires.forEach(function (w) {
      var end = pins[w.from] ? w.from : pins[w.to] ? w.to : null;
      if (end) colourRule(end, w.colour, fill(WORDS.C20.wire, { n: w.n }), pins[end].board, pins[end].comp, false, { wire: w.n });
    });

    noPath();
    ratings();
    strain();
    linkChecks();
    tips();

    /* C38: parts no current can ever flow through, because a net they hang on has no way to 0 V, or to +V.  The net named is
       the one that puts most right when it is joined to that rail: each is tried on a copy of the board. */
    function gap(net, hole, neg) {
      var like = neg ? /\.(e|s|k|-)$/ : /\.(c|d|a|\+)$/, W = WORDS.C38;
      var on = net.filter(function (q) { return ["pad", "chip", "supply"].indexOf(partOf(q).kind) < 0; }), one = net.every(function (q) { return sameTrack(q, hole); });
      on.sort(function (a, q) { return like.test(q) - like.test(a); });
      var here = pins[on.filter(function (q) { return pins[q].ref; })[0] || hole], some = on.length ? on.slice(0, 3) : [hole];
      add("C38", 2, here.board, here.comp, fill(one || some.length < 2 ? W.all : W.net, { legs: listOf(some.map(function (q) { return pins[q].comp + "'s " + legWords(model, q); })), are: some.length > 1 ? "are" : "is", them: some.length > 1 ? "them" : "it",
        t: letter(here.hole), b: here.board, rail: neg ? "0 V" : V }), { slot: (neg ? "-" : "+") + here.pin, soft: 1 });
    }
    function noPath() {
      if (sup.pos === null || sup.neg === null) return;
      var list = [];
      Object.keys(parts).forEach(function (id) {
        var p = parts[id], x = function (a) { return id + "." + a; }, ends = null, oneWay = true;
        if (dead[id] || unfed[p.board]) return;
        switch (p.kind) {
          case "led": ends = ["a", "k"]; break;
          case "npn": ends = ["c", "e"]; break;
          case "mosfet": ends = ["d", "s"]; break;
          case "buzzer": ends = ["+", "-"]; break;
          case "relay": ends = ["2", "9"]; oneWay = false; break;
          case "ldr": case "thermistor": case "lamp": case "motor": case "solenoid": case "loudspeaker": case "led-bi": if (p.pins.length === 2) { ends = p.pins.map(function (q) { return pins[q].pin; }); oneWay = false; }
        }
        if (!ends || !pins[x(ends[0])] || !pins[x(ends[1])] || alone(x(ends[0])) || alone(x(ends[1]))) return;
        var up = function (e, o) { return reach(x(ends[e]), true, { own: id, either: o }); }, dn = function (e, o) { return reach(x(ends[e]), false, { own: id, either: o }); };
        var flows = function (o) { return (up(0, o) && dn(1, o)) || (!oneWay && up(1, o) && dn(0, o)); };
        if (flows()) return;
        if (oneWay && up(1) && dn(0) && !(reach(x(ends[0]), true, { own: id }) === false && !reach(x(ends[1]), true, { own: id, steady: true }))) return;                         // the wrong way round: C23 says so
        /* a diode straight from a rail to a transistor's collector or drain is there for a load, and the load is what is missing */
        var guard = function (d) { return ["a", "k"].some(function (e) { var z = d + "." + e, y = d + "." + (e === "a" ? "k" : "a"); return (model.isPos(z) || model.isNeg(z)) && netPins(y).some(function (q) { return /^(npn|pnp|mosfet)$/.test(partOf(q).kind) && /^[cd]$/.test(pins[q].pin); }); }); };
        var turned = diodes.filter(function (d) { return !dead[d] && !guard(d) && !bridges(d) && !Object.keys(way).some(function (l) { return across(l).indexOf(d) >= 0; }) && !["a", "k"].some(function (e) { return netPins(d + "." + e).some(function (q) { return /^[cd]$/.test(pins[q].pin) && /^(npn|mosfet)$/.test(partOf(q).kind); }) && netPins(d + "." + (e === "a" ? "k" : "a")).some(function (q) { return /^[bg]$/.test(pins[q].pin); }); }) && flows(d); })[0];
        var high = up(0) || (!oneWay && up(1)), low = dn(1) || (!oneWay && dn(0));
        if (high && low) { if (oneWay) return; low = false; }
        list.push({ id: id, miss: high ? "-" : "+", from: x(ends[high ? 1 : 0]), all: ends.map(x), turned: turned });
      });
      if (trial) { trial.dead = list.length; return; }
      Object.keys(open).forEach(function (id) {
        var net = open[id].net; if (dead[id] || unfed[parts[id].board]) return;
        gap(net, net.filter(function (q) { return pins[q].ref; })[0] || net[0], !open[id].up);
      });
      var groups = [], touch = function (a) {                          // every net joined to these by a part, the rails left out
        var seen = {}, walk = function (q) { var root = model.closedOf(q); if (seen[root] || model.isPos(q) || model.isNeg(q)) return; seen[root] = 1;
          byRoot[root].forEach(function (y) { var p = partOf(y); if (p.kind === "chip" || p.kind === "pad" || p.kind === "strip" || p.kind === "supply") return; p.pins.forEach(walk); }); };
        a.forEach(walk); return seen;
      };
      list.forEach(function (d) {
        var g = groups.filter(function (q) { return q.miss === d.miss && !q.turned === !d.turned && d.all.some(function (y) { return q.nets[model.closedOf(y)]; }); })[0];
        if (g) g.list.push(d); else groups.push({ miss: d.miss, turned: d.turned, list: [d], nets: touch(d.all) });
      });
      groups.forEach(function (g) {
        if (g.turned) { var t = parts[g.turned]; if (!out.some(function (m) { return m.part === g.turned && m.code === "C23"; })) add("C23", 1, t.board, g.turned, fill(turnHelps(g.turned, g.list.map(function (d) { return d.id; })) ? WORDS.C23.diode : WORDS.C23.diodeLegs, { id: g.turned, list: listOf(g.list.map(function (d) { return d.id; })) }), { soft: 1 }); return; }
        // another message about a part in this group says more: it comes back when that is put right
        var mine = {}; Object.keys(g.nets).forEach(function (r) { byRoot[r].forEach(function (q) { mine[pins[q].comp] = 1; }); });
        if (out.some(function (m) { return m.level < 3 && m.code !== "C44" && !m.near && mine[m.part]; })) return;
        var far = {}, step = byRoot[g.miss === "-" ? sup.pos : sup.neg] || [], n = 0, W = WORDS.C38;
        while (step.length) { n++; step = step.reduce(function (a, q) { if (partOf(q).kind === "chip" || partOf(q).kind === "supply") return a; partOf(q).pins.forEach(function (y) { var r = model.closedOf(y); if (g.nets[r] && !far[r]) { far[r] = n; a = a.concat(byRoot[r]); } }); return a; }, []); }
        var like = g.miss === "-" ? /\.(e|s|k|-)$/ : /\.(c|d|a|\+)$/, not = g.miss === "-" ? /\.(b|g|c|d|a)$/ : /\.(b|g|e|s|k)$/;
        var best = Object.keys(g.nets).map(function (r) {
          var on = byRoot[r], hole = on.filter(function (q) { return pins[q].ref; })[0]; if (on.length < 2 || !hole || reach(hole, g.miss === "+")) return null;
          if (partOf(on[0]).kind === "relay" && on.every(function (q) { return pins[q].comp === pins[on[0]].comp && !/^(2|9)$/.test(pins[q].pin); }) && partOf(on[0]).pins.every(function (q) { return /\.(2|9)$/.test(q) || netPins(q).every(function (y) { return pins[y].comp === pins[q].comp; }); })) return null;      // contacts that are not used
          var m = rebuilt(model, function (f) { f.mend = (f.mend || []).concat({ board: pins[hole].board, at: pins[hole].ref, plus: g.miss === "+" }); }), t = {};
          if (shorted(m)) return null;
          var bad = wiring(m, along, t).messages.filter(function (x) { return x.level < 3; }).length;
          return { on: on, hole: hole, bad: bad, dead: t.dead, far: far[r] || 0, look: on.reduce(function (a, q) { return a + (like.test(q) ? 3 : not.test(q) ? -3 : 1); }, 0) };
        }).filter(Boolean), rail = g.miss === "-" ? "0 V" : V, first = g.list[0];
        /* a transistor's own emitter or source with no way to 0 V is named first, unless a part leads on from it to another loose end */
        var leg = g.miss === "+" ? [] : best.filter(function (c) { return !c.on.some(function (q) { return !/^(npn|mosfet)$/.test(partOf(q).kind) && partOf(q).pins.some(function (y) { return y !== q && g.nets[model.closedOf(y)]; }); }) && c.on.some(function (q) { return g.list.some(function (d) { return d.id === pins[q].comp && /^(npn|mosfet)$/.test(parts[d.id].kind); }) && /^[es]$/.test(pins[q].pin); }); });
        best = (leg.length ? leg : best).sort(function (a, b) { return a.bad - b.bad || a.dead - b.dead || b.far - a.far || b.look - a.look; })[0];
        if (!best) { add("C38", 2, parts[first.id].board, first.id, fill(W.off, { legs: first.id, rail: rail }), { soft: 1 }); return; }
        gap(best.on, best.hole, g.miss === "-");
      });
      // nothing said yet, and one end of a load is joined to its own diode and no more
      Object.keys(cut).forEach(function (id) {
        var net = cut[id] && netPins(cut[id]); if (net && net.every(function (q) { return pins[q].comp === id || across(id).indexOf(pins[q].comp) >= 0; }) && !out.some(function (m) { return m.level < 3; }) && !dead[id] && !unfed[parts[id].board]) gap(net, net.filter(function (q) { return pins[q].ref; })[0] || net[0], model.isPos(loadPins(id).filter(function (q) { return q !== cut[id]; })[0]));
      });
    }

    /* C41, last of all: a board that passes everything above, but in some state of the circuit a part takes more than it can stand.
       The limits are well past what a right class circuit takes: an LED 36 mA (most are rated 20 mA to 30 mA), a gate output 45 mA
       (74HC: 25 mA), a 555 output 200 mA and its pin 7 60 mA (NE555 data sheet), a preset 60 mA, a resistor 0.32 W (0.25 W parts),
       an LDR 0.25 W (ORP12: 0.2 W), a BC547 type 0.6 W (0.5 W).  A 741 limits its own current, so it is left out. */
    // a base resistor on a 741: the 741 limits its own current
    function opampFed(id) { return netPins(id + ".b").some(function (q) { return partOf(q).kind === "resistor" && partOf(q).pins.some(function (y) { return y !== q && netPins(y).some(function (z) { return partOf(z).chip === "741" && isOutput(z); }); }); }); }
    /* C46: a relay coil or a lamp on well over the voltage in its own name.  1.35 lets a 5 V relay run from 6 V.  Omron's G5V-1 sheet
       gives 200% as the most in a varying supply, not for a coil left on. */
    function ratings() {
      if (trial || !dc()) return;
      Object.keys(parts).forEach(function (id) {
        var p = parts[id], g = /(?:^|[^A-Za-z\d.])(\d+(?:\.\d+)?)\s*V(?![A-Za-z])/.exec(" " + (p.value || "")); if (!g || dead[id] || (p.kind !== "relay" && p.kind !== "lamp") || !+g[1]) return;
        var ends = p.kind === "relay" ? [id + ".2", id + ".9"] : p.pins, most = dc().states.reduce(function (m, st) { return Math.max(m, Math.abs(st.v(ends[0]) - st.v(ends[1])) || 0); }, 0), by = most / g[1];
        if (by > 1.35) add("C46", 1, p.board, id, fill(p.kind === "lamp" ? WORDS.C46.lamp : WORDS.C46.coil, { id: id, rated: g[1], v: Math.round(most) }));
      });
    }
    function strain() {
      if (trial || out.some(function (m) { return m.level < 3; }) || !dc()) return;
      var worst = null;
      dc().states.forEach(function (st) {
        // two buttons at once short a right motor bridge, so a bigger transistor is only asked about with one pressed
        var one = Object.keys(st.set).filter(function (k) { return /^(button|switch)$/.test((parts[k] || {}).kind) && st.set[k]; }).length < 2;
        Object.keys(st.i).forEach(function (k) {
        var id = k.split(/[.:]/)[0], pn = k.split(".")[1], p = parts[id], i = Math.abs(st.i[k]), r = P.ohms(p.value), most;
        if (p.kind === "chip") most = p.chip === "741" ? 0 : p.chip === "555" ? (pn === "7" ? 0.06 : 0.2) : 0.045;
        else if (/^led/.test(p.kind)) most = 0.036;
        else if (p.kind === "npn") most = pn === "b" ? (opampFed(id) ? 0 : BASE_MAX) : /BC/i.test(String(p.value || "")) ? 0.6 / Math.max(Math.abs(st.v(id + ".c") - st.v(id + ".e")), 0.1) : one ? 1 : 0;
        else most = p.kind === "preset" ? 0.06 : p.kind === "resistor" && r > 0 ? Math.sqrt(0.32 / r) : p.kind === "ldr" ? Math.sqrt(0.25 / 400) : 0;
        if (most && i > most && (!worst || i / most > worst.by)) worst = { by: i / most, id: id, pin: p.kind === "chip" ? pn : null };
      }); });
      if (worst) add("C41", 1, parts[worst.id].board, worst.id, fill(worst.pin ? WORDS.C41.pin : WORDS.C41.part, { id: worst.id, pin: worst.pin }), { slot: "most" });
    }

    function linkChecks() {
      model.proj.boards.forEach(function (b) {
        var B = model.boards[b.index - 1];
        b.links.forEach(function (l, i) {
          var name = linkName(l), f = linkFault(B, l.a, l.b, b.links.slice(0, i)), n = B.top.nodeOf;
          if (f) add("C18", 5, b.index, null, fill(WORDS.C18[f.why], { link: name, b: b.index, id: f.id, other: f.other }), { link: l });
          var x = n.get(SBD.hid(SBD.parseRef(l.a))), y = n.get(SBD.hid(SBD.parseRef(l.b)));
          if (x !== undefined && x === y) add("C30", 5, b.index, null, fill(WORDS.C30.all, { link: name, b: b.index, t: letter(SBD.parseRef(l.a)) }), { link: l });
        });
      });
    }
    /* Notes: legal, and often meant.  They never count as problems. */
    function tips() {
      model.proj.boards.forEach(function (b) {
        var B = model.boards[b.index - 1], pairs = {}, cols = {}, tps = {}, name = linkName;
        b.links.forEach(function (l) {
          var x = B.top.nodeOf.get(SBD.hid(SBD.parseRef(l.a))), y = B.top.nodeOf.get(SBD.hid(SBD.parseRef(l.b)));
          if (x === undefined || y === undefined || x === y) return;
          var k = [x, y].sort().join("|"); (pairs[k] = pairs[k] || []).push(l);
          var net = model.netAt(b.index, l.a) || model.netAt(b.index, l.b);
          if (!net || !l.colour || l.colour === "red" || l.colour === "black" || model.isPos(net.pins[0]) || model.isNeg(net.pins[0])) return;
          var c = cols[l.colour] = cols[l.colour] || {}; (c[net.i] = c[net.i] || []).push(name(l));
        });
        Object.keys(pairs).forEach(function (k) { if (pairs[k].length > 1) note(b.index, null, fill(WORDS.N.links, { list: listOf(pairs[k].map(name)), b: b.index }), "links" + k, pairs[k][pairs[k].length - 1]); });
        Object.keys(cols).forEach(function (c) { var g = Object.keys(cols[c]); if (g.length > 1) note(b.index, null, fill(WORDS.N.colours, { colour: c.charAt(0).toUpperCase() + c.slice(1), n: g.length, b: b.index, list: g.map(function (i) { return cols[c][i].join(", "); }).join("; ") }), "col" + c); });
        b.testpoints.forEach(function (t) { var n = model.netAt(b.index, t.at); if (n) (tps[n.i] = tps[n.i] || []).push(t.id); });
        Object.keys(tps).forEach(function (i) { if (tps[i].length > 1) note(b.index, null, fill(WORDS.N.tps, { list: listOf(tps[i]) }), "tp" + tps[i].join()); });
      });
      var par = {};
      Object.keys(parts).forEach(function (id) {
        var p = parts[id]; if (dead[id] || p.pins.length !== 2 || ["resistor", "led", "ldr", "thermistor", "lamp"].indexOf(p.kind) < 0 || alone(p.pins[0]) || alone(p.pins[1])) return;
        var k = p.kind + p.pins.map(function (q) { return model.netOf(q).i; }).sort().join("|"); (par[k] = par[k] || []).push(id);
      });
      Object.keys(par).forEach(function (k) { if (par[k].length > 1) note(parts[par[k][0]].board, par[k][0], fill(WORDS.N.parts, { list: listOf(par[k]) }), "par" + par[k].join()); });
    }

    return done();
  }

  /* Where a link may not run (C18).  Used when it is drawn and when the board is checked.
     others: the links already there.  Returns null, or { why, id | other }. */
  function linkFault(B, a, b, others) {
    var p = SBD.parseRef(a), q = SBD.parseRef(b), r, c, k;
    if (p.r !== q.r && p.c !== q.c) return { why: "diagonal" };
    for (r = Math.min(p.r, q.r); r <= Math.max(p.r, q.r); r++) for (c = Math.min(p.c, q.c); c <= Math.max(p.c, q.c); c++) {
      k = SBD.hid({ r: r, c: c });
      if (B.top.bodyAt.has(k)) return { why: "body", id: B.top.bodyAt.get(k) };
      if (B.chipAt && B.chipAt.has(k)) return { why: "body", id: B.chipAt.get(k) };
      // the rim of a round part: only an end in a hidden hole is stopped, a wire can lie past the edge
      if (B.coverAt.has(k) && ((r === p.r && c === p.c) || (r === q.r && c === q.c))) return { why: "body", id: B.coverAt.get(k) };
    }
    var on = others.filter(function (l) {
      var x = SBD.parseRef(l.a), y = SBD.parseRef(l.b), meet = function (i, j) { return Math.min(p[i], q[i]) <= Math.max(x[i], y[i]) && Math.min(x[i], y[i]) <= Math.max(p[i], q[i]) && p[j] === x[j]; };
      return p.r === q.r && x.r === y.r ? meet("c", "r") : p.c === q.c && x.c === y.c ? meet("r", "c") : false;
    })[0];
    return on ? { why: "over", other: linkName(on) } : null;
  }
  function linkProblem(model, board, a, b) {
    use(model);
    var f = linkFault(model.boards[board - 1], a, b, model.proj.boards[board - 1].links);
    return f ? fill(WORDS.link[f.why], { a: hole(a), b: hole(b), id: f.id, other: f.other }) : "";
  }

  /* Every link that may not be where it is: [{ key, text }].  The page refuses a change that adds one. */
  function linkFaults(model) {
    use(model);
    var out = [];
    model.proj.boards.forEach(function (b) {
      b.links.forEach(function (l, i) {
        var f = linkFault(model.boards[b.index - 1], l.a, l.b, b.links.slice(0, i)), name = l.a + "-" + l.b;
        if (f) out.push({ key: b.index + name + f.why, text: fill(f.why === "body" ? WORDS.link.place : WORDS.C18[f.why], { link: linkName(l), b: b.index, id: f.id, other: f.other }) });
      });
    });
    return out;
  }

  /* What a link or wire is called in a list */
  function nameOf(c) { return c.link ? fill(WORDS.names.link, { link: linkName(c.link), b: c.board }) : c.wire ? fill(WORDS.names.wire, { n: c.wire.n }) : c.sw; }

  /* The link, wire or switch that causes a fault (rule 5).  bad(model) is the fault.  Taking out a good supply wire
     often clears a short too, because it cuts half the project off.  So of all that clear it, the one kept is the one
     that leaves the rest right: chips powered the right way, pads and coloured links on the rail they are marked for,
     then the most legs on both rails.  Links and wires are stored in the order they were drawn, so among equals the
     newest is taken.  More than one comes back only when a link and a wire cannot be told apart. */
  function culprit(model, bad) {
    var file = toFile(model.proj), all = [];
    var score = function (m) {
      var n = 0, rail = function (id, plus) { if (!m.pins[id]) return; if (m.isPos(id)) n += plus ? 1 : -1; if (m.isNeg(id)) n += plus ? -1 : 1; };
      Object.keys(m.parts).forEach(function (id) {
        var p = m.parts[id], ci = chipInfo(p), v = String(p.value || "");
        if (ci) { rail(id + "." + ci.vcc, true); rail(id + "." + ci.gnd, false); }
        if (p.kind === "ecap") { if (m.isNeg(id + ".+")) n--; if (m.isPos(id + ".-")) n--; }
        if (p.kind === "pad" && /^\+/.test(v)) rail(id + ".1", true);
        if (p.kind === "pad" && /^0 V/.test(v)) rail(id + ".1", false);
      });
      m.proj.boards.forEach(function (b) { b.links.forEach(function (l) {
        var net = (l.colour === "red" || l.colour === "black") && (m.netAt(b.index, l.a) || m.netAt(b.index, l.b));
        if (net) rail(net.pins[0], l.colour === "red");
      }); });
      var pos = 0, neg = 0;
      Object.keys(m.pins).forEach(function (id) { if (m.isPos(id)) pos++; if (m.isNeg(id)) neg++; });
      return n + Math.min(pos, neg) / 1000;
    };
    var tryOne = function (c, edit) {
      var f = toFile(model.proj); edit(f);
      var m = P.build(f);
      if (!bad(m)) { c.score = score(m); all.push(c); }
    };
    file.boards.forEach(function (b, bi) {
      b.links.forEach(function (l, li) { tryOne({ link: l, board: bi + 1, k: 0 }, function (f) { f.boards[bi].links.splice(li, 1); }); });
    });
    file.wires.forEach(function (w, i) { if (model.pins[w.from] && model.pins[w.to]) tryOne({ wire: w, board: model.pins[w.from].board, k: 1 }, function (f) { f.wires.splice(i, 1); }); });
    file.boards.forEach(function (b, bi) {
      b.offBoard.forEach(function (o, i) { if (model.parts[o.id].kind === "switch") tryOne({ sw: o.id, board: bi + 1, k: 2 }, function (f) { f.boards[bi].offBoard.splice(i, 1); }); });
    });
    var top = Math.max.apply(null, all.map(function (c) { return c.score; })), best = {};
    all.forEach(function (c) { if (top - c.score < 1e-9) best[c.k] = c; });      // the last of each kind wins
    return Object.keys(best).map(function (k) { return best[k]; });
  }

  /* How a message names one leg: "R1's bottom leg", "TR1's base", "VR1's pin 2 (wiper)". */
  function legWords(model, pinId) {
    if (model.proj) use(model);
    var L = WORDS.legs, q = model.pins[pinId], p = model.parts[q.comp], pn = q.pin;
    var where = function () {
      var hs = p.pins.map(function (x) { return model.pins[x].hole; }), h = q.hole;
      if (!h || hs.some(function (x) { return !x; })) return fill(L.pin, { pin: pn });
      var col = hs.every(function (x) { return x.c === h.c; });
      var key = function (x) { return col ? x.r : x.c; };
      var lo = Math.min.apply(null, hs.map(key)), hi = Math.max.apply(null, hs.map(key));
      return key(h) === lo ? (col ? L.top : L.left) : key(h) === hi ? (col ? L.bottom : L.right) : L.middle;
    };
    if (p.offBoard) {
      if (p.kind === "strip") return fill(L.way, { pin: pn });
      if (pn === "+") return L.plusLead;
      if (pn === "-" || pn === "\u2212") return L.minusLead;
      return q.colour ? fill(L.colourLead, { colour: q.colour }) : fill(L.lead, { pin: pn });
    }
    switch (p.kind) {
      case "resistor": case "capacitor": case "ldr": case "thermistor": case "switch": return where();
      case "ecap": case "buzzer": return pn === "+" ? L.plus : L.minus;
      case "led": return pn === "a" ? L.anode : L.cathode;
      case "diode": return pn === "a" ? L.diodeAnode : L.band;
      case "npn": case "pnp": case "mosfet": return L[pn] || fill(L.pin, { pin: pn });
      case "preset": return pn === "w" ? L.wiper : fill(L.pin, { pin: pn === "2" ? "3" : pn });   // rule 12
      case "fuse": return fill(L.clip, { pin: pn.charAt(0).toUpperCase() });
    }
    return fill(L.pin, { pin: pn });
  }

  P.check = check;
  P.linkFaults = linkFaults;
  P.linkProblem = linkProblem;      // why a link may not be drawn there, or ""
  P.legWords = legWords;      // the page names a leg the way a message does
  P.CHECK_WORDS = STRIP;
  P.CHECK_WORDS_BREAD = BREAD;
  P.CHECK_LEVELS = LEVEL;
})(typeof globalThis !== "undefined" ? globalThis : this);
