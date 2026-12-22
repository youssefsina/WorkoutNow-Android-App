// The app's test environment, plus `setTimeZone()`. Node only notices a new TZ on the real
// `process.env`; tests see a copy of it, so the change has to be made from out here.
const Base = require("jest-expo/src/preset/nativeEnvironment.js");

module.exports = class TimeZoneEnvironment extends Base {
  async setup() {
    await super.setup();
    this.original = process.env.TZ;
    this.global.setTimeZone = (tz) => {
      process.env.TZ = tz;
    };
  }
  async teardown() {
    if (this.original === undefined) delete process.env.TZ;
    else process.env.TZ = this.original;
    await super.teardown();
  }
};
