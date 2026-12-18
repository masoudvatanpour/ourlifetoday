import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

export async function serveEntries(call) {
  const server = new McpServer({ name: 'our-life-today-entries', version: '1.0.0' });
  const title = z.string().trim().min(1).max(200);
  const date = z.iso.date().describe('Local calendar date in YYYY-MM-DD format');
  const address = z.string().trim().min(4).max(350).describe('Unique beginning of the property address, including house number');
  function register(op, description, fields) {
    server.registerTool('olt_add_' + op, {
      description: description + ' Only when explicitly requested. Ask for clarification if the target or required date is uncertain.',
      inputSchema: z.strictObject({ title, ...fields }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    }, async args => {
      const result = await call(op, args);
      const clarify = result.status === 'need_unique_target';
      return { isError: clarify, content: [{ type: 'text', text: clarify
        ? 'Nothing added. Ask for a unique profile name or more of the property address.'
        : result.status }] };
    });
  }
  register('reminder', 'Add a personal reminder.', { date: date.optional() });
  register('goal', 'Add a daily Family Goals item.', { target: z.string().trim().min(1).max(350).describe('Exact profile name') });
  register('rental_reminder', 'Add a reminder to one rental property.', { target: address, date });
  register('expense', 'Log a rental expense in US dollars. This does not transfer money.', {
    target: address, date, amount: z.number().positive().max(999999999999.99).multipleOf(0.01),
  });
  await server.connect(new StdioServerTransport());
}
