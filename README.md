# G1332-obsisian alembic

A complete 2D arcade game built with HTML5 Canvas, CSS3, and vanilla JavaScript.

## Gameplay

Pilot the **Obsidian Alembic** beneath the overhead crucible to catch falling alchemical essences and avoid volatile crimson dross.

- **Aether (Cyan)**, **Ignis (Amber)**, and **Void (Violet)** essences award points, fill your **Distill Gauge**, and build your **Combo Multiplier** (matching consecutive colors gives a bonus!).
- **Catalyst (Emerald Star)** bursts nearby hazards and grants bonus charge and score.
- **Dross (Crimson Shards)** crack your vessel and cost 1 Integrity (you have 3).
- **Obsidian Pulse (`Space` or Click)**: Once your Distill Gauge reaches 100%, release a shockwave that shatters all falling dross into bonus points and pulls essences into the alembic.

## Controls

| Action | Input |
| :--- | :--- |
| Move Left / Right | `ArrowLeft` / `ArrowRight` or `A` / `D` or Mouse / Touch |
| Trigger Obsidian Pulse | `Space` or Left Click (when charged) |
| Pause / Resume | `P` or `Escape` |
| Start / Restart | `Enter` or `Space` or Button |
| Mute / Unmute Audio | `M` or Sound Toggle Button |

## Running Locally

Open `index.html` directly in any modern browser, or serve it with a local static server:

```bash
python -m http.server 8000
```

## Project Structure

- `index.html` — Game shell, canvas, HUD, and overlay screens
- `styles.css` — Obsidian & brass theme and responsive layout
- `js/audio.js` — Procedural Web Audio API sound effects
- `js/game.js` — Core 2D Canvas arcade engine and entity loop
