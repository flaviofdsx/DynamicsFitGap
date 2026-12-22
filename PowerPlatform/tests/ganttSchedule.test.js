const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const sourcePath = path.join(
    __dirname,
    "..",
    "DynamicsFitGapStudio",
    "src",
    "WebResources",
    "atos_GanttSchedule.js"
);
const source = fs.readFileSync(sourcePath, "utf8");
const browser = { DynamicsFitGap: {} };
vm.runInNewContext(source, { window: browser, Set, Array, Date, Math, Number, String, Object });
const gantt = browser.DynamicsFitGap.Gantt;

test("countBusinessDays excludes Saturdays, Sundays, and holidays", () => {
    const mon = new Date(2026, 11, 7);
    const nextMon = new Date(2026, 11, 14);
    assert.equal(gantt.countBusinessDays(mon, nextMon), 6);
    assert.equal(gantt.countBusinessDays(mon, nextMon, ["2026-12-08", "2026-12-10"]), 4);
});

test("computeProjectSummary calculates hours, costs, price, and date bounds", () => {
    const summary = gantt.computeProjectSummary({
        project: { safety: 0.4, margin: 0.35, tax: 0.1 },
        requirements: [{ id: "1", code: "RQ01" }],
        estimates: [{ hours: 10, costRate: 50, saleRate: 100 }],
        schedule: [
            { startDate: "2026-12-07T09:00:00", endDate: "2026-12-08T13:00:00" }
        ]
    });

    assert.equal(summary.requirementCount, 1);
    assert.equal(summary.estimateCount, 1);
    assert.equal(summary.baseHours, 10);
    assert.equal(summary.safetyHours, 4);
    assert.equal(summary.totalHours, 14);
    assert.equal(summary.baseCost, 500);
    assert.equal(summary.totalPrice, (1000 * 1.4 * 1.35) / 0.9);
    assert.equal(summary.calendarDays, 2);
    assert.equal(summary.businessDays, 2);
});

test("buildGanttModel computes day span and assigns profile colors", () => {
    const model = gantt.buildGanttModel([
        {
            requirementCode: "RQ01",
            activityName: "Análise",
            profileName: "Analista",
            parallelGroup: 1,
            hours: 8,
            startDate: "2026-12-07",
            endDate: "2026-12-07"
        },
        {
            requirementCode: "RQ01",
            activityName: "Desenvolvimento",
            profileName: "Dev",
            parallelGroup: 1,
            hours: 16,
            startDate: "2026-12-08",
            endDate: "2026-12-09"
        }
    ]);

    assert.ok(model);
    assert.equal(model.dayCount, 3);
    assert.equal(model.items.length, 2);
    assert.notEqual(model.profileColors.Analista, model.profileColors.Dev);
});
