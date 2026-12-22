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
    "atos_ScheduleAutomation.js"
);
const source = fs.readFileSync(sourcePath, "utf8");
const browser = { DynamicsFitGap: {} };
vm.runInNewContext(source, { window: browser, Set, Array, Date, Math, Number, String, Object });
const scheduleApi = browser.DynamicsFitGap.Schedule;

function makeTask(overrides = {}) {
    return {
        estimateId: "est-1",
        requirementId: "req-1",
        requirementCode: "RQ01",
        requirementOrder: 1,
        activityName: "Análise",
        activityType: "Análise",
        activityOrder: 1,
        profileId: "prof-1",
        profileName: "Analista",
        capacity: 1,
        dailyHours: 8,
        hours: 8,
        ...overrides
    };
}

test("skips weekends when computing next working time", () => {
    const saturday = new Date(2026, 11, 5, 10, 0, 0, 0); // Saturday Dec 5, 2026
    const next = scheduleApi.nextWorkingTime(saturday, 8);
    assert.equal(next.getDay(), 1); // Monday Dec 7, 2026
    assert.equal(next.getHours(), 9);
});

test("addWorkingHours spans across days and weekends", () => {
    const fridayMorning = new Date(2026, 11, 4, 9, 0, 0, 0); // Friday Dec 4, 2026 09:00
    const finish = scheduleApi.addWorkingHours(fridayMorning, 12, 8);
    assert.equal(finish.getDay(), 1); // Monday Dec 7, 2026
    assert.equal(finish.getHours(), 13); // 8h Friday + 4h Monday (9+4=13)
});

test("calculateSchedule chains phases within a requirement sequentially", () => {
    const start = new Date(2026, 11, 7, 9, 0, 0, 0); // Monday
    const tasks = [
        makeTask({ estimateId: "e2", activityName: "Desenvolvimento", activityOrder: 2, hours: 8 }),
        makeTask({ estimateId: "e1", activityName: "Análise", activityOrder: 1, hours: 8 })
    ];

    const result = scheduleApi.calculateSchedule(start, tasks);
    assert.equal(result.length, 2);
    assert.equal(result[0].task.activityName, "Análise");
    assert.equal(result[1].task.activityName, "Desenvolvimento");
    assert.ok(result[1].startAt.getTime() >= result[0].finishAt.getTime());
});

test("calculateSchedule uses parallel capacity slots for independent requirements", () => {
    const start = new Date(2026, 11, 7, 9, 0, 0, 0); // Monday
    const tasks = [
        makeTask({ estimateId: "e1", requirementId: "r1", requirementCode: "RQ01", requirementOrder: 1, capacity: 2, hours: 8 }),
        makeTask({ estimateId: "e2", requirementId: "r2", requirementCode: "RQ02", requirementOrder: 2, capacity: 2, hours: 8 })
    ];

    const result = scheduleApi.calculateSchedule(start, tasks);
    assert.equal(result.length, 2);
    assert.equal(result[0].startAt.getTime(), result[1].startAt.getTime());
    assert.notEqual(result[0].parallelGroup, result[1].parallelGroup);
});

test("Gerenciamento do projeto runs independently without blocking other phases", () => {
    const start = new Date(2026, 11, 7, 9, 0, 0, 0);
    const tasks = [
        makeTask({ estimateId: "e1", activityName: "Gerenciamento do projeto", profileId: "gp", capacity: 1, hours: 16 }),
        makeTask({ estimateId: "e2", activityName: "Análise", profileId: "ana", capacity: 1, hours: 8 })
    ];

    const result = scheduleApi.calculateSchedule(start, tasks);
    assert.equal(result[0].startAt.getTime(), start.getTime());
    assert.equal(result[1].startAt.getTime(), start.getTime());
});

test("calculateSchedule skips configured holidays and generates national holidays", () => {
    const holidays2026 = scheduleApi.createNationalHolidays(2026);
    assert.ok(holidays2026.some((h) => h.date === "2026-12-25"));

    const fridayMorning = new Date(2026, 11, 4, 9, 0, 0, 0); // Friday Dec 4, 2026
    const tasks = [makeTask({ hours: 16 })]; // 8h Friday + 8h next business day
    const result = scheduleApi.calculateSchedule(fridayMorning, tasks, ["2026-12-07"]); // Monday is a holiday
    assert.equal(result[0].finishAt.getFullYear(), 2026);
    assert.equal(result[0].finishAt.getMonth(), 11);
    assert.equal(result[0].finishAt.getDate(), 8); // Finishes Tuesday Dec 8
});

test("getXrm falls back to Dataverse OData v9.2 REST API when Xrm is unavailable on SiteMap pages", async () => {
    const calls = [];
    const mockWindow = {
        DynamicsFitGap: {},
        location: { origin: "https://labce.crm2.dynamics.com", pathname: "/WebResources/atos_GanttSchedule.html", search: "" },
        fetch: async (url, init) => {
            calls.push({ url, method: init.method, headers: init.headers });
            if (init.method === "GET") {
                return {
                    ok: true,
                    status: 200,
                    text: async () => JSON.stringify({ value: [{ atos_projetoid: "11111111-1111-1111-1111-111111111111", atos_nomedoprojeto: "Projeto Teste" }] })
                };
            }
            if (init.method === "POST") {
                return {
                    ok: true,
                    status: 204,
                    headers: { get: (k) => k.toLowerCase() === "odata-entityid" ? "https://labce.crm2.dynamics.com/api/data/v9.2/atos_feriados(22222222-2222-2222-2222-222222222222)" : "" }
                };
            }
            return { ok: true, status: 204 };
        }
    };
    vm.runInNewContext(source, { window: mockWindow, URLSearchParams, Set, Array, Date, Math, Number, String, Object, JSON, encodeURIComponent });

    const xrm = mockWindow.DynamicsFitGap.getXrm();
    const list = await xrm.WebApi.retrieveMultipleRecords("atos_projeto", "?$select=atos_projetoid");
    assert.equal(list.entities.length, 1);
    assert.equal(calls[0].url, "https://labce.crm2.dynamics.com/api/data/v9.2/atos_projetos?$select=atos_projetoid");

    const created = await xrm.WebApi.createRecord("atos_feriado", { atos_nome: "Natal" });
    assert.equal(created.id, "22222222-2222-2222-2222-222222222222");

    const meta = await xrm.Utility.getEntityMetadata("atos_perfilprofissional");
    assert.equal(meta.EntitySetName, "atos_perfilprofissionals");
});
