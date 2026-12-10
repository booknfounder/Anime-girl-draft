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
- 1000 credits per team, max 5 characters each. Price follows AniList favourites.
- Turn order is enforced on the server. Pass → next team; all pass → new character.
- Optional auction mode: bid (+10 minimum raise) or pass until everyone else passed.
- Score = character power + same-anime synergy + leftover credit.
## Content filter
Female only, **age must be listed and ≥ 18**, series not flagged adult by AniList, no default images.
