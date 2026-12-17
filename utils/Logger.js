class Logger {
  log(level, message, details = {}) {
    const timestamp = new Date().toISOString();
    const suffix = Object.keys(details).length > 0 ? ` ${JSON.stringify(details)}` : '';
    const output = `[${timestamp}] [${level.toUpperCase()}] ${message}${suffix}`;

    if (level === 'error') {
      console.error(output);
      return;
    }
    if (level === 'warn') {
      console.warn(output);
      return;
    }
    console.log(output);
  }

  info(message, details) {
    this.log('info', message, details);
  }

  warn(message, details) {
    this.log('warn', message, details);
  }

  error(message, details) {
    this.log('error', message, details);
  }
}

module.exports = Logger;
