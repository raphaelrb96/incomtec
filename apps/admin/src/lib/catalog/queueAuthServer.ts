import crypto from 'node:crypto';

function resolveQueueHmacKey(): string {
  return (
    process.env.INTERNAL_QUEUE_SECRET?.trim() ||
    process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim() ||
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_GENAI_API_KEY?.trim() ||
    'incomtec-internal-queue-key-v1'
  );
}

export function createQueueStepToken(planId: string, runId: string): string {
  return crypto
    .createHmac('sha256', resolveQueueHmacKey())
    .update(`${planId}:${runId}`)
    .digest('hex');
}

export function verifyQueueStepToken(
  planId: string,
  runId: string,
  providedToken: string | null
): boolean {
  if (!planId || !runId || !providedToken) return false;
  const expected = createQueueStepToken(planId, runId);
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(providedToken.trim(), 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export function resolveOriginFromRequest(req: Request): string {
  const forwardedHost = req.headers.get('x-forwarded-host')?.trim();
  const forwardedProto = req.headers.get('x-forwarded-proto')?.trim() || 'https';
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }

  const host = req.headers.get('host')?.trim();
  if (host) {
    const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
    return `${isLocal ? 'http' : 'https'}://${host}`;
  }

  return new URL(req.url).origin;
}

export async function dispatchNextQueueStep(params: {
  origin: string;
  planId: string;
  runId: string;
  stepIndex: number;
}): Promise<void> {
  const { origin, planId, runId, stepIndex } = params;
  const token = createQueueStepToken(planId, runId);
  const url = `${origin}/api/catalogo/ai-plan-queue-step`;

  const reqPromise = fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-queue-token': token,
    },
    body: JSON.stringify({ planId, runId, stepIndex }),
  }).catch((err) => {
    console.error('[ai-plan-queue] Falha ao encadear próximo passo:', err);
  });

  // Aguarda um breve handshake (até 1.5s) para garantir despacho no Cloud Run/App Hosting
  await Promise.race([
    reqPromise,
    new Promise<void>((resolve) => setTimeout(resolve, 1500)),
  ]);
}

export async function dispatchSignedQueueStep(params: {
  origin: string;
  path: string;
  resourceId: string;
  runId: string;
  payload: Record<string, unknown>;
}): Promise<void> {
  const { origin, path, resourceId, runId, payload } = params;
  const token = createQueueStepToken(resourceId, runId);
  const url = `${origin}${path}`;

  const reqPromise = fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-queue-token': token,
    },
    body: JSON.stringify(payload),
  }).catch((err) => {
    console.error(`[queue-step] Falha ao encadear ${path}:`, err);
  });

  // Aguarda breve handshake (até 1.5s) para garantir despacho em Cloud Run / App Hosting
  await Promise.race([
    reqPromise,
    new Promise<void>((resolve) => setTimeout(resolve, 1500)),
  ]);
}
