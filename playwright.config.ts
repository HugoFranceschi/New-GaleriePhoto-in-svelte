import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const RUN_DIR = `.e2e/run-${Date.now()}`;

export default defineConfig({
	testDir: 'e2e',
	timeout: 60_000,
	fullyParallel: false,
	workers: 1,
	reporter: [['list']],
	use: {
		baseURL: `http://127.0.0.1:${PORT}`,
		trace: 'off'
	},
	webServer: {
		command: `npm run dev -- --port ${PORT} --host 127.0.0.1`,
		url: `http://127.0.0.1:${PORT}/login`,
		timeout: 180_000,
		reuseExistingServer: false,
		env: {
			DATABASE_PATH: `${RUN_DIR}/app.db`,
			UPLOAD_DIR: `${RUN_DIR}/uploads`
		}
	},
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }]
});
