import { NextResponse } from 'next/server';

// Proxies the browser's multipart upload to kie.ai's file-stream endpoint,
// injecting the Bearer key (kie_key cookie, or a client-supplied key) so the
// browser never hits api.kie.ai directly (CORS).
const KIE_UPLOAD_URL = 'https://api.kie.ai/api/file-stream-upload';

function getApiKey(request) {
    const cookieKey = request.cookies.get('kie_key')?.value;
    if (cookieKey) return cookieKey;
    const auth = request.headers.get('authorization');
    if (auth) return auth.replace(/^Bearer\s+/i, '');
    return request.headers.get('x-api-key');
}

export async function POST(request) {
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
        const response = await fetch(KIE_UPLOAD_URL, { method: 'POST', headers, body });
        const data = await response.json();
        return NextResponse.json(data, { status: response.status });
    } catch (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
