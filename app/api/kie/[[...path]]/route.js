import { NextResponse } from 'next/server';

// kie.ai generation proxy. Browser calls /api/kie/<path> and we forward to
// https://api.kie.ai/api/v1/<path>, injecting `Authorization: Bearer <kie_key>`
// server-side (from the kie_key cookie, or a client-supplied key as fallback)
// so the browser never hits api.kie.ai directly (CORS) and the key is authoritative.
const KIE_BASE = 'https://api.kie.ai/api/v1';

function getApiKey(request) {
    const cookieKey = request.cookies.get('kie_key')?.value;
    if (cookieKey) return cookieKey;
    const auth = request.headers.get('authorization');
    if (auth) return auth.replace(/^Bearer\s+/i, '');
    return request.headers.get('x-api-key');
}

function cleanHeaders(request) {
    const headers = new Headers(request.headers);
    headers.delete('host');
    headers.delete('connection');
    headers.delete('cookie');
    headers.delete('x-api-key');
    return headers;
}

async function forward(request, params, method) {
    const slug = await params;
    const path = (slug.path || []).join('/');
    const { search } = new URL(request.url);
    const targetUrl = `${KIE_BASE}/${path}${search}`;

    const headers = cleanHeaders(request);
    const apiKey = getApiKey(request);
    if (apiKey) headers.set('Authorization', `Bearer ${apiKey}`);

    try {
        const init = { method, headers };
        if (method === 'POST') init.body = await request.arrayBuffer();
        const response = await fetch(targetUrl, init);
        const data = await response.json();
        return NextResponse.json(data, { status: response.status });
    } catch (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export const GET = (request, { params }) => forward(request, params, 'GET');
export const POST = (request, { params }) => forward(request, params, 'POST');
