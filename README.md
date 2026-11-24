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

The inventory opens on the right and contains 64 jumpers and 64 LEDs of
each of seven colors, plus the power supply. Choose a category and select
an item to equip it. At the 830-contact breadboard, select two free contacts
to place a jumper. To place a polarized LED, select its anode (+) first and
then a highlighted contact for its cathode (−). Select either contact of a
placed part and remove it to return it to its inventory slot.

In **Continuity**, select two contacts to check their connection. The first
probe highlights the contacts it can reach through the board and jumpers.
Use the arrow keys to move between contacts and Enter to select one.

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
enforce the current limit. A direct short shows **CC · Short**. In the
simulator, a red LED can be tested at the default 5 V and 10 mA limit.
Connect the positive lead to the anode's strip and the negative lead to the
cathode's strip using separate free contacts.

## Development

Check types with `npm exec -- tsc --noEmit`. Use `npm run build` to produce the
static game in `dist/` and `npm run preview` to serve it locally.

- `src/game/city.ts` builds the city blocks, park paths, and collision footprints.
- `src/game/worktable.ts` builds the worktable, its cutting mat, and the breadboard prop.
- `src/game/breadboard.ts` defines the contact layout and electrical continuity.
- `src/game/player.ts` handles first-person movement and the starting position.
- `src/diorama/` contains the handcrafted shop geometry and instancing helpers.

[MIT](LICENSE)
