import { Router } from 'express';
import multer from 'multer';
import { transcribe } from '../transcribe.js';
import { summarizeMeeting } from '../llm/summarizeMeeting.js';
import { createTask, ensureTaskList } from '../google/tasks.js';
import { isAuthorized } from '../google/auth.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

export const meetingsRouter = Router();

/**
 * POST /api/meetings
 * מקבל הקלטת ישיבה (field: "audio"), מתמלל, מסכם, ומחלץ משימות.
 * אופציונלי: createTasks=true יוצר משימות ב-Google Tasks עבור כל action item.
 */
meetingsRouter.post('/', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'לא התקבל קובץ אודיו' });
    }

    const filename = req.file.originalname || 'meeting.webm';
    const shouldCreateTasks = req.body.createTasks === 'true' || req.body.createTasks === true;

    // 1) תמלול (verbose כדי לקבל מקטעים לשימוש עתידי)
    const { text } = await transcribe(req.file.buffer, filename, { verbose: true });

    // 2) סיכום + חילוץ משימות
    const summary = await summarizeMeeting(text);

    // 3) יצירת משימות ב-Google Tasks (אופציונלי)
    let createdTasks = [];
    if (shouldCreateTasks && isAuthorized() && summary.actionItems?.length) {
      const listId = await ensureTaskList('סיכומי ישיבות');
      for (const item of summary.actionItems) {
        const ownerLabel = item.owner ? `אחראי: ${item.owner}` : 'אחראי: לא הוגדר';
        const task = await createTask({
          title: item.task,
          notes: `${ownerLabel}\n(מתוך: ${summary.title})`,
          dueIso: item.due || undefined,
          tasklistId: listId,
        });
        createdTasks.push({ id: task.id, title: task.title, owner: item.owner });
      }
    }

    res.json({
      transcript: text,
      summary,
      createdTasks,
    });
  } catch (err) {
    console.error('[meetings] error:', err);
    res.status(500).json({ error: err.message || 'שגיאה בעיבוד הישיבה' });
  }
});
