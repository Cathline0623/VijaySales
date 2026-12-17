const { test } = require('../fixtures/testFixtures');

test('validate Ninja product sorting by price high to low', async ({
  vijaySalesPage,
  stepHelper,
  testDataStore,
}, testInfo) => {
  let originalProductList;
  let expectedSortedList;
  let actualSortedList;
  let originalExtraction;
  let actualExtraction;
  let comparisonValidation;

  await test.step('1. Homepage Launch', async () => {
    await stepHelper.runStep(() => vijaySalesPage.page, testInfo, 1, 'Homepage_Launch', async () => {
      await vijaySalesPage.verifyBrowserInitialized();
      await vijaySalesPage.navigateToApplication();
    });
  });

  await test.step('2. Authentication Popup Handling', async () => {
    await stepHelper.runStep(
      () => vijaySalesPage.page,
      testInfo,
      2,
      'Authentication_Popup_Handling',
      async () => {
        await vijaySalesPage.handleAuthenticationPopupIfPresent();
      },
    );
  });

  await test.step('3. Airfryers Search', async () => {
    await stepHelper.runStep(() => vijaySalesPage.page, testInfo, 3, 'Airfryers_Search', async () => {
      await vijaySalesPage.searchForTerm(testDataStore.get('priceSortingSearchTerm'));
    });
  });

  await test.step('4. Ninja Brand Filter', async () => {
    await stepHelper.runStep(() => vijaySalesPage.page, testInfo, 4, 'Ninja_Brand_Filter', async () => {
      await vijaySalesPage.applyBrandFilter(testDataStore.get('priceSortingBrand'));
    });
  });

  await test.step('5. Original Product Details', async () => {
    await stepHelper.runStep(
      () => vijaySalesPage.page,
      testInfo,
      5,
      'Original_Product_Details',
      async () => {
        originalExtraction = await vijaySalesPage.collectAndReportProducts();
        originalProductList = [...originalExtraction.products];
      },
    );
  });

  await test.step('6. JavaScript Expected High-to-Low List', async () => {
    await stepHelper.runStep(
      () => vijaySalesPage.page,
      testInfo,
      6,
      'JavaScript_Expected_High_to_Low_List',
      async () => {
        expectedSortedList = vijaySalesPage.createExpectedHighToLowProducts(originalProductList);
      },
    );
  });

  await test.step('7. Application Price High-to-Low Sorting', async () => {
    await stepHelper.runStep(
      () => vijaySalesPage.page,
      testInfo,
      7,
      'Application_Price_High_to_Low_Sorting',
      async () => {
        await vijaySalesPage.applyPriceSort(testDataStore.get('priceSortingOption'));
      },
    );
  });

  await test.step('8. Actual Sorted Product Details', async () => {
    await stepHelper.runStep(
      () => vijaySalesPage.page,
      testInfo,
      8,
      'Actual_Sorted_Product_Details',
      async () => {
        actualExtraction = await vijaySalesPage.collectAndReportProducts();
        actualSortedList = actualExtraction.products;
      },
    );
  });

  await test.step('9. Expected vs Actual Comparison', async () => {
    await stepHelper.runStep(
      () => vijaySalesPage.page,
      testInfo,
      9,
      'Expected_vs_Actual_Comparison',
      async () => {
        comparisonValidation = vijaySalesPage.comparePriceSortResults(
          expectedSortedList,
          actualSortedList,
          originalExtraction,
          actualExtraction,
        );
        const htmlReport = vijaySalesPage.createPriceSortingHtmlReport(
          originalProductList,
          expectedSortedList,
          actualSortedList,
          comparisonValidation,
        );
        await testInfo.attach('Price_Sorting_Validation.html', {
          body: Buffer.from(htmlReport, 'utf8'),
          contentType: 'text/html',
        });
      },
    );
  });

  await test.step('10. Final Validation Result', async () => {
    await stepHelper.runStep(
      () => vijaySalesPage.page,
      testInfo,
      10,
      'Final_Validation_Result',
      async () => {
        vijaySalesPage.reportFinalPriceSortValidation(comparisonValidation);
      },
    );
  });
});
