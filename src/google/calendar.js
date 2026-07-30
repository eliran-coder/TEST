import { google } from 'googleapis';
import { config } from '../config.js';
import { getOAuthClient } from './auth.js';

function calendarApi() {
  return google.calendar({ version: 'v3', auth: getOAuthClient() });
}

/**
 * יוצר אירוע ב-Google Calendar עם התראה (popup) במועד המבוקש.
 * זהו המנגנון שנותן התראה בשעה מדויקת — מה ש-Google Tasks לא מספק.
 *
 * @param {object} params
 * @param {string} params.title
 * @param {string} params.startIso - ISO datetime של תחילת האירוע
 * @param {string} [params.notes]
 * @param {number} [params.durationMinutes] - משך האירוע (ברירת מחדל 15 דק')
 * @param {number[]} [params.reminderMinutes] - כמה דקות לפני להתריע (ברירת מחדל: 0 = בזמן עצמו)
 */
export async function createCalendarEvent({
  title,
  startIso,
  notes,
  durationMinutes = 15,
  reminderMinutes = [0],
}) {
  const start = new Date(startIso);
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);

  const requestBody = {
    summary: title,
    description: notes || undefined,
    start: { dateTime: start.toISOString(), timeZone: config.timezone },
    end: { dateTime: end.toISOString(), timeZone: config.timezone },
    reminders: {
      useDefault: false,
      overrides: reminderMinutes.map((minutes) => ({ method: 'popup', minutes })),
    },
  };

  const res = await calendarApi().events.insert({
    calendarId: 'primary',
    requestBody,
  });
  return res.data;
}
