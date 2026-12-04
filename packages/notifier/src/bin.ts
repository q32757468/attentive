#!/usr/bin/env node

import { runNotifierCli } from "./cli.js";

void runNotifierCli().then((exitCode) => {
  process.exitCode = exitCode;
});
