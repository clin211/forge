#!/usr/bin/env node

import { CLI } from './constants';
import { program } from './cli';

async function main() {
  try {
    await program.parseAsync(process.argv);
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
}

main();
