# SwaraLine

A Sargam vocal pitch trainer. Sing into your microphone and see your pitch move against the swaras (Sa Re Ga Ma Pa Dha Ni) in real time.

## Features

- **Live pitch tracking** with the YIN algorithm in the browser (Web Audio API), with no server needed
- **Guided practice**: hold each swara inside a tolerance band, with a tanpura-style drone
- **Choose your Sa (shruti)** and switch between equal temperament and just intonation
- **Free pitch lab**, sargam reference chart, and progress history saved in your browser

## Run locally

Requires [Node.js](https://nodejs.org/).

```bash
npm install
npm run dev
```

Then open http://localhost:3000 and allow microphone access.

## Build

```bash
npm run build
```

The static site is output to `dist/`.
