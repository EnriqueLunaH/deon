# Deon

Deon is a first-person game set in an original miniature city. The game opens
inside a two-story house on the east side of the central park. The surrounding
streets, shops and blocks form a continuous
4 × 4 grid. The city measures approximately 356 × 356 meters at one meter per
world unit.

## Play

Use Node.js 20.19.x or later in the 20.x line, or Node.js 22.12 or later, and
a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite and choose **Play in English** (United States) or
**Jugar en español** (Mexico and Latin America). Either option takes you to
the downstairs workshop. When you reload, the start screen focuses your last choice
and lets you choose either language. Both languages use the same saved circuit.

### Repair calls

The repair guide walks you through the first call. Accept with **M** or select
the repair card. Leave through the front door to meet the robot, or press **J**
to go straight to the service bench. The guide highlights each control and
contact as you reconnect the porch lamp. You can reopen it from **Help** while
the lamp repair is active. After the lamp, check the polarity of a door chime,
adjust the current limit for a desk fan, and give a jack-o’-lantern’s orange
LED the series resistor it lost. A plain wire lets too much current through,
and 10 kΩ leaves it too dim. When the jack-o’-lantern glows, the pumpkins on
doorsteps across the city light up too. The game starts at dusk on Halloween
night. Each bench includes a tool
shortcut, an optional hint, and **Test repair**, which checks the simulated
circuit. The game saves completed repairs in the browser. After a successful
test, choose **Find next repair** when you’re ready for another call.

If a test fails, the robot’s help grows with each attempt. First its hint
opens, then a sketch marks the fault in red and the fix in green. After the
third failed test you can show a ghost of the fix on the board. The ghost
outlines the contacts to use and never changes your circuit.

| Action | Control |
| --- | --- |
| Walk | WASD or arrow keys |
| Run | Hold Shift while moving |
| Look | Move the mouse after choosing a language, or drag if mouse capture is unavailable |
| Release the cursor | Escape |
| Use the object at the center reticle | Left-click while looking around with the mouse |
| Return home | R |
| Open the breadboard at the reticle, or resume the last board near the mat | E or **Use breadboard** |
| Pick up or place the table, mat, or equipment | G or the on-screen action |
| Store the equipment at the reticle | X or **Store** |
| Sleep in the loft bed at the reticle | Z or **Sleep** |
| Cancel equipment placement | Q |
| Open or hide the inventory | I, or **Inventory** inside the breadboard panel |
| Touch controls | Drag on the left half to walk and drag on the right half to look |

The inventory and workbench release the mouse for their controls. Closing
them restores mouse look if it was active. If you release the mouse with
**Escape** in the city, click the scene to resume looking.

Use the stairs to reach the loft and the open front door to go outside.
Aim at the loft bed and press **Z** to sleep until morning. Some nights a
nightmare cuts the night short and wakes you at 3:33 AM or at dawn. You can
turn nightmares off in **Settings**. To see one on demand, add `?nightmare`
to the address.
Aim at the worktable or striped mat and click or press **G** to pick it up.
Aim at clear, level space and repeat the action to place it. The mat can go back on
the tabletop. The mat carries the equipment and wiring when it moves.
The browser remembers where you left the furniture.

The workbench fits the board to the available width and height. Press **I**
to open the parts case beside the board on wider screens or below it in
portrait. On compact screens the case shares space with the tool controls.
The case contains jumpers, 5 mm LEDs, 220 Ω,
330 Ω, 1 kΩ and 10 kΩ resistors, switches, diodes, capacitors, transistors,
sensors, ICs, loads, batteries, breadboards, and the power supply.
Choose a **Category** and use the page arrows to browse its parts. Each card
shows nominal package dimensions in millimeters. Toggle **Scale** to compare
items on the same scale, or switch back to the enlarged view to inspect small
parts. Jumper measurements are cable lengths. Component bodies use representative
packages, so dimensions can vary between manufacturers. See the [Vishay MRS25](https://www.vishay.com/docs/28724/mrs16m25.pdf), [Nexperia 1N4148](https://assets.nexperia.com/documents/data-sheet/1N4148_1N4448.pdf), [Kingbright WP7113ID](https://www.kingbrightusa.com/images/catalog/SPEC/WP7113ID.pdf), [Energizer NH22](https://data.energizer.com/pdfs/nh22-175.pdf), and [Adafruit AA holder](https://www.adafruit.com/product/4194) specifications.
Choose a model under **Breadboards**, or a supply or battery under **Power**.
Aim at the mat. A green footprint shows where the equipment fits, and a red
footprint marks an overlap or an edge. Press **G** or click to place it.
You can place more than one copy of the same model. Aim at a board, supply, or
battery and press **X** to store it and disconnect its leads. Choose the unit
under **Stored equipment** to put it back on the mat with its circuit or voltage
settings. A bench supply starts switched off when you put it back.

- **400-point** has 30 columns and four continuous 25-contact power rails. [BusBoard BB400](https://www.busboard.com/BB400)
- **830-point** is the default with 63 columns and four continuous 50-contact power rails. [BusBoard BB830](https://www.busboard.com/BB830)
- **840-point** has 64 columns and four 50-contact power rails, each split into two independent 25-contact halves. Bridge the halves with a jumper when you want power on both. [K&H RH-21](https://www.kandh.com.tw/uploadfiles/592/Products/Electronic-Training-Equipment-and-Breadboard-Accessories/Breadboard-Accessories-EN/_en_rh-series-kh-102_11501.pdf)

You start with an empty hand. Equip a component in the inventory to see it
in first person, or use **Put away** to empty your hand. At the workbench,
select free contacts for the indicated terminals. Highlights show the contacts
within reach. You can use the same component again wherever it fits on the
board. Select a terminal of a placed part and choose **Delete** to remove it.

- **1N4148 diode.** Place the anode first and the banded cathode second. The model includes a current-dependent forward drop, series resistance and reverse leakage. The temperature slider changes the silicon junction curves. The red LED uses a 1.9 V reference at 10 mA and 25 °C. [Nexperia 1N4148 datasheet](https://assets.nexperia.com/documents/data-sheet/1N4148_1N4448.pdf) · [Kingbright WP7113ID datasheet](https://www.kingbrightusa.com/images/catalog/SPEC/WP7113ID.pdf)
- **100 µF and 1000 µF capacitors.** Place the positive terminal before the striped negative terminal. Put 1000 µF in series with 1 kΩ for a one-second RC time constant. Use **V⎓** across the capacitor to watch it charge or discharge. [Texas Instruments on RC circuits](https://www.ti.com/content/dam/videos/external-videos/en-us/4/3816841626001/6119035031001.mp4/subassets/passive_components_and_circuits_2.pdf)
- **2N3904 and P2N2222A NPN transistors.** Place emitter, base and collector in that order. For onsemi's TO-92 packages, physical pins 1–2–3 are E–B–C on the 2N3904 and C–B–E on the P2N2222A. **DC readings** shows the current into each pin. The junction model covers cutoff, forward-active operation and saturation. [onsemi 2N3904](https://www.onsemi.com/pdf/datasheet/2n3904-d.pdf) · [onsemi P2N2222A](https://www.onsemi.com/download/data-sheet/pdf/p2n2222a-d.pdf)
- **LDR and 10 kΩ NTC thermistor.** Each works in either orientation. Use the **Sensor environment** sliders to change light or temperature, and a 10 kΩ resistor to build a divider. **DC readings** also shows the sensor resistance. [Adafruit photocell divider](https://learn.adafruit.com/photocells/using-a-photocell/) · [Vishay NTC thermistor datasheet](https://www.vishay.com/docs/29049/ntcle100.pdf)

The electrolytic assortment contains 12 values from 1 to 1000 µF. The ceramic
assortment contains 25 values from 10 pF to 100 nF, including 1, 10 and 100 nF.
These models use nominal capacitance, estimated ESR and leakage, and an adaptive
transient step. Ceramic parts accept either polarity. The capacitance of a physical X7R part can change with DC bias. [Panasonic electrolytic specifications](https://industrial.panasonic.com/cdbs/www-data/pdf/RDE0000/ABA0000C810.pdf) · [Murata on ceramic capacitor DC bias](https://www.murata.com/support/faqs/capacitor/ceramiccapacitor/char/0005)

- Select a placed **SPDT switch** to change its throw or a **10 kΩ linear potentiometer** to adjust the wiper. The **5 mm common-cathode RGB LED** exposes three independent anodes. [Bourns PTV09 datasheet](https://www.bourns.com/docs/product-datasheets/PTV09.pdf) · [SparkFun RGB LED pinout](https://www.sparkfun.com/led-rgb-clear-common-cathode.html)
- Choose a highlighted pin 1 on row E or F to insert the **NE555** or **LM358** across the gap. The bipolar NE555 accounts for output voltage drop under load and draws different supply current in its high and low states. The LM358 uses a dominant-pole approximation with 0.7 MHz gain-bandwidth and a slew rate of 0.3 V/µs, plus output swing and current limits. The **LM7805** models dropout, ground current and a reverse-discharge path. Diagnostics flag LM358 inputs outside the common-mode range and an LM7805 output driven above its input. [TI NE555](https://www.ti.com/lit/ds/symlink/ne555.pdf) · [TI LM358](https://www.ti.com/lit/ds/symlink/lm358.pdf) · [TI LM7805](https://www.ti.com/lit/ds/symlink/lm340.pdf)
- The **5 V active buzzer** sounds under DC. The **5 V passive buzzer** acts as a piezoelectric load and sounds when the input oscillates. Incandescent **5, 9 and 12 V lamps** draw more current when cold. The **5 V TT gearmotor** uses winding inductance, back EMF and friction. The unloaded steady-state model is fitted to supplier measurements at 4.5 V and 6 V. [Murata buzzer types](https://www.murata.com/en-sg/products/sound/library/basic/soundtype) · [Adafruit TT motor measurements](https://www.adafruit.com/product/3777)
- Wire **VCC**, **GND**, and **AOUT** on either **soil moisture sensor**. Adjust **Soil moisture** in the breadboard panel and probe **AOUT** relative to **GND**. Output rises with moisture on the resistive probe and falls on the capacitive probe. The curves approximate uncalibrated modules. [DFRobot SEN0114](https://wiki.dfrobot.com/sen0114) · [DFRobot SEN0193](https://wiki.dfrobot.com/sen0193)
- The **5 V submersible pump** models winding current, startup and back EMF. To start it from the bench supply, set 5 V and a current limit of about 800 mA. **DC readings** shows estimated flow with no lift or hose losses. Soil moisture is controlled by the slider. [DFRobot FIT0800 datasheet](https://www.mouser.com/pdfDocs/Product_Overview_DFRobot_FIT0800.pdf)
- The **FQP30N06L N-channel MOSFET** includes a body diode and nominal gate-source, gate-drain and drain-source capacitances. The **5 V SPDT relay** has coil inductance and a delay between meeting the current threshold and changing the COM contact. Use the **NTE116 rectifier diode** for flyback across the pump or relay coil, with its banded cathode toward positive. [onsemi FQP30N06L](https://www.onsemi.com/download/data-sheet/pdf/fqp30n06l-d.pdf) · [Songle SRD](https://docs.baud-dance.com/assets/files/%E7%BB%A7%E7%94%B5%E5%99%A8SRD-5VDC-SL-C-70ce928566405a30bf507703caa472bf.pdf) · [NTE116 datasheet](https://www.rxelectronics.cz/datasheet/35/nte116.pdf)
- The **9 V rechargeable battery with snap adapter** uses 8.4 V nominal. The **two rechargeable AA cells with holder** use 2.4 V nominal in series. Both assemblies include internal resistance. Place one on the mat and link it as the board's power source. [Energizer 9 V NiMH datasheet](https://energizer.com/wp-content/uploads/2023/12/nh22-175.pdf) · [Energizer AA NiMH datasheet](https://energizer.com/wp-content/uploads/2025/02/nh15-2300.pdf)

The models use reference values for nominal DC and selected transients. The
comparison with a physical build depends on the component tolerances, the exact
parts, the load and the test equipment. The present models omit battery aging
and state of charge, parasitic breadboard contacts and wiring, and component
damage. The solver validates Kirchhoff's current law before reporting a reading.
Fast oscillations can advance more slowly than wall clock time. Run `npm test`
for the reference circuits and regressions.
Use **Select** to pick a component, jumper, or supply lead before choosing
**Delete**. Click an empty area to clear the selection, or press Escape to
exit Select. Delete and Backspace act on the selection in this mode and on
the focused contact during ordinary editing.

In **Select**, drag a terminal of any placed component to a free contact.
Its other terminals stay in place. You can also focus a
terminal, press **M**, and select a destination with the arrow keys and Enter.
A move preserves pin roles. Undo restores the old contact and the browser
saves the result.

Use **Undo** (Ctrl+Z or Cmd+Z) in the breadboard panel to step back through
placements, removals, lead changes, and supply or sensor adjustments. A drag
or a numeric edit is undone in one step.

The browser automatically saves the mat layout, the active breadboard, each
board's circuit and sensor environment, and each source's settings and leads. Reload the
game at the same address in the same browser to resume. Capacitors start
discharged, momentary pushbuttons start released, and Undo starts a new
history after a reload.

Place a normally open **Pushbutton** from **Switches** by selecting two
highlighted contacts two to six hole spacings apart. Hold the cap with the
mouse or a finger to connect the terminals. You can also focus the cap
with Tab and hold Space or Enter. The switch releases when you let go.

In **Continuity**, select two contacts to check their connection. The first
probe highlights the contacts it can reach through the board and jumpers.
Use the arrow keys to move between contacts and Enter to select one.
Hover over a contact or focus it with the keyboard to see its strip or rail
and any attached component. Press Escape to dismiss the tooltip.

In **V⎓**, select the red probe contact first and the black probe contact
second. A 10 MΩ input connects the two probes and loads the circuit while
they are attached. The reading is the red potential minus the black potential.
The voltage reading and the continuity trace update as you hold and release
a pushbutton. [Keysight on multimeter input impedance](https://www.keysight.com/blogs/en/tech/educ/2023/digital-multimeter)

In **DC readings**, select a contact to read its voltage relative to the
negative output and the current through the associated component. Use
**V⎓** to measure between two contacts in the same floating circuit.

Open **Problems** to check for shorts, incomplete supply connections,
isolated terminals, terminals on the same node, and polarity issues.
Select a diagnostic to highlight its contacts. If you expect a pushbutton
to turn an LED on while pressed, expand **Test an LED with a pushbutton**,
choose the parts, and run the test. It simulates both switch positions
using the configured supply setpoints and reports the LED current in each.

Aim at a board and press **E** or click to work on it. The board selector lets
you switch plates from inside the editor. Choose a placed supply or battery in
the source selector, then choose a contact for each lead. A board has one linked
source and that source is reserved for that board. Choose **No linked source**
to disconnect both leads and free it for another board.

The power strip shows the output and how many leads are connected. Turn a bench
supply on or off there, or open **Power source** (**P**) to set voltage, current
limit, and lead connections. Clicking a linked supply in the room opens its
board and focuses the voltage knob. Drag the knob up or down, or use the arrow keys for 0.1 V
steps, or use Page Up and Page Down for 1 V steps. You can also use the
minus and plus buttons or enter the setpoint directly.

Set the voltage (0–12 V) and current limit (1–1500 mA), select each output
lead and place it in a free contact, then enable the output. To disconnect
a lead, select it and choose its current contact again. Press **Escape**
to cancel a pending lead placement.

The display shows the simulated terminal voltage and load current. In **CV**
the voltage stays at its setpoint. In **CC** the supply lowers the voltage to
enforce the current limit. A direct short shows **CC · Short**.
**External voltage** indicates that another source is driving the output.
The simulated source disconnects its driver under that condition. A physical
source needs its own reverse protection or current-sinking capability.
[Keysight on reverse current in bench supplies](https://www.keysight.com/gq/en/assets/9018-01077/user-manuals/9018-01077.pdf)

To test a red LED at the default 5 V and 10 mA limit, connect the positive
lead to B1 and the negative lead to B3. Place a 330 Ω resistor from A1 to A2
and a red LED with its anode at C2 and cathode at C3. Read the current from
either component's terminal. For a voltage divider, replace the LED with a
1 kΩ resistor and read the midpoint at B2. The midpoint is approximately
3.759 V.

## Development

Check types with `npm exec -- tsc --noEmit`. Use `npm run build` to produce the
static game in `dist/` and `npm run preview` to serve it locally.

- `src/game/city.ts` builds the city blocks, park paths, and collision footprints.
- `src/diorama/starter-home.ts` builds the starter house and its walkable floors.
- `src/game/worktable.ts` builds the worktable, its cutting mat, and the breadboard prop.
- `src/game/furniture.ts` handles aiming, placement, and saving furniture positions.
- `src/game/breadboard.ts` defines the contact layout and electrical continuity.
- `src/game/player.ts` handles first-person movement and the starting position.
- `src/diorama/` contains the handcrafted shop geometry and instancing helpers.

[MIT](LICENSE)
