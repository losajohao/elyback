import dotenv from 'dotenv';
import { configureTestDatabase } from './test-database-url.js';

// Process variables take precedence; .env.test is optional and never reads .env.
dotenv.config({ path: '.env.test', quiet: true });
configureTestDatabase(process.env);
