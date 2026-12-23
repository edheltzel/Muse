import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import puppeteer from "puppeteer";
import { reviewUrl, servePlan } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/server";

const source = `---
title: Launch review
kind: plan
slug: launch
---

<Ask id="questions" title="Launch owner">
owner | Who owns launch? | freeform | required
</Ask>

<Checklist id="checks" title="Readiness">
tested | Browser verified | required
</Checklist>

<Approve id="approval" title="Approve launch">Confirm readiness.</Approve>
`;

const executablePath = await puppeteer.executablePath();
test.skipIf(!process.env.CI && !existsSync(executablePath))("review survives reload and approval publishes both handoffs", async () => {
  const dir = await mkdtemp(join(tmpdir(), "muse-controls-"));
  try {
    await writeFile(join(dir, "plan.mdx"), source);
    const server = await servePlan(dir);
    try {
      const browser = await puppeteer.launch({ executablePath, args: process.env.CI ? ["--no-sandbox"] : [] });
      try {
        const page = await browser.newPage();
        page.setDefaultTimeout(5000);
        const errors: string[] = [];
        page.on("pageerror", error => errors.push(String(error)));
        await page.goto(reviewUrl(server));
        const owner = 'input[name="owner"]';
        const checked = '[data-checklist-id="tested"]';
        const ready = 'body[data-review-authority="ready"]';
        await page.waitForSelector(ready);
        const change = async (act: () => Promise<void>, path = "/api/state") => {
          const [response] = await Promise.all([
            page.waitForResponse(r => r.url().endsWith(path) && r.request().method() === "POST"), act(),
          ]);
          expect(response.ok()).toBe(true);
        };
        expect(await page.$$eval("[data-operation-key]", controls => controls.every(control => {
          const message = document.getElementById(control.getAttribute("aria-describedby") ?? "");
          return message?.closest("[data-persistence-key]")?.getAttribute("data-persistence-key") === control.getAttribute("data-operation-key");
        }))).toBe(true);
        await page.type(owner, "Morgan");
        await change(() => page.keyboard.press("Tab"));
        await change(() => page.click(checked));
        await page.reload();
        await page.waitForSelector(ready);
        expect(await page.$eval(owner, e => (e as HTMLInputElement).value)).toBe("Morgan");
        expect(await page.$eval(checked, e => (e as HTMLInputElement).checked)).toBe(true);
        await change(() => page.click("[data-approve-plan]"), "/api/approve");
        await page.waitForSelector('body[data-review-status="approved"]');
        const handoff = JSON.parse(await readFile(join(dir, "agent-handoff.json"), "utf8"));
        expect(handoff.answers.owner).toBe("Morgan");
        expect(await readFile(join(dir, "agent-handoff.md"), "utf8")).toContain("Morgan");
        expect(errors).toEqual([]);
      } finally {
        await browser.close();
      }
    } finally {
      await server.stop(true);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 20000);
