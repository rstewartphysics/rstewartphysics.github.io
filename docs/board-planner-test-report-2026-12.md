# Stripboard Planner test report, December 2026

This is a test of the live page `board-planner-beta.html`, finished on 23 December 2026. It is a report only: nothing on the site was changed.

## Summary

The planner is a clear step up from the old one, but it is not ready to replace it. The main problem is **Check my board**. It says "No problems found. The wiring is safe and joined up" for several faults that pupils often make, and it sometimes blames a part or link that is correct.

| Severity | Meaning | Findings |
|---|---|---|
| Blocks | A pupil loses work or cannot use the planner | 2 |
| Wrong | The planner says or does something untrue | 31 |
| Confusing | A pupil would get stuck or misled | 39 |
| Polish | Small points | 28 |
| **Total** | | **100** |

### The five most important

1. **Missing track cuts under a chip are not reported.** This is the most common fault in the verifiers' reports. When it causes a short, the check tells the pupil to remove a correct link. (W1)
2. **Unsafe or dead boards pass as "safe and joined up".** Examples are a reversed LED, both legs in one track, an LED with no resistor behind a push switch, a chip output joined to 0 V, and no supply. (W2, W3, W6, W8)
3. **Two open tabs wipe saved projects**, with no message. (B1)
4. **Taps land on the wrong thing.** The bar beside a picked part covers up to 75 holes, and its Delete button is among them. The board also moves when a message appears, so a second click can cut the wrong track. (W4, W5)
5. **A zoomed browser is told "Not made for phones".** Pupils who need larger text cannot use the planner. (B2)

### Decisions made (RS, 23 December 2026)

- **Name:** no change. It stays **Stripboard Planner**. Prints, pictures and saved files say "Board Planner", so change those to match.
- **Links:** diagonal links are not allowed. Refuse them with a message, as the old planner does (C1).
- **PNP transistors:** not needed. Leave them out (C10).
- **Rules box:** it returns on every open. That was already decided, so it is not counted as a fault.

## Findings

Each finding was repeated twice in fresh pages. The same fault found in several areas is listed once, and the last line gives its test records in [`raw/`](board-planner-test-report-2026-12/raw/). "PC" means 1366 x 768 or 1440 x 900 in Chromium. There was no Safari here, so every iPad result is emulated.

Some steps start from "the clean three-board project". That is a light sensor board, a 7408 board and an LED and transistor board, joined by six wires. The steps for W19 build it. Cause lines name files in `assets/js/`, `assets/css/`, `classes/electronics/` and `tools/generators/stripboard/engine/`.

### Blocks (2)

#### B1. Two tabs open at once wipe saved projects

- **Devices:** PC
- **Steps:**
  1. Open the planner in a tab (tab A), tick the rules box, place a resistor. The header says 'Untitled project, saved'.
  2. Open the planner again in a second tab (tab B) and tick the rules box. It shows the same project.
  3. In tab A: My projects > New project, title 'Second project', Start. Place a resistor and an LED. Header says 'Second project, saved'.
  4. Go to tab B (do not reload it) and place any part.
  5. Go back to tab A. It still says 'Second project, saved'. Reload tab A and open My projects.
- **What happened:** An edit in the older tab saves its own old list over the newer one. Projects made in the other tab are gone, and that tab still says "saved". No message appears.
- **Expected:** One tab never deletes work saved by another.
- **Cause:** board-planner.js:1254-1279. Each tab reads the saved list once at the start, then writes the whole list back. Nothing listens for changes from another tab.
- **Screenshot:** [files-01-two-tabs-project-gone.jpg](board-planner-test-report-2026-12/img/files/files-01-two-tabs-project-gone.jpg)
- **Records:** files-01

#### B2. Zooming the browser gives "Not made for phones"

- **Devices:** PC and iPad (emulated)
- **Steps:**
  1. On a PC at 1366x768, open the planner.
  2. Press Ctrl and + until the browser zoom reads 200% (175% is enough; on a laptop where the browser's toolbars leave about 625px of height, 133% is enough).
- **What happened:** At about 160% zoom on a 1366 x 768 PC the planner disappears and the phone notice takes its place. Low-vision pupils cannot use it. A tablet in split view gets the same notice.
- **Expected:** A zoomed computer gets a planner that scrolls.
- **Cause:** board-planner.css:213. The rule tests the size of the window (under 700 px wide or 481 px high), and zoom shrinks that.
- **Screenshot:** [a11y-03-zoom200-not-for-phones.jpg](board-planner-test-report-2026-12/img/a11y/a11y-03-zoom200-not-for-phones.jpg)
- **Records:** a11y-02, touch-10

### Wrong (31)

#### W1. Missing cuts under a chip are not reported, and a correct link is blamed for the short

- **Devices:** PC
- **Steps:**
  1. Start from the clean three-board project (7408 at A10 on board 2, cuts at A12 to G12).
  2. On board 2 pick Cut a track and pick A12 to mend that cut. Pin 1 (the sensor input) is now joined to pin 14 (+5 V).
  3. Pick Check my board and read the list.
  4. Now mend the other six cuts (B12 to G12) and read the list again.
- **What happened:** With one or more cuts missing the check says "No problems found", or only gives colour tidy-ups. With all cuts missing it names a correct link and says "Move or take out that link". The old planner reports this fault and names the chip.
- **Expected:** "IC1 has no cuts under it", and no advice to remove a good link.
- **Cause:** sbd-project-checks.js:14-15. The cut checks are not built for projects. The short finder (406-435) then picks a link.
- **Screenshot:** [check-multi-07-missing-cut-reported-as-colour.jpg](board-planner-test-report-2026-12/img/check-multi/check-multi-07-missing-cut-reported-as-colour.jpg)
- **Records:** check-multi-07, logic-01, logic-08, timers-01, timers-02, usability-01, parts-05

#### W2. Both legs in one track, and reversed LEDs, pass the check

- **Devices:** PC
- **Steps:**
  1. Start from the clean three-board project.
  2. On board 3 place an LED at D20, pick it and press R once: both legs are now in track D (D19 and D20).
  3. Place a resistor at A10, pick it and press R once: both legs are in track A (A7 and A10).
  4. Pick Check my board.
  5. Separate test: in the clean project pick LED1 on board 3, press R twice and the down arrow once so its anode is on the collector track E and its cathode on the resistor track D. Check again.
- **What happened:** A resistor or LED with both legs in one track, and an LED, buzzer or transistor the wrong way round, give "No problems found". Sometimes another part is blamed.
- **Expected:** A message for each. How to use lists the first as a fault that verifiers flag every year.
- **Cause:** sbd-project-checks.js:300-349. There is no rule for a part shorted by its own track, and the polarity rule covers electrolytic capacitors only.
- **Screenshot:** [check-multi-08-both-legs-one-track-passes.jpg](board-planner-test-report-2026-12/img/check-multi/check-multi-08-both-legs-one-track-passes.jpg)
- **Records:** check-multi-08, logic-05, logic-06, timers-03, timers-04, verify-usability-01

#### W3. An LED with no resistor passes when it is fed through a push or slide switch

- **Devices:** PC
- **Steps:**
  1. Place a Bench supply with leads at A1 and I1.
  2. Place Push switch, board at A5 and LED at C12.
  3. Link D14 to I14.
  4. Pick Check my board.
- **What happened:** With black links the check says "No problems found". Pressing the switch puts the full 5 V across the LED.
- **Expected:** "LED1 has no resistor in series", as for a toggle switch.
- **Cause:** sbd-project-checks.js:194-204. The search for a resistor stops at a switch on the board.
- **Screenshot:** [compare-01-led-no-resistor-passes.jpg](board-planner-test-report-2026-12/img/compare/compare-01-led-no-resistor-passes.jpg)
- **Records:** compare-01

#### W4. The bar beside a picked part covers the board, and a tap there deletes the part

- **Devices:** PC and iPad (emulated)
- **Steps:**
  1. Open the planner on an iPad in landscape (1180 x 820), tick the rules box, Start planning.
  2. Tap Resistor, then tap hole C22.
  3. Tap LED, then tap hole A3. The LED is now picked and its bar appears just under it.
  4. Tap hole C22 (the top leg of the resistor) to pick the resistor.
- **What happened:** With an LED picked at A3 the bar covers 75 holes (tracks C to E). A tap meant for C22 lands on Delete and the LED goes. Undo brings it back.
- **Expected:** The bar stays clear of the holes pupils need, or sits outside the board.
- **Cause:** board-planner.js:786-788
- **Screenshot:** [touch-01-bar-covers-rows.jpg](board-planner-test-report-2026-12/img/touch/touch-01-bar-covers-rows.jpg)
- **Records:** touch-01, wiring-14, parts-09

#### W5. The board moves when a message appears, so a second click cuts the wrong track

- **Devices:** PC and iPad (emulated)
- **Steps:**
  1. Open the planner at 1366x768 with a new empty project.
  2. Place a resistor with its top leg in D15 (pick Resistor, pick hole D15), then press Esc.
  3. Pick 'Cut a track' (the board drops about 15 px as the hint gets longer).
  4. Click the leg hole D15. The message 'A leg or a wire is in that hole...' appears.
  5. Without moving the mouse, click again.
- **What happened:** A refusal message makes the hint line about one hole taller. The board slides down under the pointer, and the second click cuts track C, not the track aimed at. On an iPad picking a chip or battery moves it 64 to 90 px.
- **Expected:** The hint line keeps a fixed height.
- **Cause:** board-planner.css:113 and 485. The hint wraps and sits above the board.
- **Screenshot:** [wiring-01-board-jumps-under-pointer.jpg](board-planner-test-report-2026-12/img/wiring/wiring-01-board-jumps-under-pointer.jpg)
- **Records:** wiring-01, touch-06, usability-06

#### W6. A chip output joined to +5 V, 0 V or another output passes

- **Devices:** PC
- **Steps:**
  1. Build the correct 7408 board from logic-01.
  2. Link wire, colour red: A8 to G8 (track G is output pin 3). Check my board.
  3. Undo. Black link G8-N8 (output to 0 V). Check. Undo. Blue link G7-J7 (output pin 3 to output pin 6). Check.
- **What happened:** The check says "No problems found". With a blue link it only asks for a red one. The same happens when one missing cut joins an output to 0 V.
- **Expected:** A "Could damage parts" message that names the output pin.
- **Cause:** sbd-project-checks.js:240-270. Outputs are only tested for being joined to nothing.
- **Screenshot:** [logic-07-output-shorted-to-rail.jpg](board-planner-test-report-2026-12/img/check-logic/logic-07-output-shorted-to-rail.jpg)
- **Records:** logic-07, verify-check-multi-01, timers-06

#### W7. A push switch straight across +5 V and 0 V passes

- **Devices:** PC
- **Steps:**
  1. Build the correct 7408 board from logic-01.
  2. Place a Push switch, board, with legs in P5, P8, R5, R8.
  3. Red link A9-P9, black link N6-R6. Check my board.
- **What happened:** The check says "No problems found". Pressing the switch shorts the supply.
- **Expected:** A short-circuit warning when the switch is pressed.
- **Cause:** sbd-project.js:202-206. Switches on the board are always treated as open.
- **Screenshot:** [logic-09-switch-across-supply.jpg](board-planner-test-report-2026-12/img/check-logic/logic-09-switch-across-supply.jpg)
- **Records:** logic-09

#### W8. A board with no supply passes as "safe and joined up"

- **Devices:** PC
- **Steps:**
  1. Start from the clean three-board project.
  2. On board 3 pick the wire pad at A1 and press Delete, then the pad at I1 and press Delete (the +5 V and 0 V wires to board 3 are gone).
  3. On board 3 place a "+V supply lead" at A1 and a "0 V supply lead" at I1 (the planner labels them "+5 V" red and "0 V" black). Do not wire them to anything.
  4. Pick Check my board.
- **What happened:** A project with no battery, a board that no supply reaches, and an empty project all get the same green message. With a chip present the message points to a wire from board 1 that does not exist.
- **Expected:** "There is no supply on this board."
- **Cause:** sbd-project-checks.js:225-229. Only chips are tested for power.
- **Screenshot:** [check-multi-03-board-without-supply-passes.jpg](board-planner-test-report-2026-12/img/check-multi/check-multi-03-board-without-supply-passes.jpg)
- **Records:** check-multi-03, logic-12, check-multi-11, check-multi-12

#### W9. A good board fed by supply lead pads is told its chip has no power

- **Devices:** PC
- **Steps:**
  1. Build the correct 7408 board from logic-01 (No problems found).
  2. Pick the bench supply's + lead hole A1 and press Delete (the supply goes).
  3. Components, Supply: place "+V supply lead" in A1 and "0 V supply lead" in N1.
  4. Check my board.
- **What happened:** With "+V supply lead" and "0 V supply lead" pads but no battery, the check says "IC1 has no power". Shorts and reversed capacitors are then missed.
- **Expected:** The pads count as a supply, or the message asks for a battery or bench supply.
- **Cause:** sbd-project.js:224-240. Only a battery or bench supply counts.
- **Screenshot:** [logic-02-supply-pads-no-power.jpg](board-planner-test-report-2026-12/img/check-logic/logic-02-supply-pads-no-power.jpg)
- **Records:** logic-02, timers-09

#### W10. A slide switch used as on/off is called "Will not work"

- **Devices:** PC
- **Steps:**
  1. Build the correct 7408 board from logic-01.
  2. Delete push switch S1 (keep the pull-down resistor B13-E13).
  3. Place a Slide switch with legs in P5, Q5 (middle), R5. Link E7-Q7 (middle leg to pin 1). Red link A9-P9.
  4. Check my board.
- **What happened:** The unused leg is reported as joined to nothing, although the circuit is right.
- **Expected:** No message, or a note that the spare leg is fine.
- **Cause:** sbd-project-checks.js:342-349
- **Screenshot:** [logic-03-slide-switch-spare-leg.jpg](board-planner-test-report-2026-12/img/check-logic/logic-03-slide-switch-spare-leg.jpg)
- **Records:** logic-03

#### W11. A spare gate with its inputs tied to +5 V is called "Will not work"

- **Devices:** PC
- **Steps:**
  1. Build the correct 7408 board from logic-01.
  2. Delete the black links H13-N13 and I11-N11 (pins 4 and 5 to 0 V).
  3. Add red links A13-H13 and A11-I11 (pins 4 and 5 to +5 V).
  4. Check my board.
- **What happened:** Its unused output is reported as "joined to nothing". Tied to 0 V there is no message.
- **Expected:** No message in either case.
- **Cause:** sbd-project-checks.js:260-269. Only inputs tied to 0 V mark a gate as spare.
- **Screenshot:** [logic-04-spare-gate-tied-high.jpg](board-planner-test-report-2026-12/img/check-logic/logic-04-spare-gate-tied-high.jpg)
- **Records:** logic-04

#### W12. Open inputs on a 555 are not reported

- **Devices:** PC
- **Steps:**
  1. Monostable: battery + A1, - I1; 555 pin 1 at C10; cuts C11, D11, E11, F11, H12; links C8-I8, A14-C14, A7-F7, D15-E15, E22-H22, B2-I2; resistor 100 k A17-D17; electrolytic + H24, - I24; push switch (board) pins 1,2 in B1,B4 and 3,4 in D1,D4; resistor 390 ohm E9-H9; LED anode H6, cathode I6. Leave out the 10 k pull-up resistor A5-D5. Check my board.
  2. Same board with the pull-up, but leave out link D15-E15 (pin 6 joined to nothing). Check.
  3. Correct astable, leave out link D5-H5 (pin 2 joined to nothing), or cut track H at H10. Check.
  4. Correct astable, leave out link A7-F7 (reset pin 4 joined to nothing). Check.
- **What happened:** Trigger, threshold or reset left open, and a missing pull-up resistor, all pass. An open reset pin usually still works; the others stop the circuit.
- **Expected:** A message for pins 2 and 6, and a tidy-up for pin 4.
- **Cause:** sbd-project-checks.js:237-258. The floating input test covers logic gates only.
- **Screenshot:** [timers-05-floating-trigger.jpg](board-planner-test-report-2026-12/img/check-timers/timers-05-floating-trigger.jpg)
- **Records:** timers-05

#### W13. An open input on a 741 passes

- **Devices:** PC
- **Steps:**
  1. Large board. Battery PP3 9 V: + in A1, - in N1.
  2. 741 op-amp, pin 1 in E15 (pin 8 in E18). Cut E16, F16, G16, H16. Red link A20-F20 (pin 7), black link H12-N12 (pin 4).
  3. Preset (in-line) legs J5, K5, L5; red link A7-J7; black link L7-N7; link F9-K9 (wiper to pin 2).
  4. Resistor N3-Q3; thermistor Q5-T5 (Legs +); red link A22-T22; link G13-Q13 (divider to pin 3).
  5. Resistor G21-M21 (Legs + three times); LED + in M23, - in N23. Check my board: No problems found (correct).
  6. Delete the link G13-Q13. Check my board.
- **What happened:** With pin 3 joined to nothing the check says "No problems found".
- **Expected:** "IC1 pin 3 is an input joined to nothing."
- **Cause:** sbd-project-checks.js:237-242. The 741 is left out.
- **Records:** logic-10

#### W14. A toggle switch into a gate with no pull-down passes

- **Devices:** PC
- **Steps:**
  1. Build the correct 7408 board from logic-01.
  2. Delete S1 and the pull-down resistor B13-E13.
  3. Toggle switch, type on/off: lead 1 in A9 (+5 V), lead 2 in E7 (pin 1 track). Check my board.
- **What happened:** The same circuit with a push switch is reported correctly.
- **Expected:** The pull-down message for both.
- **Cause:** sbd-project.js:202-204. Off-board switches are treated as always on.
- **Records:** logic-11

#### W15. A push switch joined on one side only, or turned a quarter turn, passes

- **Devices:** PC
- **Steps:**
  1. Correct monostable (timers-05 with the pull-up), but leave out the black link B2-I2, so the switch's pins 1 and 2 (track B) go nowhere. Check my board.
  2. Or: place the push switch, press R until its pins 1 and 2 are in different tracks (for example 1 in G1, 2 in D1, 3 in G3, 4 in D3), with D the trigger track. Check my board.
- **What happened:** The switch can never do anything, but the check says "No problems found".
- **Expected:** A message in both cases.
- **Cause:** sbd-project.js:172 and sbd-project-checks.js:151. The switch's own second leg counts as a join.
- **Screenshot:** [timers-07-switch-joined-to-nothing.jpg](board-planner-test-report-2026-12/img/check-timers/timers-07-switch-joined-to-nothing.jpg)
- **Records:** timers-07

#### W16. A relay can be turned so that its pins are shorted together

- **Devices:** PC
- **Steps:**
  1. Empty project. Components > Relay > pick hole C10. Two red track cuts are drawn between pins 1-10 and 2-9 (correct).
  2. Press R once (the hint while placing also says "Key R turns it").
  3. Press Check my board.
- **What happened:** After a quarter turn pins 1, 2 and 5 are all on one track, and so are 6, 9 and 10. Its two automatic cuts move to places where they do nothing. The check only mentions the diode.
- **Expected:** Parts that fit one way round only cannot be turned.
- **Cause:** board-planner.js:467-484 and 1773-1775. Rotate ignores the engine's fixed-rotation setting.
- **Screenshot:** [parts-04-relay-turned.jpg](board-planner-test-report-2026-12/img/parts/parts-04-relay-turned.jpg)
- **Records:** parts-04

#### W17. Typing a chip's real marking turns off its checks

- **Devices:** PC
- **Steps:**
  1. Start a new empty project.
  2. Components > search 7408 > pick 7408 AND > pick hole B6.
  3. In Details, change Value from 7408 to 74HC08 (the chip drawn on the board is itself printed SN74HC08N) and press Enter.
  4. Look at the Details heading and at Lists > Components.
  5. Press Check my board.
- **What happened:** Changing the value from 7408 to 74HC08, which is what the drawn chip shows, renames it "7400 NAND". A chip with no power then passes.
- **Expected:** 74HC08 is read as a 7408.
- **Cause:** sbd-project.js:54-57. The pattern needs two digits straight after 74.
- **Screenshot:** [parts-01-74hc08-shown-as-7400.jpg](board-planner-test-report-2026-12/img/parts/parts-01-74hc08-shown-as-7400.jpg), [parts-01-74hc08-check-silent.jpg](board-planner-test-report-2026-12/img/parts/parts-01-74hc08-check-silent.jpg)
- **Records:** parts-01

#### W18. A large electrolytic capacitor moves its legs and loses its name

- **Devices:** PC
- **Steps:**
  1. Empty project. Components > Electrolytic capacitor > pick hole C10 (legs: + C10, - D10).
  2. In Details change Value to 470 µF, press Enter. The big can is drawn (intended).
  3. Read the Details panel and Lists > Components.
  4. Change Value back to 10 µF, press Enter.
- **What happened:** At 470 µF it becomes "Part" and its legs move from tracks C and D to C and E, with no message. Going back to 10 µF does not undo it.
- **Expected:** It keeps its name, says that the legs moved, and shrinks again.
- **Cause:** board-planner-parts.js:78 and board-planner.js:1124-1128
- **Screenshot:** [parts-02-ecap-becomes-part.jpg](board-planner-test-report-2026-12/img/parts/parts-02-ecap-becomes-part.jpg)
- **Records:** parts-02

#### W19. A short made by a wire between boards is blamed on a good wire

- **Devices:** PC
- **Steps:**
  1. Build the three-board project: board 1 bench supply 5 V (+ lead A1, - lead I1), LDR A5, resistor C8, link F10-I10; board 2 a 7408 at A10 with cuts A12-G12 and its links; board 3 resistor A5, LED D8, transistor E12, link G14-I14, resistor C16. Wires: 1 = board 1 A24 to board 2 A25 (+5 V), 2 = board 1 I24 to board 2 I25 (0 V), 3 and 4 carry +5 V and 0 V on to board 3, 5 and 6 carry the signals.
  2. Pick Check my board (no problems, or only link colours).
  3. Pick Wire to another board. On board 1 pick hole A20 (the +5 V track). Pick the Board 3 tab and pick hole I20 (the 0 V track). This is wire 7 and it is the short.
  4. Read the Checks list.
- **What happened:** The new wire makes the short, but the message names a correct supply wire. A pupil would remove the wrong one.
- **Expected:** Name the wire that causes the short, or all wires that could.
- **Cause:** sbd-project-checks.js:406-435. It blames the first wire whose removal clears the short.
- **Screenshot:** [check-multi-01-short-blames-wrong-wire.jpg](board-planner-test-report-2026-12/img/check-multi/check-multi-01-short-blames-wrong-wire.jpg)
- **Records:** check-multi-01

#### W20. A resistor on another board is not counted

- **Devices:** PC
- **Steps:**
  1. Start from the clean three-board project (see check-multi-01).
  2. On board 3 delete R3 (C16-F16) and add a link C18-F18, so the wire pad track C goes straight to the transistor base.
  3. On board 3 delete the wire pad at C1 (wire 6 goes).
  4. On board 2 place a resistor at C4 and press Legs + twice so its legs are in C4 and H4 (gate output pin 3 to the empty track H).
  5. Wire board 2 H1 to board 3 C1. The path is now: gate output - resistor (board 2) - wire - base (board 3).
  6. Pick Check my board.
- **What happened:** The check says "TR1's base has no resistor" although it is on the board before. An LED resistor gives the same false alarm.
- **Expected:** No message.
- **Cause:** sbd-project-checks.js:194-204. Any wire pad is treated as a source.
- **Screenshot:** [check-multi-02-base-resistor-on-other-board.jpg](board-planner-test-report-2026-12/img/check-multi/check-multi-02-base-resistor-on-other-board.jpg)
- **Records:** check-multi-02

#### W21. A reversed supply is blamed on the chip or capacitor

- **Devices:** PC
- **Steps:**
  1. Start from the clean three-board project.
  2. On board 2 delete the wire pads at A25 and I25 (wires 1 and 2 go).
  3. Wire board 1 A24 (+5 V) to board 2 I25, and board 1 I24 (0 V) to board 2 A25. The supply to board 2 is now reversed.
  4. Pick Check my board.
  5. Second case: put that right, then cross only the two supply wires from board 2 to board 3 (board 2 A22 to board 3 I1, board 2 I22 to board 3 A1) and check again.
- **What happened:** With supply wires crossed between boards, or battery leads swapped, the pupil is told to turn round a chip or capacitor that is correct.
- **Expected:** "Check the supply leads: + and 0 V look swapped."
- **Cause:** sbd-project-checks.js:167-174
- **Screenshot:** [check-multi-04-crossed-supply-says-turn-chip.jpg](board-planner-test-report-2026-12/img/check-multi/check-multi-04-crossed-supply-says-turn-chip.jpg)
- **Records:** check-multi-04, timers-08

#### W22. A short circuit puts a green "Fixed" tick on every other problem

- **Devices:** PC
- **Steps:**
  1. Build the three-board project leaving the links their default blue. Pick Check my board: 10 problems (link colours).
  2. Without fixing anything, add a wire from board 2 A20 (+5 V) to board 3 I20 (0 V).
  3. Open the Checks tab.
- **What happened:** Ten open problems are all ticked as "Fixed" when a short is added. They come back when it is removed.
- **Expected:** Problems stay open until they are fixed.
- **Cause:** sbd-project-checks.js:155-164 and board-planner.js:1042-1046. When there is a short, only the short is listed.
- **Screenshot:** [check-multi-05-short-ticks-every-other-problem.jpg](board-planner-test-report-2026-12/img/check-multi/check-multi-05-short-ticks-every-other-problem.jpg)
- **Records:** check-multi-05

#### W23. The "cannot save" warning shows once and then goes

- **Devices:** PC
- **Steps:**
  1. Start a project called 'Night light' and place a resistor (header: 'Night light, saved').
  2. Make saving fail (in the test: Storage.prototype.setItem throws QuotaExceededError; in real life: storage full, or site data blocked).
  3. Place an LED. The hint line says 'This browser could not save your project. Use Save file to keep it.' and the header says 'Night light, not saved'.
  4. Place another part.
  5. Open My projects.
  6. Reload the page (or follow the 'Board tools' link and come back).
- **What happened:** If the browser cannot save, one message appears and the next click clears it. My projects still lists the work.
- **Expected:** A warning that stays until saving works again.
- **Cause:** board-planner.js:1278 and 151
- **Screenshot:** [files-02-not-saved-warning-gone.jpg](board-planner-test-report-2026-12/img/files/files-02-not-saved-warning-gone.jpg), [files-02b-not-saved-hidden-by-ellipsis.jpg](board-planner-test-report-2026-12/img/files/files-02b-not-saved-hidden-by-ellipsis.jpg)
- **Records:** files-02

#### W24. With 10 projects saved, a new board is not saved and no message says so

- **Devices:** PC
- **Steps:**
  1. Have 9 projects in My projects.
  2. My projects > New project, leave the title empty, Start (an empty untitled board is not stored yet).
  3. My projects > 'Make a copy' on any project (now '10 of 10'). Close.
  4. Place a resistor and an LED on the untitled board.
  5. Reload.
- **What happened:** The top bar says "not saved" in small grey text. After a refresh the work is gone.
- **Expected:** "You have 10 projects. Delete one first."
- **Cause:** board-planner.js:1273 returns before the warning is set.
- **Records:** files-09

#### W25. Links have no numbers, and links and cuts are not listed

- **Devices:** PC
- **Steps:**
  1. Build a board with links and cuts.
  2. Look at the board and at Lists.
  3. Open Print, then look at the Lists and checks page.
- **What happened:** Neither Lists nor the print gives the link wires or the track cuts. The old planner numbers every link and prints both lists. Pupils need them for the wiring schedule.
- **Expected:** Numbered links, and both lists on the print.
- **Cause:** board-planner.js, buildPrint and the Lists tab
- **Records:** compare-03

#### W26. Motors, relays and buzzers from an old board become plain screw terminals

- **Devices:** PC
- **Steps:**
  1. In the old planner save a board with a motor, a transistor and no diode.
  2. Open it in the new planner and pick Check my board.
- **What happened:** The new planner no longer knows what they are, so a motor with no diode passes the check. Solenoids, lamps, loudspeakers and fuses change too.
- **Expected:** Convert them, or tell the pupil which parts to replace.
- **Cause:** board-planner.js, fromOld
- **Records:** compare-05

#### W27. Deleting a board leaves its wires' pads on the other boards

- **Devices:** PC
- **Steps:**
  1. New project. Add a second board with the + tab.
  2. On Board 1 press W, pick B22, pick the Board 2 tab, pick B3. Repeat with D22 to D3. Two wires now join the boards.
  3. Open Board 2, pick the 'Board: 9 x 25' button, pick 'Delete this board' twice.
  4. Look at Board 1, then pick 'Check my board'.
- **What happened:** The pads stay, still labelled "Wire 1", and go nowhere. The check says nothing.
- **Expected:** Remove both ends, as deleting a single wire does.
- **Cause:** board-planner.js:1231-1236
- **Screenshot:** [wiring-02-pads-left-after-board-deleted.jpg](board-planner-test-report-2026-12/img/wiring/wiring-02-pads-left-after-board-deleted.jpg)
- **Records:** wiring-02

#### W28. Renumber parts leaves the old number on the pad

- **Devices:** PC
- **Steps:**
  1. New project, add a second board.
  2. Make three wires from Board 1 to Board 2 (C22 to B3, E22 to D3, G22 to F3).
  3. On Board 1 pick the pad at E22 and press Delete (wire 2 goes).
  4. Pick the 'Board: 9 x 25' button, then 'Renumber parts'.
- **What happened:** The ring says 2 and the label beside it says "Wire 3".
- **Expected:** Both show the same number.
- **Cause:** board-planner.js:552
- **Screenshot:** [wiring-03-renumber-leaves-old-wire-label.jpg](board-planner-test-report-2026-12/img/wiring/wiring-03-renumber-leaves-old-wire-label.jpg)
- **Records:** wiring-03

#### W29. Making a board smaller gives the wrong reason

- **Devices:** PC
- **Steps:**
  1. New 9 x 25 board with no cuts. Press L and make a link from B20 to E24. Press Esc.
  2. Open board settings, pick 'My own size', set Holes to 22, pick Save.
  3. Separately: put a test point at I25, then set Tracks to 8 and Save. Separately: put a resistor at A25 and set Holes to 20.
- **What happened:** A link outside the new size is said to land "in a hole whose copper has been cut away". There is no cut.
- **Expected:** "The link B20-E24 would be off the board."
- **Cause:** sbd-engine.js:556-558
- **Screenshot:** [wiring-08-shrink-message-blames-a-cut.jpg](board-planner-test-report-2026-12/img/wiring/wiring-08-shrink-message-blames-a-cut.jpg)
- **Records:** wiring-08

#### W30. Boards with more than 26 tracks go wrong below track Z

- **Devices:** PC
- **Steps:**
  1. Set the board size to 40 tracks (the size box allows up to 40).
  2. Try to place a resistor or a cut on the 27th track or below.
- **What happened:** Tracks 27 to 32 are labelled with symbols and refuse everything. Lower tracks act on tracks at the top: a cut aimed at track 34 cuts track B.
- **Expected:** Limit boards to 26 tracks. The largest class board has 24.
- **Cause:** sbd-engine.js:59-65 and the size limit of 40 in board-planner.js
- **Screenshot:** [robust-01-tracks-past-Z.jpg](board-planner-test-report-2026-12/img/robust/robust-01-tracks-past-Z.jpg), [robust-02-lower-tracks-jump-to-top.jpg](board-planner-test-report-2026-12/img/robust/robust-02-lower-tracks-jump-to-top.jpg)
- **Records:** robust-01

#### W31. The rules box can be skipped with the keyboard

- **Devices:** PC
- **Steps:**
  1. Open the planner in a fresh browser (the 'Before you start' box appears).
  2. Without touching the mouse, press Tab six times. Focus leaves the box and lands on 'My projects' in the top bar behind it.
  3. Press Enter. The rules box is replaced by 'My projects'.
  4. Press Escape. The planner is now open and fully usable; the tick box was never ticked.
- **What happened:** Tab reaches the page behind the box. Opening another box from there replaces the rules, and planning starts without the tick.
- **Expected:** The box keeps the keyboard until the tick is made.
- **Cause:** board-planner.js:1295 and 1207
- **Screenshot:** [a11y-02-rules-bypassed.jpg](board-planner-test-report-2026-12/img/a11y/a11y-02-rules-bypassed.jpg)
- **Records:** a11y-01

### Confusing (39)

#### C1. Links can be diagonal, share holes or run under a part, with no message

- **Devices:** PC
- **Steps:**
  1. Pick Link wire.
  2. Link A4 to D9, then A15 to E15 and C15 to G15.
  3. Place a resistor at B12 and link A12 to G12.
  4. Pick Check my board.
- **What happened:** All are accepted. The old planner refuses each one and says why.
- **Expected:** One rule in both planners.
- **Cause:** sbd-project-checks.js:14-15. The link checks are not built.
- **Screenshot:** [compare-02-diagonal-and-overlapping-links.jpg](board-planner-test-report-2026-12/img/compare/compare-02-diagonal-and-overlapping-links.jpg)
- **Records:** compare-02

#### C2. A link with both ends in the same track passes

- **Devices:** PC
- **Steps:**
  1. Correct astable board.
  2. Link wire, colour red: first hole A20, second hole A23 (both on the +9 V track).
  3. Press Check my board.
- **What happened:** It does nothing, but no message says so.
- **Expected:** A tidy-up, as in the old planner.
- **Cause:** board-planner.js:406-413
- **Records:** timers-10

#### C3. One cut on the 0 V track gives ten messages

- **Devices:** PC
- **Steps:**
  1. Build the correct 7408 board from logic-01.
  2. Cut a track at N18 (the 0 V track, between the chip and the four spare-gate links). Check my board.
- **What happened:** Most ask for pull-down resistors on spare gates. The real fault, one cut, is not named.
- **Expected:** One message about the cut.
- **Cause:** sbd-project-checks.js:249-268
- **Records:** logic-13

#### C4. A correct board shows problems because links start blue

- **Devices:** PC
- **Steps:**
  1. Build the transistor switch from logic-05 without changing the link colour.
  2. Check my board.
- **What happened:** Two correct supply links give "2 problems found". A correct three-board project gives 10.
- **Expected:** Colour a link on a supply track red or black, or do not count tidy-ups as problems.
- **Cause:** board-planner.js:411 and 1062
- **Records:** logic-14

#### C5. "Fixed" ticks appear when a problem only moves or is renamed

- **Devices:** PC
- **Steps:**
  1. In the clean three-board project, on board 1 place a resistor at D15 (legs on the empty tracks D and G).
  2. Pick Check my board: 2 problems (R4's top leg, R4's bottom leg).
  3. Pick the resistor and press the down arrow once (legs now on E and H, still joined to nothing).
  4. In Details change its name from R4 to R9 and press Enter.
  5. Open the Checks tab.
- **What happened:** Moving an unconnected resistor one track adds two "Fixed" ticks.
- **Expected:** A tick only when the fault has gone.
- **Cause:** board-planner.js:1041. A problem is matched by its full wording.
- **Screenshot:** [check-multi-06-ticks-for-moved-renamed-part.jpg](board-planner-test-report-2026-12/img/check-multi/check-multi-06-ticks-for-moved-renamed-part.jpg)
- **Records:** check-multi-06

#### C6. Picking a link or short-circuit problem shows nothing on the board

- **Devices:** PC
- **Steps:**
  1. Build the three-board project with the links left blue and pick Check my board (10 link-colour items, 8 of them on board 2).
  2. Pick "The blue link B16-I16 (board 2) is on 0 V, so it has to be black."
- **What happened:** The board opens but no link lights up. The pupil has to find it by hole number.
- **Expected:** Light the link.
- **Cause:** sbd-project-checks.js:158 and 392; board-planner.js:1066-1068
- **Screenshot:** [check-multi-09-link-problem-nothing-shown.jpg](board-planner-test-report-2026-12/img/check-multi/check-multi-09-link-problem-nothing-shown.jpg)
- **Records:** check-multi-09, timers-11

#### C7. Picking a problem does not scroll to it when zoomed in

- **Devices:** PC
- **Steps:**
  1. Open the example. On the Power board place an LED with its legs at A16/B16 (nothing else joined).
  2. Press + five times so the zoom reads 200%, and scroll the board back to the top-left.
  3. Pick Check my board, then pick the 'Will not work: LED2's anode...' row.
- **What happened:** The faulty part can be off screen, with nothing to say so.
- **Expected:** Bring the part into view.
- **Cause:** board-planner.js:1065-1071
- **Screenshot:** [a11y-06-jump-to-problem-offscreen.jpg](board-planner-test-report-2026-12/img/a11y/a11y-06-jump-to-problem-offscreen.jpg)
- **Records:** a11y-07

#### C8. Two connections can have the same name

- **Devices:** PC
- **Steps:**
  1. In the clean three-board project, on board 1 pick empty hole C15, Details, Rename, type Sensor, Save.
  2. On board 3 pick F20 (the base track), Rename, type Sensor, Save.
  3. On board 3 pick D15 (resistor to LED), Rename, type 0 V, Save. Pick E20, Rename, type Net 1, Save.
  4. Open Lists, Connections.
- **What happened:** "Sensor" can be used twice, and a signal can be named "0 V". Lists and the print then show both.
- **Expected:** Refuse a name already in use.
- **Cause:** board-planner.js:1031-1037
- **Screenshot:** [check-multi-10-two-connections-same-name.jpg](board-planner-test-report-2026-12/img/check-multi/check-multi-10-two-connections-same-name.jpg)
- **Records:** check-multi-10

#### C9. Old boards lose LED colours and long text

- **Devices:** PC
- **Steps:**
  1. In the old planner place a green LED and give the board a title of 58 characters.
  2. Save to a file, then open the file in the new planner.
- **What happened:** A green LED comes in red. Titles and test point notes are cut to 40 characters with no message.
- **Expected:** Keep the colour, and say when text is shortened.
- **Cause:** board-planner.js, fromOld
- **Screenshot:** [compare-04-imported-green-led-is-red.jpg](board-planner-test-report-2026-12/img/compare/compare-04-imported-green-led-is-red.jpg)
- **Records:** compare-04

#### C10. Some old parts and tips are missing, and names differ

- **Devices:** PC
- **Steps:**
  1. Open the old planner and the beta side by side.
  2. Compare the Components lists, the buttons and the result of Check with one 7408 placed.
- **What happened:** There are no PNP transistors, input or output terminals, or leg tips. Q1 is now TR1, SW1 is S1 and FS1 is F1.
- **Expected:** Choose one set of names for both planners, the planning sheet and the slides.
- **Cause:** board-planner-parts.js:42-76 and board-planner.js:14-38
- **Records:** usability-15, compare-06

#### C11. "Start new" hides the old board for good

- **Devices:** PC
- **Steps:**
  1. With a board saved in the old Stripboard Planner on this browser, open the new planner and tick the rules box. The banner reads 'You have a board saved from the old planner.' with 'Open my old board' and 'Start new'.
  2. Press 'Start new'.
  3. Reload the page, and look in My projects.
- **What happened:** The banner never returns, and My projects does not offer the old board.
- **Expected:** Keep a way back in My projects.
- **Cause:** board-planner.js:1497-1506
- **Screenshot:** [files-03-old-planner-banner.jpg](board-planner-test-report-2026-12/img/files/files-03-old-planner-banner.jpg)
- **Records:** files-03

#### C12. After Back, the rules box is ticked but Start planning is grey

- **Devices:** PC
- **Steps:**
  1. Open the planner, tick 'I understand these rules', press Start planning, place a part.
  2. Press 'Board tools' (top left) to go to the Board tools page.
  3. Press the browser's Back button.
- **What happened:** The pupil has to untick and tick again.
- **Expected:** The button follows the tick.
- **Cause:** board-planner.js:1614 and 1658
- **Screenshot:** [files-04-rules-ticked-but-button-off.jpg](board-planner-test-report-2026-12/img/files/files-04-rules-ticked-but-button-off.jpg)
- **Records:** files-04

#### C13. Save the picture ignores the Print box choices

- **Devices:** PC
- **Steps:**
  1. Open the example (four boards). Stay on the Power board; optionally press 'Copper side' so the screen shows the copper.
  2. Press Print. Choose 'Copper side' (or 'Both sides') and 'All 4 boards'.
  3. Press 'Save the picture'.
- **What happened:** It always saves the component side of the open board.
- **Expected:** Follow the choices, or say what will be saved.
- **Cause:** board-planner.js:1601-1604
- **Screenshot:** [files-05-picture-is-component-side.jpg](board-planner-test-report-2026-12/img/files/files-05-picture-is-component-side.jpg)
- **Records:** files-05

#### C14. Enlarged prints show the two sides at different sizes

- **Devices:** PC
- **Steps:**
  1. Open the example. Press Print.
  2. Choose 'Enlarged', 'Both sides', 'All 4 boards'. Read 'What you will get'.
  3. Print (or save as PDF) and compare page 1 and page 2.
- **What happened:** One board printed at 2.7 times on the component side and 4.4 times on the copper side. The box gives one figure.
- **Expected:** The same scale on both sides.
- **Cause:** board-planner.js:1530-1540
- **Screenshot:** [files-07-print-box-enlarged-both.jpg](board-planner-test-report-2026-12/img/files/files-07-print-box-enlarged-both.jpg), [files-07b-enlarged-sides-different-scale.jpg](board-planner-test-report-2026-12/img/files/files-07b-enlarged-sides-different-scale.jpg)
- **Records:** files-07

#### C15. Parts can sit under the large LDR, metal-can transistor or buzzer

- **Devices:** PC
- **Steps:**
  1. Empty project. Components > LDR > type "large 12 mm" > pick hole C10.
  2. Place a Resistor at C9 and another at B11.
  3. Repeat with npn transistor > BFY51 (metal can) at C10 then a Resistor at B9; and Buzzer > on the board at C10 then Resistors at C9 and C11.
- **What happened:** The real parts cover those holes. Nothing says so.
- **Expected:** Refuse them, as for a hole under a resistor.
- **Cause:** sbd-engine.js, the hole patterns ldr-4, buzzer-2 and npn-can
- **Screenshot:** [parts-06-parts-under-ldr.jpg](board-planner-test-report-2026-12/img/parts/parts-06-parts-under-ldr.jpg)
- **Records:** parts-06

#### C16. Test points and off-board leads cannot be dragged or nudged

- **Devices:** PC
- **Steps:**
  1. Empty project. Components > Battery > pick A1 then I1.
  2. Read the hint line; look for the bar beside the part.
  3. Try to drag the + lead from A1 to B1; press R; press an arrow key.
  4. Place a Test point at B12, type 5 V in "Should read", then try to drag it to D12 or use arrow keys.
- **What happened:** The hint says "Use the bar beside it", but there is no bar for off-board parts. A test point's bar only has Delete.
- **Expected:** Drag them, or give them Move.
- **Cause:** board-planner.js:712, 772 and 1725
- **Screenshot:** [parts-10-offboard-hint.jpg](board-planner-test-report-2026-12/img/parts/parts-10-offboard-hint.jpg)
- **Records:** parts-07, wiring-12

#### C17. A refused file can leave a broken project behind

- **Devices:** PC
- **Steps:**
  1. Make a saved file with a value the planner cannot draw (for example a resistor with "rot": 45).
  2. Open it with My projects, Open a file.
  3. Read the message, then open My projects.
- **What happened:** The message says the file could not be read, but it is now in My projects and uses one of the ten places.
- **Expected:** A refused file leaves nothing.
- **Cause:** board-planner.js:1433-1443, openFileText
- **Screenshot:** [robust-04-refused-file-ghost-project.jpg](board-planner-test-report-2026-12/img/robust/robust-04-refused-file-ghost-project.jpg)
- **Records:** robust-02

#### C18. Move and Delete on the bar can be off the edge

- **Devices:** PC and iPad (emulated)
- **Steps:**
  1. iPad landscape 1180 x 820. Start planning, tap Open the example (Details panel).
  2. Tap the Output tab. Do not change the zoom (85%).
  3. Tap the red LED (hole C17).
- **What happened:** This happens when zoomed in, or after adding a supply. A bench supply pushes about three columns of holes off a 1366 px screen.
- **Expected:** Keep the bar in view, and refit after a supply is added.
- **Cause:** board-planner.js:788
- **Screenshot:** [touch-02-bar-cut-off.jpg](board-planner-test-report-2026-12/img/touch/touch-02-bar-cut-off.jpg)
- **Records:** touch-02, usability-07

#### C19. "Or drag it on" does not work

- **Devices:** PC and iPad (emulated)
- **Steps:**
  1. Start planning on an empty board.
  2. Press on Resistor in Recently used, drag to hole E8 on the board and let go.
  3. Then place a resistor by picking it and picking a hole. On a tablet, press on its body and drag to another hole.
- **What happened:** Dragging from Components does nothing. On a tablet a placed part cannot be dragged either, because a finger scrolls the board. That was deliberate, but no message explains it.
- **Expected:** Make it work, or take the words out.
- **Cause:** board-planner-beta.html:131 and board-planner.js:99-101, 1726-1732
- **Records:** usability-02, parts-03, touch-04, touch-05

#### C20. Search misses everyday words

- **Devices:** PC
- **Steps:**
  1. Start planning. Tap Search components and type: chip
  2. Clear it and type: and gate
  3. Clear it and type: IC
  4. Clear it and type: wire
- **What happened:** "chip", "op amp", "power" and "and gate" find nothing. "IC" finds capacitors but not the 555 or 741.
- **Expected:** Add those words.
- **Cause:** board-planner.js:28-30 and 81-83
- **Screenshot:** [usability-03-search-chip-finds-nothing-ipad-emulated.jpg](board-planner-test-report-2026-12/img/usability/usability-03-search-chip-finds-nothing-ipad-emulated.jpg)
- **Records:** usability-03, parts-08

#### C21. Holes are small for a finger

- **Devices:** iPad (emulated)
- **Steps:**
  1. Open the page at iPad landscape size, Start planning.
  2. Look at the board: it uses 549 x 221 px of a 586 x 567 px area. Row letters are about 9 px high.
  3. Tap 11 px diagonally away from the centre of hole F12.
- **What happened:** Holes are about 20 px apart at the start. A tap 11 px out picks the next hole. Folding the side panels makes them bigger, but nothing on screen says so.
- **Expected:** A larger start size, or a hint to fold the panels.
- **Cause:** board-planner.css panel widths and board-planner.js:690
- **Screenshot:** [usability-02-ipad-small-holes-key-hint-icon-buttons-emulated.jpg](board-planner-test-report-2026-12/img/usability/usability-02-ipad-small-holes-key-hint-icon-buttons-emulated.jpg)
- **Records:** usability-04, a11y-17, touch-03

#### C22. Tablet hints name keys, and some buttons are icons with no words

- **Devices:** iPad (emulated)
- **Steps:**
  1. At iPad landscape size, Start planning and pick any part in Components.
  2. Read the hint line and the Stop button.
  3. Look at the bottom row of buttons and the top right corner.
- **What happened:** Hints say "Key R turns it" and "Esc". Copper side has no words below 1250 px. Report a problem has none below 1500 px, on PCs too, although the rules box tells pupils to use it.
- **Expected:** Words that fit the device, and labels on both buttons.
- **Cause:** board-planner.js:722 and 738; board-planner.css:240-241 and 311
- **Screenshot:** [usability-02-ipad-small-holes-key-hint-icon-buttons-emulated.jpg](board-planner-test-report-2026-12/img/usability/usability-02-ipad-small-holes-key-hint-icon-buttons-emulated.jpg)
- **Records:** usability-05, a11y-10, touch-07, touch-11

#### C23. Five empty "Clip" boxes in How to use

- **Devices:** PC and iPad (emulated)
- **Steps:**
  1. Pick How to use.
  2. Scroll to Steps 1, 2, 3, 4 and 6.
  3. Tap a 'Clip:' box.
- **What happened:** Each shows a play icon and "(recorded from the finished planner)". Nothing plays.
- **Expected:** Take them out until the clips exist.
- **Cause:** board-planner-beta.html:132-141
- **Screenshot:** [usability-05-how-to-clip-boxes-empty-ipad-emulated.jpg](board-planner-test-report-2026-12/img/usability/usability-05-how-to-clip-boxes-empty-ipad-emulated.jpg)
- **Records:** usability-08, a11y-09, touch-14

#### C24. Saved files have no pupil name or date

- **Devices:** PC
- **Steps:**
  1. Start planning, place one part (the project is 'Untitled project'; nothing asks for a title).
  2. Pick Save file, type the name Aisha K, pick Save file.
  3. Look at the file name. Repeat with a project titled from My projects > New project.
- **What happened:** Untitled work is always "Untitled project - Board Planner.json". A class set all has one name.
- **Expected:** Put the name and date in the file name, as the old planner does with the date.
- **Cause:** board-planner.js:1388-1389
- **Screenshot:** [usability-06-save-file-name.jpg](board-planner-test-report-2026-12/img/usability/usability-06-save-file-name.jpg)
- **Records:** usability-09

#### C25. A teacher can open only 9 or 10 pupil files

- **Devices:** PC
- **Steps:**
  1. On the teacher's PC, with one project of your own, pick My projects > Open a file and open a pupil's file.
  2. Repeat for more pupils (the same file opened twice also counts twice).
  3. After the tenth project, pick Open a file again.
  4. Read the My projects list.
- **What happened:** Every file becomes a saved project. The list does not show whose each one is.
- **Expected:** Show the name, and let a file be viewed without saving it.
- **Cause:** board-planner.js:1250, 1300-1308 and 1441
- **Screenshot:** [usability-08-teacher-ten-files-full-no-pupil-names.jpg](board-planner-test-report-2026-12/img/usability/usability-08-teacher-ten-files-full-no-pupil-names.jpg)
- **Records:** usability-10

#### C26. On a shared device the next pupil opens the last pupil's work

- **Devices:** PC
- **Steps:**
  1. Pupil 1 makes a project and saves a file with their name.
  2. Close and reopen the page (the next pupil). Tick the box, Start planning.
  3. Look at the top bar and at My projects.
- **What happened:** The project opens with the earlier pupil's name showing. All saved projects can be changed or deleted.
- **Expected:** A "New pupil" choice at the start.
- **Cause:** board-planner.js:1250-1276
- **Records:** usability-12

#### C27. Several names for the same thing

- **Devices:** PC
- **Steps:**
  1. Place a resistor with both legs free, pick an empty hole on its track and read Details.
  2. Open Lists > Connections.
  3. Read How to use steps 1-2, 5, 10 and the two lower sections.
- **What happened:** Part and component, chip and IC, connection and Net 1. "Pin a" and "pin k" are not explained.
- **Expected:** One word for each.
- **Cause:** stripboard-project.js:310 and board-planner-beta.html:131-161
- **Records:** usability-13

#### C28. Wire numbers cannot be read in All boards

- **Devices:** PC
- **Steps:**
  1. Start a new project and pick 'Open the example'.
  2. Pick the 'All boards' tab.
  3. Look at the rings at the ends of the wires on the Power board.
- **What happened:** Each wire is drawn over its own number.
- **Expected:** Draw the numbers on top.
- **Cause:** stripboard-project.js:2473
- **Screenshot:** [wiring-04-all-boards-wire-numbers-hidden.jpg](board-planner-test-report-2026-12/img/wiring/wiring-04-all-boards-wire-numbers-hidden.jpg)
- **Records:** wiring-04

#### C29. In All boards a wire can lie along a track of its own board

- **Devices:** PC
- **Steps:**
  1. New project, add a second board.
  2. Wire Board 1 C22 to Board 2 B3, and Board 1 G22 to Board 2 F3.
  3. On Board 2 place a Battery (leads at A10 and I10) so Board 2 comes first in signal order.
  4. Pick 'All boards'.
- **What happened:** It looks like a long link wire and hides the track letter.
- **Expected:** Route it round the board.
- **Cause:** stripboard-project.js:2400-2435
- **Screenshot:** [wiring-05-all-boards-wire-drawn-across-board.jpg](board-planner-test-report-2026-12/img/wiring/wiring-05-all-boards-wire-drawn-across-board.jpg)
- **Records:** wiring-05

#### C30. Two tabs can both be called "Board 3"

- **Devices:** PC
- **Steps:**
  1. New project. Pick the + tab twice (Board 1, Board 2, Board 3).
  2. Open Board 2, open board settings, pick 'Delete this board' twice.
  3. Pick the + tab again.
- **What happened:** This happens after a middle board is deleted and a new one added.
- **Expected:** Use the next free number.
- **Cause:** board-planner.js:122 and 592-596
- **Screenshot:** [wiring-06-two-tabs-called-board-3.jpg](board-planner-test-report-2026-12/img/wiring/wiring-06-two-tabs-called-board-3.jpg)
- **Records:** wiring-06

#### C31. "Add a test point" does nothing in All boards

- **Devices:** PC
- **Steps:**
  1. Project with two boards. Pick 'All boards'.
  2. Open the Details panel with ] and pick Lists > Testing > 'Add a test point'.
  3. Separately: on Board 1 press W, pick a hole, pick the Board 1 tab (message 'Pick a different board...'), then pick 'All boards'.
- **What happened:** Nothing happens and nothing is said. An old wire message can also stay on screen.
- **Expected:** Open a board first, or say why.
- **Cause:** board-planner.js:285 and 577-580
- **Records:** wiring-13

#### C32. Terminal strips for wires are missing from Lists

- **Devices:** PC
- **Steps:**
  1. Open the example and pick Lists > Components.
  2. Compare with the All boards view, or pick any wire pad and read Details ('through TB1 way 1').
- **What happened:** The planner adds TB1 to TB5 for the wires, but the components list leaves them out.
- **Expected:** List them.
- **Cause:** board-planner.js:1077-1081
- **Records:** wiring-18

#### C33. The focus ring cannot be seen on the top bar

- **Devices:** PC
- **Steps:**
  1. Light appearance. Open the planner and start.
  2. Press Tab until focus is in the top bar: Board tools, the board tabs, Add a board (+), My projects, How to use, the flag (Report a problem).
  3. Look for the focus ring.
- **What happened:** Contrast is 1.18:1 in the light appearance.
- **Expected:** At least 3:1.
- **Cause:** board-planner.css:10, 29 and 40
- **Screenshot:** [a11y-01-focus-ring-header.jpg](board-planner-test-report-2026-12/img/a11y/a11y-01-focus-ring-header.jpg)
- **Records:** a11y-03

#### C34. Tab leaves every box and goes to the page behind

- **Devices:** PC
- **Steps:**
  1. Open Board settings (the 'Board: 9 x 25' button), My projects, Save file or Print.
  2. Press Tab repeatedly.
- **What happened:** The controls behind still work from the keyboard.
- **Expected:** Keep focus in the box.
- **Cause:** board-planner.js:1210 and 1295
- **Records:** a11y-04

#### C35. The Print box does not take focus

- **Devices:** PC
- **Steps:**
  1. Tab to Print in the bottom bar and press Enter.
  2. The 'Print planning copy' box opens. Press Tab once.
- **What happened:** It takes six Tab presses to reach the first choice.
- **Expected:** Focus moves into the box.
- **Cause:** board-planner.js:1537-1556 and 1657
- **Screenshot:** [a11y-10-print-dialog-focus-behind.jpg](board-planner-test-report-2026-12/img/a11y/a11y-10-print-dialog-focus-behind.jpg)
- **Records:** a11y-05

#### C36. Focus is lost after Delete, Move, picking a problem or Enter

- **Devices:** PC
- **Steps:**
  1. Place an LED with the keyboard (press /, type LED, Tab, Enter, Tab to the board, Enter).
  2. Case A: Tab to the action bar's Delete and press Enter (or press the Delete key while focus is in the action bar).
  3. Case B: Tab to the action bar's Move and press Enter.
  4. Case C: run Check my board, Tab to a problem in the list, press Enter.
  5. Case D: pick the part, click in the Name box in Details, type, press Enter.
- **What happened:** Getting back to the board takes about 24 Tab presses.
- **Expected:** Return focus to the board.
- **Cause:** board-planner.js:1157-1163
- **Records:** a11y-06

#### C37. Larger text pushes Check my board off the bar

- **Devices:** PC
- **Steps:**
  1. In Chrome settings set Font size to Large (20px) or Very large, then open the planner at 1366x768.
  2. Look at the bottom bar under the board.
- **What happened:** At 200% text size the button is cut off and cannot be reached by scrolling. On the copper side it already overlaps by 9 px at 1366 wide.
- **Expected:** Let the bar wrap.
- **Cause:** board-planner.css:117 and 310
- **Screenshot:** [a11y-04-text125-check-button.jpg](board-planner-test-report-2026-12/img/a11y/a11y-04-text125-check-button.jpg)
- **Records:** a11y-08, wiring-15

#### C38. Nothing tells a screen-reader user where they are on the board

- **Devices:** PC
- **Steps:**
  1. Open the example. Tab to the board and press the arrow keys ten times, then Enter.
  2. Read what the accessibility tree and live regions say.
- **What happened:** Moving the cursor announces nothing. The board is one image with one label.
- **Expected:** Announce the hole and what is in it.
- **Cause:** board-planner.js:1779-1784 and board-planner-beta.html:92
- **Records:** a11y-11

#### C39. Red, green and brown links look the same to a red-green colour-blind pupil

- **Devices:** PC
- **Steps:**
  1. Draw eleven links, one in each colour (red, black, blue, green, yellow, orange, purple, pink, brown, grey, white).
  2. View with red-green colour blindness emulated (DevTools > Rendering > Emulate vision deficiencies > Deuteranopia).
- **What happened:** Nothing on the board names the colour. This was simulated.
- **Expected:** Numbered links (compare-03) and a colour letter would fix it.
- **Cause:** board-planner.js:870
- **Screenshot:** [a11y-08-links-deuteranopia.jpg](board-planner-test-report-2026-12/img/a11y/a11y-08-links-deuteranopia.jpg)
- **Records:** a11y-13

### Polish (28)

#### P1. Three old tidy-up notes are missing

- **Devices:** PC
- **Steps:**
  1. Build the same boards in both planners: two links between the same two tracks; two resistors with both ends on the same tracks; two input wires both blue.
- **What happened:** Spare second links, parts in parallel, and one colour used for two signals are no longer mentioned.
- **Expected:** Carry them over.
- **Cause:** sbd-project-checks.js; old wording in stripboard-planner.html:3790-3852
- **Records:** compare-07

#### P2. Small wording points

- **Devices:** PC
- **Steps:**
  1. Check any project with a problem and read the grey line under it.
  2. Rename the boards Input and Process (Board settings) and check again.
  3. Delete a board from a clean three-board project and check.
  4. Build a correct circuit with the Link wire tool left on its default blue and check.
- **What happened:** "On the Board 1", "on all 2 boards", "to the Board 2" and "pin 1 C10, Net 1".
- **Expected:** Plain wording.
- **Cause:** board-planner.js:1009 and 1055
- **Records:** check-multi-13, wiring-11, parts-11

#### P3. Refusal messages name holes that do not exist

- **Devices:** PC
- **Steps:**
  1. On the large 7408 board pick 7400 NAND and pick hole T20 (too near the bottom edge).
  2. Pick 7400 NAND again and pick E13 (it would sit on the end of a link in H13).
- **What happened:** "IC2 falls off the board at Z22" on a board that ends at X. Some start with a small letter.
- **Expected:** "IC2 does not fit there. It would hang off the board."
- **Cause:** sbd-engine.js:512 and 547
- **Records:** logic-15

#### P4. A long title with no spaces hides the project buttons

- **Devices:** PC
- **Steps:**
  1. My projects > New project. Type a 40-character title of capital W with no spaces. Start.
  2. Start another project so the W one is not the open one, then open My projects.
- **What happened:** Open, Rename, Copy and Delete are pushed out of the box.
- **Expected:** Wrap the title.
- **Cause:** board-planner.css:285
- **Screenshot:** [files-06-long-title-buttons-pushed-out.jpg](board-planner-test-report-2026-12/img/files/files-06-long-title-buttons-pushed-out.jpg)
- **Records:** files-06

#### P5. Lists pages have no "Planning copy" mark

- **Devices:** PC
- **Steps:**
  1. Open the example. Print > To scale > Component side > All 4 boards > Print (save as PDF).
  2. Look at the last two pages ('Lists and checks').
- **What happened:** The rules box says every print carries it.
- **Expected:** Add it.
- **Cause:** board-planner.js:1575-1594
- **Screenshot:** [files-08-lists-pages-no-planning-mark.jpg](board-planner-test-report-2026-12/img/files/files-08-lists-pages-no-planning-mark.jpg)
- **Records:** files-08

#### P6. Open the example replaces an empty project that has a title

- **Devices:** PC
- **Steps:**
  1. My projects > New project, title 'My alarm', Start.
  2. In the Details panel press 'Open the example'.
- **What happened:** "My alarm" becomes "Light alarm (example)". Undo brings it back.
- **Expected:** Open the example as a new project.
- **Cause:** board-planner.js:1618-1621
- **Records:** files-10

#### P7. Very large files open but cannot be saved

- **Devices:** PC
- **Steps:**
  1. Make a planner file with an extra unused field holding 8 MB of text (or a test-point note of 6 million characters) and open it with My projects > Open a file.
  2. Separately: put a saved project in the browser's list that contains one part type the planner does not know, then load the page and place a part.
- **What happened:** An 8 MB file opens with a success message, then no project can be saved. A damaged saved project disappears with no message.
- **Expected:** A size limit, and a message.
- **Cause:** board-planner.js:1260 and 1395-1414
- **Records:** files-11

#### P8. The example's offline message gives poor advice

- **Devices:** PC
- **Steps:**
  1. Open the planner, then turn the network off.
  2. Start a new project and pick Open the example.
- **What happened:** With no network it says "Refresh the page", which would lose the planner.
- **Expected:** "Check your internet connection."
- **Cause:** board-planner.js:1621
- **Records:** robust-03

#### P9. Two fingers do not move the board

- **Devices:** iPad (emulated)
- **Steps:**
  1. Pinch out on the board until the zoom reads 200%.
  2. Put two fingers on the board and slide both the same way.
- **What happened:** Pinch zoom works and one finger scrolls.
- **Expected:** Two-finger scrolling.
- **Cause:** board-planner.js:1715-1719
- **Records:** touch-08

#### P10. The Print box is taller than an iPad screen

- **Devices:** iPad (emulated)
- **Steps:**
  1. iPad 1024 x 768 landscape. Open the example, tap Print.
- **What happened:** The name box starts hidden under the buttons, with no sign that the box scrolls.
- **Expected:** Fit it, or show that it scrolls.
- **Cause:** board-planner.css:380 and 447
- **Screenshot:** [touch-06-print-box-1024x768.jpg](board-planner-test-report-2026-12/img/touch/touch-06-print-box-1024x768.jpg)
- **Records:** touch-12

#### P11. All boards is tiny on an upright tablet

- **Devices:** iPad (emulated)
- **Steps:**
  1. iPad upright. Open the example, tap All boards, tap Fit.
- **What happened:** Fit shrinks four boards to a strip about 100 px high.
- **Expected:** Two rows on a tall screen.
- **Cause:** board-planner.js:676
- **Records:** touch-13

#### P12. A long title hides the pupil's name in the top bar

- **Devices:** PC
- **Steps:**
  1. My projects > New project, title 'Night light with a long title here', Start.
  2. Place a part, Save file, name 'Aisha K', Save file.
  3. Read the line under 'Stripboard Planner' in the top bar.
- **What happened:** The name and "saved" are cut off.
- **Expected:** Shorten the title first.
- **Cause:** board-planner.css:234
- **Screenshot:** [usability-07-pupil-name-cut-off-in-top-bar.jpg](board-planner-test-report-2026-12/img/usability/usability-07-pupil-name-cut-off-in-top-bar.jpg)
- **Records:** usability-11

#### P13. Small hint slips

- **Devices:** PC
- **Steps:**
  1. Fold both side panels (keys [ and ], or the strips). Pick a part.
  2. Open the page for the first time and read the Components panel.
  3. Make and fix several problems with Checks open.
- **What happened:** The hint says "Details on the right" when Details is folded. "Recently used" shows on a first visit. "Fixed" rows pile up.
- **Expected:** Match the hint to the screen.
- **Cause:** board-planner.js:39, 712 and 1055
- **Screenshot:** [usability-07-pupil-name-cut-off-in-top-bar.jpg](board-planner-test-report-2026-12/img/usability/usability-07-pupil-name-cut-off-in-top-bar.jpg)
- **Records:** usability-14

#### P14. Report a problem replaces the planner

- **Devices:** PC
- **Steps:**
  1. Open the page, tick 'I understand these rules', Start planning.
  2. Reload, or pick the flag (Report a problem) and then go back.
- **What happened:** It opens in the same tab, so coming back means ticking the rules again.
- **Expected:** A new tab.
- **Cause:** board-planner-beta.html:71
- **Records:** usability-16

#### P15. The example has no test points

- **Devices:** PC
- **Steps:**
  1. My projects > New project > Open the example.
  2. Pick Lists > Testing.
- **What happened:** How to use says that every sub-system needs them.
- **Expected:** Add them.
- **Cause:** assets/boards/planner/light-alarm.json
- **Records:** usability-17

#### P16. Clicking a part's label picks the track under it

- **Devices:** PC
- **Steps:**
  1. Start a new empty project.
  2. Components > Resistor > pick hole D10. Press Esc so nothing is picked.
  3. Click the middle of the label "R1 10 kΩ" drawn beside the resistor.
- **What happened:** The part is not picked.
- **Expected:** Pick the part.
- **Cause:** board-planner.js:1723 and 1738
- **Records:** verify-parts-01

#### P17. Arrow keys stop working after a button is clicked

- **Devices:** PC
- **Steps:**
  1. Place a diode at B3 and leave it picked (the bar is showing).
  2. Click the Components fold strip, then the Details fold strip, with the mouse.
  3. Press the right arrow key.
- **What happened:** After Rotate or a fold strip is clicked, the picked part no longer moves with the arrows.
- **Expected:** Arrows move the picked part.
- **Cause:** board-planner.js:1777-1778
- **Records:** verify-usability-02, parts-10

#### P18. After Undo nothing is picked

- **Devices:** PC
- **Steps:**
  1. Place a diode at B3; it stays picked.
  2. Press the right arrow key (it moves to B4).
  3. Press Ctrl+Z (it goes back to B3).
  4. Press Delete.
- **What happened:** Delete then does nothing, with no message.
- **Expected:** Keep the part picked.
- **Cause:** Not traced
- **Records:** verify-usability-03

#### P19. Gaps in wire and test point numbers after a delete

- **Devices:** PC
- **Steps:**
  1. Make four wires between boards. Delete wire 2 (pick its pad, press Delete). Add another wire.
  2. Or: add test points TP1 to TP4, delete TP3, add another.
- **What happened:** The list reads 1, 3, 4, 5.
- **Expected:** Reuse the free number.
- **Cause:** board-planner.js:393-394 and 428
- **Records:** wiring-07

#### P20. A cut outside a smaller board is kept

- **Devices:** PC
- **Steps:**
  1. On a 9 x 25 board cut the track at H25.
  2. In board settings set Holes to 22 and Save (accepted with no message).
  3. Set Holes back to 25 and Save.
- **What happened:** It comes back if the board is made bigger.
- **Expected:** Ask first, as for parts.
- **Cause:** board-planner.js:1249
- **Records:** wiring-09

#### P21. Board tabs stay outlined after Esc

- **Devices:** PC
- **Steps:**
  1. Project with two or more boards. On Board 1 press W and pick a hole (step 2: the other tabs get a dashed orange outline).
  2. Press Esc (or pick Stop).
- **What happened:** They still look as if they wait for a wire.
- **Expected:** Clear the outline.
- **Cause:** board-planner.js:280-283
- **Screenshot:** [wiring-10-board-tabs-stay-marked-after-stop.jpg](board-planner-test-report-2026-12/img/wiring/wiring-10-board-tabs-stay-marked-after-stop.jpg)
- **Records:** wiring-10

#### P22. Wire joints on the copper side have no names

- **Devices:** PC
- **Steps:**
  1. Open the example, pick the Output board, pick 'Copper side'.
- **What happened:** Pupils cannot tell which wire goes where from that side.
- **Expected:** Label them.
- **Cause:** board-planner.js:627-647
- **Records:** wiring-16

#### P23. The chosen link colour goes back to blue after a refresh

- **Devices:** PC
- **Steps:**
  1. Press L, pick the Colour button in the hint line and choose green. Make a link.
  2. Reload the page and press L.
- **What happened:** It is kept during one visit only.
- **Expected:** Remember it.
- **Cause:** board-planner.js:15
- **Records:** wiring-17

#### P24. Panel tabs do not work like tabs

- **Devices:** PC
- **Steps:**
  1. Tab to 'Details' in the right-hand panel and press the Right arrow.
  2. Open Lists, focus 'Components', press the Right arrow.
  3. Compare with the board tabs in the top bar (focus 'Power', press Right arrow).
- **What happened:** Arrow keys do nothing on Details, Checks and Lists.
- **Expected:** Standard tab keys.
- **Cause:** board-planner.js:1075 and 1104
- **Records:** a11y-12

#### P25. Colour swatches are blank in Windows high contrast

- **Devices:** PC
- **Steps:**
  1. Turn on a Windows contrast theme (or emulate forced colours).
  2. Draw a link and pick it; look at the Colour row in Details and the Colour button on the action bar.
  3. Look at the board tabs and the Details / Checks / Lists tabs.
- **What happened:** All eleven look the same. This was simulated.
- **Expected:** Show the colour names.
- **Cause:** board-planner.css:456 and 477
- **Screenshot:** [a11y-05-forced-colours-swatches.jpg](board-planner-test-report-2026-12/img/a11y/a11y-05-forced-colours-swatches.jpg)
- **Records:** a11y-14

#### P26. Labels overlap in Connectors

- **Devices:** PC and iPad (emulated)
- **Steps:**
  1. Open the Connectors group at the bottom of Components.
  2. Read the first and third rows.
- **What happened:** "2-way, 3-way" prints over "Screw terminal".
- **Expected:** Wrap the note.
- **Cause:** board-planner.css:83 and 334
- **Screenshot:** [a11y-09-palette-labels-overlap.jpg](board-planner-test-report-2026-12/img/a11y/a11y-09-palette-labels-overlap.jpg)
- **Records:** a11y-15, touch-09

#### P27. The page has no main heading

- **Devices:** PC
- **Steps:**
  1. View the live page and its source.
- **What happened:** The only h1 is in the hidden phone notice. The missing site menu and footer were agreed.
- **Expected:** Make "Stripboard Planner" the h1.
- **Cause:** board-planner-beta.html:58 and 66
- **Records:** a11y-16

#### P28. Small contrast points

- **Devices:** PC
- **Steps:**
  1. Measure the items listed with a contrast checker; watch the live regions while editing.
- **What happened:** The search placeholder is 4.29:1 and the row letters 4.42:1. The target is 4.5:1.
- **Expected:** Darken both slightly.
- **Cause:** board-planner.css, no placeholder rule; engine style .sbd-lab
- **Records:** a11y-18

## Old planner against new

The old planner on the site is v3.5, not v3.4. The same three circuits were built in both, on a PC and an emulated iPad. Then 24 faults were put on matching boards, and each planner checked them.

The same AND gate circuit after its check, on an emulated iPad: [old planner](board-planner-test-report-2026-12/img/compare/compare-old-and-ipad-emulated.jpg) and [new planner](board-planner-test-report-2026-12/img/compare/compare-new-and-ipad-emulated.jpg).

### Features

| Area | Old | New | Better |
|---|---|---|---|
| Boards in one project | One board, 9 x 25 or 24 x 37 | Up to four boards joined by wires, any size | new |
| Saved work | One board in the browser, plus files | Up to 10 projects, plus files. Two open tabs can wipe work (B1) | new, once fixed |
| Parts | 35 entries in one scrolling list, each with a leg tip and the next ID. Has PNP transistors and input and output terminals | 40 rows in six groups with search. Adds batteries, bench supply, panel switches, on-board push switch, relay with contacts, multi-colour LEDs, screw terminals, terminal strips | new for range, old for leg tips |
| Values | None. A blank column on the print to fill in by hand | Typed values, shown on the board and the print | new |
| Part colours | Ten body colours for most parts | LED colours only | even |
| Supply | +5 V and 0 V terminals, always 5 V | A battery or bench supply of a chosen voltage | new |
| Links | Straight only, numbered, eight or more colours, picked with one tap | Any angle, not numbered, colour takes two taps | old |
| Copper side view | No | Yes | new |
| Zoom and folding panels | No | Yes | new |
| Moving a part | Tap it, then tap the new hole | Drag, arrow keys or Move | new |
| Renumbering | Type a number; swaps with the part that has it | Type any name; refused if already used | old for swapping |
| What is joined to what | Always on screen under the board | Pick a track, or Lists then Connections | even |
| Testing table | Describe each point. Print has blank columns for simulated and constructed results, and four spare rows | One "Should read" note for each point. No result columns | old for the print |
| Print | One sheet: board, name and class lines, parts with position, cuts, numbered links, connections, test table | To scale or enlarged, either side, "Planning copy" mark on every board. No list of links or cuts | new for the board, old for the lists |
| File name | Title and date | Title only, "Untitled project" if none | old |
| Assignment warning | Always on the page | Box to tick on every open, and a mark on every print | new |
| Help | Separate page with pictures, 9 parts | Panel inside the planner, with five empty clip boxes | old until the clips exist |
| Words on screen at the start | About 700 on the page | About 125, plus the rules box | new |
| One-screen fit | No. Page is about 2,120 px tall with a 24 x 37 board. Check my layout is about 1,260 px down and its answer is below it | Yes at 1366 x 768 and 1180 x 820 | new |
| Hole spacing, 24 x 37 board | 18.5 px | 20.4 px, but the board has to be scrolled | even |
| Keyboard | Arrow keys move a cursor on the board, Enter places | The same, with more shortcut keys. Focus faults in the accessibility section | even |
| Phones | Opens, with a note that the board is small | Blocked with a notice. Zoomed computers are blocked too (B2) | old |
| Badges and site menu | Yes | No | your decision |

### What each check finds

| Fault | Old | New |
|---|---|---|
| Good LED, 555 and AND gate boards | Passes. Notes about unused legs and outputs | 555 and AND pass. The slide switch's spare leg is called "Will not work" (a false alarm) |
| No cuts under a 7408 | Reported, and says to fix this first | Not reported |
| No cuts under a 555 | Reported, with the short | Reports a short but blames the correct link C8-I8 |
| One cut missing under a 7408 | Reported, with pin and track | "No problems found" |
| Both legs of a resistor on one track | Reported | Not reported. Only blames other legs |
| LED the wrong way round | Not reported | Not reported |
| Electrolytic capacitor the wrong way round | Not reported | Reported |
| Chip the wrong way round | Not named. Four confusing messages about inputs and power | Reported clearly |
| +5 V joined to 0 V by a link | Reported. Gives the tracks | Reported. Names the link |
| No 0 V on the board | A note, and a link colour fault | Not named. Only loose legs |
| Chip has no +5 V or no 0 V | A note, under "That board could be built" | Reported as "Will not work" |
| Missing pull-down resistor | Reported | Reported |
| Spare gate input joined to nothing | Reported | Reported |
| LED with no resistor | Not reported | Reported, but not when fed through a push or slide switch |
| Transistor with no base resistor | Not reported | Reported |
| Motor with no diode | Not reported | Reported for a new Motor. Not for a motor from an old board |
| Gate output joined to 0 V | Only "second link not needed" | "No problems found" |
| Missing link | A note about loose legs | Reported as "Will not work" |
| Link with both ends on one track | Reported | Not reported |
| Second link not needed | Reported | Not reported |
| Parts in parallel | A note | Not reported |
| Two test points on one connection | A note | Not reported |
| Red link used for 0 V | Reported twice | Reported |
| Same colour for two signals | Reported | Not reported |
| Cut in a place that does nothing | Not reported | Not reported |

### Taps for the same job

Every button and hole counts as one tap. The new counts include two taps for the rules box. PC and iPad gave the same counts. Scrolling is not counted. I did not time the jobs, because a script's speed says nothing about a pupil's.

| Circuit | Old | New |
|---|---|---|
| LED and slide switch, 9 x 25 | 15 | 19 |
| 555 astable, 9 x 25 | 41 | 48 |
| AND gate with pull-downs, 24 x 37 | 53 | 61 |

The extra taps come from opening component groups and from choosing a link colour, which takes two taps instead of one.

### Opening an old board

- Every part, link, cut and test point keeps its holes.
- The first +5 V and 0 V terminals become a 5 V bench supply. Input and output terminals become wire pads P1, P2.
- Chips, resistors, capacitors, npn transistors, MOSFETs, diodes and LEDs become the matching new part, with a default value the pupil never chose (10 kΩ, 100 µF, BFY51).
- Changed or lost: LED colour, part colours, long titles and notes, link numbers, and the type of every off-board part (C9, W26).
- The old planner's own copy is left alone.

### Names that changed

| Old | New |
|---|---|
| Track cut | Cut a track |
| Check my layout | Check my board |
| "That board could be built" | "No problems found. The wiring is safe and joined up" |
| potentiometer | Preset, or Rotary potentiometer |
| Q1 | TR1 |
| SW1 | S1 |
| FS1 | F1 |
| Net 1 | Connection, or Net 1 |
| 2-way terminal block (TB1) | Screw terminal (J1). TB1 is now a terminal strip |
| Save to a file | Save file |
| Tap | Pick |
| Place part tool | No tool. Pick the part itself |

### Where the two disagree

- Links: the old guide says a link must run straight and cannot lie on another wire. The new planner allows both.
- "Both legs in one track" and "no cuts under a chip" are taught in both, but only the old check finds them.
- Old: relay, motor, buzzer and fuse are off the board on a 2-way block. New: their leads go straight into holes, and the relay and fuse can sit on the board.
- Old: a chip with no power is a note and the board "could be built". New: it "Will not work". The new one is right.
- Old: an unused switch leg or gate output is a note. New: an unused switch leg "Will not work", and unused outputs are not mentioned.
- Old: draw "each component's real shape". New: draw its "footprint".

### Keep from the old planner

- The checks for cuts under a chip and for both legs on one track
- Numbered links, and the printed lists of links and cuts
- The blank simulated and constructed result columns on the print
- The leg tip beside each part
- The date in the file name
- The notes about spare links, parallel parts and signal colours
- The guide with real pictures

### Better in the new planner

- Several boards joined by wires
- Values, supply voltage and a much wider parts list
- Everything on one screen, with zoom and folding panels
- Copper side view
- To-scale printing with a planning-copy mark
- Checks for reversed chips and capacitors, base resistors and motor diodes
- Problems that light up on the board and tick off when fixed
- My projects

### Must fix before the new planner replaces the old

- Report missing cuts under a chip, and do not blame correct links (W1)
- Report both legs on one track, a reversed LED, and no supply (W2, W8)
- Find an LED with no resistor behind a switch (W3)
- Stop two tabs wiping saved projects (B1)
- Stop the bar and the moving board causing wrong deletes and cuts (W4, W5)
- Let a zoomed computer in (B2)
- List and number links and cuts (W25)
- Bring motors, relays and LED colours across from old boards (C9, W26)

## Name

**Decided: the name stays Stripboard Planner.** The suggestions below are kept for the record only.

I recommended **BoardPlan**. It says what the app does, pupils can say it, and it fits under a home screen icon. It will still be true if breadboards are added. The runner-up is **HolePlan**.

These come from web searches, not a trade mark search. Check the UK Intellectual Property Office site before you adopt one.

| Name | Why | Already used? | Verdict |
|---|---|---|---|
| BoardPlan | Says what it does, is easy to say, and stays true for breadboards. | No electronics product, app or trade mark found. "Board plan" is also a term in network marketing software, so a plain web search shows those firms. Planboard, a lesson planner for teachers, is close. [1](https://play.google.com/store/apps/details?id=com.dng.BoardPlanMLM&hl=en_US) [2](https://apps.apple.com/us/app/-/id704514651) | Recommended |
| HolePlan | Every part goes in a hole, on stripboard and breadboard. The shortest name on the list. | No electronics product, app or trade mark found. A mining tool is called Drill Hole Planner. It sounds a little odd out loud. [1](https://github.com/IslamGranite/drill-hole-planner/releases/tag/v2.0.0) | Runner-up |
| BoardMate | Friendly, and works for any board. | A board game app on Google Play is called Board Mate. A US trade mark BOARD MATE was cancelled in 2021. No electronics product found. [1](https://play.google.com/store/apps/details?id=com.boardmate.app) [2](https://trademark.justia.com/859/14/board-85914298.html) | Usable, but it does not say what the app does |
| PartPlacer | Placing parts is the main job. | Yes. Ealead Partplacer is software for circuit board assembly machines. [1](https://ealead-e.ucoz.com/index/epp/0-11) | Avoid |
| BoardSketch | Friendly and clear. | Yes. BoardSketch is an open-source web tool for laying out stripboard: the same job. [1](https://github.com/ThomasPohl/BoardSketch) | Avoid. It could also suggest the hand-drawn layout |
| SolderPlan | You plan before you solder. | Yes. SolderPlan makes guitar and bass wiring diagrams. [1](https://solderplan.com/privacy) [2](https://corewrightlabs.net/) | Avoid. Breadboards are not soldered |
| TrackPlan | Tracks are the big idea on stripboard. | Yes. Trackplan is building maintenance software. No electronics product found. [1](https://sourceforge.net/software/product/Trackplan) | Avoid. Breadboards have no tracks |
| Boardsmith | Sounds like making something. | Yes. Boardsmith is an open-source circuit design tool, and Glorious sells a Boardsmith keyboard. [1](https://github.com/ForestHubAI/boardsmith) [2](https://www.gloriousgaming.com/products/gmmk-3-configurator) | Avoid |

Use one name everywhere. The page says "Stripboard Planner", but its prints, pictures and saved files say "Board Planner".

## What passed

- **Good circuits:** correct 555, 741, transistor and AND gate boards gave no false faults when they were built with a battery and correct link colours.
- **Faults the check does find:** supply shorts made by one link, reversed chips and electrolytic capacitors, missing pull-downs on logic gates, spare gate inputs left open, unpowered chips, missing base resistors, and missing diodes across motors and relays.
- **Parts:** every component in the six groups places by picking it, then a hole. Chip pin numbers match the SQA data sheet in all four rotations.
- **Editing:** undo and redo keep 50 steps. Fast clicks, keys pressed during a drag and window changes lose nothing.
- **Speed:** with four full boards and the processor slowed four times, editing and checking took about 0.1 s and the slowest action under 0.5 s.
- **Saving:** projects survive a refresh, and saved files reopen the same. The old planner's own copy is never changed.
- **Printing:** To scale prints at 2.54 mm from hole to hole with a 50 mm check line, and every board page carries the planning-copy mark.
- **Offline:** once the page has loaded, placing, checking, the Print box and Save file all work without a network.
- **Privacy and safety:** the planner sends no pupil data anywhere. HTML typed into names, values or a saved file shows as plain text and never runs.
- **Live site:** the scripts, styles, example and data sheet match `main` byte for byte.
- **Existing test suites:** all that could run here passed. None of them covers the faults in this report, so each fix needs a new test.

## What could not be tested

- Safari on a real iPad, and any real Android tablet or Chromebook
- VoiceOver and other screen readers. Only the page's labels were read
- Real printers and their scale settings. Only PDF output was measured
- Firefox and Edge
- Real browser zoom, text size and high contrast settings. They were simulated
- A browser that is really full. The saving failure was simulated
- How accurately a finger lands, and how long pupils take
- `run-stage4.sh` and `hole_check.py`, because their private files are only on the Mac. The other engine suites ran in Node, not in the Mac's own JavaScript engine

## Checklist for a real iPad in Safari

- [ ] Open the page in landscape. The whole board, Components and Check my board show without scrolling.
- [ ] Place a resistor with a finger at the opening size. Does it land in the hole you meant, five times out of five?
- [ ] Pick an LED at A3, then tap C22. Is the LED deleted? (W4)
- [ ] Tap an occupied hole with Cut a track, then tap again at once. Does the board move? (W5)
- [ ] Pinch to zoom. Only the board should zoom, not the page.
- [ ] Double-tap a hole, then hold a finger on one. No zoom, magnifier or menu should appear.
- [ ] Type a value in Details. The keyboard should not hide the box or bring up "Not made for phones".
- [ ] Turn the iPad upright and back. The board stays and nothing is lost.
- [ ] Use split view at half width. Which screen appears? (B2)
- [ ] Save file, find it in the Files app, then open it from My projects.
- [ ] Print to scale. Measure the 50 mm line on the paper.
- [ ] Save the picture, then put it in a document.
- [ ] Close Safari and open it again. The project is still there. Try again after a week, as Safari can clear saved data.
- [ ] Turn on VoiceOver and try to place one part.
- [ ] Turn on Larger Text. Check my board should stay on screen.

## Claims corrected or dropped

No finding was refuted outright. These parts of earlier claims did not hold and were left out:

- "Resize then undo loses the zoom": could not be repeated.
- "Fit does not help on an iPad": Fit works. It gives holes 14 to 18 px apart, depending on the board.
- "An open 555 reset pin stops the circuit": a real 555 usually still runs.
- "The missing site menu and footer are a fault": the full-page frame was agreed.
- "A tablet cannot drag parts because of a bug": it was a deliberate choice, but pupils are not told.
- "A battery hides holes 22 to 25": a battery hides only the edge of the last column. A bench supply hides about three columns.
- "The rules box on every open is a fault": it was your decision.

The verdict and notes for each claim are in the `verify-*.json` files. Screenshots not used in this report were deleted, so some paths in `raw/` no longer open. They are still in the branch history.
