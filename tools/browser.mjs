// Shared by shots, perf and stress: a Vite server plus the installed Chrome, headed so WebGPU is real.
import { chromium } from 'playwright-core';
import { createServer, preview } from 'vite';

export async function open({ built = false, width = 1920, height = 1080, headless = false } = {}) {
  const server = built
    ? await preview({ preview: { port: 0 }, logLevel: 'error' })
    : await createServer({ server: { port: 0, forwardConsole: false, hmr: false }, logLevel: 'error' }).then((s) => s.listen());
  const base = server.resolvedUrls.local[0];
  const browser = await chromium.launch({
    channel: 'chrome', headless,
    args: [`--window-size=${width},${height + 90}`, '--enable-unsafe-webgpu', '--enable-webgpu-developer-features',
      '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--force-device-scale-factor=1'],
  });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const problems = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) problems.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  return {
    page, base, browser, problems,
    async close() { await browser.close(); await (server.close?.() ?? new Promise((r) => server.httpServer.close(r))); },
  };
}
