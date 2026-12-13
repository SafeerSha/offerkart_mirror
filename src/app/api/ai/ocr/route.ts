import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { GoogleGenAI, Type } from '@google/genai';
import { authOptions } from '@/lib/auth';
import { PRODUCT_EXTRACTION_PROMPT } from '@/lib/ai/prompts';
import { createStructuredLogger, logger } from '@/lib/logger';

const ocrLog = createStructuredLogger('OCR API');

// --- Rate Limiting (in-memory, use Redis in production) ---
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT = 10;
const RATE_LIMIT_WINDOW_MS = 60_000;

function checkRateLimit(userId: string): boolean {
    const now = Date.now();
    const record = rateLimitMap.get(userId);

    if (!record || now > record.resetTime) {
        // Simple garbage collection to prevent memory leaks
        if (rateLimitMap.size > 1000) {
            for (const [key, val] of rateLimitMap.entries()) {
                if (now > val.resetTime) rateLimitMap.delete(key);
            }
        }
        rateLimitMap.set(userId, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
        return true;
    }

    if (record.count >= RATE_LIMIT) return false;
    record.count++;
    return true;
}

// --- Gemini Response Schema ---
// Streamlined schema structure to minimize JSON Schema token overhead (~300-400 tokens saved)
const extractionSchema = {
    type: Type.OBJECT,
    properties: {
        productName: { type: Type.STRING },
        description: { type: Type.STRING },
        oldPrice: { type: Type.NUMBER },
        offerPrice: { type: Type.NUMBER },
        discount: { type: Type.STRING },
        mainCategory: { type: Type.STRING },
        subcategories: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
        },
    },
    required: [
        'productName',
        'description',
        'oldPrice',
        'offerPrice',
        'discount',
        'mainCategory',
        'subcategories',
    ],
};

// --- Helper: Fast-Fallback Retry Generator ---
const GEMINI_MODELS = [
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-2.5-flash-lite',
    'gemini-3.8-flash'
];

interface GeminiApiError {
    status?: number;
    statusCode?: number;
    message?: string;
}

function toGeminiError(error: unknown): GeminiApiError {
    if (error && typeof error === 'object') {
        return error as GeminiApiError;
    }
    return { message: typeof error === 'string' ? error : String(error) };
}

async function generateContentWithRetry(
    ai: GoogleGenAI,
    params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>,
    imageDimensions?: { sentWidth?: number; sentHeight?: number },
    maxRetries = 2,
    requestId?: string
) {
    let lastError: unknown = null;
    let lastRateLimitError: unknown = null;
    let lastTransientError: unknown = null;

    for (const modelName of GEMINI_MODELS) {
        let attempt = 0;
        while (attempt < maxRetries) {
            const startTime = Date.now();
            try {
                console.log(`⏱️ [Gemini AI OCR API] Call Started | Model: ${modelName} | Attempt: ${attempt + 1}/${maxRetries}`);
                const response = await ai.models.generateContent({ ...params, model: modelName });
                const duration = Date.now() - startTime;
                const durationSec = (duration / 1000).toFixed(2);
                const promptTokens = response.usageMetadata?.promptTokenCount ?? 0;
                const candidateTokens = response.usageMetadata?.candidatesTokenCount ?? 0;
                const totalTokens = response.usageMetadata?.totalTokenCount ?? (promptTokens + candidateTokens);
                
                console.log(`✅ [Gemini AI OCR API] Call Finished | Model: ${modelName} | Time Taken: ${duration}ms (${durationSec}s) | Tokens: ${promptTokens} In / ${candidateTokens} Out (Total: ${totalTokens})`);
                
                // Calculate dynamic image tile tokens based on dimensions sent
                let tiles = 1;
                if (imageDimensions?.sentWidth && imageDimensions?.sentHeight) {
                    const tilesX = Math.ceil(imageDimensions.sentWidth / 768);
                    const tilesY = Math.ceil(imageDimensions.sentHeight / 768);
                    tiles = Math.max(1, (tilesX * tilesY) + 1);
                }
                const imageTokens = Math.min(promptTokens, tiles * 258);
                const userTextTokens = 8;  // "Extract product details from cropped image."
                const systemPromptTokens = Math.max(0, promptTokens - imageTokens - userTextTokens);

                console.log(` ├── 🖼️ Image Tokens: ~${imageTokens} (${tiles} tile(s))`);
                console.log(` └── 📝 System & Text Tokens: ~${systemPromptTokens}`);

                return {
                    response,
                    modelUsed: modelName,
                    executionTimeMs: duration,
                    usage: {
                        promptTokens,
                        candidateTokens,
                        totalTokens,
                        promptBreakdown: {
                            imageTokens,
                            systemPromptTokens,
                            userTextTokens,
                            schemaOverheadTokens: 0,
                        },
                    },
                };
            } catch (error: unknown) {
                attempt++;
                lastError = error;
                const err = toGeminiError(error);
                const duration = Date.now() - startTime;
                const durationSec = (duration / 1000).toFixed(2);
                ocrLog.warn('Model attempt failed', {
                    requestId,
                    model: modelName,
                    attempt,
                    durationMs: duration,
                    durationSec,
                    status: err.status ?? err.statusCode,
                    errorName: error instanceof Error ? error.name : undefined,
                    message: err.message || String(error),
                });

                const isRateLimit =
                    err.status === 429 ||
                    err.statusCode === 429 ||
                    err.message?.includes('429') ||
                    err.message?.toLowerCase().includes('rate') ||
                    err.message?.toLowerCase().includes('resource_exhausted');

                const isTransient =
                    err.status === 500 ||
                    err.status === 502 ||
                    err.status === 503 ||
                    err.status === 504 ||
                    err.message?.toLowerCase().includes('unavailable') ||
                    err.message?.toLowerCase().includes('overloaded') ||
                    err.message?.toLowerCase().includes('timeout');

                if (isRateLimit) {
                    lastRateLimitError = error;
                }
                if (isTransient) {
                    lastTransientError = error;
                }

                // On 503/transient overload, immediately fall back to the next model instead of sleeping
                if (isTransient) {
                    logger.warn(`[OCR API] Model ${modelName} returned transient/503 error. Switching to next model...`);
                    break;
                }

                if (isRateLimit && attempt < maxRetries) {
                    const delayMs = 800;
                    logger.warn(`[OCR API] Gemini 429 Rate Limit. Retrying attempt ${attempt}/${maxRetries} after ${delayMs}ms...`);
                    await new Promise((resolve) => setTimeout(resolve, delayMs));
                } else if (!isRateLimit) {
                    if (err.status === 404 || err.message?.includes('404') || err.message?.toLowerCase().includes('not found')) {
                        logger.warn(`[OCR API] Model ${modelName} not found (404). Skipping to next model...`);
                        break;
                    }
                    throw error;
                } else {
                    logger.warn(`[OCR API] Model ${modelName} exhausted retries. Trying next model if available...`);
                    break;
                }
            }
        }
    }

    throw lastRateLimitError || lastTransientError || lastError;
}

export async function POST(req: NextRequest) {
    const requestId = `ocr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const reqStart = Date.now();
    try {
        // 1. Auth check
        const session = await getServerSession(authOptions);
        if (!session) {
            ocrLog.warn('Unauthorized OCR request', { requestId });
            return NextResponse.json(
                { error: 'Unauthorized. Please log in to use this feature.', requestId },
                { status: 401 }
            );
        }

        // 2. Rate limit check by User Identity (more secure than IP)
        const userId = String(session.user?.email || session.user?.id || 'anonymous');
        if (!checkRateLimit(userId)) {
            return NextResponse.json(
                { error: 'Too many requests. Please try again later.' },
                { status: 429 }
            );
        }

        // 3. Parse body
        const body = await req.json();
        const { fileData, mimeType, imageDimensions } = body;

        if (imageDimensions) {
            console.log(`🖼️ [OCR API] Image Resolution: Original Cropped (${imageDimensions.originalWidth}×${imageDimensions.originalHeight}px) ➔ Sent to Gemini (${imageDimensions.sentWidth}×${imageDimensions.sentHeight}px)`);
        }

        if (!fileData || !mimeType) {
            return NextResponse.json(
                { error: 'Missing fileData or mimeType in request body.' },
                { status: 400 }
            );
        }

        // 3a. Payload size limit (prevent memory exhaustion)
        // A 4MB limit is generous for a 768px downscaled image (which is usually < 500KB)
        const MAX_PAYLOAD_SIZE = 4 * 1024 * 1024; // 4MB
        if (fileData.length > MAX_PAYLOAD_SIZE) {
            return NextResponse.json(
                { error: 'Image payload is too large. Max size is 4MB.' },
                { status: 413 }
            );
        }

        // 3b. Validate MIME type to ensure it's an image
        if (!mimeType.startsWith('image/')) {
            return NextResponse.json(
                { error: 'Invalid mimeType. Only image types are allowed.' },
                { status: 400 }
            );
        }

        // 4. Validate API key
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            logger.error('[OCR API] GEMINI_API_KEY is not set in environment variables.');
            return NextResponse.json(
                { error: 'Gemini API key is not configured. Please add GEMINI_API_KEY to your .env file.' },
                { status: 500 }
            );
        }

        // 5. Call Gemini with retry & exponential backoff
        const ai = new GoogleGenAI({ apiKey });

        ocrLog.info('Starting Gemini OCR extraction', {
            requestId,
            mimeType,
            payloadBytes: fileData.length,
            imageDimensions,
            models: GEMINI_MODELS,
        });

        const { response, modelUsed, executionTimeMs, usage } = await generateContentWithRetry(
            ai,
            {
                contents: [
                    {
                        inlineData: {
                            data: fileData,
                            mimeType: mimeType,
                        },
                    },
                    {
                        text: 'Extract product details from cropped image.',
                    },
                ],
                config: {
                    systemInstruction: PRODUCT_EXTRACTION_PROMPT,
                    responseMimeType: 'application/json',
                    responseSchema: extractionSchema,
                    temperature: 0.1,
                    maxOutputTokens: 300,
                    thinkingConfig: { thinkingBudget: 0 },
                },
            },
            imageDimensions,
            2,
            requestId
        );

        ocrLog.info('OCR extraction succeeded', {
            requestId,
            modelUsed,
            executionTimeMs,
            totalDurationMs: Date.now() - reqStart,
            usage,
        });

        const jsonText = response.text || '{}';

        let parsedData: unknown;
        try {
            parsedData = JSON.parse(jsonText);
        } catch {
            logger.error('[OCR API] Gemini returned unparsable JSON:', jsonText);
            return NextResponse.json(
                { error: 'AI returned unparsable content.', raw: jsonText },
                { status: 502 }
            );
        }

        return NextResponse.json({
            success: true,
            data: parsedData,
            model: modelUsed,
            executionTimeMs,
            usage,
        });
    } catch (error: unknown) {
        const err = toGeminiError(error);
        const upstreamStatus = err.status || err.statusCode;
        const msgLower = (err.message || '').toLowerCase();

        ocrLog.error(
            'OCR extraction failed',
            error instanceof Error ? error : new Error(err.message || 'Unknown OCR error'),
            {
                requestId,
                upstreamStatus,
                message: err.message,
                totalDurationMs: Date.now() - reqStart,
            }
        );

        if (
            err.status === 429 ||
            err.statusCode === 429 ||
            err.message?.includes('429') ||
            msgLower.includes('resource_exhausted')
        ) {
            return NextResponse.json(
                { error: 'Gemini API rate limit exceeded. Please wait 1 minute before trying again.', code: 'AI_RATE_LIMIT', requestId },
                { status: 429 }
            );
        }

        if (upstreamStatus === 401 || upstreamStatus === 403 || msgLower.includes('api key') || msgLower.includes('permission')) {
            return NextResponse.json(
                { error: 'AI service authentication or permission error.', code: 'AI_AUTH_ERROR', requestId },
                { status: 502 }
            );
        }

        if (upstreamStatus === 404 || msgLower.includes('not found')) {
            return NextResponse.json(
                { error: 'Configured AI model was not found.', code: 'AI_MODEL_NOT_FOUND', requestId },
                { status: 502 }
            );
        }

        if (upstreamStatus === 400 || msgLower.includes('invalid argument')) {
            return NextResponse.json(
                { error: 'AI rejected the image or request format.', code: 'AI_BAD_REQUEST', requestId },
                { status: 400 }
            );
        }

        if (upstreamStatus === 503 || upstreamStatus === 504 || msgLower.includes('unavailable') || msgLower.includes('overloaded') || msgLower.includes('timeout')) {
            return NextResponse.json(
                { error: 'AI service is temporarily unavailable. Please try again.', code: 'AI_UNAVAILABLE', requestId },
                { status: 503 }
            );
        }

        const isProd = process.env.NODE_ENV === "production";
        return NextResponse.json(
            { error: isProd ? 'Internal server error during image extraction.' : (err.message || 'Internal server error during image extraction.'), code: 'AI_ERROR', requestId },
            { status: 500 }
        );
    }
}
