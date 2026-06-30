import { getModelById, getVideoModelById, getI2IModelById, getI2VModelById, getV2VModelById, getLipSyncModelById } from './models.js';

// kie.ai unified "jobs" API client.
//
// Protocol (replaces the old Muapi submit→poll flow):
//   1. POST {base}/api/v1/jobs/createTask  { model, input }            -> { data: { taskId } }
//   2. GET  {base}/api/v1/jobs/recordInfo?taskId=...                   -> { data: { state, resultJson } }
//      state ∈ waiting | queuing | generating | success | fail
//      result URLs live in data.resultJson (a JSON string): {"resultUrls":[...]}
//   Uploads: POST {base}/api/file-stream-upload (multipart) -> { data: { downloadUrl } }
//
// Auth is `Authorization: Bearer <key>` (NOT the old x-api-key header).
// The exported singleton is still named `muapi` so existing imports keep working.
export class KieClient {
    constructor() {
        // DEV: relative path so the Vite proxy (vite.config.mjs) forwards to
        // api.kie.ai and dodges CORS. Prod / Electron file:// call upstream directly.
        this.baseUrl = (typeof import.meta !== 'undefined' && import.meta.env?.DEV) ? '' : 'https://api.kie.ai';
    }

    getKey() {
        const key = window.__KIE_KEY__ || localStorage.getItem('kie_key');
        if (!key) throw new Error('API Key missing. Please set it in Settings.');
        return key;
    }

    authHeaders(key, json = true) {
        const h = { 'Authorization': `Bearer ${key}` };
        if (json) h['Content-Type'] = 'application/json';
        return h;
    }

    // Drop null/undefined/empty so kie.ai's input validators don't choke on stray fields.
    static cleanInput(input) {
        const out = {};
        for (const k in input) {
            const v = input[k];
            if (v === null || v === undefined || v === '') continue;
            out[k] = v;
        }
        return out;
    }

    /**
     * Submit a task and poll until it resolves. `model` is the kie.ai model id
     * (taken from a catalog entry's `endpoint`), `input` is the model-specific
     * payload object.
     */
    async submitAndPoll(model, input, key, onRequestId, maxAttempts = 60) {
        const url = `${this.baseUrl}/api/v1/jobs/createTask`;
        const body = { model, input: KieClient.cleanInput(input) };

        console.log('[kie] createTask:', model, body.input);

        const response = await fetch(url, {
            method: 'POST',
            headers: this.authHeaders(key),
            body: JSON.stringify(body)
        });

        if (!response.ok) {
            const errText = await response.text();
            console.error('[kie] createTask error:', errText);
            throw new Error(`API Request Failed: ${response.status} ${response.statusText} - ${errText.slice(0, 160)}`);
        }

        const submitData = await response.json();
        // kie.ai wraps the result: { code, msg, data: { taskId } }
        const taskId = submitData.data?.taskId || submitData.data?.task_id || submitData.taskId;
        if (!taskId) {
            console.warn('[kie] No taskId in response, returning raw:', submitData);
            return submitData;
        }

        if (onRequestId) onRequestId(taskId);

        return this.pollForResult(taskId, key, maxAttempts);
    }

    /**
     * Polls recordInfo until the task succeeds or fails.
     * Kept compatible with the previous signature (requestId, key, maxAttempts, interval)
     * because studios call it directly to resume persisted jobs.
     */
    async pollForResult(requestId, key, maxAttempts = 60, interval = 2000) {
        const pollUrl = `${this.baseUrl}/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(requestId)}`;

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            await new Promise(resolve => setTimeout(resolve, interval));

            try {
                const response = await fetch(pollUrl, { method: 'GET', headers: this.authHeaders(key) });

                if (!response.ok) {
                    const errText = await response.text();
                    if (response.status >= 500) continue;
                    throw new Error(`Poll Failed: ${response.status} - ${errText.slice(0, 120)}`);
                }

                const json = await response.json();
                const data = json.data || json;
                const state = (data.state || data.status || '').toLowerCase();

                if (state === 'success' || state === 'completed' || state === 'succeeded') {
                    const url = KieClient.extractUrl(data);
                    return { ...data, url };
                }
                if (state === 'fail' || state === 'failed' || state === 'error') {
                    throw new Error(`Generation failed: ${data.failMsg || data.failCode || data.error || 'Unknown error'}`);
                }
                // waiting | queuing | generating -> keep polling
            } catch (error) {
                if (attempt === maxAttempts) throw error;
                console.warn('[kie] poll retry:', error.message);
            }
        }

        throw new Error('Generation timed out after polling.');
    }

    // Pull the first output URL out of a recordInfo result. resultJson is a
    // JSON string: {"resultUrls":[...]} — but tolerate a few other shapes.
    static extractUrl(data) {
        if (data.resultJson) {
            try {
                const parsed = typeof data.resultJson === 'string' ? JSON.parse(data.resultJson) : data.resultJson;
                const urls = parsed.resultUrls || parsed.urls || parsed.result_urls;
                if (Array.isArray(urls) && urls.length) return urls[0];
                if (typeof urls === 'string') return urls;
            } catch (e) {
                console.warn('[kie] could not parse resultJson:', e.message);
            }
        }
        if (Array.isArray(data.resultUrls) && data.resultUrls.length) return data.resultUrls[0];
        return data.url || data.output?.url || null;
    }

    // ── Image generation (text-to-image) ──────────────────────────────────────
    async generateImage(params) {
        const key = this.getKey();
        const model = getModelById(params.model);
        const kieModel = model?.endpoint || params.model;

        const input = { prompt: params.prompt };
        if (params.aspect_ratio) input.aspect_ratio = params.aspect_ratio;
        if (params.resolution) input.resolution = params.resolution;
        if (params.quality) input.quality = params.quality;
        if (params.seed && params.seed !== -1) input.seed = params.seed;
        Object.assign(input, model?.defaults || {});

        return this.submitAndPoll(kieModel, input, key, params.onRequestId, 60);
    }

    // ── Image-to-image ────────────────────────────────────────────────────────
    async generateI2I(params) {
        const key = this.getKey();
        const model = getI2IModelById(params.model);
        const kieModel = model?.endpoint || params.model;

        const input = {};
        if (params.prompt) input.prompt = params.prompt;
        this.attachImages(input, model, params);
        if (params.aspect_ratio) input.aspect_ratio = params.aspect_ratio;
        if (params.resolution) input.resolution = params.resolution;
        if (params.quality) input.quality = params.quality;
        Object.assign(input, model?.defaults || {});

        return this.submitAndPoll(kieModel, input, key, params.onRequestId, 60);
    }

    // ── Text-to-video ──────────────────────────────────────────────────────────
    async generateVideo(params) {
        const key = this.getKey();
        const model = getVideoModelById(params.model);
        const kieModel = model?.endpoint || params.model;

        const input = {};
        if (params.prompt) input.prompt = params.prompt;
        if (params.aspect_ratio) input.aspect_ratio = params.aspect_ratio;
        if (params.duration) input.duration = String(params.duration);
        if (params.resolution) input.resolution = params.resolution;
        if (params.quality) input.quality = params.quality;
        if (params.mode) input.mode = params.mode;
        if (params.image_url) this.attachImages(input, model, params);
        Object.assign(input, model?.defaults || {});

        return this.submitAndPoll(kieModel, input, key, params.onRequestId, 900);
    }

    // ── Image-to-video ──────────────────────────────────────────────────────────
    async generateI2V(params) {
        const key = this.getKey();
        const model = getI2VModelById(params.model);
        const kieModel = model?.endpoint || params.model;

        const input = {};
        if (params.prompt) input.prompt = params.prompt;
        this.attachImages(input, model, params);

        const lastImageField = model?.lastImageField;
        if (lastImageField && params.last_image) {
            if (lastImageField === input.__arrayField) {
                input[lastImageField] = [...(input[lastImageField] || []), params.last_image];
            } else {
                input[lastImageField] = params.last_image;
            }
        }
        delete input.__arrayField;

        if (params.aspect_ratio) input.aspect_ratio = params.aspect_ratio;
        if (params.duration) input.duration = String(params.duration);
        if (params.resolution) input.resolution = params.resolution;
        if (params.quality) input.quality = params.quality;
        if (params.mode) input.mode = params.mode;
        Object.assign(input, model?.defaults || {});

        return this.submitAndPoll(kieModel, input, key, params.onRequestId, 900);
    }

    // ── Video-to-video ──────────────────────────────────────────────────────────
    async processV2V(params) {
        const key = this.getKey();
        const model = getV2VModelById(params.model);
        const kieModel = model?.endpoint || params.model;

        const videoField = model?.videoField || 'video_url';
        const input = { [videoField]: params.video_url };
        if (model?.imageField && params.image_url) input[model.imageField] = params.image_url;
        if (model?.hasPrompt && params.prompt) input.prompt = params.prompt;
        Object.assign(input, model?.defaults || {});

        return this.submitAndPoll(kieModel, input, key, params.onRequestId, 900);
    }

    // ── Lip-sync ──────────────────────────────────────────────────────────────
    async processLipSync(params) {
        const key = this.getKey();
        const model = getLipSyncModelById(params.model);
        const kieModel = model?.endpoint || params.model;

        const input = {};
        if (params.audio_url) input.audio_url = params.audio_url;
        if (params.image_url) input.image_url = params.image_url;
        if (params.video_url) input.video_url = params.video_url;
        if (model?.hasPrompt) input.prompt = params.prompt || '';
        if (params.resolution) input.resolution = params.resolution;
        if (params.seed !== undefined && params.seed !== -1) input.seed = params.seed;
        Object.assign(input, model?.defaults || {});

        return this.submitAndPoll(kieModel, input, key, params.onRequestId, 900);
    }

    // Place uploaded image URL(s) into the field a model expects. Models that
    // take an array of images set `imagesAsArray: true` (kie.ai uses `image_urls`).
    attachImages(input, model, params) {
        const field = model?.imageField || 'image_url';
        const list = params.images_list?.length > 0
            ? params.images_list
            : (params.image_url ? [params.image_url] : null);
        if (!list) return;
        if (model?.imagesAsArray) {
            input[field] = list;
            input.__arrayField = field; // internal hint for end-frame handling
        } else {
            input[field] = list[0];
        }
    }

    /**
     * Uploads a file to kie.ai's file-stream endpoint and returns its public URL.
     * (kie.ai models require publicly reachable image/video/audio URLs.)
     */
    async uploadFile(file) {
        const key = this.getKey();
        const url = `${this.baseUrl}/api/file-stream-upload`;

        const formData = new FormData();
        formData.append('file', file);
        formData.append('uploadPath', 'images/user-uploads');
        formData.append('fileName', file.name || 'upload');

        const response = await fetch(url, {
            method: 'POST',
            headers: this.authHeaders(key, false), // let the browser set multipart boundary
            body: formData
        });

        if (!response.ok) {
            const errText = await response.text();
            throw new Error(`File upload failed: ${response.status} - ${errText.slice(0, 120)}`);
        }

        const json = await response.json();
        const fileUrl = json.data?.downloadUrl || json.data?.fileUrl || json.data?.url || json.downloadUrl;
        if (!fileUrl) throw new Error('No URL returned from file upload');
        return fileUrl;
    }

    getDimensionsFromAR(ar) {
        switch (ar) {
            case '1:1': return [1024, 1024];
            case '16:9': return [1280, 720];
            case '9:16': return [720, 1280];
            case '4:3': return [1152, 864];
            case '3:2': return [1216, 832];
            case '21:9': return [1536, 640];
            default: return [1024, 1024];
        }
    }
}

// Keep the historical export name so the many `import { muapi }` consumers
// (and tests) keep resolving without edits.
export const muapi = new KieClient();
export const MuapiClient = KieClient;
