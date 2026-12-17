const path = require('node:path');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');

class ScreenshotHelper {
  constructor(logger) {
    this.logger = logger;
    this.failureCaptured = false;
    this.runId = `${Date.now()}-${randomUUID().slice(0, 8)}`;
  }

  async captureStep(page, testInfo, stepNumber, stepName) {
    const filePath = await this.createScreenshotPath(testInfo, `Step_${String(stepNumber).padStart(2, '0')}_${stepName}`);
    await page.screenshot({ path: filePath, fullPage: false, animations: 'disabled', timeout: 45000 });
    await testInfo.attach(path.basename(filePath), { path: filePath, contentType: 'image/png' });
    this.logger.info('Step screenshot saved and attached.', { filePath });
  }

  async captureFailure(page, testInfo, stepNumber, stepName) {
    if (this.failureCaptured) {
      return;
    }
    if (page.isClosed()) {
      throw new Error('Cannot capture failure screenshot because the browser page is closed.');
    }

    const failureName = stepNumber === undefined
      ? 'Failure'
      : `Step_${String(stepNumber).padStart(2, '0')}_${stepName}_Failure`;
    const filePath = await this.createScreenshotPath(testInfo, failureName);
    await page.screenshot({ path: filePath, fullPage: false, animations: 'disabled', timeout: 45000 });
    await testInfo.attach(path.basename(filePath), { path: filePath, contentType: 'image/png' });
    this.failureCaptured = true;
    this.logger.error('Failure screenshot saved and attached.', { filePath });
  }

  async createScreenshotPath(testInfo, name) {
    const testDirectory = path.resolve(
      __dirname,
      '..',
      'screenshots',
      testInfo.project.name,
      `${testInfo.testId}-${this.runId}`,
    );
    await fs.mkdir(testDirectory, { recursive: true });
    return path.join(testDirectory, `${name}.png`);
  }
}

module.exports = ScreenshotHelper;
