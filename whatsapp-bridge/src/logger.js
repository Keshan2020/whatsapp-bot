const pino = require('pino');
const path = require('path');
const fs = require('fs');

const LOG_DIR = process.env.LOG_DIR || './logs';

if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

const level = process.env.LOG_LEVEL || 'info';

const transport = pino.transport({
  targets: [
    {
      target: 'pino-pretty',
      level,
      options: {
        colorize: true,
        translateTime: 'SYS:yyyy-mm-dd HH:MM:ss.l',
        ignore: 'pid,hostname',
      },
    },
    {
      target: 'pino/file',
      level,
      options: {
        destination: path.join(LOG_DIR, 'whatsapp-bridge.log'),
        mkdir: true,
      },
    },
  ],
});

const logger = pino(
  { level, name: 'whatsapp-bridge' },
  transport,
);

module.exports = logger;
