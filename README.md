# UNO Tabletop 3D

A tactile, 3D-perspective **UNO Tabletop** web game built with React, TypeScript, Tailwind CSS, Motion, Express, and real-time WebSockets. Play solo against adaptive bots, host local Pass-and-Play matches, or create private **Online Rooms** with shareable room codes so friends on separate devices can play together in any player + bot combination.

![UNO Tabletop 3D In-Game Preview](./src/assets/images/uno_tabletop_gameplay_1796457872760.jpg)

---
## 🌐 Play Online in Your Browser

You can play Mondrian Blocks directly in your browser without installing anything:  
👉 **[https://diptarkasamanta.github.io/UNO/](https://diptarkasamanta.github.io/UNO/)**

---

## Features

### Remote Multiplayer Rooms (Play Across Devices)
- **Create & Share Room Codes:** Generate a 6-character room code (e.g., `K7M4P2`) or copy a direct invite link (`/?room=K7M4P2`) to invite friends on separate phones, tablets, or laptops.
- **Flexible Friend + Bot Combinations:** Host any mix of humans and bots—**4 Friends**, **3 Friends + 1 Bot**, **2 Friends + 2 Bots**, **2 Friends (1v1)**, or **1 Host + 3 Bots**—and toggle unoccupied seats between `Open` and `Bot` inside the waiting lobby.
- **Server-Authoritative Sync:** Powered by WebSockets (`ws`) with per-player hand privacy, server-managed AI bot turns, seat switching (ideal for choosing 2v2 partners), and automatic session reconnection on page refresh.

### 5 Playable UNO Modes
1. **Classic UNO (108 Cards):** Official deck rules, optional `+2` / `+4` draw stacking, Wild Draw Four bluff challenges, and `"UNO!"` calls with `+2` catch penalties.
2. **2v2 Teams:** Opposite seats pair up (`Team A: Seats 1 & 3` vs `Team B: Seats 2 & 4`) with shared partner hand visibility and quick-call signals (`Change Blue`, `Draw`, `+4`, `Nice Play!`).
3. **UNO Flip (112 Double-Sided Cards):** Play on the Light Side (`Draw One`, `Skip`, `Reverse`, `Wild Draw Two`) until a `Flip` card turns every hand, deck, and discard pile to the harsher Dark Side (`Draw Five`, `Skip Everyone`, `Wild Draw Color`).
4. **UNO All Wild (112 Cards):** Every card is wild—no color or number matching required. Time `Wild Skip Two`, `Targeted Draw Two`, and `Wild Forced Swap` to win.
5. **UNO Flex (112 Cards):** Includes 8 Power Cards (`Green ✓` / `Red ✘`), dual-color Flex numbers, Power-Flip numbers, `Wild All Flip`, and alternate Flex effects (`Flex Skip`, `Flex Reverse`, `Flex Draw Two`, `Flex Wild All Draw`, `Flex Wild Target +2 / +4`).

### Tabletop Polish & Accessibility
- **7 Table Themes:** Switch live between Emerald Felt, Meadow Green, Midnight Velvet, Mahogany Club, Royal Sapphire, Sunset Amber, and Ocean Slate.
- **Curved Non-Blocking Card Fan:** Same-color cards stay clustered automatically, playable cards elevate gently without blocking adjacent card corners, and a rotating circular directional track clearly shows Clockwise (`CW`) vs Counter-Clockwise (`CCW`) play.
- **Cancel Before Committing:** Cancel Wild color picks, Flex choices, or target selections with `Esc` to return the card to your hand.
- **Accessibility & Controls:** Colorblind suit emblems (`Eye` toggle), reduced motion mode, Web Audio synthesized card/action sound effects, and full keyboard shortcuts (`←/→` navigate, `Enter/Space` play, `D` draw, `U` call UNO, `M` mute, `?` rules).

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Motion (`motion/react`), Lucide Icons
- **Backend & Real-Time:** Express, Node.js WebSockets (`ws`), shared server-authoritative reducer (`src/game/reducer.ts`)

---

## Getting Started

### Prerequisites
- Node.js `v22+`

### Installation & Local Development
```bash
npm install
npm run dev
```
Open `http://localhost:3000` in your browser.

### Production Build & Start
```bash
npm run build
npm start
```

### Type-Check
```bash
npm run lint
```

---

## How to Play Online with Friends

1. Open **Online Room (Friends)** in the lobby.
2. Enter your display name and pick an avatar.
3. Choose a **Game Mode** and a **Friends & Bots Setup** preset (such as `4 Friends`, `3 Friends + 1 Bot`, `2 Friends + 2 Bots`, or `2 Friends (1v1)`), then click **Create Room & Get Code**.
4. Share the **6-character Room Code** or click **Copy Invite Link** and send it to your friends.
5. Friends open the app on their own devices, enter the code (or open the link), and join live. Once all open seats are filled (or converted to Bots), the host clicks **Deal Cards & Start Online Match**.

---

## Deploying to GitHub Pages vs. Full-Stack Hosting

- **GitHub Pages (Solo & Pass-and-Play):** GitHub Pages cannot serve raw `.tsx` files directly from the repository root. Enable **Settings → Pages → Source: GitHub Actions** in your repository so the included `.github/workflows/deploy.yml` workflow builds `dist/` with Vite and deploys it cleanly under `/UNO/`.
- **Online Room (Friends) on Remote Devices:** Because GitHub Pages is a static file host (no Node.js or WebSocket `/ws` server), **Online Rooms** require deploying the Node server (`npm run build && npm start`) on a Node-capable host (such as Render, Railway, or Fly.io)—or setting `VITE_WS_URL` at build time to point to your deployed WebSocket endpoint (`wss://<your-server>/ws`).

