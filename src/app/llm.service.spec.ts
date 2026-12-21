import { LlmService } from './llm.service';
import { DEFAULT_SESSION, DEFAULT_SETTINGS } from './models';

describe('LlmService', () => {
  const service = new LlmService();
  const session = {
    ...structuredClone(DEFAULT_SESSION),
    messages: [{ role: 'user' as const, text: 'I am agree.' }],
  };
  it('requests only a Ukrainian conversation when reports are disabled', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS);
    settings.model = 'openai/gpt-oss-20b';
    settings.keys.groq = 'test';
    settings.language = 'uk';
    settings.reportsEnabled = false;
    const request = spyOn(window, 'fetch').and.resolveTo(new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ conversation: { message: 'Вітаю!' } }) } }],
    })));
    const result = await service.reply(session, settings);
    const body = JSON.parse(request.calls.mostRecent().args[1]!.body as string);
    expect(body.messages[0].content).toContain('Use Ukrainian');
    expect(body.messages[0].content).toContain('Do not analyze grammar');
    expect(body.messages[0].content).not.toContain('"analysis":');
    expect(result.reply.conversation.message).toBe('Вітаю!');
  });

  it('returns a separate demo report and conversation', async () => {
    const result = await service.reply(session, structuredClone(DEFAULT_SETTINGS));
    expect(result.reply.analysis.corrected).toBe('I agree.');
    expect(result.reply.conversation.message.length).toBeGreaterThan(0);
    expect(result.model).toBe('Demo mode');
  });
  it('passes the selected conversation length and style to the model', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS);
    settings.model = 'openai/gpt-oss-20b';
    settings.keys.groq = 'test';
    const reply = {
      analysis: { original: 'I am agree.', corrected: 'I agree.', explanations: [], feedback: '' },
      conversation: { message: 'Why?' },
    };
    const request = spyOn(window, 'fetch').and.resolveTo(new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify(reply) } }],
    })));
    await service.reply({ ...session, responseLength: 'long', responseStyle: 'formal' }, settings);
    const body = JSON.parse(request.calls.mostRecent().args[1]!.body as string);
    expect(body.messages[0].content).toContain('three to five sentences');
    expect(body.messages[0].content).toContain('formal conversational tone');
  });

  it('uses a configured fallback after a rate limit', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS);
    settings.model = 'gemini-3.1-flash-lite';
    settings.keys.gemini = 'test';
    settings.keys.groq = 'test';
    const reply = {
      analysis: { original: 'I am agree.', corrected: 'I agree.', explanations: [], feedback: '' },
      conversation: { message: 'Why do you agree?' },
    };
    const request = spyOn(window, 'fetch').and.returnValues(
      Promise.resolve(new Response('', { status: 429 })),
      Promise.resolve(
        new Response(
          JSON.stringify({ choices: [{ message: { content: JSON.stringify(reply) } }] }),
          { status: 200 },
        ),
      ),
    );
    const result = await service.reply(session, settings);
    expect(request).toHaveBeenCalledTimes(2);
    expect(result.model).toContain('Fallback');
    expect(result.reply.conversation.message).toBe('Why do you agree?');
  });

  it('reports malformed responses', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS);
    settings.model = 'openai/gpt-oss-20b';
    settings.keys.groq = 'test';
    spyOn(window, 'fetch').and.resolveTo(
      new Response(JSON.stringify({ choices: [{ message: { content: '{}' } }] })),
    );
    await expectAsync(service.reply(session, settings)).toBeRejectedWithError(
      'The provider returned an incomplete response. Please try again.',
    );
  });

  it('uses the next configured model when the primary returns 404', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS);
    settings.model = 'gemini-3.1-flash-lite';
    settings.keys.gemini = 'test';
    settings.keys.groq = 'test';
    const reply = {
      analysis: { original: 'I am agree.', corrected: 'I agree.', explanations: [], feedback: '' },
      conversation: { message: 'Why do you agree?' },
    };
    const request = spyOn(window, 'fetch').and.returnValues(
      Promise.resolve(new Response('', { status: 404 })),
      Promise.resolve(new Response(JSON.stringify({
        choices: [{ message: { content: JSON.stringify(reply) } }],
      }))),
    );
    const result = await service.reply(session, settings);
    expect(request).toHaveBeenCalledTimes(2);
    expect(result.model).toContain('GPT-OSS 20B');
    expect(result.model).toContain('Fallback');
  });

  it('continues through configured models after a 400 response', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS);
    settings.model = 'openai/gpt-oss-20b';
    settings.fallback = ['openai/gpt-oss-20b', 'gemini-3.1-flash-lite', 'openrouter/free'];
    settings.keys = { groq: 'test', gemini: 'test', openrouter: 'test' };
    const reply = {
      analysis: { original: 'I am agree.', corrected: 'I agree.', explanations: [], feedback: '' },
      conversation: { message: 'Why do you agree?' },
    };
    const request = spyOn(window, 'fetch').and.returnValues(
      Promise.resolve(new Response('', { status: 400 })),
      Promise.resolve(new Response('', { status: 400 })),
      Promise.resolve(new Response(JSON.stringify({
        choices: [{ message: { content: JSON.stringify(reply) } }],
      }))),
    );
    const result = await service.reply(session, settings);
    expect(request).toHaveBeenCalledTimes(3);
    expect(result.model).toContain('OpenRouter');
    expect(result.model).toContain('Fallback');
  });

  it('uses a fallback when the model returns an incomplete response', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS);
    settings.model = 'openai/gpt-oss-20b';
    settings.keys.groq = 'test';
    settings.keys.openrouter = 'test';
    const reply = {
      analysis: { original: 'Hello', corrected: 'Hello', explanations: [], feedback: '' },
      conversation: { message: 'Hi!' },
    };
    const request = spyOn(window, 'fetch').and.returnValues(
      Promise.resolve(new Response(JSON.stringify({ choices: [{ message: { content: '{}' } }] }))),
      Promise.resolve(new Response(JSON.stringify({
        choices: [{ message: { content: JSON.stringify(reply) } }],
      }))),
    );
    const result = await service.reply(session, settings);
    expect(request).toHaveBeenCalledTimes(2);
    expect(result.model).toContain('OpenRouter');
  });

  it('identifies the unavailable model if no fallback is configured', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS);
    settings.model = 'openrouter/free';
    settings.keys.openrouter = 'test';
    spyOn(window, 'fetch').and.resolveTo(new Response('', { status: 404 }));
    await expectAsync(service.reply(session, settings)).toBeRejectedWithError(
      /OpenRouter.*unavailable \(404\)/,
    );
  });
});
