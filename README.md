# Cursor Royale

A last-player-standing browser game where every player is a mouse cursor on a web page that keeps getting deleted. Trap rivals under pop-ups, close the window on them, and stay off any section that flashes red.

**[Play it](https://cursor-royale.onrender.com/)** on a laptop, tablet or phone. The first visit can take about a minute while the free server wakes up.

![Six cursors on a 2004 style pet website, one of them trapped under a pop-up](docs/screenshot.jpg)

## How to play

1. **Grab a weapon.** Run over a yellow circle.
2. **Trap a rival.** Click on them to drop a pop-up. It holds rivals for 2 seconds, never you.
3. **Close the window.** Click it, and your arrow runs to the red X before time runs out. Everyone inside is deleted.

A section of the page is deleted every 30 seconds, after a 5 second warning. The order, and the last safe spot, are different every match. A match lasts 3 minutes 20 seconds at most.

| | Mouse | Touch |
|---|---|---|
| Move | Move the mouse | Put a finger on the page, the arrow runs to it |
| Attack | Click | Tap a rival, or use the big button, which aims for you |
| Close a window | Click anywhere on it | Tap anywhere on it |

### Weapons

- **Pop-up:** traps rivals, and the red X deletes them.
- **Scrollbar:** click above or below your arrow to shove every rival that way.
- **Spinner:** slows rivals inside your circle for 3 seconds.
- **Ad blocker:** stops the next pop-up that lands on you. Runs out after 10 seconds.

Leaving a dashed box or a red section at the last moment gives a short burst of speed.

### Websites

Each match is on another website with its own twist:

| Website | Twist |
|---|---|
| Scrollford Gazette | Three weapons drop at once every 15 seconds |
| Crumbly Recipes | Syrup puddles halve your speed |
| Basket Case | Sliding sofas carry you along |
| Orbit Desk | Low gravity makes arrows drift |
| Pawfile Social | An office cat swats arrows, even off the page |

### Bots, rooms and ghosts

- Play alone against 5 bots: easy, normal or hard.
- Create a room and share its 6 character code or its link to play with 2 to 8 people. Bots fill a room up to 6 players.
- Rooms play best of 5 rounds. The host starts each round and picks the bot level.
- The top bar shows which weapon drops next, but not where or when.
- Deleted players become ghosts. They erase weapons by touch (one every 10 seconds between them) and vote on what is deleted next.
- Wins, streaks and titles are kept in your browser. There are no accounts.

## Run it yourself

Needs [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm start
```

Open http://localhost:8080. For another port, use `PORT=8081 npm start`. Other devices on the same network can join through your computer's local address.

Run the tests with `npm test`.

## How it works

Plain JavaScript modules and Canvas, with no framework and no build step. The only dependency is [`ws`](https://github.com/websockets/ws), for WebSockets.

The rules are one pure module, shared by the browser and the server. Offline matches run in the browser. Online matches run on the server, which sends the state to every player 20 times a second, so a player can only send where they point and click. Your own arrow is drawn slightly ahead to hide the network delay.

| File | What it does |
|---|---|
| `server.js` | Serves the page and runs the online rooms |
| `index.html` | Page, menus and styles |
| `src/rules.js` | The game rules, with every tunable number in `CONFIG` |
| `src/bots.js` | Bot decisions |
| `src/client.js` | Drawing, input and networking |
| `src/touch.js` | What drags and taps mean on a touch screen |
| `src/sites.js` | The five websites and their twists |
| `src/lead.js` | Draws your own arrow ahead of the server, so a slow connection does not hold up the mouse |
| `src/gazette.js`, `recipes.js`, `bargains.js`, `orbit.js`, `pawfile.js` | The five websites, each painted in its own look |
| `src/paint.js` | Shared canvas helpers |
| `src/hints.js` | The advice line above the page |
| `src/sound.js` | Sounds, made with Web Audio instead of audio files |
| `src/stats.js` | Records and titles |
| `test/` | Tests, using Node's built-in runner |

## Hosting

It runs on any host that keeps one Node process alive and allows WebSockets. On [Render](https://render.com), create a Web Service with:

- **Build command:** `npm install`
- **Start command:** `npm start`

The server reads its port from `PORT`. Pick the region closest to your players, because distance is what causes lag. Rooms live in memory, so a restart ends any open match, and the game must run as a single instance.
