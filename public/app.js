// ===== מצב האפליקציה =====
let mode = 'reminder'; // 'reminder' | 'meeting'
let mediaRecorder = null;
let chunks = [];
let recording = false;
let timerInterval = null;
let startTime = 0;

const recordBtn = document.getElementById('record-btn');
const recordLabel = document.getElementById('record-label');
const timerEl = document.getElementById('timer');
const statusMsg = document.getElementById('status-msg');
const resultEl = document.getElementById('result');
const hintEl = document.getElementById('hint');
const googleStatus = document.getElementById('google-status');

const HINTS = {
  reminder: 'לחץ על הכפתור והכתב את התזכורת: מה צריך לעשות ומתי.',
  meeting: 'הקלט את הישיבה. בתחילתה כל משתתף מציג את עצמו בשמו.',
};

// ===== מעבר בין טאבים =====
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    if (recording) return;
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    mode = tab.dataset.mode;
    hintEl.textContent = HINTS[mode];
    resultEl.hidden = true;
    statusMsg.textContent = '';
  });
});

// ===== סטטוס חיבור ל-Google =====
async function checkGoogleStatus() {
  try {
    const res = await fetch('/auth/status');
    const { authorized } = await res.json();
    if (authorized) {
      googleStatus.innerHTML = '<span class="connected">✅ מחובר ל-Google</span>';
    } else {
      googleStatus.innerHTML = '<a href="/auth/google">🔗 התחבר ל-Google</a>';
    }
  } catch {
    googleStatus.innerHTML = '<a href="/auth/google">🔗 התחבר ל-Google</a>';
  }
}
checkGoogleStatus();

// ===== הקלטה =====
recordBtn.addEventListener('click', async () => {
  if (recording) {
    stopRecording();
  } else {
    await startRecording();
  }
});

async function startRecording() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    chunks = [];
    mediaRecorder = new MediaRecorder(stream);

    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    mediaRecorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: mediaRecorder.mimeType || 'audio/webm' });
      uploadAudio(blob);
    };

    mediaRecorder.start();
    recording = true;
    recordBtn.classList.add('recording');
    recordLabel.textContent = 'עצור ושלח';
    resultEl.hidden = true;
    statusMsg.textContent = '';
    startTimer();
  } catch (err) {
    statusMsg.className = 'status-msg error';
    statusMsg.textContent = 'לא ניתן לגשת למיקרופון: ' + err.message;
  }
}

function stopRecording() {
  if (mediaRecorder && recording) {
    mediaRecorder.stop();
    recording = false;
    recordBtn.classList.remove('recording');
    recordBtn.disabled = true;
    recordLabel.textContent = 'מעבד...';
    stopTimer();
  }
}

// ===== טיימר =====
function startTimer() {
  startTime = Date.now();
  timerEl.hidden = false;
  timerEl.textContent = '00:00';
  timerInterval = setInterval(() => {
    const s = Math.floor((Date.now() - startTime) / 1000);
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    timerEl.textContent = `${mm}:${ss}`;
  }, 500);
}
function stopTimer() {
  clearInterval(timerInterval);
  timerEl.hidden = true;
}

// ===== שליחה לשרת =====
async function uploadAudio(blob) {
  const ext = (blob.type.split('/')[1] || 'webm').split(';')[0];
  const form = new FormData();
  form.append('audio', blob, `recording.${ext}`);

  const endpoint = mode === 'reminder' ? '/api/reminders' : '/api/meetings';
  if (mode === 'meeting') form.append('createTasks', 'true');

  statusMsg.className = 'status-msg';
  statusMsg.innerHTML = '<span class="spinner"></span> מתמלל ומעבד...';

  try {
    const res = await fetch(endpoint, { method: 'POST', body: form });
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || 'שגיאת שרת');
    }

    statusMsg.textContent = '';
    if (mode === 'reminder') renderReminder(data);
    else renderMeeting(data);
  } catch (err) {
    statusMsg.className = 'status-msg error';
    statusMsg.textContent = 'שגיאה: ' + err.message;
  } finally {
    recordBtn.disabled = false;
    recordLabel.textContent = 'התחל הקלטה';
  }
}

// ===== הצגת תוצאות =====
function esc(s) {
  return String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
}

function formatDateTime(iso, hasTime) {
  if (!iso) return 'ללא מועד';
  const d = new Date(iso);
  const opts = hasTime
    ? { dateStyle: 'full', timeStyle: 'short' }
    : { dateStyle: 'full' };
  return d.toLocaleString('he-IL', opts);
}

function renderReminder(data) {
  const r = data.reminder;
  let html = '';

  if (!data.created) {
    html += `<div class="block"><strong>⚠️ ${esc(data.message)}</strong></div>`;
  } else {
    html += `<span class="badge">✅ נוצרה תזכורת</span>`;
  }

  html += `<div class="block"><h3>${esc(r.title)}</h3>`;
  html += `<div class="label">מועד</div><div>${esc(formatDateTime(r.datetime, r.hasTime))}</div></div>`;

  if (r.notes) {
    html += `<div class="block"><div class="label">הערות</div><div>${esc(r.notes)}</div></div>`;
  }
  if (data.event?.htmlLink) {
    html += `<div class="block"><a href="${esc(data.event.htmlLink)}" target="_blank">📅 פתח ביומן Google</a></div>`;
  }
  html += `<div class="block"><div class="label">תמלול</div><div class="transcript">"${esc(data.transcript)}"</div></div>`;

  resultEl.innerHTML = html;
  resultEl.hidden = false;
}

function renderMeeting(data) {
  const s = data.summary;
  let html = `<h3>${esc(s.title)}</h3>`;

  if (s.participants?.length) {
    html += `<div class="block"><div class="label">משתתפים</div><div>${s.participants.map(esc).join(', ')}</div></div>`;
  }

  html += `<div class="block"><div class="label">סיכום</div><div>${esc(s.summary).replace(/\n/g, '<br>')}</div></div>`;

  if (s.decisions?.length) {
    html += `<div class="block"><div class="label">החלטות</div><ul>${s.decisions.map((d) => `<li>${esc(d)}</li>`).join('')}</ul></div>`;
  }

  if (s.actionItems?.length) {
    html += `<div class="block"><div class="label">משימות לביצוע</div><ul>`;
    for (const item of s.actionItems) {
      const owner = item.owner ? ` <span class="owner">(${esc(item.owner)})</span>` : '';
      const due = item.due ? ` — עד ${esc(formatDateTime(item.due, true))}` : '';
      html += `<li>${esc(item.task)}${owner}${due}</li>`;
    }
    html += `</ul></div>`;
  }

  if (data.createdTasks?.length) {
    html += `<div class="block"><span class="badge">✅ נוצרו ${data.createdTasks.length} משימות ב-Google Tasks</span></div>`;
  }

  html += `<div class="block"><div class="label">תמלול מלא</div><div class="transcript">"${esc(data.transcript)}"</div></div>`;

  resultEl.innerHTML = html;
  resultEl.hidden = false;
}

// ===== Service Worker =====
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
