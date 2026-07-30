import Anthropic from '@anthropic-ai/sdk';
import { config } from '../config.js';

let client = null;

/** מחזיר לקוח Anthropic (אתחול עצל — כדי שהשרת יעלה גם בלי מפתח). */
export function getAnthropic() {
  if (!client) {
    if (!config.anthropicApiKey) throw new Error('ANTHROPIC_API_KEY לא הוגדר');
    client = new Anthropic({ apiKey: config.anthropicApiKey });
  }
  return client;
}

/**
 * שולף את טקסט ה-JSON מתשובת Claude (structured output) וממיר לאובייקט.
 * ב-output_config.format הבלוק הראשון מובטח להיות טקסט עם JSON תקין.
 */
export function parseJsonFromResponse(response) {
  const block = response.content.find((b) => b.type === 'text');
  if (!block) {
    throw new Error('לא התקבל תוכן טקסטואלי מ-Claude');
  }
  return JSON.parse(block.text);
}
