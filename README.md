# 🎙️ תזכורות קוליות + סיכום ישיבות (עברית)

מערכת שבלחיצת כפתור אחת בטלפון (סמסונג / כל דפדפן) מקליטה הודעה קולית בעברית,
מתמללת אותה, ומייצרת ממנה **תזכורת אוטומטית** ב-Google Tasks + אירוע עם **התראה בשעה מדויקת** ב-Google Calendar.

בנוסף — שכבה שנייה: הקלטת **ישיבות ודיונים** והפקת **סיכום תמציתי** הכולל משימות לביצוע ושיוך לדוברים (על סמך הצגה עצמית בתחילת הישיבה).

---

## איך זה עובד

```
📱 PWA (כפתור הקלטה)  →  🖥️ שרת Node/Express
                              ├─ תמלול עברית: OpenAI Whisper
                              ├─ הבנת תוכן: Claude (Anthropic)
                              ├─ Google Tasks   → יצירת המשימה
                              └─ Google Calendar → אירוע + התראה בשעה
```

**למה גם Tasks וגם Calendar?**
ה-API של Google Tasks תומך רק ב**תאריך** — לא בשעה ולא בהתראה מתוזמנת.
לכן כדי לקבל התראה בשעה המדויקת שהקלטת, נוצר במקביל אירוע ב-Google Calendar עם reminder.

---

## דרישות מקדימות

1. **Node.js 20+**
2. **מפתח OpenAI** (לתמלול Whisper) — https://platform.openai.com
3. **מפתח Anthropic** (Claude) — https://console.anthropic.com
4. **פרויקט Google Cloud** עם OAuth (ראה למטה)

---

## הגדרת Google Cloud (חד-פעמי)

1. היכנס ל-https://console.cloud.google.com וצור פרויקט.
2. תחת **APIs & Services → Library** הפעל:
   - **Google Tasks API**
   - **Google Calendar API**
3. תחת **APIs & Services → OAuth consent screen**:
   - סוג: External, מלא שם אפליקציה ואימייל.
   - תחת **Test users** הוסף את כתובת הג'ימייל שלך.
4. תחת **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**
   - תחת **Authorized redirect URIs** הוסף בדיוק:
     - מקומי: `http://localhost:3000/auth/google/callback`
     - בענן: `https://<your-app>.onrender.com/auth/google/callback`
5. העתק את **Client ID** ו-**Client Secret** לקובץ `.env`.

---

## התקנה והרצה מקומית

```bash
npm install
cp .env.example .env
# ערוך את .env והכנס את כל המפתחות
npm start
```

פתח את http://localhost:3000, לחץ **🔗 התחבר ל-Google**, אשר הרשאות, וחזור לאפליקציה.

> ⚠️ גישה למיקרופון בדפדפן דורשת HTTPS — **מלבד** `localhost` שמותר גם ב-HTTP.
> כדי לבדוק מהטלפון מול השרת המקומי, השתמש במנהרה (למשל `ngrok http 3000`)
> ועדכן את `GOOGLE_REDIRECT_URI` בהתאם.

---

## פריסה לענן (Render — מומלץ להתחלה)

1. דחוף את הריפו ל-GitHub (הענף `claude/voice-reminders-google-tasks-xqqir9`).
2. ב-https://render.com צור **New → Web Service** וחבר את הריפו.
   Render יזהה את `render.yaml` אוטומטית.
3. הגדר את משתני הסביבה (Environment) בלוח של Render:
   `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
   ו-`GOOGLE_REDIRECT_URI=https://<your-app>.onrender.com/auth/google/callback`.
4. הוסף את אותו redirect URI גם ב-Google Cloud Credentials.
5. פתח את כתובת ה-HTTPS מהטלפון, התחבר ל-Google, ולחץ **הוסף למסך הבית** (התקנה כ-PWA).

> **הערה על אחסון האסימונים:** בגרסה הבסיסית אסימוני Google נשמרים בקובץ `token.json`
> על הדיסק. ב-Render (תוכנית חינם) הדיסק ארעי, כך שאחרי השבתה ממושכת ייתכן שתצטרך
> להתחבר מחדש. לשימוש קבוע — הוסף Persistent Disk או מסד נתונים (ראה "שיפורים עתידיים").

---

## שימוש

### תזכורת
1. בחר בטאב **תזכורת**.
2. לחץ על הכפתור והכתב, למשל: *"תזכיר לי מחר בשלוש אחר הצהריים להתקשר לרואה חשבון"*.
3. לחץ שוב לעצירה. המערכת תתמלל, תבין את המועד, ותיצור:
   - משימה ב-Google Tasks
   - אירוע ב-Google Calendar עם התראה בשעה שהוקלטה

### סיכום ישיבה
1. בחר בטאב **סיכום ישיבה**.
2. בתחילת הישיבה, בקש מכל משתתף להציג את עצמו בשמו.
3. הקלט את הדיון. בסיום תקבל סיכום, החלטות, ומשימות משויכות למשתתפים,
   והמשימות ייווצרו ברשימת "סיכומי ישיבות" ב-Google Tasks.

---

## מבנה הפרויקט

```
src/
  server.js               נקודת כניסה + הגשת ה-PWA
  config.js               טעינת משתני סביבה
  transcribe.js           תמלול Whisper (שכבה מופשטת וניתנת להחלפה)
  llm/
    parseReminder.js      הודעה קולית → תזכורת מובנית (Claude)
    summarizeMeeting.js   תמלול ישיבה → סיכום + משימות (Claude)
  google/
    auth.js               OAuth2 + שמירת אסימונים
    tasks.js              Google Tasks API
    calendar.js           Google Calendar API
  routes/                 נקודות ה-API
public/                   ה-PWA (HTML/CSS/JS/manifest/service worker)
```

---

## מגבלות ידועות (בגרסה הבסיסית)

- **זיהוי דוברים בישיבות** אינו מבוסס טביעת קול אמיתית. Whisper מחזיר טקסט בלבד,
  והשיוך למשתתפים נעשה לפי ההקשר הטקסטואלי (מי הציג את עצמו, מי קיבל משימה).
  לשיוך קולי מדויק ראה "שיפורים עתידיים".
- **אורך הקלטה:** ה-API של Whisper מוגבל ל-25MB לקובץ. הקלטות ארוכות מאוד
  ידרשו חיתוך לקטעים (טרם מיושם).
- **אחסון אסימונים** בקובץ מקומי (חד-משתמשי).

---

## שיפורים עתידיים (השלב הבא)

- **דיאריזציה קולית אמיתית** — חיבור ספק שמחזיר מקטעים לפי דובר
  (AssemblyAI / Deepgram / pyannote), ואז שיוך שם-קול לכל משתתף לפי ההצגה העצמית.
- **חיתוך אוטומטי** של הקלטות ארוכות מ-25MB.
- **מסד נתונים** לאסימונים ולהיסטוריית תזכורות (במקום קובץ).
- **ריבוי משתמשים** עם התחברות.
- **התראת Push** ישירה לטלפון (Web Push) בנוסף להתראת היומן.
- **עריכה/אישור** לפני יצירה כשההקלטה עמומה.
