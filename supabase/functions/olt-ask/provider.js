// Never forward raw provider messages, headers or request content to clients or logs.
export function providerFailure(status, body) {
  const error = body?.error;
  const codes = [error?.type, error?.code];
  const message = typeof error?.message === 'string' ? error.message : '';
  if (codes.some(code => ['insufficient_quota', 'billing_hard_limit_reached'].includes(code)) ||
      (status === 429 && /exceeded your current quota|billing hard limit|insufficient credits/i.test(message))) {
    return { reason: 'quota', error: 'OpenAI reports no available API quota. Check the API project’s billing and credits. ChatGPT subscriptions are separate.' };
  }
  if (status === 429) {
    if (codes.some(code => ['rate_limit_exceeded','requests','tokens'].includes(code)) ||
        /rate limit reached|requests per min|tokens per min/i.test(message)) {
      return { reason: 'rate', error: 'OpenAI reached a project rate limit (429). Wait before retrying or check your API project limits.' };
    }
    return { reason: 'unknown_429', error: 'OpenAI declined this request (429). Studio accepted it. Check the API project’s billing and limits before retrying.' };
  }
  if (status === 401 || status === 403) {
    return { reason: 'access', error: 'OpenAI denied API access. Check the project key and model access.' };
  }
  return { reason: 'other', error: 'OpenAI could not answer. Try again later.' };
}
