// One version: read from app/package.json (bundled at build time). Each round bumps package.json only (V0.R.0).
import pkg from '../../../package.json';

export const APP_VERSION: string = pkg.version;
export const VERSION_LABEL = `V${APP_VERSION}`;
