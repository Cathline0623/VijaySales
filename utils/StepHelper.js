class StepHelper {
  constructor(logger, screenshotHelper) {
    this.logger = logger;
    this.screenshotHelper = screenshotHelper;
  }

  async runStep(pageProvider, testInfo, stepNumber, name, action) {
    this.logger.info(`Starting Step ${String(stepNumber).padStart(2, '0')}: ${name}`);

    try {
      await action();
      const page = pageProvider();
      await this.screenshotHelper.captureStep(page, testInfo, stepNumber, name);
      this.logger.info(`Completed Step ${String(stepNumber).padStart(2, '0')}: ${name}`, {
        url: page.url(),
      });
    } catch (error) {
      const page = pageProvider();
      const diagnostics = {
        url: page.isClosed() ? '<page closed>' : page.url(),
        title: page.isClosed() ? '<page closed>' : await page.title(),
        error: error.message,
      };
      this.logger.error(`Step ${String(stepNumber).padStart(2, '0')} failed.`, diagnostics);

      try {
        await this.screenshotHelper.captureFailure(page, testInfo, stepNumber, name);
      } catch (screenshotError) {
        this.logger.error('Failure screenshot could not be captured.', {
          error: screenshotError.message,
        });
        throw new AggregateError([error, screenshotError], 'Workflow step and failure screenshot both failed.');
      }
      throw error;
    }
  }
}

module.exports = StepHelper;
