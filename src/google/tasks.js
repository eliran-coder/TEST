import { google } from 'googleapis';
import { getOAuthClient } from './auth.js';

function tasksApi() {
  return google.tasks({ version: 'v1', auth: getOAuthClient() });
}

/**
 * יוצר משימה ב-Google Tasks.
 * הערה חשובה: ה-API של Google Tasks תומך רק בתאריך (due) — לא בשעה.
 * החלק של השעה בערך due מתעלמים ממנו. לכן להתראה בשעה מדויקת אנחנו
 * מייצרים במקביל אירוע ב-Google Calendar (ראה calendar.js).
 *
 * @param {object} params
 * @param {string} params.title
 * @param {string} [params.notes]
 * @param {string|null} [params.dueIso] - ISO datetime; רק חלק התאריך ישמר
 * @param {string} [params.tasklistId] - ברירת מחדל: הרשימה הראשית ('@default')
 */
export async function createTask({ title, notes, dueIso, tasklistId = '@default' }) {
  const requestBody = { title };
  if (notes) requestBody.notes = notes;
  if (dueIso) {
    // Google Tasks דורש RFC3339; חלק השעה מנוטרל אך חייב פורמט תקין
    requestBody.due = new Date(dueIso).toISOString();
  }

  const res = await tasksApi().tasks.insert({
    tasklist: tasklistId,
    requestBody,
  });
  return res.data;
}

/**
 * מוצא (או יוצר) רשימת משימות לפי שם. שימושי למשל ל"סיכומי ישיבות".
 */
export async function ensureTaskList(title) {
  const api = tasksApi();
  const { data } = await api.tasklists.list({ maxResults: 100 });
  const existing = (data.items || []).find((l) => l.title === title);
  if (existing) return existing.id;

  const created = await api.tasklists.insert({ requestBody: { title } });
  return created.data.id;
}
