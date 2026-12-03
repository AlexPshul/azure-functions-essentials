import { InvocationContext } from '@azure/functions';
import { z } from 'zod';
import { startMcpChain, ChainFailure, guard, funcResult } from '../../src';

describe('startMcpChain', () => {
  const createMcpContext = (metadataArgs?: Record<string, string>) => {
    const context = new InvocationContext(metadataArgs ? { triggerMetadata: { mcptoolargs: metadataArgs } } : undefined);
    context.error = jest.fn();
    return context;
  };

  it('should parse args from the MCP trigger payload without a schema', async () => {
    const args = { name: 'test-tool', value: 42 };
    const context = createMcpContext();
    const handlerFn = jest.fn().mockReturnValue({ result: 'done' });

    const handler = startMcpChain<typeof args>().handle(handlerFn);
    const result = await handler({ arguments: args }, context);

    expect(handlerFn).toHaveBeenCalledWith(expect.objectContaining({ parsedData: args }));
    expect(result).toEqual({ result: 'done' });
  });

  it('should validate args with Zod schema', async () => {
    const schema = z.object({ name: z.string(), value: z.number() });
    const args = { name: 'test', value: 42 };
    const context = createMcpContext();
    const handlerFn = jest.fn().mockReturnValue({ result: 'validated' });

    const handler = startMcpChain(schema).handle(handlerFn);
    const result = await handler({ arguments: args }, context);

    expect(handlerFn).toHaveBeenCalledWith(expect.objectContaining({ parsedData: args }));
    expect(result).toEqual({ result: 'validated' });
  });

  it('preserves native argument types instead of reading string metadata', async () => {
    const schema = z.object({
      enabled: z.boolean(),
      limit: z.number(),
      filters: z.object({ active: z.boolean(), tags: z.array(z.string()) }),
    });
    const args = { enabled: false, limit: 0, filters: { active: true, tags: ['one', 'two'] } };
    const context = createMcpContext({ enabled: 'False', limit: '0', filters: JSON.stringify(args.filters) });
    const handler = startMcpChain(schema).handle(({ parsedData }) => parsedData);

    await expect(handler({ name: 'test-tool', arguments: args }, context)).resolves.toEqual(args);
  });

  it.each([undefined, null])('rejects %s arguments in the data accessor', async args => {
    const schema = z.object({ limit: z.number() }).default({ limit: 10 });
    const handler = startMcpChain(schema).handle(({ parsedData }) => parsedData);

    await expect(handler({ name: 'test-tool', arguments: args }, createMcpContext())).resolves.toEqual({
      linkIndex: 0,
      linkType: 'dataAccessor',
      result: funcResult('BadRequest', 'Not like this. Not like this.'),
    });
  });

  it('should reject invalid trigger arguments even when metadata looks valid', async () => {
    const schema = z.object({ name: z.string(), value: z.string() });
    const invalidArgs = { name: 123, value: '42' };
    const context = createMcpContext({ name: 'test', value: '42' });
    const handlerFn = jest.fn();

    const handler = startMcpChain(schema).handle(handlerFn);
    const result = await handler({ arguments: invalidArgs }, context);

    expect(result).toBeDefined();
    expect(result).toHaveProperty('linkType', 'dataAccessor');
    expect(handlerFn).not.toHaveBeenCalled();
  });

  it('should return ChainFailure when guard fails', async () => {
    const args = { name: 'test' };
    const context = createMcpContext();
    const failingGuard = guard(() => false);
    const handlerFn = jest.fn();

    const handler = startMcpChain<typeof args>().useGuard(failingGuard).handle(handlerFn);
    const result = await handler({ arguments: args }, context);

    expect(result).toHaveProperty('linkType', 'guard');
    expect(handlerFn).not.toHaveBeenCalled();
  });

  it('should return ChainFailure with custom response when guard returns HttpResponseInit', async () => {
    const args = { name: 'test' };
    const context = createMcpContext();
    const customResponse = funcResult('Forbidden', 'Not authorized');
    const failingGuard = guard(() => customResponse);
    const handlerFn = jest.fn();

    const handler = startMcpChain<typeof args>().useGuard(failingGuard).handle(handlerFn);
    const result = await handler({ arguments: args }, context);

    expect((result as ChainFailure).result).toEqual(customResponse);
  });

  it('should return handler result as JSON passthrough', async () => {
    const args = { query: 'hello' };
    const context = createMcpContext();

    const handler = startMcpChain<typeof args>().handle(({ parsedData }) => {
      return { answer: `You said: ${parsedData.query}` };
    });
    const result = await handler({ arguments: args }, context);

    expect(result).toEqual({ answer: 'You said: hello' });
  });

  it('should support guards that access parsed args', async () => {
    const args = { name: 'admin-tool', secret: 'correct' };
    const context = createMcpContext();
    const guardCheck = jest.fn().mockReturnValue(true);
    const handlerFn = jest.fn().mockReturnValue({ ok: true });

    const handler = startMcpChain<typeof args>().useGuard(guard(guardCheck)).handle(handlerFn);
    await handler({ arguments: args }, context);

    expect(guardCheck).toHaveBeenCalled();
    expect(handlerFn).toHaveBeenCalled();
  });

  it('should serialize guard error to JSON', async () => {
    const args = { name: 'test' };
    const context = createMcpContext();
    const failingGuard = guard(() => funcResult('Forbidden', 'Denied'));
    const handlerFn = jest.fn();

    const handler = startMcpChain<typeof args>().useGuard(failingGuard).handle(handlerFn);
    const result = await handler({ arguments: args }, context);

    const serialized = JSON.parse(JSON.stringify(result));
    expect(serialized.result).toBeDefined();
    expect(serialized.linkType).toBe('guard');
  });
});
