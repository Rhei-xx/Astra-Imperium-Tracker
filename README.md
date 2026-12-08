# Astra Imperium Tracker

An unofficial, fan-made companion app for *Astra Imperium*, the solo game by Raphael Rochedix (Best with 1 Games). It keeps track of upkeep and scoring while you play. You need your own copy of the game: the app only records what happens at the table. It holds no card art, flavour text or story text.

**Open it:** https://rhei-xx.github.io/Astra-Imperium-Tracker/

## What it does

- **Live game board.** Resources are capped at 9, or 6 where a scenario says so. The board also tracks controlled locations, Structures, Monument cubes, the round, the turn and cards left in the deck.
  - When you play a card, it applies the gain or pays the action cost. Structure bonuses are added for you.
  - Each round ends with the right step: an Invasion (for every invader board), Repairs, Tribes or Hordes.
  - Undo is always one tap away.
- **End-game scoring.** VP is broken down line by line and gives you your Emperor rank. It covers every Monument variant, leader and invader.
- **Campaigns.** Campaigns 1 to 5 and Epic campaigns, with branching scenarios and reputation.
  - Campaign 3 carries effects forward from one scenario to the next.
  - Campaign 4 has its Trusk track.
- **History and stats.** Every finished game is saved, with your averages, best scores and rank spread.
- **Works on phone, iPad and computer.** Install it to your home screen and it works offline.
- **Sync between devices.** This is optional. Your data is kept in a secret GitHub Gist in your own account.

## Install on a device

- **iPhone or iPad:** open the link in Safari, tap Share, then *Add to Home Screen*.
- **Android or desktop Chrome/Edge:** open the link and choose *Install app* from the address bar or menu.

## Sync between devices

1. Create a classic token on GitHub: [Settings → Developer settings → Tokens (classic) → Generate new token](https://github.com/settings/tokens/new?scopes=gist&description=Astra%20tracker). Leave **gist** as the only scope. It gives access to your Gists only, not to any repository.
2. In the app, open **Settings** and paste the token. The app finds its Gist, or creates one.
3. Do the same on each device.

The token stays in that browser's storage and is only sent to `api.github.com`. Changes sync automatically. If two devices change the same game in progress, the app asks you which one to keep.

## Development

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

```bash
npm run build
```

Built with Vite, React, TypeScript, zustand and vite-plugin-pwa. Every push to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`. For that to work, set the repository's *Settings → Pages → Source* to **GitHub Actions**.
