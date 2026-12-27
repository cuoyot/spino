import { scanPrintedPage } from './pdf-pulse-scan.js';

self.onmessage = ({ data }) => self.postMessage(scanPrintedPage(data));
