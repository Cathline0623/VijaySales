const { expect } = require('@playwright/test');

class Keywords {
  async requireUnique(locator, description) {
    const count = await locator.count();
    if (count !== 1) {
      throw new Error(`${description} must resolve to exactly one element; found ${count}.`);
    }
    return locator;
  }

  async click(locator, description) {
    await this.requireUnique(locator, description);
    if (!(await locator.isVisible())) {
      throw new Error(`${description} is not visible.`);
    }
    if (!(await locator.isEnabled())) {
      throw new Error(`${description} is disabled.`);
    }
    await locator.click();
  }

  async fill(locator, value, description) {
    await this.requireUnique(locator, description);
    if (!(await locator.isVisible())) {
      throw new Error(`${description} is not visible.`);
    }
    await locator.fill(value);
  }

  async readText(locator, description) {
    await this.requireUnique(locator, description);
    if (!(await locator.isVisible())) {
      throw new Error(`${description} is not visible.`);
    }
    return (await locator.innerText()).trim();
  }

  async assertVisible(locator, description) {
    await this.requireUnique(locator, description);
    await expect(locator, `${description} should be visible`).toBeVisible();
  }

  async assertEqual(actual, expected, description) {
    expect(actual, description).toBe(expected);
  }
}

module.exports = Keywords;
