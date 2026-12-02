import { createServer } from 'node:http';
import { config } from './config.js';
import app from './app.js';

const server = createServer({ headersTimeout: 10_000, requestTimeout: 25_000, connectionsCheckingInterval: 1000, maxHeaderSize: 8192 }, app);
server.maxConnections = 100;
server.keepAliveTimeout = 5_000;
server.listen(config.port, config.bind, () => console.log(`Gym ND Navi (${config.mode}) bereit auf Port ${config.port}.`));
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
