import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const html = readFileSync(process.argv[2] || "mcp_ha_blood/panel.html", "utf8");
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [width, height, network, colorScheme] of [
    [320, 568, "0", "light"],
    [375, 720, "9587", "dark"],
    [390, 844, "9587", "light"],
    [430, 850, "unknown", "light"],
    [1280, 800, "9587", "dark"],
    [667, 320, "9587", "dark"],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 768,
      hasTouch: true,
      colorScheme,
    });
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    let issued = 0;
    const token = "synthetic".repeat(8);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText(value) {
            window.copied = value;
            if (!window.delayCopy) return Promise.reject(new Error("denied"));
            return new Promise((resolve) => {
              window.finishCopy = resolve;
            });
          },
        },
      });
    });
    await page.route("**/*", (route) => {
      const req = route.request();
      if (req.isNavigationRequest())
        return route.fulfill({
          contentType: "text/html",
          body: html.replace("__BLOOD_NETWORK__", network),
        });
      if (req.method() === "POST") {
        issued++;
        return route.fulfill({ json: { token } });
      }
      return route.fulfill({ json: [] });
    });
    const fits = async () =>
      assert.equal(
        await page.evaluate(() =>
          [
            document.documentElement,
            ...document.querySelectorAll("dialog[open]"),
          ].every((el) => el.scrollWidth <= el.clientWidth),
        ),
        true,
        "horizontal overflow at " + width,
      );
    // Reopen the embedded panel with agent reads stalled, as on a slow phone.
    const agents = "https://panel.invalid/demo/agents";
    for (let attempt = 0; attempt < 3; attempt++) {
      let resume;
      const gate = new Promise((resolve) => {
        resume = resolve;
      });
      await page.route(agents, async (route) => {
        await gate;
        await route.fulfill({ json: [] });
      });
      const requested = page.waitForRequest(agents);
      await page.setContent(
        '<iframe style="width:100%;height:480px;border:0" src="https://panel.invalid/demo/"></iframe>',
      );
      await requested;
      const frame = page.frameLocator("iframe");
      try {
        await frame
          .getByRole("heading", { name: "Agents", exact: true })
          .waitFor();
        assert.equal(
          await frame.locator("#list").textContent(),
          "Loading agents…",
        );
        assert.ok(await frame.locator("#add").isDisabled());
      } finally {
        resume();
      }
      await frame.getByText("No agents yet.", { exact: true }).waitFor();
      await page.unroute(agents);
      await page.setContent("");
    }
    await page.goto("https://panel.invalid/demo/");
    await page.waitForSelector("#add:enabled");
    if (width === 390) {
      await page.tap("#refresh");
      await page.waitForSelector("#feedback:text('Agents refreshed.')");
      const svg = page.locator("#refresh svg");
      assert.equal(
        await svg.evaluate((el) => getComputedStyle(el).animationName),
        "spin",
      );
      await page.waitForSelector("#refresh:not(.spinning)");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.tap("#refresh");
      assert.equal(
        await svg.evaluate((el) => getComputedStyle(el).animationName),
        "none",
      );
      await page.emulateMedia({ reducedMotion: "no-preference" });
    }
    await fits();
    if (network === "9587") {
      const lan = width === 375;
      assert.ok(await page.isVisible("#routeAddress"));
      const current = lan ? "#lanMode" : "#tailMode",
        other = lan ? "#tailMode" : "#lanMode";
      assert.equal(
        await page.getAttribute("#tailMode", "aria-pressed"),
        "true",
      );
      if (lan) await page.tap(current);
      const ip = lan ? "192.168.1.20" : "100.88.0.2";
      assert.equal(await page.getAttribute(current, "aria-pressed"), "true");
      await page.fill("#routeAddress", ip);
      await fits();
      await page.tap("#copyHealth");
      await page.waitForSelector('#urlStatus:text("selected test link")');
      assert.equal(
        await page.evaluate(() => window.copied),
        "http://" + ip + ":9587/health",
      );
      await fits();
      await page.tap("#copyUrl");
      await page.waitForSelector('#urlStatus:text("selected URL")');
      assert.equal(
        await page.evaluate(() => window.copied),
        "http://" + ip + ":9587/mcp",
      );
      await page.tap("#codexSetup");
      await page.tap("#copyCodex");
      await page.waitForSelector('#urlStatus:text("selected TOML")');
      const snippet = await page.inputValue("#codexConfig");
      assert.equal(await page.evaluate(() => window.copied), snippet);
      assert.ok(snippet.includes('url = "http://' + ip + ':9587/mcp"'));
      assert.ok(!snippet.includes(token));
      await fits();
      assert.equal(await page.isVisible("#proxyHelp"), false);
      await page.tap(other);
      assert.equal(await page.isVisible("#proxyHelp"), false);
      assert.equal(await page.inputValue("#serverUrl"), "");
      await page.fill("#routeAddress", lan ? "100.88.0.2" : "192.168.1.20");
      assert.ok(await page.isVisible("#copyUrl"));
      assert.ok(
        (await page.inputValue("#codexConfig")).includes(
          lan ? "100.88.0.2" : "192.168.1.20",
        ),
      );
      await fits();
      await page.tap(current);
      assert.equal(await page.inputValue("#routeAddress"), ip);
      await page.tap("#httpsMode");
      await page.fill("#routeAddress", "https://mcp.example.org/mcp");
      assert.equal(
        await page.inputValue("#serverUrl"),
        "https://mcp.example.org/mcp",
      );
      assert.equal(await page.isVisible("#proxyHelp"), true);
      await page.tap("#proxyHelp summary");
      await fits();
      await page.tap(current);
      assert.equal(await page.isVisible("#proxyHelp"), false);
      await page.fill("#routeAddress", "");
      await page.tap("#network");
      assert.equal(issued, 0);
    }
    await page.tap("#add");
    assert.equal(
      await page.evaluate(() => document.activeElement.id),
      "heading",
    );
    assert.match(
      await page
        .locator("#manage")
        .evaluate((el) => getComputedStyle(el, "::backdrop").backgroundColor),
      /^rgba\(.+, 0\.88\)$/,
    );
    if (network === "9587") {
      assert.equal(await page.textContent("#save"), "Create with token only");
      await fits();
      await page.fill("#createHost", "192.168.1.20");
      assert.ok(await page.isHidden("#createPort"));
      assert.match(await page.textContent("#managedPort"), /9587/);
      assert.equal(await page.textContent("#save"), "Create agent");
      assert.equal(issued, 0);
      await fits();
    }
    await page.tap("#transferTitle");
    assert.ok(await page.isHidden("#allProfiles"));
    assert.ok(await page.isHidden("#chooseProfile"));
    const phone = {
      format: "ha-blood-agent-v1",
      name: "Phone",
      preset: "read",
      exclude: ["lock.*"],
      confirm_controls: true,
      approval: "home",
      timeout: 120,
    };
    await page.fill(
      "#profile",
      JSON.stringify([
        { ...phone, name: "A".repeat(48), preset: "administrator" },
        phone,
      ]),
    );
    await fits();
    await page.tap("#transferAction");
    assert.equal(await page.inputValue("#profileChoice"), "");
    assert.equal(await page.inputValue("#preset"), "read");
    assert.ok(await page.isVisible("#chooseProfile"));
    await fits();
    await page.selectOption("#profileChoice", "Phone");
    await page.tap("#transferAction");
    assert.equal(await page.inputValue("#name"), "Phone");
    assert.equal(await page.inputValue("#exclude"), "lock.*");
    assert.ok(await page.isVisible("#importNotice"));
    assert.equal(issued, 0);
    await fits();
    await page.fill("#exclude", "");

    await page.selectOption("#preset", "administrator");
    await fits();
    assert.ok(
      await page.locator("#approval").evaluate((el) => {
        const ctx = document.createElement("canvas").getContext("2d");
        ctx.font = getComputedStyle(el).font;
        return (
          ctx.measureText(el.selectedOptions[0].text).width + 44 <=
          el.clientWidth
        );
      }),
    );
    assert.equal(issued, 0);
    // Simulate the keyboard reducing available height while editing.
    const checkScroll = async (dialog, targets) => {
      await page.setViewportSize({ width, height: 288 });
      const modal = page.locator(dialog);
      assert.ok(
        await modal.evaluate((el) => el.scrollHeight > el.clientHeight),
      );
      for (const selector of targets) {
        const control = page.locator(selector);
        await control.scrollIntoViewIfNeeded();
        assert.ok(
          await control.evaluate((el) => {
            const { left, top, width, height } = el.getBoundingClientRect();
            return el.contains(
              document.elementFromPoint(left + width / 2, top + height / 2),
            );
          }),
          selector + " covered at " + width,
        );
      }
      await fits();
      await page.setViewportSize({ width, height });
    };
    await checkScroll("#manage", [
      "#name",
      "#approval",
      "#exclude",
      "#cancel",
      "#save",
    ]);
    await page.tap("#save");
    await page.waitForSelector("#secret[open]");
    assert.equal(issued, 1);
    await checkScroll("#secret", ["#tokenMode", "#config", "#copy", "#done"]);
    await fits();
    const tokenOnly = network === "0";
    if (network === "9587") {
      assert.equal(
        await page.inputValue("#agentUrl"),
        "http://192.168.1.20:9587/mcp",
      );
    }
    assert.equal(await page.isDisabled("#copy"), false);
    assert.equal(await page.isDisabled("#jsonMode"), tokenOnly);
    await page.tap("#tokenMode");
    await fits();
    assert.equal(await page.inputValue("#config"), token);
    await page.tap("#copy");
    await page.waitForSelector(
      '#copyHint:text("Automatic copy is unavailable")',
    );
    assert.equal(await page.evaluate(() => window.copied), token);
    assert.deepEqual(
      await page
        .locator("#config")
        .evaluate((el) => [el.selectionStart, el.selectionEnd]),
      [0, token.length],
    );
    if (!tokenOnly) {
      let host = "192.168.1.20";
      await page.evaluate(() => {
        window.delayCopy = true;
      });
      await page.tap("#copy");
      await page.tap("#jsonMode");
      await page.evaluate(() => window.finishCopy());
      assert.equal(await page.textContent("#copy"), "Copy configuration");
      if (network === "unknown")
        assert.equal(await page.inputValue("#config"), "");
      await page.fill("#address", "192.168.1.20");
      if (network === "9587") {
        assert.ok(await page.isHidden("#port"));
        const message = () => page.textContent("#setupWarning");
        assert.ok(!(await page.isDisabled("#copy")));
        await page.fill("#address", "100.88.0.2");
        await fits();
        assert.ok(!(await page.isDisabled("#copy")));
        host = "100.88.0.2";
        await page.tap("#tokenMode");
        assert.equal(await message(), "");
        await page.tap("#jsonMode");
        await page.fill("#address", host);
      } else await page.fill("#port", "9587");
      await fits();
      const server = JSON.parse(await page.inputValue("#config")).mcpServers
        .Phone;
      assert.equal(server.url, "http://" + host + ":9587/mcp");
      assert.equal(server.headers.Authorization, "Bearer " + token);
      await page.tap("#copy");
      await page.evaluate(() => window.finishCopy());
      assert.equal(await page.textContent("#copy"), "Copied");
      await page.tap("#tokenMode");
    }
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    assert.ok(await page.isHidden("#secret"));
    assert.equal(await page.inputValue("#config"), "");
    assert.ok(await page.isVisible("#recovery"));
    await page.route(agents, (route) =>
      route.fulfill({
        json: [
          {
            id: "a".repeat(32),
            revision: 1,
            grant: {
              name: "Phone",
              preset: "administrator",
              exclude: [],
              approval: "auto",
              timeout: 300,
            },
            activity: [],
          },
        ],
      }),
    );
    await page.reload();
    await page.tap("#list button", { timeout: 4000 });
    await fits();
    assert.equal(
      await page.textContent("#reviewSummary"),
      "Assistant first · 5 minutes",
    );
    assert.ok(await page.isHidden("#revoke"));
    await page.tap("#reviews summary");
    await page.selectOption("#timeout", "60");
    assert.match(await page.textContent("#reviewSummary"), /1 minute/);
    await page.tap("#tokenActions summary");
    await checkScroll("#manage", ["#approval", "#rotate", "#revoke", "#save"]);
    await page.tap("#cancel");
    assert.equal(issued, 1);
    assert.deepEqual(errors, []);
    await page.close();
    console.log("PASS mobile onboarding at " + width + "px");
  }
} finally {
  await browser.close();
}
