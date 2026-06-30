// ============================================================================
// kie.ai model catalog (curated working set)
// ----------------------------------------------------------------------------
// Replaces the original Muapi catalog. Each entry's `endpoint` is the kie.ai
// model identifier passed as `model` to POST /api/v1/jobs/createTask, and the
// `inputs` schema drives the studio UI controls. `defaults` are merged verbatim
// into the request `input`.
//
// To add a model: copy an entry, set `endpoint` to the kie.ai model id (see
// https://kie.ai/market) and list its `input` fields under `inputs`. For models
// that take an array of image URLs (kie.ai's `image_urls`), set
// `imageField: 'image_urls'` and `imagesAsArray: true`.
//
// Shared aspect-ratio enum used by the Google/Nano-Banana image models.
const IMAGE_AR = ['1:1', '9:16', '16:9', '3:4', '4:3', '3:2', '2:3', '5:4', '4:5', '21:9', 'auto'];

// ==========================================
// Text-to-Image Models
// ==========================================
export const t2iModels = [
  {
    id: 'nano-banana',
    name: 'Nano Banana',
    endpoint: 'google/nano-banana',
    description: "Google's Gemini 2.5 Flash image model — fast, high-aesthetic text-to-image.",
    defaults: { output_format: 'png' },
    inputs: {
      prompt: {
        type: 'string', title: 'Prompt', name: 'prompt',
        description: 'Text prompt describing the image you want to generate.',
        examples: ['A cinematic portrait of an astronaut on a neon-lit Tokyo street, shallow depth of field']
      },
      aspect_ratio: {
        type: 'string', title: 'Aspect Ratio', name: 'aspect_ratio',
        description: 'Aspect ratio of the output image.',
        enum: IMAGE_AR, default: '1:1'
      }
    }
  }
];

export const getModelById = (id) => t2iModels.find(m => m.id === id);

export const getAspectRatiosForModel = (modelId) => {
  const model = getModelById(modelId);
  if (!model) return ['1:1'];
  const arInput = model.inputs?.aspect_ratio;
  if (arInput && arInput.enum) return arInput.enum;
  return ['1:1', '16:9', '9:16', '4:3', '3:2', '21:9'];
};

// ==========================================
// Text-to-Video Models
// ==========================================
export const t2vModels = [
  {
    id: 'kling-2.6-t2v',
    name: 'Kling 2.6',
    endpoint: 'kling-2.6/text-to-video',
    description: 'Kling 2.6 text-to-video with optional audio.',
    defaults: { sound: false },
    inputs: {
      prompt: {
        type: 'string', title: 'Prompt', name: 'prompt',
        description: 'Text prompt for video generation (max 1000 characters).',
        examples: ['A golden retriever puppy running across a sunlit beach, slow motion, cinematic']
      },
      aspect_ratio: {
        type: 'string', title: 'Aspect Ratio', name: 'aspect_ratio',
        description: 'Aspect ratio of the output video.',
        enum: ['16:9', '9:16', '1:1'], default: '16:9'
      },
      duration: {
        type: 'string', title: 'Duration (s)', name: 'duration',
        description: 'Video length in seconds.',
        enum: ['5', '10'], default: '5'
      }
    }
  }
];

export const getVideoModelById = (id) => t2vModels.find(m => m.id === id);

export const getAspectRatiosForVideoModel = (modelId) => {
  const model = getVideoModelById(modelId);
  if (!model) return ['16:9'];
  const arInput = model.inputs?.aspect_ratio;
  if (arInput && arInput.enum) return arInput.enum;
  return ['16:9', '9:16', '1:1'];
};

export const getDurationsForModel = (modelId) => {
  const model = getVideoModelById(modelId);
  if (!model) return [5];
  const durInput = model.inputs?.duration;
  if (durInput && durInput.enum) return durInput.enum;
  if (durInput) return [durInput.default || 5];
  return [];
};

export const getResolutionsForVideoModel = (modelId) => {
  const model = getVideoModelById(modelId);
  if (!model) return [];
  const resInput = model.inputs?.resolution;
  if (resInput && resInput.enum) return resInput.enum;
  return [];
};

// ==========================================
// Image-to-Image Models
// ==========================================
export const i2iModels = [
  {
    id: 'nano-banana-edit',
    name: 'Nano Banana Edit',
    endpoint: 'google/nano-banana-edit',
    description: "Edit / compose images with Google's Nano Banana (up to 10 reference images).",
    imageField: 'image_urls',
    imagesAsArray: true,
    maxImages: 10,
    defaults: { output_format: 'png' },
    inputs: {
      prompt: {
        type: 'string', title: 'Prompt', name: 'prompt',
        description: 'Instruction describing the edit you want applied to the input image(s).',
        examples: ['Place this product on a marble kitchen counter with soft morning light']
      },
      aspect_ratio: {
        type: 'string', title: 'Aspect Ratio', name: 'aspect_ratio',
        description: 'Aspect ratio of the output image.',
        enum: IMAGE_AR, default: '1:1'
      }
    }
  }
];

// ==========================================
// Image-to-Video Models
// ==========================================
export const i2vModels = [
  {
    id: 'kling-2.6-i2v',
    name: 'Kling 2.6',
    endpoint: 'kling-2.6/image-to-video',
    description: 'Animate a start frame into a video with Kling 2.6.',
    imageField: 'image_urls',
    imagesAsArray: true,
    maxImages: 1,
    defaults: { sound: false },
    inputs: {
      prompt: {
        type: 'string', title: 'Prompt', name: 'prompt',
        description: 'Text description of the motion (max 1000 characters).',
        examples: ['Slow dolly-in as the character turns to face the camera and smiles']
      },
      duration: {
        type: 'string', title: 'Duration (s)', name: 'duration',
        description: 'Video length in seconds.',
        enum: ['5', '10'], default: '5'
      }
    }
  }
];

export const getI2IModelById = (id) => i2iModels.find(m => m.id === id);
export const getI2VModelById = (id) => i2vModels.find(m => m.id === id);

export const getMaxImagesForI2VModel = (modelId) => {
  const model = getI2VModelById(modelId);
  if (!model) return 1;
  if (model.maxImages) return model.maxImages;
  if (model.lastImageField) return 2;
  return 1;
};

export const getAspectRatiosForI2IModel = (modelId) => {
  const model = getI2IModelById(modelId);
  if (!model) return ['1:1'];
  if (model.inputs?.aspect_ratio?.enum) return model.inputs.aspect_ratio.enum;
  return ['1:1', '16:9', '9:16'];
};

export const getAspectRatiosForI2VModel = (modelId) => {
  const model = getI2VModelById(modelId);
  if (!model) return ['16:9'];
  if (model.inputs?.aspect_ratio?.enum) return model.inputs.aspect_ratio.enum;
  return ['16:9', '9:16', '1:1'];
};

export const getDurationsForI2VModel = (modelId) => {
  const model = getI2VModelById(modelId);
  if (!model) return [];
  const dur = model.inputs?.duration;
  if (!dur) return [];
  if (dur.enum) return dur.enum;
  if (dur.minValue !== undefined && dur.maxValue !== undefined && dur.step) {
    const vals = [];
    for (let v = dur.minValue; v <= dur.maxValue; v += dur.step) vals.push(v);
    return vals;
  }
  if (dur.default) return [dur.default];
  return [];
};

export const getResolutionsForI2VModel = (modelId) => {
  const model = getI2VModelById(modelId);
  if (!model) return [];
  const res = model.inputs?.resolution;
  if (res && res.enum) return res.enum;
  return [];
};

// Effect-style models declare `inputs.name` as an enum of effect types.
export const getEffectsForI2VModel = (modelId) => {
  const model = getI2VModelById(modelId);
  return model?.inputs?.name?.enum || [];
};

export const getDefaultEffectForI2VModel = (modelId) => {
  const model = getI2VModelById(modelId);
  return model?.inputs?.name?.default || null;
};

export const getModesForModel = (modelId) => {
  const model = [...t2vModels, ...i2vModels].find(m => m.id === modelId);
  if (!model) return [];
  const modeInput = model.inputs?.mode;
  if (modeInput?.enum) return modeInput.enum;
  return [];
};

export const getResolutionsForI2IModel = (modelId) => {
  const model = getI2IModelById(modelId);
  if (!model) return [];
  if (model.inputs?.resolution?.enum) return model.inputs.resolution.enum;
  if (model.inputs?.quality?.enum) return model.inputs.quality.enum;
  return [];
};

export const getEffectsForI2IModel = (modelId) => {
  const model = getI2IModelById(modelId);
  return model?.inputs?.name?.enum || [];
};

export const getDefaultEffectForI2IModel = (modelId) => {
  const model = getI2IModelById(modelId);
  return model?.inputs?.name?.default || null;
};

// Returns the payload field name for quality/resolution for a t2i model.
export const getQualityFieldForModel = (modelId) => {
  const model = getModelById(modelId);
  if (!model) return null;
  if (model.inputs?.resolution) return 'resolution';
  if (model.inputs?.quality) return 'quality';
  return null;
};

export const getResolutionsForModel = (modelId) => {
  const model = getModelById(modelId);
  if (!model) return [];
  if (model.inputs?.resolution?.enum) return model.inputs.resolution.enum;
  if (model.inputs?.quality?.enum) return model.inputs.quality.enum;
  return [];
};

export const getQualityFieldForI2IModel = (modelId) => {
  const model = getI2IModelById(modelId);
  if (!model) return null;
  if (model.inputs?.resolution) return 'resolution';
  if (model.inputs?.quality) return 'quality';
  return null;
};

export const getMaxImagesForI2IModel = (modelId) => {
  const model = getI2IModelById(modelId);
  return model?.maxImages || 1;
};

// ==========================================
// Video-to-Video Models (no curated kie.ai entries yet)
// ==========================================
export const v2vModels = [];

// ==========================================
// Lip-sync Models (no curated kie.ai entries yet)
// ==========================================
export const lipsyncModels = [];

export const getLipSyncModelById = (id) => lipsyncModels.find(m => m.id === id);

export const getResolutionsForLipSyncModel = (id) => {
  const model = lipsyncModels.find(m => m.id === id);
  return model?.inputs?.resolution?.enum || [];
};

export const imageLipSyncModels = lipsyncModels.filter(m => m.category === 'image');
export const videoLipSyncModels = lipsyncModels.filter(m => m.category === 'video');

export const getV2VModelById = (id) => v2vModels.find(m => m.id === id);

// ==========================================
// Recast / Body-swap Models (no curated kie.ai entries yet)
// ==========================================
export const recastModels = [];

export const getRecastModelById = (id) => recastModels.find(m => m.id === id);

export const getAspectRatiosForRecastModel = (id) => {
  const model = recastModels.find(m => m.id === id);
  return model?.inputs?.aspect_ratio?.enum || [];
};

// ==========================================
// Audio Models (no curated kie.ai entries yet)
// ==========================================
export const audioModels = [];

export const getAudioModelById = (id) => audioModels.find(m => m.id === id);
