# Anime Girls Draft 💖
Multiplayer draft: 3 teams take turns buying/passing adult female anime characters fetched live from the **AniList GraphQL API** (images, names, anime, profile link). Node + Express + Socket.IO + React (Vite).

## Run locally
```bash
npm install
npm run build
npm start          # http://localhost:3000
# dev with hot reload: npm run dev  (Vite on :5173, server on :3000)
```
Requires Node 18+ (uses built-in `fetch`).

## Deploy on Render
1. Push this folder to a GitHub repo.
2. Render → **New → Blueprint** → select the repo (it reads `render.yaml`).
   Or **New → Web Service** with Build `npm install && npm run build`, Start `npm start`.
3. Wait for deploy, open the URL, create a room, share the 5-letter code.
`PORT` is read from the environment automatically; `/health` is the health check.
Free plan sleeps after inactivity and game rooms live in memory (lost on restart).

## Rules
- 30 credits per team, max 4 characters each. Price 1–10 follows AniList favourites.
- The draft runs in **stages** (up to 4): a stage ends once every team has bought one card, or after 6 cards, so rounds stay short.
- Per-turn timer (host sets 8–60 s, default 15): when it runs out the team auto-passes.
- A team that passes on a card stays out for that card (also in auction); auction raises are +1.
- Each team has one **Reroll** (swap the current card) and everyone can send emoji reactions; live score shown per team.
- Turn order is enforced on the server. Pass → next team; all pass → new character.
- Optional auction mode: bid (+1 minimum raise) or pass until everyone else passed.
- Score = character power + same-anime synergy + leftover credit.
## Content filter
Female only, **age must be listed and ≥ 18**, series not flagged adult by AniList, no default images.

## Lucky Spin mode
Host picks **Lucky Spin** in the lobby (turn time 10–90 s, and what to do if a player disconnects: auto-spin or skip). Each player gets four server-side weighted spins (face, hair, body, voice; Common→Mythic). Voices are synthesized in the browser with WebAudio (original, no real voice actors). Everything is visible live to all players; a final card shows the assembled character, rarities and overall luck %.
