import { config } from '../config.js';
import { getAnthropic, parseJsonFromResponse } from './anthropicClient.js';

const REMINDER_SCHEMA = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'תוכן התזכורת בתמצית — מה צריך לעשות. בעברית.',
    },
    datetime: {
      type: ['string', 'null'],
      description:
        'מועד התזכורת בפורמט ISO 8601 עם היסט אזור זמן (למשל 2026-07-31T15:00:00+03:00). null אם לא צוין מועד.',
    },
    hasTime: {
      type: 'boolean',
      description: 'true אם המשתמש ציין שעה מפורשת, false אם רק תאריך/יום.',
    },
    notes: {
      type: ['string', 'null'],
      description: 'פרטים נוספים אם הוזכרו, אחרת null.',
    },
    needsClarification: {
      type: 'boolean',
      description: 'true אם ההקלטה עמומה מדי כדי להפיק תזכורת אמינה.',
    },
    clarification: {
      type: ['string', 'null'],
      description: 'אם needsClarification=true — שאלת הבהרה קצרה בעברית, אחרת null.',
    },
  },
  required: ['title', 'datetime', 'hasTime', 'notes', 'needsClarification', 'clarification'],
  additionalProperties: false,
};

/**
 * ממיר תמלול קולי חופשי לתזכורת מובנית עם תאריך/שעה.
 * @param {string} transcript - הטקסט המתומלל
 * @param {Date} [now] - הזמן הנוכחי (להזרקת בדיקות)
 */
export async function parseReminder(transcript, now = new Date()) {
  const nowIso = now.toLocaleString('sv-SE', { timeZone: config.timezone }).replace(' ', 'T');
  const weekday = now.toLocaleDateString('he-IL', { weekday: 'long', timeZone: config.timezone });

  const system = `אתה עוזר שממיר הודעות קוליות בעברית לתזכורות מובנות.
המשתמש מכתיב תזכורת שכוללת מה לעשות ומתי.

כללי פענוח זמן:
- אזור הזמן הוא ${config.timezone}.
- עכשיו: ${nowIso} (יום ${weekday}).
- פענח ביטויים יחסיים ("מחר", "מחרתיים", "עוד שעתיים", "בעוד שבוע", "ביום ראשון הבא", "בשעה שלוש").
- אם צוינה שעה — קבע אותה. אם צוין רק יום ללא שעה — קבע 09:00 בבוקר וסמן hasTime=false.
- אם לא צוין מועד כלל — datetime=null.
- החזר תמיד datetime עם היסט אזור זמן מלא.
- אל תמציא פרטים שלא נאמרו.`;

  const response = await getAnthropic().messages.create({
    model: config.claudeModel,
    max_tokens: 1024,
    system,
    output_config: {
      format: { type: 'json_schema', schema: REMINDER_SCHEMA },
    },
    messages: [
      {
        role: 'user',
        content: `הפק תזכורת מתוך ההקלטה הבאה:\n\n"${transcript}"`,
      },
    ],
  });

  return parseJsonFromResponse(response);
}
