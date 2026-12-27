import { expect, test, type Page } from '@playwright/test';
import { openBlankDocument } from './support/openBlankDocument';

const primaryModifier = process.platform === 'darwin' ? 'Meta' : 'Control';

async function openNewDocument(page: Page): Promise<void> {
  await page.goto('/');
  await openBlankDocument(page);
}

async function replaceEditorSource(page: Page, source: string): Promise<void> {
  const editor = page.locator('.cm-content').first();
  await editor.click();
  await page.keyboard.press(`${primaryModifier}+A`);
  await page.keyboard.insertText(source);
}

test('inserts a table from the size picker and shows the floating toolbar', async ({
  page,
}) => {
  await openNewDocument(page);
  await page.keyboard.press(`${primaryModifier}+t`);

  const dialog = page.getByRole('dialog', { name: /插入表格|Insert table/ });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();

  await expect(page.locator('.tbl-table-widget')).toBeVisible();
  await page.locator('.tbl-data-cell').first().click();
  await expect(page.locator('.lm-table-floating-bar')).toBeVisible();

  await page.locator('[data-table-action="insert-row-below"]').click();
  await expect(page.locator('.tbl-table-body .tbl-table-row')).toHaveCount(3);
});

test('inserts a row below from a table cell with Mod-Enter', async ({ page }) => {
  await openNewDocument(page);
  await replaceEditorSource(
    page,
    ['before', '', '| A | B |', '| --- | --- |', '| 1 | 2 |', '', 'after'].join(
      '\n',
    ),
  );
  await expect(page.locator('.tbl-table-widget')).toBeVisible();
  await page.locator('.tbl-data-cell').filter({ hasText: '1' }).click();
  await expect(page.locator('.tbl-cell-editor .cm-editor')).toBeVisible();
  await page.keyboard.press(`${primaryModifier}+Enter`);

  await expect(page.locator('.tbl-table-body .tbl-table-row')).toHaveCount(2);
});

test('inserts a row from the table context menu', async ({ page }) => {
  await openNewDocument(page);
  await replaceEditorSource(
    page,
    ['before', '', '| A | B |', '| --- | --- |', '| 1 | 2 |', '', 'after'].join(
      '\n',
    ),
  );
  await page.locator('.tbl-data-cell').filter({ hasText: '1' }).click({
    button: 'right',
  });
  await page.getByRole('menuitem', { name: /^(?:Row|行)$/ }).hover();
  await page
    .getByRole('menuitem', { name: /Insert row below|在下方插入行/ })
    .click();

  await expect(page.locator('.tbl-table-body .tbl-table-row')).toHaveCount(2);
});
