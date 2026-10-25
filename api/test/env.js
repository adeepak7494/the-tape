const path = require('node:path');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-value';
process.env.EDITOR_EMAIL = 'editor@thetape.local';
process.env.EDITOR_PASSWORD = 'changeme123';
process.env.DATABASE_URL = 'postgres://tape:tape@localhost:5434/tape_test';
process.env.WEB_ORIGIN = 'http://localhost:4200';
process.env.CONTENT_DIR = path.resolve(__dirname, '../../content');
