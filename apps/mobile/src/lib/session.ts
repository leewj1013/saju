export async function endSession(baseUrl: string, request: typeof fetch = fetch) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await request(baseUrl + '/v1/auth/logout', {
      method: 'POST', credentials: 'include', signal: controller.signal,
    });
    if (res.status !== 204) throw new Error('Logout failed');
  } finally {
    clearTimeout(timeout);
  }
}
