import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'votepulse-store.json');

// Ephemeral fallback signing key when SESSION_SECRET is not provided in env
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

interface PartyRecord {
  id: string;
  name: string;
  short: string;
  president: string;
  manifesto: string;
  logo: string;
  votes: number;
}

interface VoterRecord {
  id: string;
  robloxUserId: number;
  username: string;
  displayName: string;
  avatarUrl: string;
  verificationCode: string;
  verified: boolean;
  voted: boolean;
  receiptId: string | null;
  registeredAt: string;
  verifiedAt: string | null;
  votedAt: string | null;
}

interface StoreState {
  election: {
    name: string;
    announcement: string;
    open: string;
    close: string;
    status:
      | 'Upcoming Election'
      | 'Registration Open'
      | 'Voting Scheduled'
      | 'Voting Open'
      | 'Voting Closed'
      | 'Results Announced';
  };
  parties: PartyRecord[];
  voters: VoterRecord[];
  advertisement: {
    title: string;
    imageUrl: string;
    linkUrl: string;
    enabled: boolean;
  };
  results: {
    visibility: 'Not Published' | 'Unofficial Results' | 'Official Results';
    updatedAt: string | null;
  };
  discord: {
    serverId: string;
    channelId: string;
    notifyOnVerification: boolean;
    notifyOnVote: boolean;
    notifyOnResults: boolean;
  };
  adminCredential: {
    email: string;
    passwordHash: string | null;
  };
}

function createDefaultState(): StoreState {
  return {
    election: {
      name: 'PRU MLYSA 2026',
      announcement: 'Election information will be announced by LPR.',
      open: '',
      close: '',
      status: 'Voting Scheduled',
    },
    parties: [
      {
        id: 'party-pwn',
        name: 'Parti Wawasan Negara',
        short: 'PWN',
        president: 'President Not Assigned',
        manifesto: 'Economic development and national progress.',
        logo: 'PWN',
        votes: 0,
      },
      {
        id: 'party-prm',
        name: 'Parti Rakyat Malaysia',
        short: 'PRM',
        president: 'President Not Assigned',
        manifesto: 'Public welfare and infrastructure development.',
        logo: 'PRM',
        votes: 0,
      },
      {
        id: 'party-psp',
        name: 'Parti Sejahtera Perpaduan',
        short: 'PSP',
        president: 'President Not Assigned',
        manifesto: 'Unity, security and good governance.',
        logo: 'PSP',
        votes: 0,
      },
    ],
    voters: [],
    advertisement: {
      title: '',
      imageUrl: '',
      linkUrl: '',
      enabled: false,
    },
    results: {
      visibility: 'Not Published',
      updatedAt: null,
    },
    discord: {
      serverId: process.env.DISCORD_SERVER_ID || '',
      channelId: process.env.DISCORD_CHANNEL_ID || '',
      notifyOnVerification: true,
      notifyOnVote: true,
      notifyOnResults: true,
    },
    adminCredential: {
      email: 'ADMIN@LPR',
      passwordHash: null,
    },
  };
}

// Runtime-only Discord secrets entered through the admin console (env vars always take priority or act as defaults)
const runtimeDiscordSecrets = {
  botToken: process.env.DISCORD_BOT_TOKEN || '',
  webhookUrl: process.env.DISCORD_WEBHOOK_URL || '',
};

let storeState: StoreState = createDefaultState();
let writeQueue: Promise<void> = Promise.resolve();

async function loadStore(): Promise<void> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const raw = await fs.readFile(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreState>;
    const defaults = createDefaultState();
    storeState = {
      election: { ...defaults.election, ...(parsed.election || {}) },
      parties: Array.isArray(parsed.parties) && parsed.parties.length > 0 ? parsed.parties : defaults.parties,
      voters: Array.isArray(parsed.voters) ? parsed.voters : [],
      advertisement: { ...defaults.advertisement, ...(parsed.advertisement || {}) },
      results: { ...defaults.results, ...(parsed.results || {}) },
      discord: { ...defaults.discord, ...(parsed.discord || {}) },
      adminCredential: {
        ...defaults.adminCredential,
        ...(parsed.adminCredential || {}),
      },
    };
  } catch {
    await persistStore();
  }
}

function persistStore(): Promise<void> {
  const snapshot = JSON.stringify(storeState, null, 2);
  writeQueue = writeQueue.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tempPath = `${STORE_PATH}.tmp`;
    await fs.writeFile(tempPath, snapshot, 'utf8');
    await fs.rename(tempPath, STORE_PATH);
  });
  return writeQueue;
}

// Password hashing via scrypt
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

function safeCompareString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

interface SessionPayload {
  role: 'admin' | 'voter';
  sub: string;
  exp: number;
}

function signToken(payload: Omit<SessionPayload, 'exp'>, ttlSeconds: number): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  if (!safeCompareString(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'admin') {
    res.status(401).json({ error: 'Invalid or expired administrator session.' });
    return;
  }
  next();
}

function requireVoter(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Voter verification session required.' });
    return;
  }
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'voter') {
    res.status(401).json({ error: 'Invalid or expired voter session.' });
    return;
  }
  (req as Request & { voterId?: string }).voterId = payload.sub;
  next();
}

function sanitizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function isValidDiscordWebhook(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return false;
    const allowedHosts = new Set([
      'discord.com',
      'discordapp.com',
      'ptb.discord.com',
      'canary.discord.com',
    ]);
    return allowedHosts.has(parsed.hostname) && parsed.pathname.startsWith('/api/webhooks/');
  } catch {
    return false;
  }
}

async function sendDiscordNotification(title: string, description: string, colorHex = 0x164e9a): Promise<{ sent: boolean; detail?: string }> {
  const webhookUrl = (process.env.DISCORD_WEBHOOK_URL || runtimeDiscordSecrets.webhookUrl || '').trim();
  if (!webhookUrl) {
    return { sent: false, detail: 'No Discord webhook URL configured on server.' };
  }
  if (!isValidDiscordWebhook(webhookUrl)) {
    return { sent: false, detail: 'Invalid Discord webhook URL.' };
  }
  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'VotePulse | LPR Malaysia',
        embeds: [
          {
            title,
            description,
            color: colorHex,
            footer: { text: `VotePulse · ${storeState.election.name}` },
            timestamp: new Date().toISOString(),
          },
        ],
      }),
    });
    if (!response.ok) {
      return { sent: false, detail: `Discord webhook returned HTTP ${response.status}.` };
    }
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      detail: err instanceof Error ? err.message : 'Failed to reach Discord webhook.',
    };
  }
}

function buildPublicPayload() {
  const totalVotes = storeState.parties.reduce((acc, p) => acc + p.votes, 0);
  const isPublished = storeState.results.visibility !== 'Not Published';

  return {
    election: storeState.election,
    parties: storeState.parties.map((p) => ({
      id: p.id,
      name: p.name,
      short: p.short,
      president: p.president,
      manifesto: p.manifesto,
      logo: p.logo,
      ...(isPublished ? { votes: p.votes } : {}),
    })),
    advertisement: storeState.advertisement,
    results: {
      visibility: storeState.results.visibility,
      updatedAt: storeState.results.updatedAt,
      totalVotes: isPublished ? totalVotes : 0,
      tallies: isPublished
        ? storeState.parties
            .map((p) => ({
              partyId: p.id,
              name: p.name,
              short: p.short,
              votes: p.votes,
              percentage: totalVotes > 0 ? Number(((p.votes / totalVotes) * 100).toFixed(1)) : 0,
            }))
            .sort((a, b) => b.votes - a.votes)
        : [],
    },
    stats: {
      registeredVoters: storeState.voters.length,
      verifiedVoters: storeState.voters.filter((v) => v.verified).length,
      votesSubmitted: totalVotes,
      partyCount: storeState.parties.length,
    },
  };
}

function buildAdminDashboardPayload() {
  const totalVotes = storeState.parties.reduce((acc, p) => acc + p.votes, 0);
  const hasEnvBot = Boolean(process.env.DISCORD_BOT_TOKEN?.trim());
  const hasEnvWebhook = Boolean(process.env.DISCORD_WEBHOOK_URL?.trim());

  return {
    overview: {
      registeredVoters: storeState.voters.length,
      verifiedVoters: storeState.voters.filter((v) => v.verified).length,
      votesSubmitted: totalVotes,
      partyCount: storeState.parties.length,
    },
    election: storeState.election,
    parties: storeState.parties,
    voters: storeState.voters,
    advertisement: storeState.advertisement,
    discord: {
      serverId: process.env.DISCORD_SERVER_ID || storeState.discord.serverId,
      channelId: process.env.DISCORD_CHANNEL_ID || storeState.discord.channelId,
      hasBotToken: hasEnvBot || Boolean(runtimeDiscordSecrets.botToken),
      hasWebhookUrl: hasEnvWebhook || Boolean(runtimeDiscordSecrets.webhookUrl),
      botTokenFromEnv: hasEnvBot,
      webhookFromEnv: hasEnvWebhook,
      notifyOnVerification: storeState.discord.notifyOnVerification,
      notifyOnVote: storeState.discord.notifyOnVote,
      notifyOnResults: storeState.discord.notifyOnResults,
    },
    results: {
      visibility: storeState.results.visibility,
      updatedAt: storeState.results.updatedAt,
      totalVotes,
    },
  };
}

function isEnvAdminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
}

async function startServer() {
  await loadStore();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  // Public portal state
  app.get('/api/portal', (_req: Request, res: Response) => {
    res.json(buildPublicPayload());
  });

  // Roblox Lookup & Ownership Challenge
  app.post('/api/roblox/challenge', async (req: Request, res: Response) => {
    const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    if (!/^[A-Za-z0-9_]{3,20}$/.test(rawUsername)) {
      res.status(400).json({
        error: 'Enter a valid Roblox username (3-20 letters, numbers, or underscores).',
      });
      return;
    }

    try {
      const lookupResp = await fetch('https://users.roblox.com/v1/usernames/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          usernames: [rawUsername],
          excludeBannedUsers: true,
        }),
      });

      if (!lookupResp.ok) {
        res.status(502).json({
          error: `Roblox Users API returned status ${lookupResp.status}. Please try again shortly.`,
        });
        return;
      }

      const lookupData = (await lookupResp.json()) as {
        data?: Array<{ id: number; name: string; displayName: string }>;
      };

      const matched = lookupData.data?.[0];
      if (!matched) {
        res.status(404).json({
          error: `No active Roblox account found matching "${rawUsername}".`,
        });
        return;
      }

      // Confirm account is not banned via Roblox user profile API
      try {
        const profileResp = await fetch(`https://users.roblox.com/v1/users/${matched.id}`);
        if (profileResp.ok) {
          const profile = (await profileResp.json()) as { isBanned?: boolean };
          if (profile.isBanned) {
            res.status(403).json({
              error: 'This Roblox account is currently restricted and cannot access the voting portal.',
            });
            return;
          }
        }
      } catch {
        // Non-fatal if profile endpoint is slow; username lookup with excludeBannedUsers already succeeded
      }

      // Fetch avatar headshot (best-effort)
      let avatarUrl = '';
      try {
        const thumbResp = await fetch(
          `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${matched.id}&size=150x150&format=Png&isCircular=false`
        );
        if (thumbResp.ok) {
          const thumbData = (await thumbResp.json()) as {
            data?: Array<{ imageUrl?: string }>;
          };
          avatarUrl = thumbData.data?.[0]?.imageUrl || '';
        }
      } catch {
        avatarUrl = '';
      }

      const nowIso = new Date().toISOString();
      let voter = storeState.voters.find((v) => v.robloxUserId === matched.id);
      let newlyVerified = false;
      if (!voter) {
        const code = `LPR-VOTE-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        voter = {
          id: `voter-${matched.id}`,
          robloxUserId: matched.id,
          username: matched.name,
          displayName: matched.displayName,
          avatarUrl,
          verificationCode: code,
          verified: true,
          voted: false,
          receiptId: null,
          registeredAt: nowIso,
          verifiedAt: nowIso,
          votedAt: null,
        };
        storeState.voters.push(voter);
        newlyVerified = true;
      } else {
        voter.username = matched.name;
        voter.displayName = matched.displayName;
        if (avatarUrl) voter.avatarUrl = avatarUrl;
        if (!voter.verified) {
          voter.verified = true;
          voter.verifiedAt = nowIso;
          newlyVerified = true;
        }
      }

      await persistStore();

      if (newlyVerified && storeState.discord.notifyOnVerification) {
        void sendDiscordNotification(
          'Voter Verified',
          `**${voter.username}** (Roblox ID \`${voter.robloxUserId}\`) verified and entered the voting portal.`,
          0x16a34a
        );
      }

      const token = signToken({ role: 'voter', sub: voter.id }, 60 * 60 * 6);

      res.json({
        voter,
        voterToken: token,
      });
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? `Unable to reach Roblox verification servers: ${err.message}`
            : 'Unable to reach Roblox verification servers.',
      });
    }
  });

  // Verify ownership via Roblox profile description (bio) OR check if already approved by LPR Admin
  app.post('/api/roblox/verify', async (req: Request, res: Response) => {
    const voterId = typeof req.body?.voterId === 'string' ? req.body.voterId.trim() : '';
    const voter = storeState.voters.find((v) => v.id === voterId);
    if (!voter) {
      res.status(404).json({ error: 'Voter registration record not found. Look up your username first.' });
      return;
    }

    if (voter.verified) {
      const token = signToken({ role: 'voter', sub: voter.id }, 60 * 60 * 6);
      res.json({ voter, voterToken: token, method: 'already_verified' });
      return;
    }

    try {
      const profileResp = await fetch(`https://users.roblox.com/v1/users/${voter.robloxUserId}`);
      if (!profileResp.ok) {
        res.status(502).json({
          error: `Roblox profile service returned status ${profileResp.status}.`,
        });
        return;
      }
      const profile = (await profileResp.json()) as {
        id: number;
        name: string;
        displayName: string;
        description?: string;
        isBanned?: boolean;
      };

      if (profile.isBanned) {
        res.status(403).json({ error: 'This Roblox account is currently restricted and cannot verify.' });
        return;
      }

      const bio = profile.description || '';
      if (!bio.includes(voter.verificationCode)) {
        res.status(400).json({
          error: `Verification phrase "${voter.verificationCode}" was not found in your Roblox profile About section yet. Save it to your Roblox bio and retry, or ask an LPR administrator to approve your registration.`,
        });
        return;
      }

      voter.verified = true;
      voter.verifiedAt = new Date().toISOString();
      await persistStore();

      if (storeState.discord.notifyOnVerification) {
        void sendDiscordNotification(
          'Voter Verified',
          `**${voter.username}** (Roblox ID \`${voter.robloxUserId}\`) completed verification.`,
          0x16a34a
        );
      }

      const token = signToken({ role: 'voter', sub: voter.id }, 60 * 60 * 6);
      res.json({ voter, voterToken: token, method: 'roblox_bio' });
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? `Failed to check Roblox profile bio: ${err.message}`
            : 'Failed to check Roblox profile bio.',
      });
    }
  });

  // Check current voter status (for polling updates after Admin approval)
  app.post('/api/roblox/status', (req: Request, res: Response) => {
    const voterId = typeof req.body?.voterId === 'string' ? req.body.voterId.trim() : '';
    const voter = storeState.voters.find((v) => v.id === voterId);
    if (!voter) {
      res.status(404).json({ error: 'Voter record not found.' });
      return;
    }
    const token = voter.verified
      ? signToken({ role: 'voter', sub: voter.id }, 60 * 60 * 6)
      : null;
    res.json({ voter, voterToken: token });
  });

  // Atomic Vote Submission
  app.post('/api/vote', requireVoter, async (req: Request, res: Response) => {
    const voterId = (req as Request & { voterId?: string }).voterId;
    const partyId = typeof req.body?.partyId === 'string' ? req.body.partyId.trim() : '';

    const voter = storeState.voters.find((v) => v.id === voterId);
    if (!voter) {
      res.status(404).json({ error: 'Voter record not found.' });
      return;
    }
    if (!voter.verified) {
      res.status(403).json({ error: 'Voter verification is required before casting a ballot.' });
      return;
    }
    if (voter.voted) {
      res.status(409).json({
        error: `A ballot has already been recorded for ${voter.username} (Receipt: ${voter.receiptId}).`,
      });
      return;
    }
    if (storeState.election.status !== 'Voting Open') {
      res.status(403).json({
        error: `Voting is not currently open (Current status: ${storeState.election.status}).`,
      });
      return;
    }

    const party = storeState.parties.find((p) => p.id === partyId);
    if (!party) {
      res.status(400).json({ error: 'Selected political party does not exist on the official ballot.' });
      return;
    }

    // Atomic state update in single synchronous tick before persisting
    const receiptId = `LPR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    voter.voted = true;
    voter.receiptId = receiptId;
    voter.votedAt = new Date().toISOString();
    party.votes += 1;

    await persistStore();

    if (storeState.discord.notifyOnVote) {
      void sendDiscordNotification(
        'Ballot Recorded',
        `A verified voter submitted an official ballot. Receipt ID: \`${receiptId}\` (ballot choice remains confidential).`,
        0x164e9a
      );
    }

    res.json({
      receiptId,
      votedAt: voter.votedAt,
      voter,
    });
  });

  // Admin Status (whether first-run claim is needed)
  app.get('/api/admin/status', (req: Request, res: Response) => {
    const envConfigured = isEnvAdminConfigured();
    const setupRequired = !envConfigured && !storeState.adminCredential.passwordHash;
    const token = extractBearerToken(req);
    const payload = token ? verifyToken(token) : null;
    const authenticated = Boolean(payload && payload.role === 'admin');

    res.json({
      setupRequired,
      authenticated,
      expectedEmailHint: envConfigured
        ? process.env.ADMIN_EMAIL || 'ADMIN@LPR'
        : storeState.adminCredential.email,
    });
  });

  // One-time Admin Credential Claim (when ADMIN_PASSCODE env is unset and no hash exists)
  app.post('/api/admin/claim', async (req: Request, res: Response) => {
    if (isEnvAdminConfigured() || storeState.adminCredential.passwordHash) {
      res.status(409).json({
        error: 'Administrator credentials are already configured. Please sign in.',
      });
      return;
    }

    const email =
      typeof req.body?.email === 'string' && req.body.email.trim()
        ? req.body.email.trim()
        : 'ADMIN@LPR';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (password.length < 8) {
      res.status(400).json({ error: 'Administrator password must be at least 8 characters long.' });
      return;
    }

    storeState.adminCredential = {
      email,
      passwordHash: hashPassword(password),
    };
    await persistStore();

    const token = signToken({ role: 'admin', sub: email }, 60 * 60 * 8);
    res.json({
      token,
      dashboard: buildAdminDashboardPayload(),
    });
  });

  // Admin Login
  app.post('/api/admin/login', (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Administrator email and password are required.' });
      return;
    }

    if (isEnvAdminConfigured()) {
      const expectedEmail = (process.env.ADMIN_EMAIL || 'ADMIN@LPR').trim();
      const expectedPass = process.env.ADMIN_PASSCODE || '';
      const emailMatches = safeCompareString(email.toLowerCase(), expectedEmail.toLowerCase());
      const passMatches = safeCompareString(password, expectedPass);
      if (!emailMatches || !passMatches) {
        res.status(401).json({ error: 'Invalid administrator credentials.' });
        return;
      }
      const token = signToken({ role: 'admin', sub: expectedEmail }, 60 * 60 * 8);
      res.json({ token, dashboard: buildAdminDashboardPayload() });
      return;
    }

    if (!storeState.adminCredential.passwordHash) {
      res.status(400).json({
        error: 'Administrator password has not been claimed yet. Complete first-run setup first.',
      });
      return;
    }

    const emailMatches = safeCompareString(
      email.toLowerCase(),
      storeState.adminCredential.email.toLowerCase()
    );
    const passMatches = verifyPasswordHash(password, storeState.adminCredential.passwordHash);

    if (!emailMatches || !passMatches) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const token = signToken({ role: 'admin', sub: storeState.adminCredential.email }, 60 * 60 * 8);
    res.json({ token, dashboard: buildAdminDashboardPayload() });
  });

  // Protected Admin Dashboard Routes
  app.get('/api/admin/dashboard', requireAdmin, (_req: Request, res: Response) => {
    res.json(buildAdminDashboardPayload());
  });

  app.put('/api/admin/election', requireAdmin, async (req: Request, res: Response) => {
    const allowedStatuses = new Set([
      'Upcoming Election',
      'Registration Open',
      'Voting Scheduled',
      'Voting Open',
      'Voting Closed',
      'Results Announced',
    ]);

    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
    const announcement =
      typeof req.body?.announcement === 'string' ? req.body.announcement.trim().slice(0, 1000) : '';
    const open = typeof req.body?.open === 'string' ? req.body.open.trim().slice(0, 64) : '';
    const close = typeof req.body?.close === 'string' ? req.body.close.trim().slice(0, 64) : '';
    const status = typeof req.body?.status === 'string' ? req.body.status : '';

    if (!name) {
      res.status(400).json({ error: 'Election name is required.' });
      return;
    }
    if (!allowedStatuses.has(status)) {
      res.status(400).json({ error: 'Invalid election status.' });
      return;
    }

    storeState.election = {
      name,
      announcement: announcement || 'Election information will be announced by LPR.',
      open,
      close,
      status: status as StoreState['election']['status'],
    };
    await persistStore();

    res.json({
      dashboard: buildAdminDashboardPayload(),
      portal: buildPublicPayload(),
    });
  });

  app.post('/api/admin/parties', requireAdmin, async (req: Request, res: Response) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
    const short = typeof req.body?.short === 'string' ? req.body.short.trim().toUpperCase().slice(0, 16) : '';
    const president =
      typeof req.body?.president === 'string' && req.body.president.trim()
        ? req.body.president.trim().slice(0, 100)
        : 'President Not Assigned';
    const manifesto =
      typeof req.body?.manifesto === 'string' ? req.body.manifesto.trim().slice(0, 2000) : '';

    if (!name || !short) {
      res.status(400).json({ error: 'Party full name and abbreviation are required.' });
      return;
    }

    const id = `party-${crypto.randomBytes(4).toString('hex')}`;
    storeState.parties.push({
      id,
      name,
      short,
      president,
      manifesto: manifesto || 'Official party manifesto pending publication.',
      logo: short.slice(0, 4),
      votes: 0,
    });
    await persistStore();

    res.status(201).json({
      dashboard: buildAdminDashboardPayload(),
      portal: buildPublicPayload(),
    });
  });

  app.put('/api/admin/parties/:id', requireAdmin, async (req: Request, res: Response) => {
    const party = storeState.parties.find((p) => p.id === req.params.id);
    if (!party) {
      res.status(404).json({ error: 'Political party not found.' });
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : party.name;
    const short =
      typeof req.body?.short === 'string' ? req.body.short.trim().toUpperCase().slice(0, 16) : party.short;
    const president =
      typeof req.body?.president === 'string' ? req.body.president.trim().slice(0, 100) : party.president;
    const manifesto =
      typeof req.body?.manifesto === 'string' ? req.body.manifesto.trim().slice(0, 2000) : party.manifesto;

    if (!name || !short) {
      res.status(400).json({ error: 'Party name and abbreviation cannot be empty.' });
      return;
    }

    party.name = name;
    party.short = short;
    party.logo = short.slice(0, 4);
    party.president = president || 'President Not Assigned';
    party.manifesto = manifesto;
    await persistStore();

    res.json({
      dashboard: buildAdminDashboardPayload(),
      portal: buildPublicPayload(),
    });
  });

  app.delete('/api/admin/parties/:id', requireAdmin, async (req: Request, res: Response) => {
    const index = storeState.parties.findIndex((p) => p.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'Political party not found.' });
      return;
    }
    if (storeState.parties.length <= 1) {
      res.status(400).json({ error: 'At least one political party must remain on the ballot.' });
      return;
    }
    storeState.parties.splice(index, 1);
    await persistStore();

    res.json({
      dashboard: buildAdminDashboardPayload(),
      portal: buildPublicPayload(),
    });
  });

  app.get('/api/admin/voters', requireAdmin, (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const voters = q
        ? storeState.voters.filter(
            (v) =>
              v.username.toLowerCase().includes(q) ||
              v.displayName.toLowerCase().includes(q) ||
              String(v.robloxUserId).includes(q)
          )
        : storeState.voters;
    res.json({ voters });
  });

  app.patch('/api/admin/voters/:id', requireAdmin, async (req: Request, res: Response) => {
    const voter = storeState.voters.find((v) => v.id === req.params.id);
    if (!voter) {
      res.status(404).json({ error: 'Voter not found.' });
      return;
    }

    if (typeof req.body?.verified === 'boolean') {
      voter.verified = req.body.verified;
      voter.verifiedAt = req.body.verified ? new Date().toISOString() : null;
    }

    await persistStore();
    res.json({ dashboard: buildAdminDashboardPayload() });
  });

  app.put('/api/admin/advertisement', requireAdmin, async (req: Request, res: Response) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 140) : '';
    const rawImage = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl : '';
    const rawLink = typeof req.body?.linkUrl === 'string' ? req.body.linkUrl : '';
    const enabled = Boolean(req.body?.enabled);

    const imageUrl = sanitizeHttpUrl(rawImage);
    const linkUrl = sanitizeHttpUrl(rawLink);
    if (imageUrl === null || linkUrl === null) {
      res.status(400).json({ error: 'Advertisement URLs must start with https:// or http://.' });
      return;
    }

    storeState.advertisement = {
      title,
      imageUrl,
      linkUrl,
      enabled,
    };
    await persistStore();

    res.json({
      dashboard: buildAdminDashboardPayload(),
      portal: buildPublicPayload(),
    });
  });

  app.put('/api/admin/discord', requireAdmin, async (req: Request, res: Response) => {
    const botToken = typeof req.body?.botToken === 'string' ? req.body.botToken.trim() : '';
    const webhookUrl = typeof req.body?.webhookUrl === 'string' ? req.body.webhookUrl.trim() : '';
    const serverId = typeof req.body?.serverId === 'string' ? req.body.serverId.trim().slice(0, 64) : '';
    const channelId = typeof req.body?.channelId === 'string' ? req.body.channelId.trim().slice(0, 64) : '';

    if (webhookUrl && !isValidDiscordWebhook(webhookUrl)) {
      res.status(400).json({
        error: 'Webhook URL must be a valid https://discord.com/api/webhooks/... endpoint.',
      });
      return;
    }

    if (botToken) runtimeDiscordSecrets.botToken = botToken;
    if (webhookUrl) runtimeDiscordSecrets.webhookUrl = webhookUrl;

    storeState.discord = {
      serverId,
      channelId,
      notifyOnVerification:
        typeof req.body?.notifyOnVerification === 'boolean'
          ? req.body.notifyOnVerification
          : storeState.discord.notifyOnVerification,
      notifyOnVote:
        typeof req.body?.notifyOnVote === 'boolean'
          ? req.body.notifyOnVote
          : storeState.discord.notifyOnVote,
      notifyOnResults:
        typeof req.body?.notifyOnResults === 'boolean'
          ? req.body.notifyOnResults
          : storeState.discord.notifyOnResults,
    };

    await persistStore();
    res.json({ dashboard: buildAdminDashboardPayload() });
  });

  app.post('/api/admin/discord/test', requireAdmin, async (_req: Request, res: Response) => {
    const result = await sendDiscordNotification(
      'VotePulse Connection Verified',
      'Lembaga Pilihan Raya Malaysia administrator tested the backend Discord integration.',
      0xf4c542
    );
    if (!result.sent) {
      res.status(400).json({ error: result.detail || 'Could not deliver test message to Discord.' });
      return;
    }
    res.json({ ok: true, message: 'Test notification delivered to Discord webhook.' });
  });

  app.put('/api/admin/results', requireAdmin, async (req: Request, res: Response) => {
    const allowed = new Set(['Not Published', 'Unofficial Results', 'Official Results']);
    const visibility = typeof req.body?.visibility === 'string' ? req.body.visibility : '';
    if (!allowed.has(visibility)) {
      res.status(400).json({ error: 'Invalid results visibility mode.' });
      return;
    }

    storeState.results = {
      visibility: visibility as StoreState['results']['visibility'],
      updatedAt: new Date().toISOString(),
    };
    await persistStore();

    if (visibility !== 'Not Published' && storeState.discord.notifyOnResults) {
      const total = storeState.parties.reduce((acc, p) => acc + p.votes, 0);
      const summaryLines = storeState.parties
        .slice()
        .sort((a, b) => b.votes - a.votes)
        .map((p) => `• **${p.short}** (${p.name}): ${p.votes} votes`)
        .join('\n');
      void sendDiscordNotification(
        `${visibility} Published`,
        `Total Ballots Cast: **${total}**\n\n${summaryLines}`,
        0x10234b
      );
    }

    res.json({
      dashboard: buildAdminDashboardPayload(),
      portal: buildPublicPayload(),
    });
  });

  // Vite dev middleware vs static production serving
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VotePulse LPR Malaysia server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VotePulse server:', err);
  process.exit(1);
});
