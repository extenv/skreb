// src/routes/api/proxy.ts
import { APIEvent } from '@solidjs/start/server';

export async function GET(event: APIEvent) {
  const url = event.request.url;
  const target = new URL(url).searchParams.get('url');

  if (!target) {
    return new Response('Missing ?url=', { status: 400 });
  }

  try {
    const res = await fetch(target);
    const html = await res.text();

    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (err) {
    return new Response('Failed to fetch target URL', { status: 500 });
  }
}
