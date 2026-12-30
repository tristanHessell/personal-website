import { defineConfig, devices } from '@playwright/test'

const PORT = 4183
const baseURL = `http://localhost:${PORT}/personal-website/`

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { ...devices['Desktop Chrome'], baseURL },
  // Tests run against the production build, the same files Pages deploys.
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
})
