import { NextResponse } from 'next/server';

// Proxies the browser's multipart upload to kie.ai's file-stream endpoint,
// injecting the Bearer key (from the Authorization header or the kie_key cookie)
// server-side so the browser never needs to hit api.kie.ai directly (CORS).
const KIE_BASE = 'https://api.kie.ai';

function getApiKey(request) {
    const auth = request.headers.get('authorization');
    if (auth) return auth.replace(/^Bearer\s+/i, '');
    const headerKey = request.headers.get('x-api-key');
    if (headerKey) return headerKey;
    return request.cookies.get('kie_key')?.value;
}

export async function POST(request) {
    const targetUrl = `${KIE_BASE}/api/file-stream-upload`;

    const headers = new Headers(request.headers);
    headers.delete('host');
    headers.delete('connection');
    headers.delete('cookie');
    headers.delete('x-api-key');
    // Keep the incoming multipart Content-Type (with its boundary) intact.

    const apiKey = getApiKey(request);
    if (apiKey) headers.set('Authorization', `Bearer ${apiKey}`);

    try {
        const body = await request.arrayBuffer();
        const response = await fetch(targetUrl, { method: 'POST', headers, body });
        const data = await response.json();
        return NextResponse.json(data, { status: response.status });
    } catch (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
