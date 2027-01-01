import { resolve } from 'node:path';
import dotenv from 'dotenv';
import { configureTestDatabase } from './test-database-url.js';

delete process.env['DOTENV_PATH'];
delete process.env['DOTENV_OVERRIDE'];
process.env['DOTENV_CONFIG_PATH'] = resolve(process.cwd(), '.env.test');
process.env['DOTENV_CONFIG_OVERRIDE'] = 'false';

// Process variables take precedence; .env.test is optional and never reads .env.
dotenv.config({ path: '.env.test', quiet: true });
configureTestDatabase(process.env);
