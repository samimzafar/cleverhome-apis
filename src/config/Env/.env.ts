import * as dotenv from 'dotenv';
import * as path from 'path';

const envFile = process.env.DOTENV_CONFIG_PATH || '.env';
dotenv.config({ path: path.resolve(process.cwd(), envFile) });