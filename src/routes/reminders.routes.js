import { Router } from 'express';
import multer from 'multer';
import { transcribe } from '../transcribe.js';
import { parseReminder } from '../llm/parseReminder.js';
import { createTask } from '../google/tasks.js';
import { createCalendarEvent } from '../google/calendar.js';
import { isAuthorized } from '../google/auth.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

export const remindersRouter = Router();

/**
 * POST /api/reminders
 * מקבל קובץ אודיו (field: "audio"), מתמלל, מפענח לתזכורת,
 * ויוצר משימה ב-Tasks + אירוע ב-Calendar עם התראה.
 */
remindersRouter.post('/', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'לא התקבל קובץ אודיו' });
    }
    if (!isAuthorized()) {
      return res.status(401).json({ error: 'לא מחובר ל-Google. חבר חשבון תחילה.' });
    }

    const filename = req.file.originalname || 'audio.webm';

    // 1) תמלול
    const { text } = await transcribe(req.file.buffer, filename);

    // 2) פענוח לתזכורת מובנית
    const reminder = await parseReminder(text);

    if (reminder.needsClarification) {
      return res.json({
        transcript: text,
        reminder,
        created: false,
        message: reminder.clarification || 'ההקלטה לא הייתה ברורה מספיק.',
      });
    }

    // 3) יצירת משימה + אירוע התראה
    const notes = reminder.notes || undefined;
    const task = await createTask({
      title: reminder.title,
      notes,
      dueIso: reminder.datetime,
    });

    let event = null;
    if (reminder.datetime && reminder.hasTime) {
      event = await createCalendarEvent({
        title: reminder.title,
        startIso: reminder.datetime,
        notes,
      });
    }

    res.json({
      transcript: text,
      reminder,
      created: true,
      task: { id: task.id, title: task.title },
      event: event ? { id: event.id, htmlLink: event.htmlLink } : null,
    });
  } catch (err) {
    console.error('[reminders] error:', err);
    res.status(500).json({ error: err.message || 'שגיאה בעיבוד התזכורת' });
  }
});
