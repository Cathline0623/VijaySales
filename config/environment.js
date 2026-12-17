const path = require('node:path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

function readInteger(name, defaultValue) {
  const rawValue = process.env[name];
  if (rawValue === undefined || rawValue === '') {
    return defaultValue;
  }

  const value = Number(rawValue);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer; received "${rawValue}".`);
  }
  return value;
}

function readBoolean(name, defaultValue) {
  const rawValue = process.env[name];
  if (rawValue === undefined || rawValue === '') {
    return defaultValue;
  }

  if (!['true', 'false'].includes(rawValue.toLowerCase())) {
    throw new Error(`${name} must be "true" or "false"; received "${rawValue}".`);
  }
  return rawValue.toLowerCase() === 'true';
}

const baseURL = process.env.APP_BASE_URL || 'https://www.vijaysales.com/';
const supportedBrowsers = ['chromium', 'firefox', 'webkit'];
const browser = process.env.BROWSER || 'chromium';

if (!supportedBrowsers.includes(browser)) {
  throw new Error(`BROWSER must be one of ${supportedBrowsers.join(', ')}; received "${browser}".`);
}

module.exports = Object.freeze({
  baseURL,
  browser,
  headless: readBoolean('HEADLESS', true),
  testTimeout: readInteger('TEST_TIMEOUT_MS', 90000),
  expectTimeout: readInteger('EXPECT_TIMEOUT_MS', 12000),
  workers: readInteger('WORKERS', 1),
});
