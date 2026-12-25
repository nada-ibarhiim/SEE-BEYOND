require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(
  cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(express.json({ limit: '15mb' }));

let requestsData = [
  {
    id: 'REQ-101',
    category: 'Document & Labels',
    title: 'Read medicine instructions & expiration date',
    details: 'Need help checking dosage instructions and expiration date on a box.',
    status: 'Accepted',
    volunteer: 'Sara Hassan',
    note: 'Volunteer connected and ready to assist.',
  },
  {
    id: 'REQ-102',
    category: 'Navigation & Surroundings',
    title: 'Confirm entrance & platform direction',
    details: 'Checking the right gate and nearby seating area.',
    status: 'Pending',
    volunteer: 'Unassigned',
    note: 'Waiting for an available volunteer.',
  },
];

let lessonsData = [
  {
    id: 'CRS-01',
    level: 'Beginner · Screen Reader',
    title: 'Keyboard Shortcuts & Audio Navigation',
    duration: '6 min listen',
    summary:
      'Learn how to move cleanly between headings, buttons, and forms using Tab, Shift+Tab, and Enter while relying on clear audio feedback.',
    question: 'Which key moves focus forward through interactive elements?',
    options: ['Tab key', 'Escape key', 'Spacebar only'],
    correctIndex: 0,
  },
  {
    id: 'CRS-02',
    level: 'Daily Independence · OCR',
    title: 'Scanning Printed Labels & Everyday Documents',
    duration: '8 min listen',
    summary:
      'Practical steps for framing receipts, medicine boxes, and study notes so text recognition extracts clean, readable words.',
    question: 'What helps get cleaner text when scanning a printed page?',
    options: [
      'Even lighting and keeping the page flat',
      'Tilting the camera sharply to the side',
      'Covering half of the text',
    ],
    correctIndex: 0,
  },
];

let notificationsData = [
  {
    id: 'NOTIF-1',
    title: 'Welcome to SEE BEYOND',
    message: 'Your backend API is connected and ready for accessible workflows.',
    isRead: false,
  },
];

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'SEE BEYOND Backend',
    frontendOrigin: 'http://localhost:5173',
    port: PORT,
  });
});

app.post('/api/auth/login', (req, res) => {
  const { name, email, role } = req.body || {};
  const cleanEmail = (email || 'user@seebeyond.app').trim();
  const cleanName =
    (name && name.trim()) ||
    cleanEmail
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());

  const normalizedRole = ['user', 'volunteer', 'trainer', 'admin'].includes(
    String(role || '').toLowerCase()
  )
    ? String(role).toLowerCase()
    : 'user';

  res.json({
    token: `demo-token-${Date.now()}`,
    user: {
      id: `USR-${Date.now().toString().slice(-4)}`,
      name: cleanName,
      email: cleanEmail,
      role: normalizedRole,
    },
  });
});

app.post('/api/auth/register', (req, res) => {
  const { name, email, role } = req.body || {};
  if (!email || !String(email).trim()) {
    return res.status(400).json({ error: 'Email is required.' });
  }

  const normalizedRole = ['user', 'volunteer', 'trainer', 'admin'].includes(
    String(role || '').toLowerCase()
  )
    ? String(role).toLowerCase()
    : 'user';

  res.status(201).json({
    token: `demo-token-${Date.now()}`,
    user: {
      id: `USR-${Date.now().toString().slice(-4)}`,
      name: (name && name.trim()) || 'New Member',
      email: String(email).trim(),
      role: normalizedRole,
    },
  });
});

app.get('/api/requests', (req, res) => {
  res.json(requestsData);
});

app.post('/api/requests', (req, res) => {
  const { category, title, details, requesterName } = req.body || {};
  if (!title || !String(title).trim() || !details || !String(details).trim()) {
    return res.status(400).json({ error: 'Title and details are required.' });
  }

  const newRequest = {
    id: `REQ-${Math.floor(103 + Math.random() * 890)}`,
    category: (category && String(category).trim()) || 'Document & Labels',
    title: String(title).trim(),
    details: String(details).trim(),
    status: 'Pending',
    volunteer: 'Matching...',
    note: `Submitted by ${(requesterName && String(requesterName).trim()) || 'User'}.`,
  };

  requestsData = [newRequest, ...requestsData];
  res.status(201).json(newRequest);
});

app.patch('/api/requests/:id/status', (req, res) => {
  const { id } = req.params;
  const { status, volunteerName } = req.body || {};
  const allowed = ['Pending', 'Accepted', 'Completed'];

  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid status value.' });
  }

  let updatedItem = null;
  requestsData = requestsData.map((item) => {
    if (item.id !== id) return item;
    updatedItem = {
      ...item,
      status,
      volunteer:
        status === 'Accepted' &&
        (item.volunteer === 'Unassigned' || item.volunteer === 'Matching...')
          ? (volunteerName && String(volunteerName).trim()) || 'Omar Khaled'
          : item.volunteer,
      note:
        status === 'Completed'
          ? 'Session marked as completed.'
          : status === 'Accepted'
          ? 'Volunteer accepted the request.'
          : 'Request moved back to pending.',
    };
    return updatedItem;
  });

  if (!updatedItem) {
    return res.status(404).json({ error: 'Help request not found.' });
  }

  res.json(updatedItem);
});

app.get('/api/lessons', (req, res) => {
  res.json(lessonsData);
});

app.post('/api/lessons', (req, res) => {
  const { title, level, summary, duration, question, options, correctIndex } =
    req.body || {};

  if (!title || !String(title).trim() || !summary || !String(summary).trim()) {
    return res.status(400).json({ error: 'Title and summary are required.' });
  }

  const newLesson = {
    id: `CRS-${Date.now().toString().slice(-4)}`,
    level: (level && String(level).trim()) || 'Beginner · Audio Guide',
    title: String(title).trim(),
    duration: (duration && String(duration).trim()) || '5 min listen',
    summary: String(summary).trim(),
    question:
      (question && String(question).trim()) ||
      'What is the main focus of this lesson?',
    options:
      Array.isArray(options) && options.length >= 2
        ? options
        : [
            'Independent learning and accessible understanding',
            'Skipping audio and visual clarity',
            'None of the above',
          ],
    correctIndex: typeof correctIndex === 'number' ? correctIndex : 0,
  };

  lessonsData = [...lessonsData, newLesson];
  res.status(201).json(newLesson);
});

app.get('/api/notifications', (req, res) => {
  res.json(notificationsData);
});

app.patch('/api/notifications/:id/read', (req, res) => {
  const { id } = req.params;
  notificationsData = notificationsData.map((n) =>
    n.id === id ? { ...n, isRead: true } : n
  );
  res.json({ ok: true, notifications: notificationsData });
});

app.post('/api/ai/ocr', (req, res) => {
  const { fileName, rawText } = req.body || {};
  if (rawText && String(rawText).trim()) {
    return res.json({
      text: String(rawText).trim(),
      source: 'direct-text',
    });
  }

  res.json({
    text:
      `Extracted text from "${fileName || 'uploaded file'}":\n\n` +
      'This response came from the SEE BEYOND backend OCR endpoint. ' +
      'Connect a real OCR engine (such as Tesseract or a Vision model) here for live document scanning.',
    source: 'backend-ocr-endpoint',
  });
});

app.post('/api/ai/vision', (req, res) => {
  const { imageName, question } = req.body || {};
  if (question && String(question).trim()) {
    return res.json({
      answer:
        `Backend AI Vision answer for "${String(question).trim()}" ` +
        `(image: ${imageName || 'uploaded photo'}): Connect a multimodal Vision API key on the server to analyze specific image details live.`,
    });
  }

  res.json({
    description:
      `Backend AI Vision description for "${imageName || 'uploaded photo'}": ` +
      'Scene analysis endpoint is active on the server. Connect a multimodal Vision model here to generate live visual descriptions.',
  });
});

app.listen(PORT, () => {
  console.log(`SEE BEYOND backend running on http://localhost:${PORT}`);
});