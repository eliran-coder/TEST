import OpenAI, { toFile } from 'openai';
import { config } from './config.js';

let client = null;
function getClient() {
  if (!client) {
    if (!config.openaiApiKey) throw new Error('OPENAI_API_KEY לא הוגדר');
    client = new OpenAI({ apiKey: config.openaiApiKey });
  }
  return client;
}

/**
 * שכבת תמלול מופשטת — כרגע מבוססת OpenAI Whisper.
 * הממשק הזה מכוון כך שיהיה קל להחליף בעתיד לספק אחר
 * (למשל AssemblyAI / Deepgram שתומכים בזיהוי דוברים).
 *
 * @param {Buffer} audioBuffer - בייטים של האודיו
 * @param {string} filename - שם קובץ עם סיומת נכונה (webm/m4a/mp3/wav...)
 * @param {object} [opts]
 * @param {boolean} [opts.verbose] - להחזיר מקטעים עם חותמות זמן
 * @returns {Promise<{text: string, segments?: Array}>}
 */
export async function transcribe(audioBuffer, filename, opts = {}) {
  const file = await toFile(audioBuffer, filename);

  const response = await getClient().audio.transcriptions.create({
    file,
    model: 'whisper-1',
    language: config.language, // 'he'
    response_format: opts.verbose ? 'verbose_json' : 'json',
    // רמז שמעודד תעתיק תקין של עברית ופיסוק
    prompt: 'תמלול בעברית עם פיסוק תקין.',
  });

  return {
    text: response.text,
    segments: response.segments,
  };
}
