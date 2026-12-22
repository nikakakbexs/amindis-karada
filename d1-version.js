import { createHash } from 'node:crypto';
import { SCHEMA } from './schema.js';
export const schemaVersion = () => createHash('sha1').update(SCHEMA.join('\n')).digest('hex').slice(0, 16);
