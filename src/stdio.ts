import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createTerminalGateway } from './exam/mail.js';
import { createExamSession } from './exam/session.js';
import { createKrokServer } from './server.js';

const session = createExamSession();
const gateway = createTerminalGateway();

void serveStdio(() => createKrokServer(session, gateway));
console.error('krok-pharma MCP server running on stdio');
console.error('Адресу Gmail вводьте в терміналі, де запущено npm run start:http. У stdio-режимі окремого термінала може не бути.');
