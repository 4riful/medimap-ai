import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fitsWorkingHours, hospitalNow } from "../utils/slotHelper.js";
import { formatSlot } from "../utils/dateFormatter.js";

describe("hospital time", () => {
  const instant = new Date("2026-03-10T12:00:00Z");

  it("gives the hospital's wall-clock time in UTC fields", () => {
    assert.equal(hospitalNow("Asia/Shanghai", instant).toISOString(), "2026-03-10T20:00:00.000Z");
    assert.equal(hospitalNow("America/New_York", instant).toISOString(), "2026-03-10T08:00:00.000Z");
    assert.equal(hospitalNow("UTC", instant).toISOString(), "2026-03-10T12:00:00.000Z");
  });

  it("reads slots the same way whatever the server's own time zone", () => {
    const slot = new Date("2026-03-10T09:30:00Z"); // a Tuesday 09:30 slot
    assert.equal(formatSlot(slot), "2026-03-10 09:30:00");
    const hours = { start: "09:00", end: "17:00", days: ["Tuesday"] };
    assert.equal(fitsWorkingHours(slot, hours), true);
    assert.equal(fitsWorkingHours(new Date("2026-03-10T17:00:00Z"), hours), false);
    assert.equal(fitsWorkingHours(new Date("2026-03-11T10:00:00Z"), hours), false);
  });
});
