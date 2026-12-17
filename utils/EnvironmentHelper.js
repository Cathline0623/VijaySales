const environment = require('../config/environment');

class EnvironmentHelper {
  get settings() {
    return environment;
  }

  get baseURL() {
    return environment.baseURL;
  }

  get browserName() {
    return environment.browser;
  }
}

module.exports = EnvironmentHelper;
