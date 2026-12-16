import crypto from 'node:crypto';
import type {NextFunction, Request, Response} from 'express';
import type {SessionUser, UserRole} from '../types/fincore.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  return process.env.SESSION_SIGNING_SECRET || EPHEMERAL_SECRET;
}

export function getWebhookSecret(): string {
  return process.env.WEBHOOK_SECRET || 'whsec_test_fincore_sandbox_secret';
}

export function signWebhookPayload(payload: string): string {
  return crypto
    .createHmac('sha256', getWebhookSecret())
    .update(payload)
    .digest('hex');
}

export function verifyWebhookSignature(
  payload: string,
  providedSignature: string,
): boolean {
  if (!providedSignature || typeof providedSignature !== 'string') {
    return false;
  }
  const expected = signWebhookPayload(payload);
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(providedSignature.trim(), 'utf8');
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export const DEMO_USERS: Record<UserRole, SessionUser> = {
  customer: {
    id: 'usr-customer-01',
    email: 'maya.patel@fincore-sandbox.local',
    fullName: 'Maya Patel',
    role: 'customer',
    mfaVerified: true,
  },
  support_agent: {
    id: 'usr-support-01',
    email: 'support@fincore-sandbox.local',
    fullName: 'Elena Brooks',
    role: 'support_agent',
    mfaVerified: true,
  },
  operations_analyst: {
    id: 'usr-ops-01',
    email: 'ops.analyst@fincore-sandbox.local',
    fullName: 'Marcus Vance',
    role: 'operations_analyst',
    mfaVerified: true,
  },
  finance_admin: {
    id: 'usr-finance-01',
    email: 'treasury.admin@fincore-sandbox.local',
    fullName: 'Sophia Lin',
    role: 'finance_admin',
    mfaVerified: true,
  },
  platform_admin: {
    id: 'usr-platform-01',
    email: 'platform.admin@fincore-sandbox.local',
    fullName: 'Devon Carter',
    role: 'platform_admin',
    mfaVerified: true,
  },
};

export function createSessionToken(user: SessionUser): string {
  const payload = Buffer.from(JSON.stringify(user), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): SessionUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');

  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  const providedBuf = Buffer.from(sig, 'utf8');
  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    ) as SessionUser;
    if (!parsed.role || !(parsed.role in DEMO_USERS)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface AuthenticatedRequest extends Request {
  sessionUser?: SessionUser;
  correlationId?: string;
}

export function attachRequestContext(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const incomingCorrelation = req.header('x-correlation-id');
  const correlationId =
    incomingCorrelation && /^[a-zA-Z0-9_-]{4,64}$/.test(incomingCorrelation)
      ? incomingCorrelation
      : `corr_${crypto.randomBytes(6).toString('hex')}`;

  req.correlationId = correlationId;
  res.setHeader('x-correlation-id', correlationId);

  const authHeader = req.header('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const verified = verifySessionToken(token);
    if (verified) {
      req.sessionUser = verified;
      next();
      return;
    }
  }

  // Default preview sandbox session when no explicit token is sent
  req.sessionUser = DEMO_USERS.finance_admin;
  next();
}

export function requireRoles(allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const user = req.sessionUser;
    if (!user) {
      res.status(401).json({error: 'Authentication required.'});
      return;
    }
    if (!allowedRoles.includes(user.role)) {
      res.status(403).json({
        error: `Role "${user.role}" is not authorized for this operation.`,
      });
      return;
    }
    next();
  };
}
