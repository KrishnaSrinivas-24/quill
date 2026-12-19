// End-to-end smoke test: drives Quill's main workflows in a real browser and prints PASS/FAIL per check.
// Needs the API and the client running (see README). Usage: npm run smoke [-- <screenshot dir>]
// Uses your installed Google Chrome, or the browser at CHROME_PATH.
const { chromium } = require('playwright-core');
const path = require('path');

const BASE = process.env.BASE_URL || 'http://localhost:5173';
const SHOTS = process.argv[2] || path.join(__dirname, '..', 'docs', 'screenshots');
const results = [];
const check = (name, ok, extra = '') => {
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`);
};

(async () => {
  const browser = await chromium.launch(
    process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
  );
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const consoleErrors = [];
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
  page.on('pageerror', (e) => consoleErrors.push(String(e)));
  const shot = (n) => page.screenshot({ path: path.join(SHOTS, n) });

  try {
    // 1. Redirect to login, then register
    await page.goto(BASE);
    await page.waitForURL('**/login');
    check('unauthenticated visit redirects to /login', true);
    await page.waitForTimeout(1000);
    await shot('01-login.png');
    await page.click('text=Create an account');
    await page.fill('input[name=name]', 'Krishna');
    await page.fill('input[name=email]', `e2e-${Date.now()}@quill.dev`);
    await page.fill('input[name=password]', 'short');
    await page.click('button:has-text("Create account")');
    await page.waitForSelector('.field-error');
    check('short password shows a field error from the API', (await page.textContent('.field-error')).includes('8'));
    await page.fill('input[name=password]', 'long-enough-pass');
    await page.click('button:has-text("Create account")');
    await page.waitForSelector('text=Nothing open');
    check('register lands in the empty workspace', true);

    // 2. Create a page and write content
    await page.click('button:has-text("+ New page")');
    await page.waitForURL('**/p/*');
    await page.fill('.page-title', 'Q1 Platform Roadmap');
    await page.keyboard.press('Enter');
    await page.keyboard.type('/');
    await page.waitForSelector('.slash-menu');
    check('typing / opens the block menu', true);
    await page.keyboard.type('head');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Goals');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Cut deploy time from 20 minutes to 5.');
    await page.keyboard.press('Enter');
    await page.keyboard.type('/to');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Migrate CI runners');
    await page.keyboard.press('Enter');
    check('Enter on a to-do continues the list', (await page.$$('.block-todo')).length === 2);
    await page.keyboard.type('Add rollback runbook');
    await page.click('.block-todo >> nth=0 >> input[type=checkbox]');
    await page.waitForSelector('.save-state.saved', { timeout: 5000 });
    check('autosave reaches "Saved"', true);
    check('sidebar shows the new title', (await page.textContent('.tree')).includes('Q1 Platform Roadmap'));

    // Reload proves persistence
    await page.reload();
    await page.waitForSelector('.block-todo');
    const texts = await page.$$eval('.editor textarea', (els) => els.map((e) => e.value));
    check('content persists after reload', texts.join('|') === 'Goals|Cut deploy time from 20 minutes to 5.|Migrate CI runners|Add rollback runbook', texts.join('|'));
    check('to-do checked state persists', await page.isChecked('.block-todo >> nth=0 >> input[type=checkbox]'));

    // 3. Backspace at start of a block merges it with the previous one
    const third = page.locator('.editor textarea').nth(1);
    await third.click();
    await page.keyboard.press('Home');
    await page.keyboard.press('Control+Home');
    await page.keyboard.press('Backspace');
    const afterMerge = await page.$$eval('.editor textarea', (els) => els.map((e) => e.value));
    check('Backspace at start merges into the previous block', afterMerge[0] === 'GoalsCut deploy time from 20 minutes to 5.', afterMerge[0]);
    // The caret sits at the join, so Enter splits the block back into the original two.
    await page.keyboard.press('Enter');
    const afterSplit = await page.$$eval('.editor textarea', (els) => els.map((e) => e.value));
    check('Enter at the caret splits the block again', afterSplit[0] === 'Goals' && afterSplit[1].startsWith('Cut deploy'), afterSplit.slice(0, 2).join('|'));

    // 4. Sub-page via the sidebar
    await page.hover('.tree-row');
    await page.click('.tree-row >> [aria-label^="Add a page inside"]');
    await page.waitForSelector('.crumbs a');
    await page.fill('.page-title', 'CI Migration Spec');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Runners move to autoscaling Kubernetes pods.');
    await page.waitForSelector('.save-state.saved', { timeout: 5000 });
    check('sub-page shows breadcrumb to parent', (await page.textContent('.crumbs')).includes('Q1 Platform Roadmap'));
    check('sidebar nests the sub-page', (await page.$$('.tree ul[role=group] .tree-row')).length === 1);
    await shot('03-subpage.png');

    // 4b. Switching pages before the debounce fires must still save the text to the page being edited.
    await page.locator('.editor textarea').last().click();
    await page.keyboard.press('End');
    await page.keyboard.type(' Owner: platform team.');
    await page.click('.crumbs a'); // navigate away immediately, well inside the 600 ms debounce
    await page.waitForFunction(() => document.querySelector('.page-title')?.value === 'Q1 Platform Roadmap');
    await page.click('.tree ul[role=group] .tree-link');
    await page.waitForFunction(() => document.querySelector('.page-title')?.value === 'CI Migration Spec');
    const flushed = await page.$$eval('.editor textarea', (els) => els.map((e) => e.value).join(' '));
    check('a pending edit is saved when switching pages mid-typing', flushed.includes('Owner: platform team.'), flushed);
    await page.locator('.editor textarea').last().click();
    await page.keyboard.press('End');

    // 4c. A save that fails (network down) is retried automatically, without another keystroke.
    let blocked = 0;
    await page.route('**/api/pages/*', (route) => {
      if (route.request().method() === 'PATCH' && blocked === 0) {
        blocked += 1;
        return route.abort('internetdisconnected');
      }
      return route.continue();
    });
    await page.keyboard.type(' Retry me.');
    await page.waitForSelector('.save-state.error', { timeout: 5000 });
    await page.waitForSelector('.save-state.saved', { timeout: 8000 });
    await page.unroute('**/api/pages/*');
    await page.reload();
    await page.waitForSelector('.editor textarea');
    const afterRetry = await page.$$eval('.editor textarea', (els) => els.map((e) => e.value).join(' '));
    check('a failed save is retried automatically and persists', afterRetry.includes('Retry me.'), afterRetry);
    await page.locator('.editor textarea').last().click();
    await page.keyboard.press('End');

    // 5. Slash menu screenshot on a fresh line
    await page.keyboard.press('Enter');
    await page.keyboard.type('/');
    await page.waitForSelector('.slash-menu');
    await shot('04-slash-menu.png');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Backspace');

    // 6. Search
    await page.fill('input[aria-label="Search pages"]', 'kubernetes');
    await page.waitForSelector('.search-hit');
    check('search finds block text', (await page.textContent('.search-results')).includes('CI Migration Spec'));
    await shot('05-search.png');
    await page.keyboard.press('Escape');
    await page.fill('input[aria-label="Search pages"]', '');

    // 7. Move menu does not offer the page itself or its descendants
    const parentLink = page.locator('.crumbs a').first();
    await parentLink.click();
    await page.waitForFunction(() => document.querySelector('.page-title')?.value === 'Q1 Platform Roadmap');
    const options = await page.$$eval('select[aria-label="Move page to"] option', (o) => o.map((x) => x.textContent.trim()));
    await page.mouse.move(0, 0);
    await shot('02-editor.png');
    check('move menu excludes self and descendants', !options.some((o) => o.includes('CI Migration Spec') || o.includes('Q1 Platform Roadmap')), options.join(', '));

    // 8. Trash the parent: child disappears too; restore brings both back
    await page.hover('.tree-row >> nth=0');
    await page.click('.tree-row >> nth=0 >> [aria-label^="Move"]');
    await page.waitForURL(`${BASE}/`);
    check('trashing the open page returns to the workspace', true);
    check('trashed tree is empty', (await page.$$('.tree-row')).length === 0);
    await page.click('text=🗑 Trash');
    await page.waitForSelector('.trash-row');
    check('trash lists only the deleted parent', (await page.$$('.trash-row')).length === 1);
    await shot('06-trash.png');
    await page.click('button:has-text("Restore")');
    await page.waitForURL('**/p/*');
    await page.waitForSelector('.tree-row');
    const expandedAttr = await page.getAttribute('.tree li[role=treeitem] >> nth=0', 'aria-expanded');
    check('restored parent remembers it was expanded', expandedAttr === 'true', `aria-expanded=${expandedAttr}`);
    if (expandedAttr !== 'true') await page.click('.tree-row >> nth=0 >> .chevron');
    check('restore brings the sub-page back', (await page.textContent('.tree')).includes('CI Migration Spec'));

    // 9. Unknown page id
    await page.goto(`${BASE}/p/000000000000000000000000`);
    await page.waitForSelector('text=Page not found');
    check('unknown page shows a not-found state', true);

    // 10. Narrow screen
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(BASE);
    await page.waitForSelector('.tree-row');
    await shot('07-mobile.png');
    check('mobile layout renders', true);

    // 11. Sign out
    await page.click('button:has-text("Sign out")');
    await page.waitForURL('**/login');
    check('sign out returns to login', true);
  } catch (err) {
    check('script finished', false, err.message.split('\n')[0]);
    await shot('zz-failure.png').catch(() => {});
  }

  const unexpected = consoleErrors.filter((e) => !/status of (422|404)|ERR_INTERNET_DISCONNECTED/.test(e)); // 422, 404 and the offline save are triggered on purpose above
  check('no unexpected console errors', unexpected.length === 0, unexpected.slice(0, 3).join(' | '));
  console.log(results.join('\n'));
  await browser.close();
  process.exitCode = results.some((r) => r.startsWith('FAIL')) ? 1 : 0;
})();
