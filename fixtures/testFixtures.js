const { test: base, expect } = require('@playwright/test');
const EnvironmentHelper = require('../utils/EnvironmentHelper');
const Keywords = require('../utils/Keywords');
const Logger = require('../utils/Logger');
const ScreenshotHelper = require('../utils/ScreenshotHelper');
const StepHelper = require('../utils/StepHelper');
const TestDataStore = require('../utils/TestDataStore');
const VijaySalesPage = require('../pages/VijaySalesPage');

const test = base.extend({
  logger: async ({ baseURL }, use) => {
    const logger = new Logger();
    logger.info('Test run initialized.', { baseURL });
    await use(logger);
  },
  environmentHelper: async ({ logger }, use) => {
    logger.info('Environment configuration loaded.');
    await use(new EnvironmentHelper());
  },
  keywords: async ({ logger }, use) => {
    logger.info('Reusable keyword helpers initialized.');
    await use(new Keywords());
  },
  screenshotHelper: async ({ logger }, use) => {
    await use(new ScreenshotHelper(logger));
  },
  stepHelper: async ({ logger, screenshotHelper }, use) => {
    await use(new StepHelper(logger, screenshotHelper));
  },
  testDataStore: async ({ logger }, use) => {
    logger.info('JSON test data store initialized.');
    await use(new TestDataStore());
  },
  vijaySalesPage: async ({ page, keywords, logger, environmentHelper, testDataStore }, use) => {
    await use(new VijaySalesPage(page, keywords, logger, environmentHelper, testDataStore));
  },
});

test.afterEach(async ({ vijaySalesPage, screenshotHelper, logger }, testInfo) => {
  const page = vijaySalesPage.page;
  if (testInfo.status !== testInfo.expectedStatus && !screenshotHelper.failureCaptured) {
    logger.error('Test failed; collecting failure diagnostics.', {
      url: page.isClosed() ? '<page closed>' : page.url(),
      title: page.isClosed() ? '<page closed>' : await page.title(),
    });
    await screenshotHelper.captureFailure(page, testInfo);
  }
});

module.exports = { test, expect };
