import { preview } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4219 } });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 860 },
  });
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await page.goto(server.resolvedUrls.local[0]);
  const btn = (name, parent = page) =>
    parent.getByRole("button", { name, exact: true });
  const click = async (name, parent) => btn(name, parent).click();
  const modal = page.getByRole("dialog");
  const nav = page.locator("nav");
  const count = async (n) =>
    assert.equal(await page.locator(".runner,.winner").count(), n);
  const pick = async (slot, hero) => {
    await click(slot);
    await click(hero, modal);
  };
  const width = async (w) => {
    await page.setViewportSize({ width: w, height: 850 });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      w,
    );
  };
  await page.locator(".winner").waitFor();
  await count(5);
  await click("Matriz de enfrentamientos");
  await modal.getByText(/Añade rivales/).waitFor();
  await page.keyboard.press("Escape");
  await click("6v6");
  await pick("Equipo aliado · Tank 1", "D.Mon");
  await count(4);
  await pick("Equipo enemigo · Tank 2", "Zarya");
  await pick("Equipo enemigo · DPS 1", "Symmetra");
  await pick("Seleccionar héroe actual", "D.Va");
  await page.getByLabel("Carga de definitiva").press("End");
  assert.match(await page.locator(".decision").innerText(), /100%/);
  await click("Matriz de enfrentamientos");
  await modal.getByRole("button", { name: /D.Va contra Zarya/ }).click();
  assert.match(
    await modal.locator(".duel-detail").innerText(),
    /haz de partículas/,
  );
  assert.equal(await modal.locator("td button").count(), 8);
  await page.keyboard.press("Escape");
  const launched = page.waitForEvent("popup");
  await click("Segunda pantalla");
  const monitor = await launched;
  monitor.on("pageerror", (e) => errors.push(e.message));
  await monitor.setViewportSize({ width: 1280, height: 720 });
  await monitor.locator(".board-top").waitFor();
  await monitor.waitForFunction(
    () => getComputedStyle(document.querySelector(".board-body")).display === "grid",
  );
  await monitor.evaluate(() => document.fonts.ready);
  assert.equal(await monitor.locator("td button").count(), 8);
  assert.equal(
    await monitor.evaluate(() => document.documentElement.scrollHeight),
    720,
  );
  await monitor.getByRole("button", { name: /D.Va contra Symmetra/ }).click();
  assert.match(
    await monitor.locator(".duel-detail").innerText(),
    /Proyector de fotones/,
  );
  await click("Héroes baneados");
  await click("Ramattra", modal);
  await click("Listo", modal);
  await count(3);
  assert.equal(await monitor.locator("td button").count(), 6);
  await click("Comparar");
  await page.getByLabel("Héroe 2").selectOption("2");
  await page.keyboard.press("Escape");
  await page.locator(".runner button").first().click();
  assert.equal(
    await page.locator(".guide-hero h3").textContent(),
    await page.locator(".runner.selected h3").textContent(),
  );
  await click("Quitar a Zarya del equipo enemigo");
  assert.equal(await modal.count(), 0);
  assert.equal(await page.locator(".enemy .slots img").count(), 1);
  await click("Quitar a D.Mon del equipo aliado");
  await count(4);
  await pick("Equipo aliado · Tank 1", "D.Mon");
  await click("Reiniciar equipo enemigo");
  assert.equal(await page.locator(".enemy .slots img").count(), 0);
  assert.equal(await page.locator(".ally .slots img").count(), 1);
  await pick("Equipo enemigo · Tank 1", "Zarya");
  await click("Reiniciar equipo aliado");
  assert.equal(await page.locator(".ally .slots img").count(), 0);
  assert.equal(await page.locator(".enemy .slots img").count(), 1);
  await pick("Equipo aliado · Tank 1", "D.Mon");
  await click("Reiniciar equipos");
  await monitor.getByText(/Añade rivales/).waitFor();
  assert.equal(
    await page.getByLabel("Carga de definitiva").inputValue(),
    "100",
  );
  await monitor.close();
  assert.equal(await page.locator(".slots img").count(), 0);
  assert.equal(await page.locator(".locked").count(), 1);
  await count(4);
  await click("Reiniciar composición");
  assert.equal(await page.locator(".decision").count(), 0);
  await count(5);
  await click("5v5");
  await page.locator(".match .map").click();
  await page.getByLabel("Buscar mapa").fill("Gibraltar");
  await page.locator(".map-grid button").click();
  await page.locator(".match .map").click();
  await click("Mapa desconocido");
  assert.match(await page.locator(".footnote").textContent(), /Sin datos/);
  await click("DPS");
  await count(0);
  await click("Mis favoritos", nav);
  for (const id of ["Echo", "Genji", "Ashe", "Pharah", "Tracer"])
    await click(id);
  const slider = page.getByLabel("Dominio de Ashe");
  const order = await page.locator(".favorite strong").allTextContents();
  await slider.scrollIntoViewIfNeeded();
  const box = await slider.boundingBox();
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.85, y, { steps: 12 });
  assert.ok(Number(await slider.inputValue()) >= 80);
  await page.mouse.move(box.x + box.width * 0.25, y, { steps: 12 });
  await page.mouse.up();
  assert.ok(Number(await slider.inputValue()) <= 30);
  assert.deepEqual(await page.locator(".favorite strong").allTextContents(), order);
  await page
    .locator(".favorite-grip")
    .first()
    .dragTo(page.locator(".favorite").nth(2));
  assert.equal(
    await page.locator(".favorite strong").first().textContent(),
    "Genji",
  );
  await click("Principal Ashe");
  await page.getByLabel("Dominio de Ashe").press("End");
  await page.reload();
  await page.locator(".winner").waitFor();
  await count(5);
  await click("Configuración", nav);
  await page
    .getByRole("switch", { name: "Priorizar mis héroes más dominados" })
    .click();
  await page.getByLabel("Counters", { exact: true }).press("Home");
  await click("Restaurar pesos predeterminados");
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("ow-picker-v1")),
  );
  assert.equal(saved.mastery.ashe, 100);
  assert.equal(saved.main.damage, "ashe");
  assert.equal(saved.priority, true);
  await click("Hero Picker", nav);
  const influence = page.getByLabel("Influencia del dominio");
  const priority = page.getByRole("switch", {name:"Priorizar mis héroes más dominados"});
  await priority.click();
  assert.ok(await influence.isDisabled());
  await priority.click();
  const score = await page.locator(".top-score .rating").innerText();
  await influence.press("End");
  assert.equal(await influence.inputValue(), "40");
  assert.notEqual(await page.locator(".top-score .rating").innerText(), score);
  await page.reload();
  assert.equal(await influence.inputValue(), "40");
  await click("Configuración", nav);
  assert.equal(await influence.inputValue(), "40");
  await page.locator("input[type=file]").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await page.getByText(/Archivo inválido/).waitFor();
  await width(390);
  await click("Counters y sinergias", nav);
  await page.locator(".guide-hero").click();
  await page.getByLabel("Buscar héroe").fill("dva");
  await click("D.Va", modal);
  await click("Support");
  await width(320);
  await click("Mis favoritos", nav);
  await width(375);
  await click("Ana");
  await click("Hero Picker", nav);
  await count(1);
  await page.getByRole("switch", { name: "Modo compacto" }).click();
  await width(390);
  await click("Tank");
  await count(5);
  for (const w of [320, 390, 768, 820, 1024, 1280, 1440]) await width(w);
  assert.deepEqual(errors, []);
  console.log("Flujos de navegador verificados");
} finally {
  await browser.close();
  server.httpServer.close();
}
