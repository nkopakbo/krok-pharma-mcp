import { createServer, type Server } from 'node:http';
import { pathToFileURL } from 'node:url';
import { localhostHostValidation, localhostOriginValidation, toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler, type McpHttpHandler } from '@modelcontextprotocol/server';
import { createTerminalGateway } from './exam/mail.js';
import { createExamSession } from './exam/session.js';
import { createKrokServer } from './server.js';

const session = createExamSession();
const gateway = createTerminalGateway();
const validateHost = localhostHostValidation();
const validateOrigin = localhostOriginValidation();

export type RunningServer = {
    url: string;
    close(): Promise<void>;
};

export function startHttpServer(port: number): Promise<RunningServer> {
    const handler: McpHttpHandler = createMcpHandler(() => createKrokServer(session, gateway));
    const handleMcp = toNodeHandler(handler, {
        onerror(error) {
            console.error('krok-pharma HTTP handler error', error);
        }
    });

    const http: Server = createServer((req, res) => {
        const path = req.url?.split('?')[0];
        if (path !== '/mcp') {
            res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
            res.end('MCP endpoint is /mcp\n');
            return;
        }
        if (!validateHost(req, res) || !validateOrigin(req, res)) return;
        void handleMcp(req, res);
    });

    return new Promise((resolve, reject) => {
        http.once('error', reject);
        http.listen(port, '127.0.0.1', () => {
            const address = http.address();
            if (address === null || typeof address === 'string') {
                reject(new Error('HTTP server has no TCP address'));
                return;
            }
            resolve({
                url: `http://127.0.0.1:${address.port}/mcp`,
                async close() {
                    await handler.close();
                    await new Promise<void>((done, fail) => {
                        http.close(error => (error ? fail(error) : done()));
                    });
                }
            });
        });
    });
}

function isDirectRun(): boolean {
    const entry = process.argv[1];
    if (!entry) return false;
    return import.meta.url === pathToFileURL(entry).href;
}

if (isDirectRun()) {
    const port = Number(process.env.PORT ?? 8787);
    if (!Number.isInteger(port) || port < 0 || port > 65535) {
        console.error('PORT must be an integer from 0 to 65535');
        process.exit(1);
    }

    const running = await startHttpServer(port);
    console.error(`krok-pharma MCP server listening on ${running.url}`);

    let closing = false;
    const shutdown = () => {
        if (closing) return;
        closing = true;
        console.error('krok-pharma MCP server stopping');
        void running.close().then(
            () => process.exit(0),
            error => {
                console.error(error);
                process.exit(1);
            }
        );
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
}
