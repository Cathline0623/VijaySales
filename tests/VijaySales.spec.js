const { test } = require('../fixtures/testFixtures');

test('search, add a speaker to cart, and verify checkout', async ({
  vijaySalesPage,
  stepHelper,
  testDataStore,
}, testInfo) => {
  await stepHelper.runStep(() => vijaySalesPage.page, testInfo, 1, 'Browser_Launch', async () => {
    await vijaySalesPage.verifyBrowserInitialized();
  });

  await stepHelper.runStep(() => vijaySalesPage.page, testInfo, 2, 'Homepage', async () => {
    await vijaySalesPage.navigateToApplication();
  });

  await stepHelper.runStep(() => vijaySalesPage.page, testInfo, 3, 'Close_Advertisement', async () => {
    await vijaySalesPage.handleOptionalPopups();
  });

  await stepHelper.runStep(() => vijaySalesPage.page, testInfo, 4, 'Notification_Permissions', async () => {
    vijaySalesPage.verifyNotificationPermissionsConfigured();
  });

  await stepHelper.runStep(() => vijaySalesPage.page, testInfo, 5, 'Search_Speaker', async () => {
    await vijaySalesPage.searchProduct(testDataStore.get('searchTerm'));
  });

  await stepHelper.runStep(() => vijaySalesPage.page, testInfo, 6, 'Select_First_Product', async () => {
    await vijaySalesPage.selectFirstAvailableProduct();
  });

  await stepHelper.runStep(() => vijaySalesPage.page, testInfo, 7, 'Capture_Product_Price', async () => {
    await vijaySalesPage.captureProductPrice();
  });

  await stepHelper.runStep(() => vijaySalesPage.page, testInfo, 8, 'Add_To_Cart', async () => {
    await vijaySalesPage.addProductToCart();
  });

  await stepHelper.runStep(() => vijaySalesPage.page, testInfo, 9, 'Enter_Pincode', async () => {
    await vijaySalesPage.enterPincodeCharacterByCharacter();
  });

  await stepHelper.runStep(() => vijaySalesPage.page, testInfo, 10, 'Verify_Success_Message', async () => {
    await vijaySalesPage.verifyAddToCartMessage();
  });

  await stepHelper.runStep(() => vijaySalesPage.page, testInfo, 11, 'Open_Cart', async () => {
    await vijaySalesPage.openCart();
  });

  await stepHelper.runStep(() => vijaySalesPage.page, testInfo, 12, 'Verify_Cart_Product', async () => {
    await vijaySalesPage.verifyCartProduct();
  });

  await stepHelper.runStep(() => vijaySalesPage.page, testInfo, 13, 'Verify_Cart_Price', async () => {
    await vijaySalesPage.verifyCartPrice();
  });

  await stepHelper.runStep(() => vijaySalesPage.page, testInfo, 14, 'Order_Summary', async () => {
    await vijaySalesPage.scrollToOrderSummaryAndVerifyPrice();
  });

  await stepHelper.runStep(() => vijaySalesPage.page, testInfo, 15, 'Verify_Checkout', async () => {
    await vijaySalesPage.verifyCheckoutButton();
  });

  await stepHelper.runStep(() => vijaySalesPage.page, testInfo, 16, 'Proceed_To_Checkout', async () => {
    await vijaySalesPage.proceedToCheckout();
  });
});
