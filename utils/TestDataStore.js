const path = require('node:path');
const data = require('../test-data/vijaySalesData.json');

class TestDataStore {
  constructor() {
    this.values = new Map();
    this.filePath = path.resolve(__dirname, '..', 'test-data', 'vijaySalesData.json');
  }

  get(key) {
    if (!Object.hasOwn(data, key)) {
      throw new Error(`Test data key "${key}" is not defined in ${this.filePath}.`);
    }
    return data[key];
  }

  setRuntimeValue(key, value) {
    if (typeof key !== 'string' || key.trim() === '') {
      throw new Error('Runtime test data keys must be non-empty strings.');
    }
    this.values.set(key, value);
  }

  getRuntimeValue(key) {
    if (!this.values.has(key)) {
      throw new Error(`Runtime test data value "${key}" has not been captured.`);
    }
    return this.values.get(key);
  }
}

module.exports = TestDataStore;
