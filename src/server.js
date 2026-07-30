import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from './config.js';
import { authRouter } from './routes/auth.routes.js';
import { remindersRouter } from './routes/reminders.routes.js';
import { meetingsRouter } from './routes/meetings.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();

app.use(express.json());

// API
app.use('/auth', authRouter);
app.use('/api/reminders', remindersRouter);
app.use('/api/meetings', meetingsRouter);

// בריאות
app.get('/healthz', (req, res) => res.json({ ok: true }));

// PWA — קבצים סטטיים
app.use(express.static(path.join(__dirname, '..', 'public')));

app.listen(config.port, () => {
  console.log(`\n🎙️  מערכת תזכורות קוליות פועלת: http://localhost:${config.port}`);
  console.log(`    אזור זמן: ${config.timezone} | מודל: ${config.claudeModel}\n`);
});
