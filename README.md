# Panda Valley (Pandí údolí)

A cosy 3D panda sanctuary game for the browser. Build homes and bamboo groves, care for each panda,
breed cubs with inherited fur and personalities, keep an eye on the visitors' photo feed, and finally
release your pandas back to the mountains. Plays with touch on a phone or with a mouse on a computer.

Available in Czech, English, Japanese and Simplified Chinese. The language follows the browser and can be
changed in the game under **Settings** (the gear icon).

**Play:** https://jechtom.github.io/panda-valley/

![Pandas, homes and a playground in the spring valley](screenshot/spring-valley.jpg)

| | |
|---|---|
| ![Pandas playing on the slide, swing and by the pond in summer](screenshot/summer-playground.jpg) | ![Pandas playing on a stone path in autumn](screenshot/autumn-play.jpg) |
| ![Pandas gathered under lanterns at the night festival](screenshot/lantern-festival.jpg) | ![Four pandas soaking in the hot springs in winter](screenshot/winter-hot-springs.jpg) |

## Run it locally

The game is a static site with no build step and no server code:

```bash
python3 -m http.server 8080 --directory game
```

Or with Docker:

```bash
docker compose up -d --build
```

Then open http://localhost:8080. Progress is saved in the player's browser only.

## Deployment

Every push to `main` deploys `game/` to GitHub Pages through `.github/workflows/pages.yml`.
In the repository settings, set **Pages → Source** to **GitHub Actions** once.

## Analytics and cookies

Google Tag Manager is loaded only after the player agrees in the cookie banner; the choice can be changed under
**Settings**. If you host your own copy, change the container ID in `game/js/consent.js`, or leave it
empty to turn analytics and the banner off.

## Project layout

| Path | Contents |
|---|---|
| `game/js/data.js` | prices, texts, chapters, events, balance |
| `game/js/sim.js` | simulation: time, needs, decisions, economy, breeding, saves |
| `game/js/models.js` | procedural 3D models |
| `game/js/view.js` | rendering, animation, light, camera, photos |
| `game/js/feed.js` | Pandagram, the visitors' photo feed |
| `game/js/sound.js` | synthesised ambience and effects |
| `game/js/ui.js` | panels, building, input |
| `game/js/consent.js` | cookie consent and analytics |
| `game/js/i18n.js`, `lang.js` | translation engine and dictionary |
| `game/lib/` | Three.js and the Gabarito font, with their licences |
| `docs/DESIGN.md` | game design |
| `trailer/` | renders the promo video from the game itself (`node trailer/make.mjs tall en work out.mp4`) |

### Translations

Czech is the canonical language: the game computes and saves in Czech and translates only on display.
When you add or change a Czech text, add a `[cs, en, ja, zh]` row to `game/js/lang.js`.

## Credits

Made by [jechtom](https://github.com/jechtom), vibe coded with [Claude Code](https://claude.com/claude-code).

## License

[MIT](LICENSE). Three.js (MIT) and the Gabarito font (SIL Open Font License) keep their own licences, see `game/lib/`.
