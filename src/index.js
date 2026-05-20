#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import dotenv from 'dotenv';
import { tools, handleToolCall } from './mcp/tools.js';
import logger from './utils/logger.js';

dotenv.config();

const SERVER_NAME = process.env.MCP_SERVER_NAME || 'openshift-sre-copilot';
const SERVER_VERSION = process.env.MCP_SERVER_VERSION || '1.0.0';

class OpenShiftMCPServer {
  constructor() {
    this.server = new Server(
      {
        name: SERVER_NAME,
        version: SERVER_VERSION,
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.setupHandlers();
    this.setupErrorHandling();

    logger.info(`${SERVER_NAME} v${SERVER_VERSION} initialized`);
  }

  setupHandlers() {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      logger.info('Tools list requested');
      return {
        tools: tools,
      };
    });

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      logger.info(`Tool call: ${name}`, { args });

      try {
        const result = await handleToolCall(name, args || {});

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch (error) {
        logger.error(`Tool call failed: ${name}`, {
          error: error.message,
          stack: error.stack,
        });

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                error: error.message,
                tool: name,
              }),
            },
          ],
          isError: true,
        };
      }
    });
  }

  setupErrorHandling() {
    this.server.onerror = (error) => {
      logger.error('MCP Server error', {
        error: error.message,
        stack: error.stack,
      });
    };

    process.on('SIGINT', async () => {
      logger.info('Shutting down MCP server...');
      await this.server.close();
      process.exit(0);
    });
  }

  async start() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);

    logger.info(`${SERVER_NAME} is running and ready to accept requests`);
    logger.info('Available tools:', {
      count: tools.length,
      tools: tools.map(t => t.name),
    });
  }
}

// Start the server
const mcpServer = new OpenShiftMCPServer();
mcpServer.start().catch((error) => {
  logger.error('Failed to start MCP server', {
    error: error.message,
    stack: error.stack,
  });
  process.exit(1);
});
