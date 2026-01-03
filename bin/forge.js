#!/usr/bin/env node

const path = require('path');

// Ensure using compiled code
const distPath = path.join(__dirname, '..', 'dist', 'index.js');

// Use ts-node in development mode
if (process.env.NODE_ENV === 'development') {
  require('ts-node').register({
    transpileOnly: true,
  });
  require(path.join(__dirname, '..', 'src', 'index.ts'));
} else {
  require(distPath);
}
