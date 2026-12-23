# Ajaza

Android app that tracks a stay and leave rotation: logs the real dates, projects the rest of the plan, and shows how many days were gained or lost.

Expo, React Native, TypeScript. Arabic (RTL) first, English switch.

## Commands

    npm install
    npm test          # engine tests (Node 22+)
    npm run typecheck
    npm start

## Layout

- `src/engine`: pure date and cycle logic, no React imports, covered by tests.
