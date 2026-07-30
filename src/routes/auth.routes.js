import { Router } from 'express';
import { getAuthUrl, handleCallback, isAuthorized } from '../google/auth.js';

export const authRouter = Router();

// סטטוס חיבור ל-Google — ה-PWA בודק את זה בטעינה
authRouter.get('/status', (req, res) => {
  res.json({ authorized: isAuthorized() });
});

// התחלת זרימת OAuth
authRouter.get('/google', (req, res) => {
  res.redirect(getAuthUrl());
});

// חזרה מ-Google עם code
authRouter.get('/google/callback', async (req, res) => {
  const { code, error } = req.query;
  if (error) {
    return res.status(400).send(`שגיאת הרשאה: ${error}`);
  }
  if (!code) {
    return res.status(400).send('חסר code בבקשה');
  }
  try {
    await handleCallback(code);
    res.send(
      '<html dir="rtl"><body style="font-family:sans-serif;text-align:center;padding:40px">' +
        '<h2>✅ החיבור ל-Google הושלם</h2><p>אפשר לחזור לאפליקציה.</p>' +
        '<a href="/">חזרה לאפליקציה</a></body></html>'
    );
  } catch (err) {
    console.error('[auth] callback error:', err);
    res.status(500).send('שגיאה בהשלמת ההרשאה: ' + err.message);
  }
});
