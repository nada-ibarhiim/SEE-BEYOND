import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Response, type NextFunction } from 'express';
import {
  requireAuth,
  ROLE_PRESETS,
  normalizeRole,
  type AuthRequest,
  type AppRole,
} from './src/middleware/auth.ts';
import {
  adminUpdateUserRole,
  checkEmailExists,
  createHelpRequest,
  createLesson,
  deleteLesson,
  ensureRoleProfile,
  getAdminOverview,
  listAiHistory,
  listHelpRequests,
  listLessonsWithProgress,
  listUserNotifications,
  loginEmailUser,
  markAllNotificationsRead,
  markNotificationRead,
  recordLessonCompletion,
  registerEmailUser,
  saveAiHistory,
  updateHelpRequestStatus,
} from './src/db/queries.ts';
import {
  analyzeImageWithGemini,
  extractTextWithGemini,
  generateSpeechWithGemini,
} from './src/lib/gemini.ts';
import { signSessionToken } from './src/lib/session.ts';
import firebaseConfig from './firebase-applet-config.json';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.set('trust proxy', true);
app.use((req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  const origin = req.headers.origin;
  if (
    origin &&
    (origin === 'https://nada-ibarhiim.github.io' ||
      origin.startsWith('http://localhost:') ||
      origin.startsWith('http://127.0.0.1:'))
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type,Authorization,X-SeeBeyond-Role',
    );
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});
app.use(express.json({ limit: '20mb' }));

async function attachDbUser(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const preset = req.sessionAuth || ROLE_PRESETS.user;
    const user = await ensureRoleProfile(preset);
    req.dbUser = {
      id: user.id,
      uid: user.uid,
      name: user.name,
      email: user.email,
      role: user.role as AppRole,
    };
    next();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load user profile.';
    res.status(500).json({ error: message });
  }
}

function requireRole(...allowedRoles: AppRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.dbUser || !allowedRoles.includes(req.dbUser.role)) {
      res.status(403).json({
        error: `Forbidden: This action requires one of the following roles: ${allowedRoles.join(', ')}.`,
      });
      return;
    }
    next();
  };
}

function getAuthProvidersStatus() {
  const googleConfigured = Boolean(
    firebaseConfig?.projectId && firebaseConfig?.apiKey && firebaseConfig?.oAuthClientId,
  );
  const appleConfigured = Boolean(
    process.env['APPLE_SERVICES_ID'] &&
      process.env['APPLE_TEAM_ID'] &&
      process.env['APPLE_KEY_ID'] &&
      process.env['APPLE_PRIVATE_KEY'],
  );
  const ssoConfigured = Boolean(process.env['SSO_PROVIDER_ID']);

  return {
    email: { configured: true },
    google: {
      configured: googleConfigured,
      projectId: firebaseConfig?.projectId || null,
    },
    apple: {
      configured: appleConfigured,
      requiredCredentials: [
        'APPLE_SERVICES_ID (Apple Developer Services ID)',
        'APPLE_TEAM_ID (Apple Developer Team ID)',
        'APPLE_KEY_ID (Sign in with Apple Key ID)',
        'APPLE_PRIVATE_KEY (Sign in with Apple .p8 private key)',
        'Enable Apple provider in Firebase Authentication Console',
      ],
    },
    sso: {
      configured: ssoConfigured,
      providerId: process.env['SSO_PROVIDER_ID'] || null,
      requiredCredentials: [
        'SSO_PROVIDER_ID (Firebase Identity Platform SAML/OIDC provider ID, e.g. saml.company)',
        'Identity Provider Entity ID / Issuer URL',
        'IdP SSO Login URL and X.509 signing certificate in Firebase Console',
      ],
    },
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'SEE BEYOND' });
});

app.get('/api/auth/providers', (_req, res) => {
  res.json(getAuthProvidersStatus());
});

app.post('/api/auth/check-email', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const result = await checkEmailExists(email);
    res.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to verify email.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const name = String(req.body?.name || '').trim();
    const password = String(req.body?.password || '');
    const requestedRole =
      typeof req.body?.requestedRole === 'string'
        ? req.body.requestedRole
        : undefined;

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!name || name.length < 2) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const created = await registerEmailUser({ email, name, password, requestedRole });
    const token = signSessionToken({ uid: created.uid, email: created.email });

    res.status(201).json({
      token,
      user: {
        id: created.id,
        uid: created.uid,
        name: created.name,
        email: created.email,
        role: created.role,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Registration failed.';
    const status = message.includes('already') ? 409 : 400;
    res.status(status).json({ error: message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = await loginEmailUser({ email, password });
    const token = signSessionToken({ uid: user.uid, email: user.email });

    res.json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid credentials.';
    res.status(401).json({ error: message });
  }
});

app.post('/api/auth/apple', (_req, res) => {
  const status = getAuthProvidersStatus();
  if (!status.apple.configured) {
    res.status(501).json({
      error: 'Apple Sign-In is not yet configured.',
      requiredCredentials: status.apple.requiredCredentials,
    });
    return;
  }
  res.json({ ok: true });
});

app.post('/api/auth/sso', (_req, res) => {
  const status = getAuthProvidersStatus();
  if (!status.sso.configured) {
    res.status(501).json({
      error: 'Single Sign-On (SAML / OIDC) is not yet configured.',
      requiredCredentials: status.sso.requiredCredentials,
    });
    return;
  }
  res.json({ ok: true, providerId: status.sso.providerId });
});

app.post('/api/auth/sync', requireAuth, attachDbUser, (req: AuthRequest, res) => {
  res.json({ user: req.dbUser });
});

app.get('/api/auth/me', requireAuth, attachDbUser, (req: AuthRequest, res) => {
  res.json({ user: req.dbUser });
});

app.patch('/api/auth/role', async (req: AuthRequest, res) => {
  try {
    const nextRole = normalizeRole(req.body?.role);
    const updated = await ensureRoleProfile(ROLE_PRESETS[nextRole]);
    res.json({
      user: {
        id: updated.id,
        uid: updated.uid,
        name: updated.name,
        email: updated.email,
        role: updated.role as AppRole,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to update role.';
    res.status(400).json({ error: message });
  }
});

// Human Assistance Requests
app.get('/api/requests', requireAuth, attachDbUser, async (_req: AuthRequest, res) => {
  try {
    const rows = await listHelpRequests();
    res.json(rows);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load requests.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/requests', requireAuth, attachDbUser, async (req: AuthRequest, res) => {
  try {
    const { category, title, details } = req.body || {};
    if (!title || !String(title).trim() || !details || !String(details).trim()) {
      res.status(400).json({ error: 'Title and details are required.' });
      return;
    }

    const created = await createHelpRequest({
      category: String(category || 'Document & Labels'),
      title: String(title),
      details: String(details),
      requesterId: req.dbUser!.id,
      requesterName: req.dbUser!.name,
    });

    res.status(201).json(created);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create request.';
    res.status(500).json({ error: message });
  }
});

app.patch(
  '/api/requests/:id/status',
  requireAuth,
  attachDbUser,
  async (req: AuthRequest, res) => {
    try {
      const requestId = Number(req.params.id);
      if (!Number.isInteger(requestId) || requestId <= 0) {
        res.status(400).json({ error: 'Invalid request ID.' });
        return;
      }

      const status = req.body?.status;
      if (status !== 'Pending' && status !== 'Accepted' && status !== 'Completed') {
        res.status(400).json({ error: 'Invalid status value.' });
        return;
      }

      const updated = await updateHelpRequestStatus({
        requestId,
        nextStatus: status,
        actorId: req.dbUser!.id,
        actorName: req.dbUser!.name,
        actorRole: req.dbUser!.role,
      });

      if (!updated) {
        res.status(404).json({ error: 'Help request not found.' });
        return;
      }

      res.json(updated);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update status.';
      const code =
        message.includes('Only ') || message.includes('permission') ? 403 : 500;
      res.status(code).json({ error: message });
    }
  },
);

// Learning Hub
app.get('/api/lessons', requireAuth, attachDbUser, async (req: AuthRequest, res) => {
  try {
    const rows = await listLessonsWithProgress(req.dbUser!.id);
    res.json(rows);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load lessons.';
    res.status(500).json({ error: message });
  }
});

app.post(
  '/api/lessons',
  requireAuth,
  attachDbUser,
  requireRole('trainer', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const { title, level, duration, summary, question, options, correctIndex } =
        req.body || {};

      if (!title || !String(title).trim() || !summary || !String(summary).trim()) {
        res.status(400).json({ error: 'Lesson title and content are required.' });
        return;
      }

      const created = await createLesson({
        title: String(title),
        level: String(level || 'Beginner · Audio Guide'),
        duration: duration ? String(duration) : undefined,
        summary: String(summary),
        question: question ? String(question) : undefined,
        options: Array.isArray(options) ? options.map(String) : undefined,
        correctIndex: typeof correctIndex === 'number' ? correctIndex : 0,
        trainerId: req.dbUser!.id,
      });

      res.status(201).json({ ...created, completed: false, selectedOption: null });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create lesson.';
      res.status(500).json({ error: message });
    }
  },
);

app.delete(
  '/api/lessons/:id',
  requireAuth,
  attachDbUser,
  requireRole('trainer', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const lessonId = Number(req.params.id);
      if (!Number.isInteger(lessonId) || lessonId <= 0) {
        res.status(400).json({ error: 'Invalid lesson ID.' });
        return;
      }

      const deleted = await deleteLesson(lessonId);
      if (!deleted) {
        res.status(404).json({ error: 'Lesson not found.' });
        return;
      }
      res.json({ ok: true, id: lessonId });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete lesson.';
      res.status(500).json({ error: message });
    }
  },
);

app.post(
  '/api/lessons/:id/complete',
  requireAuth,
  attachDbUser,
  async (req: AuthRequest, res) => {
    try {
      const lessonId = Number(req.params.id);
      const selectedOption = Number(req.body?.selectedOption);
      const isCorrect = Boolean(req.body?.isCorrect);

      if (!Number.isInteger(lessonId) || lessonId <= 0 || Number.isNaN(selectedOption)) {
        res.status(400).json({ error: 'Invalid quiz submission.' });
        return;
      }

      const progress = await recordLessonCompletion({
        userId: req.dbUser!.id,
        lessonId,
        selectedOption,
        isCorrect,
      });
      res.json(progress);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save progress.';
      res.status(500).json({ error: message });
    }
  },
);

// Notifications
app.get('/api/notifications', requireAuth, attachDbUser, async (req: AuthRequest, res) => {
  try {
    const rows = await listUserNotifications(req.dbUser!.id);
    res.json(rows);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load notifications.';
    res.status(500).json({ error: message });
  }
});

app.patch(
  '/api/notifications/read-all',
  requireAuth,
  attachDbUser,
  async (req: AuthRequest, res) => {
    try {
      await markAllNotificationsRead(req.dbUser!.id);
      const rows = await listUserNotifications(req.dbUser!.id);
      res.json(rows);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to update notifications.';
      res.status(500).json({ error: message });
    }
  },
);

app.patch(
  '/api/notifications/:id/read',
  requireAuth,
  attachDbUser,
  async (req: AuthRequest, res) => {
    try {
      const notificationId = Number(req.params.id);
      if (!Number.isInteger(notificationId) || notificationId <= 0) {
        res.status(400).json({ error: 'Invalid notification ID.' });
        return;
      }

      const updated = await markNotificationRead(req.dbUser!.id, notificationId);
      if (!updated) {
        res.status(404).json({ error: 'Notification not found.' });
        return;
      }
      res.json(updated);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to update notification.';
      res.status(500).json({ error: message });
    }
  },
);

// Admin Control Center
app.get(
  '/api/admin/overview',
  requireAuth,
  attachDbUser,
  requireRole('admin'),
  async (_req: AuthRequest, res) => {
    try {
      const overview = await getAdminOverview();
      res.json(overview);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to load admin overview.';
      res.status(500).json({ error: message });
    }
  },
);

app.patch(
  '/api/admin/users/:id/role',
  requireAuth,
  attachDbUser,
  requireRole('admin'),
  async (req: AuthRequest, res) => {
    try {
      const targetUserId = Number(req.params.id);
      const role = String(req.body?.role || '').trim().toLowerCase();
      if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
        res.status(400).json({ error: 'Invalid user ID.' });
        return;
      }

      const updated = await adminUpdateUserRole(targetUserId, role);
      if (!updated) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      res.json({ user: updated });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update role.';
      res.status(400).json({ error: message });
    }
  },
);

// Gemini AI OCR (Images & PDFs), AI Vision, and TTS
app.post('/api/ai/ocr', requireAuth, attachDbUser, async (req: AuthRequest, res) => {
  try {
    const { fileName, mimeType, base64Data } = req.body || {};
    if (!base64Data || !mimeType) {
      res.status(400).json({ error: 'File data and MIME type are required.' });
      return;
    }

    const allowedMimeTypes = [
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/gif',
    ];
    if (!allowedMimeTypes.includes(String(mimeType))) {
      res.status(400).json({
        error: 'Unsupported file format. Please upload a PDF, PNG, JPG, or WEBP file.',
      });
      return;
    }

    const text = await extractTextWithGemini({
      base64Data: String(base64Data),
      mimeType: String(mimeType),
      fileName: String(fileName || 'document'),
    });

    await saveAiHistory({
      userId: req.dbUser!.id,
      tool: 'smart_reader',
      fileName: String(fileName || 'document'),
      outputText: text,
    });

    res.json({ text });
  } catch (error) {
    console.error('OCR error:', error);
    const message =
      error instanceof Error ? error.message : 'Failed to extract text from file.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/ai/vision', requireAuth, attachDbUser, async (req: AuthRequest, res) => {
  try {
    const { imageName, mimeType, base64Data, question } = req.body || {};
    if (!base64Data || !mimeType) {
      res.status(400).json({ error: 'Image data and MIME type are required.' });
      return;
    }

    const text = await analyzeImageWithGemini({
      base64Data: String(base64Data),
      mimeType: String(mimeType),
      fileName: String(imageName || 'uploaded photo'),
      question: question ? String(question) : undefined,
    });

    await saveAiHistory({
      userId: req.dbUser!.id,
      tool: 'ai_vision',
      fileName: question
        ? `${String(imageName || 'photo')} — Q: ${String(question).slice(0, 60)}`
        : String(imageName || 'photo'),
      outputText: text,
    });

    if (question && String(question).trim()) {
      res.json({ answer: text });
    } else {
      res.json({ description: text });
    }
  } catch (error) {
    console.error('AI Vision error:', error);
    const message =
      error instanceof Error ? error.message : 'Failed to analyze image.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/ai/tts', requireAuth, attachDbUser, async (req: AuthRequest, res) => {
  try {
    const { text, voiceName } = req.body || {};
    if (!text || !String(text).trim()) {
      res.status(400).json({ error: 'Text is required for speech generation.' });
      return;
    }

    const audio = await generateSpeechWithGemini({
      text: String(text),
      voiceName: voiceName ? String(voiceName) : undefined,
    });

    res.json(audio);
  } catch (error) {
    console.error('TTS error:', error);
    const message =
      error instanceof Error ? error.message : 'Failed to generate AI speech.';
    res.status(502).json({ error: message });
  }
});

app.get('/api/ai/history', requireAuth, attachDbUser, async (req: AuthRequest, res) => {
  try {
    const toolParam = req.query.tool;
    const tool =
      toolParam === 'smart_reader' || toolParam === 'ai_vision'
        ? toolParam
        : undefined;
    const rows = await listAiHistory(req.dbUser!.id, tool);
    res.json(rows);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load history.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use('/SEE-BEYOND', express.static(distDir));
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SEE BEYOND server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
