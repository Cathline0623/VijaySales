# Vijay Sales Playwright Automation

JavaScript Playwright test framework using Page Object Model, JSON test data, reusable fixtures, and step-attached screenshots.

## Requirements

- Node.js 20 or newer
- npm

## Setup

```powershell
npm install
npx playwright install chromium firefox webkit
```

Update `.env` to select the application URL, browser, headed/headless mode, timeouts, and worker count. `.env` contains local defaults and is not committed; `.env.example` documents the supported settings.

## Run

```powershell
npm test
npm run test:headed
npm run test:chromium
npm run test:firefox
npm run test:webkit
npm run lint
npm run report
```

`npm run test:headed` runs the end-to-end workflow in headed Chromium. Browser notification permissions are not granted; the Playwright context is configured with an empty permission list.

The test captures and attaches a uniquely named viewport screenshot after every workflow step. Failed steps also receive an immediate diagnostic screenshot. Playwright retains traces and video on failure, writes test output to `test-results/`, and generates the HTML report in `playwright-report/`.

The add-to-cart toast assertion intentionally checks the exact required message (`1 item added to cart successfully`). A different message from the live application is reported as a test failure rather than accepted as an equivalent.
