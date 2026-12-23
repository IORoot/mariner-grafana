import { test, expect } from '@grafana/plugin-e2e';

test('draws the diagram in the provisioned dashboard', async ({
  gotoDashboardPage,
  readProvisionedDashboard,
  page,
}) => {
  const { uid } = await readProvisionedDashboard({ fileName: 'dashboard.json' });
  await gotoDashboardPage({ uid });

  const panel = page.getByTestId('mariner-panel');
  await expect(panel.locator('canvas').first()).toBeVisible();
  await expect(panel).toContainText('Gateway');
  await expect(panel).toContainText('Database');
});
