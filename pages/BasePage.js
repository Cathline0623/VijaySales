class BasePage {
  constructor(page, keywords, logger) {
    this.page = page;
    this.keywords = keywords;
    this.logger = logger;
  }

  async navigateTo(url) {
    const response = await this.page.goto(url, { waitUntil: 'domcontentloaded' });
    if (response && !response.ok()) {
      throw new Error(`Navigation to "${url}" failed with HTTP ${response.status()}.`);
    }
  }

  async waitForDocumentReady() {
    await this.page.waitForFunction(() => document.readyState === 'interactive' || document.readyState === 'complete');
  }

  async pageTitle() {
    return this.page.title();
  }

  async currentUrl() {
    return this.page.url();
  }
}

module.exports = BasePage;
