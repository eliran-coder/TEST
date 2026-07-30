import { config } from '../config.js';
import { getAnthropic, parseJsonFromResponse } from './anthropicClient.js';

const MEETING_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'כותרת קצרה לישיבה בעברית.' },
    participants: {
      type: 'array',
      description: 'שמות המשתתפים שזוהו מההצגה העצמית בתחילת הישיבה.',
      items: { type: 'string' },
    },
    summary: {
      type: 'string',
      description: 'סיכום תמציתי של הדיון בעברית — מספר פסקאות קצרות.',
    },
    decisions: {
      type: 'array',
      description: 'החלטות שהתקבלו בדיון.',
      items: { type: 'string' },
    },
    actionItems: {
      type: 'array',
      description: 'משימות לביצוע.',
      items: {
        type: 'object',
        properties: {
          task: { type: 'string', description: 'תיאור המשימה בעברית.' },
          owner: {
            type: ['string', 'null'],
            description: 'שם המשתתף האחראי (מתוך participants), או null אם לא ברור.',
          },
          due: {
            type: ['string', 'null'],
            description: 'תאריך יעד בפורמט ISO 8601 אם הוזכר, אחרת null.',
          },
        },
        required: ['task', 'owner', 'due'],
        additionalProperties: false,
      },
    },
  },
  required: ['title', 'participants', 'summary', 'decisions', 'actionItems'],
  additionalProperties: false,
};

/**
 * מפיק סיכום ישיבה תמציתי הכולל משימות ושיוך לדוברים.
 *
 * שים לב: תמלול Whisper אינו כולל תיוג דוברים אמיתי (voice fingerprinting).
 * בגרסה הבסיסית השיוך נעשה על סמך ההקשר הטקסטואלי — כל משתתף מציג את עצמו
 * בתחילת הישיבה, ו-Claude משייך משימות לפי מי שדיבר/הוזכר בהקשר.
 * לשיוך קולי מדויק יש לחבר ספק דיאריזציה (ראה README).
 *
 * @param {string} transcript - התמלול המלא של הישיבה
 */
export async function summarizeMeeting(transcript) {
  const system = `אתה עוזר שמסכם ישיבות ודיונים בעברית.

בתחילת הישיבה כל משתתף מציג את עצמו בשמו. משימתך:
1. זהה את שמות המשתתפים מההצגה העצמית.
2. כתוב סיכום תמציתי וברור של הדיון.
3. חלץ את ההחלטות שהתקבלו.
4. חלץ משימות לביצוע, ולכל משימה שייך את המשתתף האחראי (owner) מתוך רשימת המשתתפים,
   על סמך ההקשר — מי קיבל על עצמו את המשימה או למי היא הופנתה.
   אם לא ניתן לקבוע בוודאות — owner=null.

כתוב הכל בעברית תקינה. אל תמציא מידע שלא נאמר.`;

  const response = await getAnthropic().messages.create({
    model: config.claudeModel,
    max_tokens: 4096,
    system,
    output_config: {
      format: { type: 'json_schema', schema: MEETING_SCHEMA },
    },
    messages: [
      {
        role: 'user',
        content: `הפק סיכום מהתמלול הבא של ישיבה:\n\n"""\n${transcript}\n"""`,
      },
    ],
  });

  return parseJsonFromResponse(response);
}
