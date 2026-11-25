# Deon

Deon is a first-person game set in an original miniature city. The game opens
at a worktable on the east lawn of the central park. The surrounding streets,
shops and blocks form a continuous 800 × 800 meter city at one meter per world
unit.

## Play

Use Node.js 20.19.x or later in the 20.x line, or Node.js 22.12 or later, and
a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. The game immediately shows the worktable.

| Action | Control |
| --- | --- |
| Walk | WASD or arrow keys |
| Run | Hold Shift while moving |
| Look | Click the scene and move the mouse, or drag if pointer lock is unavailable |
| Release the cursor | Escape |
| Return to the table | R |
| Use the breadboard near the table | E or **Use breadboard** |
| Open or hide the inventory | I, or **Inventory** inside the breadboard panel |
| Touch controls | Drag on the left half to walk and drag on the right half to look |

The inventory opens on the right and contains jumpers and LEDs in seven
colors, 330 Ω and 1 kΩ resistors, pushbuttons, breadboards, and the power supply.
Open **Breadboards** and select a model to put it on the worktable.

- **400-point** has 30 columns and four continuous 25-contact power rails. [BusBoard BB400](https://www.busboard.com/BB400)
- **830-point** is the default with 63 columns and four continuous 50-contact power rails. [BusBoard BB830](https://www.busboard.com/BB830)
- **840-point** has 64 columns and four 50-contact power rails, each split into two independent 25-contact halves. Bridge the halves with a jumper when you want power on both. [K&H RH-21](https://www.kandh.com.tw/uploadfiles/592/Products/Electronic-Training-Equipment-and-Breadboard-Accessories/Breadboard-Accessories-EN/_en_rh-series-kh-102_11501.pdf)

Choose a component in the inventory to equip it. On the breadboard, select two
free contacts to place a jumper or resistor. The highlighted contacts show
where the resistor can reach. Resistors work in either orientation. To place
an LED, select its anode (+) first and then its cathode (−). Select either
terminal of a placed part and choose **Delete** to return it to its inventory slot.
Use **Select** to pick a component, jumper, or supply lead before choosing
**Delete**. Click an empty area to clear the selection, or press Escape to
exit Select. Delete and Backspace act on the selection in this mode and on
the focused contact during ordinary editing.

In **Select**, drag either terminal of a jumper, LED, resistor, or pushbutton
to a free contact. The other terminal stays in place. You can also focus a
terminal, press **M**, and select a destination with the arrow keys and Enter.
A move preserves LED polarity and inventory counts. Undo restores the old
contact and the browser saves the result.

Use **Undo** (Ctrl+Z or Cmd+Z) in the breadboard panel to step back through
placements, removals, lead changes and power supply adjustments. A knob
drag or a numeric edit is undone in one step.

The browser automatically saves the active breadboard and each model's circuit,
supply lead connections, and supply settings. Installed parts on every board
count against the shared inventory. Reload the game at the same address in the
same browser to resume. Momentary pushbuttons start released and Undo starts
a new history after a reload.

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
second. The reading is the red potential minus the black potential,
using an ideal voltmeter. The continuity and voltage readings update as
you hold and release a pushbutton.

In **DC readings**, select a contact to read its voltage relative to the
negative output. Select either terminal of a resistor or LED to also
read its branch current and direction. Floating contacts have no
referenced voltage.

Open **Problems** to check for shorts, incomplete supply connections,
isolated terminals, terminals on the same node, and reverse-biased LEDs.
Select a diagnostic to highlight its contacts. If you expect a pushbutton
to turn an LED on while pressed, expand **Test an LED with a pushbutton**,
choose the parts, and run the test. It simulates both switch positions
using the configured supply setpoints and reports the LED current in each.

Select **Power supply** in the inventory to use the regulated DC supply.
Click or tap the supply in the scene to open its controls with the voltage
knob focused. Drag the knob up or down, use the arrow keys for 0.1 V
steps, or use Page Up and Page Down for 1 V steps. You can also use the
minus and plus buttons or enter the setpoint directly.

Set the voltage (0–12 V) and current limit (1–100 mA), select each output
lead and place it in a free contact, then enable the output. To disconnect
a lead, select it and choose its current contact again.

The display shows the simulated terminal voltage and load current. In **CV**
the voltage stays at its setpoint. In **CC** the supply lowers the voltage to
enforce the current limit. A direct short shows **CC · Short**.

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
- `src/game/worktable.ts` builds the worktable, its cutting mat, and the breadboard prop.
- `src/game/breadboard.ts` defines the contact layout and electrical continuity.
- `src/game/player.ts` handles first-person movement and the starting position.
- `src/diorama/` contains the handcrafted shop geometry and instancing helpers.

[MIT](LICENSE)
