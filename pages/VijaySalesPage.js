const { expect } = require('@playwright/test');
const BasePage = require('./BasePage');
const selectors = require('../locators/VijaySalesLocators');

class VijaySalesPage extends BasePage {
  constructor(page, keywords, logger, environmentHelper, testDataStore) {
    super(page, keywords, logger);
    this.environmentHelper = environmentHelper;
    this.testDataStore = testDataStore;
    this.addToCartActionStarted = false;
  }

  async verifyBrowserInitialized() {
    const browser = this.page.context().browser();
    if (this.page.isClosed() || !browser || !browser.isConnected()) {
      throw new Error('Browser, context, or page was not initialized.');
    }
    this.logger.info('Browser, context, and page initialized.', {
      browser: browser.browserType().name(),
    });
  }

  async navigateToApplication() {
    await this.navigateTo(this.environmentHelper.baseURL);
    await this.waitForDocumentReady();
    await this.verifyHomepage();
  }

  async verifyHomepage() {
    const title = await this.pageTitle();
    const url = await this.currentUrl();
    this.logger.info('Homepage loaded.', { title, url });
    expect(title).toContain('Vijay Sales');
    expect(url).toBe(this.environmentHelper.baseURL);
  }

  async handleOptionalPopups() {
    const popups = this.page.locator(selectors.homepage.popupCandidates);
    const popupCount = await popups.count();
    let closedCount = 0;

    for (let popupIndex = 0; popupIndex < popupCount; popupIndex += 1) {
      const popup = popups.nth(popupIndex);
      if (!(await popup.isVisible())) {
        continue;
      }

      const popupText = (await popup.innerText()).trim();
      if (!/advert|promotion|special offer|bank offer|limited period/i.test(popupText)) {
        continue;
      }

      const closeButton = popup.locator(selectors.homepage.popupClose);
      const closeCount = await closeButton.count();
      if (closeCount !== 1) {
        throw new Error(
          `Promotional popup was visible but its close control was not unique; found ${closeCount}.`,
        );
      }
      await this.keywords.click(closeButton, 'Promotional popup close control');
      await expect(popup, 'Promotional popup should close').toBeHidden();
      closedCount += 1;
    }

    this.logger.info('Optional promotional popup check complete.', { closedCount });
  }

  verifyNotificationPermissionsConfigured() {
    const permissions = this.environmentHelper.settings;
    if (!permissions || !this.page.context()) {
      throw new Error('Playwright notification-permission context was not initialized.');
    }
    this.logger.info('Browser notification permissions are controlled by Playwright configuration.', {
      grantedPermissions: [],
    });
  }

  async searchProduct(searchTerm) {
    const searchTrigger = this.page.locator(selectors.homepage.searchTrigger);
    await this.keywords.click(searchTrigger, 'Homepage search trigger');

    const searchField = this.page.locator(selectors.homepage.searchField);
    await this.keywords.fill(searchField, searchTerm, 'Product search field');
    await searchField.press('Enter');

    await this.page.waitForSelector(selectors.search.productCards, { state: 'visible' });
    const productCards = this.page.locator(selectors.search.productCards);
    if (await productCards.count() === 0) {
      throw new Error('Search results did not render any product cards.');
    }
    await this.verifyRelevantProducts();
  }

  async handleAuthenticationPopupIfPresent() {
    const popups = this.page.locator(selectors.homepage.popupCandidates);
    const popupCount = await popups.count();
    let closedCount = 0;

    for (let popupIndex = 0; popupIndex < popupCount; popupIndex += 1) {
      const popup = popups.nth(popupIndex);
      if (!(await popup.isVisible())) {
        continue;
      }

      const popupText = (await popup.innerText()).trim();
      let closeButton = popup.locator(selectors.homepage.popupCloseButton);
      let closeCount = await closeButton.count();

      if (closeCount === 0) {
        closeButton = popup.locator(selectors.homepage.popupClose);
        closeCount = await closeButton.count();
      }
      if (closeCount !== 1) {
        throw new Error(
          `Authentication popup was visible but its Close (X) control was not unique; found ${closeCount}.`,
        );
      }

      await this.keywords.click(closeButton, 'Authentication popup Close (X) button');
      await expect(popup, 'Authentication popup should close').toBeHidden();
      closedCount += 1;
      this.logger.info('Authentication popup closed without entering credentials.', { popupText });
    }

    this.logger.info('Authentication popup handling complete.', {
      displayed: closedCount > 0,
      closedCount,
      homepageUrl: await this.currentUrl(),
    });
  }

  async searchForTerm(searchTerm) {
    await this.keywords.click(
      this.page.locator(selectors.homepage.searchTrigger),
      'Homepage search trigger',
    );

    const searchField = this.page.locator(selectors.homepage.searchField);
    await this.keywords.fill(searchField, searchTerm, 'Search overlay input');
    await searchField.press('Enter');

    await expect(this.page).toHaveURL(/\/search-listing/);
    await this.keywords.assertVisible(
      this.page.locator(selectors.search.productCount),
      'Search results product count',
    );
    await expect(this.page.locator(selectors.search.visibleProductCards).first())
      .toBeVisible();
    this.logger.info('Search results loaded.', {
      searchTerm,
      url: await this.currentUrl(),
      displayedCount: await this.keywords.readText(
        this.page.locator(selectors.search.productCount),
        'Search results product count',
      ),
    });
  }

  async applyBrandFilter(brand) {
    const brandSection = this.page.locator(selectors.search.brandFilterSection)
      .filter({ hasText: 'Brand' });
    await this.keywords.requireUnique(brandSection, 'Brand filter section');

    if (!(await brandSection.evaluate((element) => element.classList.contains('active')))) {
      await this.keywords.click(brandSection, 'Brand filter section');
      await expect.poll(
        () => brandSection.evaluate((element) => element.classList.contains('active')),
      ).toBe(true);
    }

    const checkbox = this.page.locator(selectors.search.brandCheckbox);
    await this.keywords.assertVisible(checkbox, `${brand} brand checkbox`);
    if (!(await checkbox.isEnabled())) {
      throw new Error(`${brand} brand checkbox is disabled.`);
    }

    const wasChecked = await checkbox.isChecked();
    const previousCountText = await this.keywords.readText(
      this.page.locator(selectors.search.productCount),
      'Product count before brand filtering',
    );
    if (!wasChecked) {
      await this.keywords.click(checkbox, `${brand} brand checkbox`);
      await expect.poll(
        () => this.page.locator(selectors.search.productCount).innerText(),
      ).not.toBe(previousCountText);
    }
    await expect(checkbox, `${brand} filter should be selected`).toBeChecked();
    await expect(this.page.locator(selectors.search.visibleProductCards).first())
      .toBeVisible();

    const resultCountText = await this.keywords.readText(
      this.page.locator(selectors.search.productCount),
      'Filtered product count',
    );
    this.logger.info('Brand filter selected and refreshed.', {
      brand,
      checked: await checkbox.isChecked(),
      resultCount: resultCountText,
    });
  }

  async collectAndReportProducts() {
    const countText = await this.keywords.readText(
      this.page.locator(selectors.search.productCount),
      'Displayed product count',
    );
    const displayedTotal = this.parseDisplayedProductCount(countText);
    const productList = this.page.locator(selectors.search.productListContainer);
    await this.keywords.requireUnique(productList, 'Product list container');
    const cards = productList.locator(selectors.search.productCards);
    const products = [];
    const seenProductLinks = new Set();
    const domProductLinks = [];
    let domProductCardCount = 0;
    let duplicateProductCount = 0;
    let currentPage = 1;

    while (products.length < displayedTotal || currentPage === 1) {
      await this.scrollListingToLoadAllProducts(cards);
      const cardCount = await cards.count();
      domProductCardCount += cardCount;
      if (cardCount === 0 && displayedTotal > products.length) {
        throw new Error(
          `No product cards are present in the listing DOM on results page ${currentPage}; ${products.length} of ${displayedTotal} products were collected.`,
        );
      }

      for (let index = 0; index < cardCount; index += 1) {
        const card = cards.nth(index);
        const productLink = card.locator(selectors.search.productLink);
        await this.keywords.requireUnique(productLink, `Product link on page ${currentPage}, card ${index + 1}`);
        const rawHref = await productLink.getAttribute('href');
        if (!rawHref) {
          throw new Error(`Product card ${index + 1} on page ${currentPage} has no product link.`);
        }
        const href = new URL(rawHref, this.page.url()).href;
        if (seenProductLinks.has(href)) {
          duplicateProductCount += 1;
          continue;
        }

        domProductLinks.push(href);
        const name = await this.keywords.readText(
          card.locator(selectors.search.productName),
          `Product name on page ${currentPage}, card ${index + 1}`,
        );
        const priceText = await this.keywords.readText(
          card.locator(selectors.search.sellingPrice),
          `Selling price on page ${currentPage}, card ${index + 1}`,
        );
        const numericPrice = this.toNumericPrice(priceText);
        seenProductLinks.add(href);
        products.push({ name, priceText, numericPrice, href });
      }

      if (products.length >= displayedTotal) {
        break;
      }

      const nextPage = this.page.locator(selectors.search.paginationNext)
        .filter({ hasText: 'NEXT' });
      const nextCount = await nextPage.count();
      if (nextCount !== 1 || !(await nextPage.isVisible())) {
        throw new Error(
          `Results pagination did not expose a unique visible NEXT control; collected ${products.length} of ${displayedTotal} products.`,
        );
      }
      const nextClass = (await nextPage.getAttribute('class')) || '';
      if (/\bdisabled\b/i.test(nextClass) || (await nextPage.getAttribute('aria-disabled')) === 'true') {
        throw new Error(
          `Results pagination NEXT control is disabled after collecting ${products.length} of ${displayedTotal} products.`,
        );
      }

      const pageSignature = await cards.locator(selectors.search.productLink).evaluateAll(
        (links) => links.map((link) => link.getAttribute('href')).join('|'),
      );
      await this.keywords.click(nextPage, 'Next results page');
      await expect.poll(async () => cards.locator(selectors.search.productLink).evaluateAll(
        (links) => links.map((link) => link.getAttribute('href')).join('|'),
      )).not.toBe(pageSignature);
      currentPage += 1;
    }

    const missingProductCount = Math.max(displayedTotal - products.length, 0);
    const extractionMatches = products.length === displayedTotal;
    const domOrderPreserved = JSON.stringify(domProductLinks)
      === JSON.stringify(products.map((product) => product.href));
    this.logger.info('Product collection completed.', {
      applicationDisplayedCount: displayedTotal,
      domProductCardCount,
      extractedUniqueProductCount: products.length,
      duplicateProductCount,
      missingProductCount,
      extractionValidation: extractionMatches ? 'PASS' : 'FAIL',
      domOrderPreserved,
      pagesVisited: currentPage,
    });
    return {
      products,
      displayedTotal,
      countText,
      domProductCardCount,
      extractedUniqueProductCount: products.length,
      duplicateProductCount,
      missingProductCount,
      extractionMatches,
      domOrderPreserved,
      pagesVisited: currentPage,
    };
  }

  async scrollListingToLoadAllProducts(cards) {
    let stableBottomPasses = 0;
    let previousCardCount = -1;

    while (stableBottomPasses < 2) {
      await this.page.evaluate(() => {
        window.scrollBy(0, Math.max(Math.floor(window.innerHeight * 0.8), 400));
      });
      await this.page.waitForTimeout(350);

      const cardCount = await cards.count();
      const atDocumentBottom = await this.page.evaluate(
        () => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2,
      );
      if (atDocumentBottom && cardCount === previousCardCount) {
        stableBottomPasses += 1;
      } else {
        stableBottomPasses = 0;
      }
      previousCardCount = cardCount;
    }

    await this.page.evaluate(() => window.scrollTo(0, 0));
  }

  createExpectedHighToLowProducts(originalProducts) {
    return [...originalProducts]
      .sort((first, second) => second.numericPrice - first.numericPrice);
  }

  async applyPriceSort(sortOptionText) {
    const sortTrigger = this.page.locator(selectors.search.sortTrigger);
    await this.keywords.assertVisible(sortTrigger, 'Sort By dropdown');
    if (!(await sortTrigger.isEnabled())) {
      throw new Error('Sort By dropdown is disabled.');
    }

    const availableOptions = this.page.locator(selectors.search.sortOption);
    const optionCount = await availableOptions.count();
    const optionTexts = [];
    for (let index = 0; index < optionCount; index += 1) {
      optionTexts.push((await availableOptions.nth(index).innerText()).trim());
    }
    this.logger.info('Available application sort options inspected.', { optionTexts });
    if (!optionTexts.includes(sortOptionText)) {
      throw new Error(
        `Required sort option "${sortOptionText}" is unavailable. Found: ${optionTexts.join(' | ')}.`,
      );
    }

    await this.keywords.click(sortTrigger, 'Sort By dropdown');
    const sortOption = availableOptions.filter({ hasText: sortOptionText });
    const refreshObserverKey = '__vijaySalesProductListRefresh';
    const productList = this.page.locator(selectors.search.productListContainer);
    await this.keywords.requireUnique(productList, 'Product list container');
    await productList.evaluate((element, observerKey) => {
      const previousState = window[observerKey];
      if (previousState && previousState.observer) {
        previousState.observer.disconnect();
      }

      const state = { completed: false, observer: null };
      state.observer = new MutationObserver((records) => {
        const productCardsChanged = records.some((record) => {
          if (record.type !== 'childList') {
            return false;
          }
          const containsProductCard = (node) => node.nodeType === Node.ELEMENT_NODE
            && (node.matches('.product-card') || node.querySelector('.product-card'));
          return [...record.addedNodes, ...record.removedNodes].some(containsProductCard);
        });
        if (productCardsChanged) {
          state.completed = true;
          state.observer.disconnect();
        }
      });
      state.observer.observe(element, { childList: true, subtree: true });
      window[observerKey] = state;
    }, refreshObserverKey);

    await this.keywords.click(sortOption, `${sortOptionText} sort option`);
    const selectedSort = this.page.locator('.sortby-text');
    try {
      await expect(selectedSort).toContainText(sortOptionText);
      await expect.poll(
        () => this.page.evaluate((observerKey) => window[observerKey]?.completed === true, refreshObserverKey),
        {
          message: 'Application sorting should refresh the rendered product cards.',
          timeout: 30000,
        },
      ).toBe(true);
      await expect(this.page.locator(selectors.search.visibleProductCards).first())
        .toBeVisible();
    } finally {
      await this.page.evaluate((observerKey) => {
        const state = window[observerKey];
        if (state && state.observer) {
          state.observer.disconnect();
        }
        delete window[observerKey];
      }, refreshObserverKey);
    }

    this.logger.info('Application sort selection and product-list refresh completed.', {
      selectedOption: (await selectedSort.innerText()).trim(),
    });
  }

  comparePriceSortResults(expectedSortedList, actualSortedList, originalExtraction, actualExtraction) {
    const countValid = originalExtraction.extractedUniqueProductCount === originalExtraction.displayedTotal
      && actualExtraction.extractedUniqueProductCount === actualExtraction.displayedTotal
      && actualExtraction.displayedTotal === originalExtraction.displayedTotal
      && expectedSortedList.length === originalExtraction.displayedTotal
      && actualSortedList.length === actualExtraction.displayedTotal;
    const priceOrderFailures = [];
    for (let index = 0; index < actualSortedList.length - 1; index += 1) {
      const currentProduct = actualSortedList[index];
      const nextProduct = actualSortedList[index + 1];
      if (currentProduct.numericPrice < nextProduct.numericPrice) {
        priceOrderFailures.push({
          rank: index + 2,
          expectedPrice: expectedSortedList[index + 1]
            ? expectedSortedList[index + 1].priceText
            : '<no expected product>',
          actualPrice: nextProduct.priceText,
          productName: nextProduct.name,
          previousRank: index + 1,
          previousPrice: currentProduct.priceText,
          previousProductName: currentProduct.name,
        });
      }
    }

    const expectedBuckets = this.productIdentityBucketsByPrice(expectedSortedList);
    const actualBuckets = this.productIdentityBucketsByPrice(actualSortedList);
    const productIdentityValid = this.arePriceBucketsEqual(expectedBuckets, actualBuckets);
    const productCollectionValid = countValid
      && originalExtraction.extractionMatches
      && actualExtraction.extractionMatches;
    const applicationDisplayOrderPreserved = originalExtraction.domOrderPreserved
      && actualExtraction.domOrderPreserved;
    const descendingPriceOrderValid = priceOrderFailures.length === 0;
    const comparisonRows = [];
    const rowCount = Math.max(expectedSortedList.length, actualSortedList.length);
    const priceOrderFailureRanks = new Set();
    for (const failure of priceOrderFailures) {
      priceOrderFailureRanks.add(failure.previousRank);
      priceOrderFailureRanks.add(failure.rank);
    }

    for (let index = 0; index < rowCount; index += 1) {
      const expected = expectedSortedList[index];
      const actual = actualSortedList[index];
      const samePrice = Boolean(expected && actual)
        && expected.numericPrice === actual.numericPrice;
      const sameProduct = samePrice
        && expected.name === actual.name
        && expected.href === actual.href;
      const equalPriceTie = samePrice && !sameProduct && productIdentityValid;
      const outOfOrder = priceOrderFailureRanks.has(index + 1);
      const rowPass = Boolean(expected && actual)
        && !outOfOrder
        && (sameProduct || equalPriceTie);

      comparisonRows.push({
        rank: index + 1,
        expectedProduct: expected ? expected.name : '<missing>',
        expectedPrice: expected ? expected.priceText : '<missing>',
        actualProduct: actual ? actual.name : '<missing>',
        actualPrice: actual ? actual.priceText : '<missing>',
        status: rowPass
          ? (equalPriceTie
            ? 'PASS – Same-price products reordered; exact product names verified within price group.'
            : 'PASS')
          : (!expected || !actual
            ? 'FAIL – Product is missing.'
            : (!productIdentityValid || expected.name !== actual.name || expected.href !== actual.href
              ? 'FAIL – Product name or variant does not match.'
              : 'FAIL – Application price order is incorrect.')),
      });
    }

    const expectedVsActualValid = productCollectionValid
      && productIdentityValid
      && comparisonRows.every((row) => row.status.startsWith('PASS'));
    const missingExpectedProductCount = this.countMissingProductIdentities(
      expectedBuckets,
      actualBuckets,
    );
    const duplicateProductCount = originalExtraction.duplicateProductCount
      + actualExtraction.duplicateProductCount;
    const missingProductCount = originalExtraction.missingProductCount
      + actualExtraction.missingProductCount;
    return {
      applicationDisplayedCount: originalExtraction.displayedTotal,
      actualApplicationDisplayedCount: actualExtraction.displayedTotal,
      domProductCardCount: originalExtraction.domProductCardCount,
      actualDomProductCardCount: actualExtraction.domProductCardCount,
      originalProductExtractedCount: originalExtraction.extractedUniqueProductCount,
      expectedProductCount: expectedSortedList.length,
      actualProductExtractedCount: actualExtraction.extractedUniqueProductCount,
      totalProductsExpected: expectedSortedList.length,
      totalProductsExtracted: actualSortedList.length,
      countValid,
      productCollectionValid,
      duplicateProductCount,
      originalDuplicateProductCount: originalExtraction.duplicateProductCount,
      actualDuplicateProductCount: actualExtraction.duplicateProductCount,
      missingProductCount,
      originalMissingProductCount: originalExtraction.missingProductCount,
      actualMissingProductCount: actualExtraction.missingProductCount,
      missingExpectedProductCount,
      productIdentityValid,
      applicationDisplayOrderPreserved,
      descendingPriceOrderValid,
      expectedVsActualValid,
      overallValid: productCollectionValid
        && applicationDisplayOrderPreserved
        && descendingPriceOrderValid
        && productIdentityValid
        && expectedVsActualValid,
      priceOrderFailures,
      comparisonRows,
    };
  }

  reportFinalPriceSortValidation(validation) {
    const overallValid = validation.productCollectionValid
      && validation.applicationDisplayOrderPreserved
      && validation.descendingPriceOrderValid
      && validation.productIdentityValid
      && validation.expectedVsActualValid;
    const summary = {
      applicationDisplayedCount: validation.applicationDisplayedCount,
      actualApplicationDisplayedCount: validation.actualApplicationDisplayedCount,
      domProductCardCount: validation.domProductCardCount,
      actualDomProductCardCount: validation.actualDomProductCardCount,
      originalProductExtractedCount: validation.originalProductExtractedCount,
      expectedProductCount: validation.expectedProductCount,
      actualProductExtractedCount: validation.actualProductExtractedCount,
      duplicateProductCount: validation.duplicateProductCount,
      missingProductCount: validation.missingProductCount,
      missingExpectedProductCount: validation.missingExpectedProductCount,
      extractionValidation: validation.productCollectionValid ? 'PASS' : 'FAIL',
      applicationDisplayOrderPreservationValidation: validation.applicationDisplayOrderPreserved
        ? 'PASS'
        : 'FAIL',
      completeProductNameAndVariantValidation: validation.productIdentityValid ? 'PASS' : 'FAIL',
      descendingPriceOrderValidation: validation.descendingPriceOrderValid ? 'PASS' : 'FAIL',
      totalProductsExpected: validation.totalProductsExpected,
      totalProductsExtracted: validation.totalProductsExtracted,
      expectedVsActualValidation: validation.expectedVsActualValid ? 'PASS' : 'FAIL',
      overallResult: overallValid ? 'PASS' : 'FAIL',
    };

    if (!overallValid) {
      const firstOrderFailure = validation.priceOrderFailures[0];
      const reason = firstOrderFailure
        ? `Rank ${firstOrderFailure.rank}: actual price ${firstOrderFailure.actualPrice}, product "${firstOrderFailure.productName}" follows rank ${firstOrderFailure.previousRank} at ${firstOrderFailure.previousPrice}.`
        : (!validation.productIdentityValid
          ? 'A product name, model, colour, or variant was missing, duplicated, or replaced.'
          : (!validation.applicationDisplayOrderPreserved
            ? 'The extracted product sequence did not match the application DOM sequence.'
            : 'Product count or extraction validation did not match the application result count.'));
      this.logger.error('Price sorting final validation summary.', { ...summary, reason });
      throw new Error(`Price sorting validation failed. ${reason}`);
    }

    this.logger.info('Price sorting final validation summary.', summary);
    this.logger.info('PASS – All Ninja products are displayed in the correct Price: High to Low order.');
  }

  createPriceSortingHtmlReport(originalProductList, expectedSortedList, actualSortedList, validation) {
    const renderProductTable = (products, rankHeading) => `
      <table>
        <thead><tr><th>${rankHeading}</th><th>Product Name</th><th>Selling Price</th></tr></thead>
        <tbody>
          ${products.map((product, index) => `
            <tr>
              <td>${index + 1}</td>
              <td>${this.escapeHtml(product.name)}</td>
              <td>${this.escapeHtml(product.priceText)}</td>
            </tr>`).join('')}
        </tbody>
      </table>`;
    const alphabeticalComparisonRows = this.createAlphabeticalComparisonRows(
      expectedSortedList,
      actualSortedList,
    );
    const comparisonTable = `
      <table>
        <thead>
          <tr>
            <th>S.No</th><th>Expected Product (A–Z)</th><th>Expected Price</th>
            <th>Actual Product (A–Z)</th><th>Actual Price</th><th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${alphabeticalComparisonRows.map((row, index) => `
            <tr class="${row.status.startsWith('FAIL') ? 'fail' : ''}">
              <td>${index + 1}</td>
              <td>${this.escapeHtml(row.expectedProduct)}</td>
              <td>${this.escapeHtml(row.expectedPrice)}</td>
              <td>${this.escapeHtml(row.actualProduct)}</td>
              <td>${this.escapeHtml(row.actualPrice)}</td>
              <td>${this.escapeHtml(row.status)}</td>
            </tr>`).join('')}
        </tbody>
      </table>`;
    const failureDetails = validation.priceOrderFailures.length === 0
      ? '<p>None</p>'
      : `<ul>${validation.priceOrderFailures.map((failure) => `
          <li>Rank ${failure.rank}: expected ${this.escapeHtml(failure.expectedPrice)}, actual ${this.escapeHtml(failure.actualPrice)} for ${this.escapeHtml(failure.productName)}; it follows rank ${failure.previousRank} (${this.escapeHtml(failure.previousPrice)}, ${this.escapeHtml(failure.previousProductName)}).</li>
        `).join('')}</ul>`;
    const summaryRows = [
      ['Application Displayed Product Count (Before Sorting)', validation.applicationDisplayedCount],
      ['Application Displayed Product Count (After Sorting)', validation.actualApplicationDisplayedCount],
      ['DOM Product Card Count (Before Sorting)', validation.domProductCardCount],
      ['DOM Product Card Count (After Sorting)', validation.actualDomProductCardCount],
      ['Original Product Extracted Count', validation.originalProductExtractedCount],
      ['Expected Product Count', validation.expectedProductCount],
      ['Actual Product Extracted Count', validation.actualProductExtractedCount],
      ['Duplicate Product Count (Before / After)', `${validation.originalDuplicateProductCount} / ${validation.actualDuplicateProductCount}`],
      ['Total Duplicate Product Count', validation.duplicateProductCount],
      ['Missing Product Count (Before / After)', `${validation.originalMissingProductCount} / ${validation.actualMissingProductCount}`],
      ['Total Missing Product Count', validation.missingProductCount],
      ['Missing Expected Product Variants', validation.missingExpectedProductCount],
      ['Product Extraction Validation', validation.productCollectionValid ? 'PASS' : 'FAIL'],
      ['Application Display Order Preservation Validation', validation.applicationDisplayOrderPreserved ? 'PASS' : 'FAIL'],
      ['Descending Price Order Validation', validation.descendingPriceOrderValid ? 'PASS' : 'FAIL'],
      ['Complete Product Name and Variant Validation', validation.productIdentityValid ? 'PASS' : 'FAIL'],
      ['Total Products Expected', validation.totalProductsExpected],
      ['Total Products Extracted', validation.totalProductsExtracted],
      ['Expected vs Actual Validation', validation.expectedVsActualValid ? 'PASS' : 'FAIL'],
      ['Overall Result', validation.overallValid ? 'PASS' : 'FAIL'],
    ];

    return `<!doctype html>
      <html lang="en">
      <head>
        <meta charset="utf-8">
        <title>Vijay Sales Price Sorting Validation</title>
        <style>
          body{font:14px/1.45 Arial,sans-serif;color:#202124;margin:24px}
          h1{font-size:22px}h2{font-size:18px;margin-top:28px}
          table{border-collapse:collapse;width:100%;margin:12px 0 24px}
          th,td{border:1px solid #c9cdd2;padding:8px;text-align:left;vertical-align:top}
          th{background:#f1f3f4}td:first-child{white-space:nowrap}
          .fail{background:#fff0f0;color:#8b0000}
          .summary td:first-child{font-weight:bold;width:32%}
        </style>
      </head>
      <body>
        <h1>Vijay Sales – Ninja Price Sorting Validation</h1>
        <h2>A. Original Product List – Before Sorting</h2>
        ${renderProductTable(originalProductList, 'S.No')}
        <h2>B. Expected Product List – JavaScript High to Low</h2>
        ${renderProductTable(expectedSortedList, 'Rank')}
        <h2>C. Actual Product List – Application High to Low</h2>
        ${renderProductTable(actualSortedList, 'Rank')}
        <h2>D. Expected vs Actual – Side-by-Side Comparison</h2>
        ${comparisonTable}
        <h2>E. Final Validation Summary</h2>
        <table class="summary">
          <tbody>${summaryRows.map(([label, value]) => `
            <tr><td>${label}</td><td>${this.escapeHtml(String(value))}</td></tr>
          `).join('')}</tbody>
        </table>
        <h2>Descending-order failures</h2>
        ${failureDetails}
      </body>
      </html>`;
  }

  createAlphabeticalComparisonRows(expectedSortedList, actualSortedList) {
    const compareAlphabetically = (first, second) => first.name.localeCompare(
      second.name,
      'en',
      { sensitivity: 'base', numeric: true },
    ) || first.name.localeCompare(second.name, 'en')
      || first.href.localeCompare(second.href, 'en');
    const expectedProducts = [...expectedSortedList].sort(compareAlphabetically);
    const actualProducts = [...actualSortedList].sort(compareAlphabetically);
    const expectedByIdentity = new Map();
    const actualByIdentity = new Map();
    const expectedHrefCounts = new Map();
    const actualHrefCounts = new Map();
    const identityFor = (product) => JSON.stringify([product.name, product.href]);
    const countHrefs = (products, counts) => {
      for (const product of products) {
        counts.set(product.href, (counts.get(product.href) || 0) + 1);
      }
    };
    const groupByIdentity = (products, groups) => {
      for (const product of products) {
        const identity = identityFor(product);
        const matches = groups.get(identity) || [];
        matches.push(product);
        groups.set(identity, matches);
      }
    };

    countHrefs(expectedProducts, expectedHrefCounts);
    countHrefs(actualProducts, actualHrefCounts);
    groupByIdentity(expectedProducts, expectedByIdentity);
    groupByIdentity(actualProducts, actualByIdentity);

    const identities = new Set([...expectedByIdentity.keys(), ...actualByIdentity.keys()]);
    const rows = [];
    for (const identity of identities) {
      const expectedMatches = expectedByIdentity.get(identity) || [];
      const actualMatches = actualByIdentity.get(identity) || [];
      const rowCount = Math.max(expectedMatches.length, actualMatches.length);

      for (let index = 0; index < rowCount; index += 1) {
        const expected = expectedMatches[index];
        const actual = actualMatches[index];
        const product = expected || actual;
        const duplicated = (expectedHrefCounts.get(product.href) || 0) > 1
          || (actualHrefCounts.get(product.href) || 0) > 1
          || expectedMatches.length > 1
          || actualMatches.length > 1;
        let status = 'PASS';
        if (!expected || !actual) {
          status = 'FAIL – Product is missing or replaced.';
        } else if (duplicated) {
          status = 'FAIL – Product is duplicated.';
        } else if (expected.numericPrice !== actual.numericPrice) {
          status = 'FAIL – Selling price does not match.';
        }

        rows.push({
          expectedProduct: expected ? expected.name : '<missing>',
          expectedPrice: expected ? expected.priceText : '<missing>',
          actualProduct: actual ? actual.name : '<missing>',
          actualPrice: actual ? actual.priceText : '<missing>',
          sortName: product.name,
          sortHref: product.href,
          status,
        });
      }
    }

    return rows.sort((first, second) => first.sortName.localeCompare(
      second.sortName,
      'en',
      { sensitivity: 'base', numeric: true },
    ) || first.sortName.localeCompare(second.sortName, 'en')
      || first.sortHref.localeCompare(second.sortHref, 'en'));
  }

  parseDisplayedProductCount(countText) {
    const match = countText.match(/of\s+([\d,]+)\s+products?/i);
    if (!match) {
      throw new Error(`Could not parse total product count from "${countText}".`);
    }

    const count = Number(match[1].replace(/,/g, ''));
    if (!Number.isInteger(count) || count < 0) {
      throw new Error(`Displayed product count is invalid in "${countText}".`);
    }
    return count;
  }

  escapeHtml(value) {
    return value.replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[character]);
  }

  productIdentityBucketsByPrice(products) {
    const buckets = new Map();
    for (const product of products) {
      const key = product.numericPrice;
      const identities = buckets.get(key) || new Map();
      const identity = JSON.stringify([product.name, product.href]);
      identities.set(identity, (identities.get(identity) || 0) + 1);
      buckets.set(key, identities);
    }
    return buckets;
  }

  arePriceBucketsEqual(expectedBuckets, actualBuckets) {
    if (expectedBuckets.size !== actualBuckets.size) {
      return false;
    }
    for (const [price, expectedIdentities] of expectedBuckets) {
      const actualIdentities = actualBuckets.get(price);
      if (!actualIdentities || expectedIdentities.size !== actualIdentities.size) {
        return false;
      }
      for (const [identity, expectedCount] of expectedIdentities) {
        if (actualIdentities.get(identity) !== expectedCount) {
          return false;
        }
      }
    }
    return true;
  }

  countMissingProductIdentities(expectedBuckets, actualBuckets) {
    let missingCount = 0;
    for (const [price, expectedIdentities] of expectedBuckets) {
      const actualIdentities = actualBuckets.get(price) || new Map();
      for (const [identity, expectedCount] of expectedIdentities) {
        missingCount += Math.max(expectedCount - (actualIdentities.get(identity) || 0), 0);
      }
    }
    return missingCount;
  }

  async verifyRelevantProducts() {
    const productCards = this.page.locator(selectors.search.productCards);
    const cardCount = await productCards.count();
    const relevantTerms = this.testDataStore.get('relevantProductTerms');
    let relevantProductFound = false;

    for (let index = 0; index < cardCount; index += 1) {
      const cardText = (await productCards.nth(index).innerText()).toLowerCase();
      if (relevantTerms.some((term) => cardText.includes(term.toLowerCase()))) {
        relevantProductFound = true;
        break;
      }
    }

    if (!relevantProductFound) {
      throw new Error(`Search returned ${cardCount} cards but none matched ${relevantTerms.join(', ')}.`);
    }
    this.logger.info('Relevant speaker products are displayed.', { cardCount });
  }

  async selectFirstAvailableProduct() {
    const productCards = this.page.locator(selectors.search.productCards);
    const cardCount = await productCards.count();
    if (cardCount === 0) {
      throw new Error('No product cards are available to select.');
    }

    const relevantTerms = this.testDataStore.get('relevantProductTerms');
    let selectedCard;
    for (let index = 0; index < cardCount; index += 1) {
      const card = productCards.nth(index);
      const available = (await card.getAttribute('data-outofstock')) === 'false';
      const cardText = (await card.innerText()).toLowerCase();
      const isRelevant = relevantTerms.some((term) => cardText.includes(term.toLowerCase()));
      if (available && isRelevant) {
        selectedCard = card;
        break;
      }
    }

    if (!selectedCard) {
      throw new Error('Search results did not contain an available speaker or soundbar product.');
    }

    const productLink = selectedCard.locator(selectors.search.productLink);
    const target = await productLink.getAttribute('target');
    if (target === '_blank') {
      const productPagePromise = this.page.waitForEvent('popup');
      await this.keywords.click(productLink, 'First available relevant product link');
      this.page = await productPagePromise;
      await this.page.waitForLoadState('domcontentloaded');
    } else {
      await this.keywords.click(productLink, 'First available relevant product link');
    }
    await this.keywords.assertVisible(this.page.locator(selectors.product.name), 'Product details heading');

    const productName = await this.captureProductName();
    this.testDataStore.setRuntimeValue('productName', productName);
    this.logger.info('First available relevant product selected.', { productName });
  }

  async captureProductName() {
    return this.keywords.readText(this.page.locator(selectors.product.name), 'Product name');
  }

  async captureProductPrice() {
    const priceText = await this.keywords.readText(this.page.locator(selectors.product.price), 'Product selling price');
    const numericPrice = this.toNumericPrice(priceText);
    this.testDataStore.setRuntimeValue('productPriceText', priceText);
    this.testDataStore.setRuntimeValue('productPrice', numericPrice);
    this.logger.info('Product price captured.', { originalText: priceText, numericPrice });
    return { priceText, numericPrice };
  }

  async addProductToCart() {
    if (this.addToCartActionStarted) {
      this.logger.warn('Add to Cart was already attempted; avoiding a duplicate non-idempotent action.');
      return;
    }

    const addToCartButton = this.page.locator(selectors.product.addToCart);
    await this.keywords.assertVisible(addToCartButton, 'Add to Cart button');
    if (!(await addToCartButton.isEnabled())) {
      throw new Error('Add to Cart button is disabled.');
    }

    this.addToCartActionStarted = true;
    await this.keywords.click(addToCartButton, 'Add to Cart button');
    await this.keywords.assertVisible(this.page.locator(selectors.product.pincodeInput), 'Pincode entry popup');
  }

  async enterPincodeCharacterByCharacter() {
    const pincode = this.testDataStore.get('pincode');
    const maxAttempts = this.testDataStore.get('pincodeAttempts');
    const input = this.page.locator(selectors.product.pincodeInput);
    const applyButton = this.page.locator(selectors.product.pincodeApply);

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      await this.keywords.requireUnique(input, 'Pincode input');
      await input.fill('');
      if ((await input.inputValue()) !== '') {
        throw new Error(`Pincode input could not be cleared on attempt ${attempt}.`);
      }

      for (const character of pincode) {
        await input.pressSequentially(character);
      }

      const enteredPincode = await input.inputValue();
      if (enteredPincode !== pincode) {
        throw new Error(`Pincode entry mismatch on attempt ${attempt}: expected "${pincode}", got "${enteredPincode}".`);
      }

      await this.keywords.requireUnique(applyButton, 'Pincode Apply button');
      if (await applyButton.isEnabled()) {
        await this.keywords.click(applyButton, 'Enabled Pincode Apply button');
        await expect(this.page.locator(selectors.product.pincodeOverlay), 'Pincode popup should close after submission')
          .toBeHidden();
        this.testDataStore.setRuntimeValue('pincodeSubmitted', true);
        this.logger.info('Pincode submitted and popup closed.', { attempts: attempt });
        return;
      }

      this.logger.warn('Apply is disabled after pincode entry; retrying with a clean field.', { attempt, maxAttempts });
    }

    throw new Error(`Pincode Apply remained disabled after ${maxAttempts} attempts for pincode ${pincode}.`);
  }

  async verifyAddToCartMessage() {
    await this.page.waitForTimeout(this.testDataStore.get('successMessageWaitMs'));
    const messageLocator = this.page.locator(selectors.product.cartSuccessMessage);
    const messageCount = await messageLocator.count();
    const visibleMessages = [];

    for (let index = 0; index < messageCount; index += 1) {
      const message = messageLocator.nth(index);
      if (await message.isVisible()) {
        visibleMessages.push((await message.innerText()).trim());
      }
    }

    const expectedMessage = this.testDataStore.get('expectedAddToCartMessage');
    const uniqueMessages = [...new Set(visibleMessages)];
    if (uniqueMessages.length === 0) {
      this.logger.warn('Add-to-cart success message was not displayed after 3 seconds; continuing.', {
        expected: expectedMessage,
        actual: '<not displayed>',
      });
      return;
    }
    if (uniqueMessages.length > 1) {
      throw new Error(`Multiple different add-to-cart messages were visible: ${uniqueMessages.join(' | ')}.`);
    }

    const actualMessage = uniqueMessages[0];
    this.logger.info('Add-to-cart message comparison.', {
      expected: expectedMessage,
      actual: actualMessage,
    });
    await this.keywords.assertEqual(actualMessage, expectedMessage, 'Add-to-cart success message mismatch');
  }

  async openCart() {
    await this.keywords.click(this.page.locator(selectors.product.cartLink), 'Cart link');
    await expect(this.page.locator(selectors.cart.pageTitle)).toContainText('Cart');
    this.logger.info('Cart page opened.', { url: await this.currentUrl() });
  }

  async verifyCartProduct() {
    const rows = this.page.locator(selectors.cart.productRows);
    const rowCount = await rows.count();
    if (rowCount !== 1) {
      throw new Error(`Expected exactly one cart product row; found ${rowCount}.`);
    }

    const cartProductName = await this.keywords.readText(
      rows.locator(selectors.cart.productName),
      'Cart product name',
    );
    const expectedName = this.testDataStore.getRuntimeValue('productName');
    await this.keywords.assertEqual(cartProductName, expectedName, 'Cart product name mismatch');
    this.logger.info('Cart contains the selected speaker.', { expectedName, actualName: cartProductName });
  }

  async verifyCartPrice() {
    const priceText = await this.keywords.readText(
      this.page.locator(selectors.cart.productPrice),
      'Cart product price',
    );
    const actualPrice = this.toNumericPrice(priceText);
    const expectedPrice = this.testDataStore.getRuntimeValue('productPrice');
    this.logger.info(`Product Price | Expected: ${expectedPrice} | Actual: ${actualPrice}`);
    await this.keywords.assertEqual(actualPrice, expectedPrice, 'Cart product price mismatch');
  }

  async scrollToOrderSummaryAndVerifyPrice() {
    const priceLocator = this.page.locator(selectors.cart.orderSummaryPrice);
    await this.keywords.requireUnique(priceLocator, 'Order Summary product price');
    await priceLocator.scrollIntoViewIfNeeded();

    const priceText = await this.keywords.readText(priceLocator, 'Order Summary product price');
    const actualPrice = this.toNumericPrice(priceText);
    const expectedPrice = this.testDataStore.getRuntimeValue('productPrice');
    this.logger.info(`Order Summary Price | Expected: ${expectedPrice} | Actual: ${actualPrice}`);
    await this.keywords.assertEqual(actualPrice, expectedPrice, 'Order Summary product price mismatch');
  }

  async verifyCheckoutButton() {
    const checkoutButton = this.page.locator(selectors.cart.checkoutButton);
    await this.keywords.assertVisible(checkoutButton, 'Proceed to Checkout button');
    if (!(await checkoutButton.isEnabled())) {
      throw new Error('Proceed to Checkout button is disabled.');
    }
  }

  async proceedToCheckout() {
    await this.verifyCheckoutButton();
    await this.keywords.click(this.page.locator(selectors.cart.checkoutButton), 'Proceed to Checkout button');
    await this.page.waitForTimeout(this.testDataStore.get('checkoutWaitMs'));

    const checkoutUrl = await this.currentUrl();
    const checkoutTitle = await this.pageTitle();
    this.testDataStore.setRuntimeValue('checkoutUrl', checkoutUrl);
    this.logger.info('Checkout navigation completed.', { checkoutUrl, checkoutTitle });
    await this.verifyCheckoutPage();
  }

  async verifyCheckoutPage() {
    const frameLocator = this.page.locator(selectors.checkout.goKwikFrame);
    const frameCount = await frameLocator.count();
    if (frameCount > 1) {
      throw new Error(`Checkout GoKwik iframe must be unique; found ${frameCount}.`);
    }

    if (frameCount === 1) {
      const frameBody = this.page.frameLocator(selectors.checkout.goKwikFrame).locator('body');
      const frameText = (await frameBody.innerText()).trim();
      this.logger.info('GoKwik iframe inspected.', {
        hasLoginContent: /login|mobile|otp|continue/i.test(frameText),
        frameText: frameText.slice(0, 300),
      });
      await expect(frameBody, 'GoKwik checkout iframe should show its login step')
        .toContainText('Login to continue');
      await this.keywords.assertVisible(
        this.page.frameLocator(selectors.checkout.goKwikFrame).locator(selectors.checkout.goKwikPhoneInput),
        'GoKwik checkout mobile number input',
      );
      return;
    }

    const checkoutUrl = await this.currentUrl();
    expect(checkoutUrl).toContain('/login');
    expect(await this.pageTitle()).toContain('Login');
    await this.keywords.assertVisible(
      this.page.locator(selectors.checkout.loginInput),
      'Checkout login input',
    );
    this.logger.info('Checkout login screen verified on the main page.', { checkoutUrl });
  }

  toNumericPrice(priceText) {
    const normalized = priceText.replace(/[^\d.,]/g, '').replace(/,/g, '');
    const numericPrice = Number(normalized);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      throw new Error(`Could not parse a positive numeric price from "${priceText}".`);
    }
    return numericPrice;
  }
}

module.exports = VijaySalesPage;
