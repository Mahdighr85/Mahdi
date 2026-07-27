/* ============================================================================
   ⚠️ قبل از دیپلوی: این تغییرات را یک‌بار روی دیتابیس D1 اجرا کن (Migration)
   می‌توانی این دستورات را در Cloudflare Dashboard > D1 > Console اجرا کنی
   (اگر ستونی از قبل وجود داشت، خطای آن را نادیده بگیر و بقیه را اجرا کن):

   ALTER TABLE tasks ADD COLUMN created_by   TEXT DEFAULT '';
   ALTER TABLE tasks ADD COLUMN created_at   TEXT DEFAULT '';
   ALTER TABLE tasks ADD COLUMN stage_start  TEXT DEFAULT '';
   ALTER TABLE tasks ADD COLUMN note_file_id TEXT DEFAULT '';
   ALTER TABLE tasks ADD COLUMN type_file_id TEXT DEFAULT '';
   ALTER TABLE tasks ADD COLUMN edit_file_id TEXT DEFAULT '';
   ALTER TABLE tasks ADD COLUMN late_flag    INTEGER DEFAULT 0;
   ALTER TABLE tasks ADD COLUMN note_files TEXT DEFAULT '[]';
   ALTER TABLE tasks ADD COLUMN type_files TEXT DEFAULT '[]';
   ALTER TABLE tasks ADD COLUMN edit_files TEXT DEFAULT '[]';
   ALTER TABLE tasks ADD COLUMN subject  TEXT DEFAULT '';
   ALTER TABLE tasks ADD COLUMN priority INTEGER DEFAULT 0;

   ALTER TABLE users ADD COLUMN mute_reminders INTEGER DEFAULT 0; -- دیگر استفاده نمی‌شود (قابلیت قطع یادآوری حذف شد)
   ALTER TABLE users ADD COLUMN suspended      INTEGER DEFAULT 0;
   ALTER TABLE users ADD COLUMN chosen_emoji   TEXT DEFAULT '';
   ALTER TABLE users ADD COLUMN photo_file_id  TEXT DEFAULT ''; -- 🆕 عکس پروفایل عمومی کاربر (file_id تلگرام)

   CREATE TABLE IF NOT EXISTS activity_log (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     task_id INTEGER, task_title TEXT, username TEXT, phase TEXT,
     action TEXT, delta INTEGER, detail TEXT, created_at TEXT
   );
   CREATE INDEX IF NOT EXISTS idx_activity_username ON activity_log(username);

   -- جدول تنظیمات عمومی (برای لیست موضوعات/دروس از پیش تعریف‌شده):
   CREATE TABLE IF NOT EXISTS settings (
     key TEXT PRIMARY KEY,
     value TEXT
   );

   -- جدول جدید این نسخه: برای «رسید خوانده‌شدن» پیام‌های مستقیم بین اعضا
   -- (این جدول حالا برای پیام‌های بین اعضا و همچنین پیام‌های کاربران مهمان
   --  با ادمین‌ها استفاده می‌شود؛ برای مهمان‌ها از شناسه‌ی «guest:<chatId>»
   --  به‌جای یوزرنیم در ستون from_username/to_username استفاده می‌شود، پس
   --  نیازی به تغییر ساختار جدول نیست)
   CREATE TABLE IF NOT EXISTS unread_dms (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     from_username TEXT, to_username TEXT, preview TEXT, created_at TEXT
   );
   CREATE INDEX IF NOT EXISTS idx_unread_dms_to ON unread_dms(to_username);

   ⚠️ مهلت‌ها: سرگروه فقط «تعداد روز باقی‌مانده از امروز» را وارد می‌کند و ربات
   خودش تاریخ را محاسبه و به شمسی نمایش می‌دهد.

   ⚠️ گزارش دوره‌ای (بخش «📄 دریافت گزارش») به‌صورت فایل HTML ارسال می‌شود، نه
   PDF واقعی — چون ساخت PDF با فونت فارسی/عربی به یک کتابخانه یا سرویس رندر
   خارجی نیاز دارد که در یک Cloudflare Worker تک‌فایلی (بدون npm/بیلد) در
   دسترس نیست. فایل HTML همان ظاهر و رنگ‌بندی را دارد و با یک کلیک
   (Print > Save as PDF در مرورگر) قابل تبدیل به PDF واقعی است.
   🆕 در این نسخه، داخل گزارش HTML به‌جای یوزرنیم افراد، نام و نام خانوادگی
   ثبت‌شده‌ی آن‌ها نمایش داده می‌شود تا هویت مسئول هر بخش برای خواننده گزارش
   کاملاً روشن باشد.

   ⚠️ گزارش هفتگی هر شنبه (UTC) ارسال می‌شود؛ برای تغییر روز، مقدار
   getUTCDay() در maybeSendWeeklyReport را عوض کن.

   ============================= رفع باگ در این نسخه =============================
   🐞 رفع باگ «با زدن مدیریت اعضا > لیست همه اعضا هیچی نشون داده نمی‌شه»:
      علت این بود که در تابع sendAdminUserListConsolidated، یوزرنیم خام کاربران
      (u.username) بدون عبور از mdSafe() مستقیم داخل متنی با parse_mode=Markdown
      قرار می‌گرفت. اگر حتی یکی از یوزرنیم‌های داخل دیتابیس شامل آندرلاین «_»
      بود (که خیلی رایج است، مثل ali_r)، تلگرام کل پیام را با خطا رد می‌کرد و
      چون telegramApi خطای تلگرام را بررسی/لاگ نمی‌کرد، این خطا کاملاً بی‌صدا
      بود و کاربر فقط می‌دید «هیچی نشون داده نمیشه».
      همین باگ (استفاده از مقدار خام و ایمن‌نشده در متن Markdown) در چند نقطه‌ی
      دیگر هم که قبلاً اصلاح نشده بود پیدا و برطرف شد (نمایش یوزرنیم در منوی
      اصلی، پروفایل، جزئیات کاربر ادمین، پیام‌های مستقیم، تاریخچه کاربر،
      گزارش‌های ورود/ساخت کاربر و...).
      علاوه بر این، حالا telegramApi خطاهای غیر-200 تلگرام را در کنسول Worker
      لاگ می‌کند (console.error) تا در آینده چنین مشکلاتی دیگر کاملاً بی‌صدا
      نمانند و با Cloudflare Dashboard > Logs قابل ردیابی باشند.
      همچنین برای اینکه دستور «/یوزرنیم» ادمین (برای دیدن جزئیات یک کاربر) حتی
      وقتی یوزرنیم واقعی شامل کاراکتر ویژه است هم کار کند، یک فال‌بک اضافه شد.

   🆕 جدید در این نسخه:
      1) پیام‌های کاربران «مهمان» (بدون لاگین) به ادمین‌ها حالا با یک دکمه
         شیشه‌ای «↩️ پاسخ» همراه است؛ با زدن آن، ادمین می‌تواند مستقیماً برای
         همان کاربر مهمان (بدون نیاز به یوزرنیم/حساب) پاسخ بنویسد.
      2) رسید خوانده‌شدن حالا برای مکالمات ادمین↔مهمان هم کار می‌کند: وقتی
         مهمان دوباره با ربات تعامل کند، به ادمین اطلاع داده می‌شود پیامش
         خوانده شده، و وقتی ادمین با ربات تعامل کند، به مهمان اطلاع داده
         می‌شود که پیامش توسط ادمین دیده شده.
      3) در گزارش HTML («📄 دریافت گزارش») به‌جای یوزرنیم افراد، نام و نام
         خانوادگی آن‌ها نمایش داده می‌شود.
      4) پروفایل عمومی: هر عضو می‌تواند برای خودش یک عکس پروفایل ثبت کند.
         در جدول رتبه‌بندی، جلوی اسم هرکس شناسه‌ی /یوزرنیم او هم نمایش داده
         می‌شود؛ با فرستادن آن (یا لمس‌کردنش)، سایر اعضای لاگین‌کرده می‌توانند
         عکس پروفایل و چند آمار کلی (نه‌چندان خصوصی) او را ببینند.
      5) کاربران مهمان هم می‌توانند بعد از دریافت پاسخ ادمین، دوباره به همان
         ادمین «پاسخ سریع» بدهند و مکالمه‌ی دوطرفه بدون نیاز به حساب کاربری
         ادامه پیدا کند.
   ============================================================================ */

const TOKEN = "";
const MAIN_GROUP_ID = "-1001961662367";
const ADMIN_USERNAME = "Mahdinal";

globalThis.sessionState = globalThis.sessionState || {};

// ============================= خودترمیمی ساختار دیتابیس (Auto-Migration) =============================
// 🐞 رفع باگ «خطایی پیش اومده» هنگام تعریف پروژه جدید یا ارسال فایل:
// علت اصلی این بود که ستون‌های جدید (مثل note_submitted/type_submitted/edit_submitted
// که برای قابلیت «منتظر ماندن برای همه مسئولین یک مرحله» لازم است) فقط در کامنت
// بالای فایل مستند شده بودند و باید دستی در D1 Console اجرا می‌شدند؛ اگر این کار
// انجام نمی‌شد، هر INSERT/UPDATE که به این ستون‌ها اشاره می‌کرد با خطای SQLite
// («no such column») شکست می‌خورد و چون این خطا داخل try/catch کلی handleMessage/
// handleCallback گرفته می‌شد، فقط پیام عمومی «خطایی در پردازش درخواست...» دیده می‌شد.
// برای اینکه این مشکل هرگز دوباره تکرار نشود، حالا خود ورکر در همان اولین درخواست
// (روی هر instance جدید) تمام دستورات Migration را خودش امن (idempotent) اجرا
// می‌کند؛ اگر ستون/جدولی از قبل وجود داشته باشد، خطای «تکراری بودن» را نادیده
// می‌گیرد و ادامه می‌دهد. دیگر نیازی به اجرای دستی در Cloudflare Dashboard نیست.
const SCHEMA_STATEMENTS = [
  "ALTER TABLE tasks ADD COLUMN created_by   TEXT DEFAULT ''",
  "ALTER TABLE tasks ADD COLUMN created_at   TEXT DEFAULT ''",
  "ALTER TABLE tasks ADD COLUMN stage_start  TEXT DEFAULT ''",
  "ALTER TABLE tasks ADD COLUMN note_file_id TEXT DEFAULT ''",
  "ALTER TABLE tasks ADD COLUMN type_file_id TEXT DEFAULT ''",
  "ALTER TABLE tasks ADD COLUMN edit_file_id TEXT DEFAULT ''",
  "ALTER TABLE tasks ADD COLUMN late_flag    INTEGER DEFAULT 0",
  "ALTER TABLE tasks ADD COLUMN note_files TEXT DEFAULT '[]'",
  "ALTER TABLE tasks ADD COLUMN type_files TEXT DEFAULT '[]'",
  "ALTER TABLE tasks ADD COLUMN edit_files TEXT DEFAULT '[]'",
  "ALTER TABLE tasks ADD COLUMN subject  TEXT DEFAULT ''",
  "ALTER TABLE tasks ADD COLUMN priority INTEGER DEFAULT 0",
  // 🆕 ستون‌های تازه‌ی این نسخه (برای «منتظر تحویل همه‌ی مسئولین یک مرحله»)
  "ALTER TABLE tasks ADD COLUMN note_submitted TEXT DEFAULT ''",
  "ALTER TABLE tasks ADD COLUMN type_submitted TEXT DEFAULT ''",
  "ALTER TABLE tasks ADD COLUMN edit_submitted TEXT DEFAULT ''",
  "ALTER TABLE users ADD COLUMN mute_reminders INTEGER DEFAULT 0",
  "ALTER TABLE users ADD COLUMN suspended      INTEGER DEFAULT 0",
  "ALTER TABLE users ADD COLUMN chosen_emoji   TEXT DEFAULT ''",
  "ALTER TABLE users ADD COLUMN photo_file_id  TEXT DEFAULT ''",
  `CREATE TABLE IF NOT EXISTS activity_log (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     task_id INTEGER, task_title TEXT, username TEXT, phase TEXT,
     action TEXT, delta INTEGER, detail TEXT, created_at TEXT
   )`,
  "CREATE INDEX IF NOT EXISTS idx_activity_username ON activity_log(username)",
  `CREATE TABLE IF NOT EXISTS settings (
     key TEXT PRIMARY KEY,
     value TEXT
   )`,
  `CREATE TABLE IF NOT EXISTS unread_dms (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     from_username TEXT, to_username TEXT, preview TEXT, created_at TEXT
   )`,
  "CREATE INDEX IF NOT EXISTS idx_unread_dms_to ON unread_dms(to_username)",
  // 🆕 جدول درخواست‌های کمک گروهی (وقتی کمک از همه‌ی هم‌نقش‌ها + ادمین‌ها خواسته
  // می‌شود)؛ status='open' تا وقتی کسی نپذیرفته، سپس 'accepted'. با شرط
  // WHERE status='open' در UPDATE، فقط اولین نفری که بزند برنده می‌شود.
  `CREATE TABLE IF NOT EXISTS help_requests (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     task_id INTEGER, phase TEXT, requester TEXT, urgency TEXT,
     status TEXT DEFAULT 'open', accepted_by TEXT, created_at TEXT
   )`
];
let schemaEnsured = false;
async function ensureSchema(env) {
  if (schemaEnsured) return;
  for (const stmt of SCHEMA_STATEMENTS) {
    try { await env.DB.prepare(stmt).run(); } catch (e) { /* ستون/جدول از قبل وجود دارد یا قابل ساخت نیست، صرف‌نظر کن */ }
  }
  schemaEnsured = true;
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === "POST") {
      try {
        const payload = await request.json();
        await ensureSchema(env);
        if (payload.message) ctx.waitUntil(handleMessage(payload.message, env));
        else if (payload.callback_query) ctx.waitUntil(handleCallback(payload.callback_query, env));
      } catch (e) { return new Response("OK"); }
    }
    return new Response("OK");
  },
  async scheduled(event, env, ctx) {
    await ensureSchema(env);
    // 🆕 هر یک از نوبت‌های Cron (که باید در Cloudflare Dashboard > Triggers
    // تعریف شوند) به یک «نوبت» یادآوری در طول روز نگاشت می‌شود. هرچه به
    // ددلاین یک جزوه نزدیک‌تر باشیم، در نوبت‌های بیشتری در روز یادآوری
    // فرستاده می‌شود (نگاه کنید به sendDeadlineReminders).
    // اگر فقط یک Cron Trigger تعریف شده باشد (یا رشته‌ی آن با موارد زیر
    // مطابقت نداشته باشد)، پیش‌فرض «morning» در نظر گرفته می‌شود تا حداقل
    // یادآوری روزانه‌ی اصلی همیشه کار کند.
    const CRON_SLOTS = {
      "30 4 * * *": "morning",  // ۰۸:۰۰ به وقت تهران — یادآوری کامل روزانه + دکمه «امروز وقت می‌گذارم؟»
      "30 9 * * *": "midday",   // ۱۳:۰۰ به وقت تهران — یادآوری اضافه برای جزوات نزدیک به ددلاین
      "30 14 * * *": "evening", // ۱۸:۰۰ به وقت تهران — یادآوری اضافه برای جزوات نزدیک به ددلاین
      "30 17 * * *": "night"    // ۲۱:۰۰ به وقت تهران — آخرین یادآوری روز برای جزوات در آستانه یا گذشته از ددلاین
    };
    const slot = CRON_SLOTS[event.cron] || "morning";
    ctx.waitUntil(sendDeadlineReminders(env, slot));
    ctx.waitUntil(checkPanicDeadlines(env));
    ctx.waitUntil(remindLeadersPendingReview(env));
    if (slot === "morning") ctx.waitUntil(maybeSendWeeklyReport(env)); // فقط یک‌بار در روز چک شود، نه در هر نوبت
  }
};

// ============================= ثابت‌ها و امتیازدهی =============================

const STAGE_LABEL = { "نوت‌برداری": "📝 نوت‌برداری", "تایپ": "⌨️ تایپ", "ویرایش": "🔍 ویرایش", "بررسی نهایی": "🕵️ بررسی نهایی سرگروه", "finished": "✅ اتمام", "🚨 بحرانی": "🚨 بحرانی" };
const PHASE_LABEL = { note: "📝 نوت‌برداری", type: "⌨️ تایپ", edit: "🔍 ویرایش" };
const PHASE_ROLE_NAME = { note: "نوت‌بردار", type: "تایپیست", edit: "ویراستار" };

// امتیازدهی بازنگری‌شده: از دو-برابر جریمه شدن برای یک تاخیر جلوگیری می‌کند
// (جریمه‌ی دیرکرد فقط یک‌بار توسط چک روزانه اعمال می‌شود، نه دوباره هنگام تحویل)
const SCORE_ON_TIME = 8;
const SCORE_EARLY = 12;         // تحویل ۲ روز یا بیشتر زودتر از موعد
const SCORE_REJECT = -8;
const SCORE_LATE_DAILY_PENALTY = -6;
const SCORE_QUALITY_MULT = 2;   // ضرب‌در تعداد ستاره
const SCORE_FINAL_MULT = 3;     // ضرب‌در تعداد ستاره
const SCORE_COMPLETION_BONUS = 10;
const SCORE_HELP_ACCEPT_BONUS = 3;

// حداقل ۲۰ سطح ایموجی کارما؛ هرکس به امتیاز مربوطه برسد آن ایموجی برایش باز می‌شود
const EMOJI_LEVELS = [
  { score: 0, emoji: "🔰" }, { score: 50, emoji: "🌱" }, { score: 100, emoji: "⭐" },
  { score: 150, emoji: "🌟" }, { score: 200, emoji: "💫" }, { score: 250, emoji: "🔥" },
  { score: 300, emoji: "⚡" }, { score: 350, emoji: "🎯" }, { score: 400, emoji: "🏹" },
  { score: 450, emoji: "🛡️" }, { score: 500, emoji: "⚔️" }, { score: 600, emoji: "🏆" },
  { score: 700, emoji: "👑" }, { score: 800, emoji: "💎" }, { score: 900, emoji: "🦅" },
  { score: 1000, emoji: "🐉" }, { score: 1200, emoji: "🚀" }, { score: 1400, emoji: "🌌" },
  { score: 1600, emoji: "🧙" }, { score: 2000, emoji: "🏅" }, { score: 2500, emoji: "👽" },
  { score: 3000, emoji: "🌠" }
];
function getUnlockedEmojis(score) { return EMOJI_LEVELS.filter(l => (score || 0) >= l.score).map(l => l.emoji); }
function isProtectedAdmin(username) { return (username || "").toLowerCase() === ADMIN_USERNAME.toLowerCase(); }

// ============================= توابع کمکی عمومی =============================

const sleep = ms => new Promise(res => setTimeout(res, ms));
const nowIso = () => new Date().toISOString();

// ---- ایمن‌سازی متن آزاد برای Markdown (legacy) تلگرام ----
function mdSafe(s) {
  return String(s ?? "").replace(/[_*`\[\]]/g, "").trim();
}

// ---- شناسه‌ی مخصوص کاربران «مهمان» (بدون لاگین) برای رسید خوانده‌شدن/پاسخ ----
function guestKey(chatId) { return `guest:${chatId}`; }
function isGuestKey(id) { return typeof id === "string" && id.startsWith("guest:"); }
function guestChatIdFromKey(key) { return key.slice(6); }
function guestDisplayNameFromTgUser(fromUser) {
  if (!fromUser) return "کاربر مهمان";
  const full = `${fromUser.first_name || ""}${fromUser.last_name ? " " + fromUser.last_name : ""}`.trim();
  return full || "کاربر مهمان";
}

// ---- تبدیل تاریخ (فقط برای نمایش/ورودی؛ ذخیره‌سازی همچنان میلادی/ISO است) ----
function gregorianToJalali(gy, gm, gd) {
  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  let gy2 = (gm > 2) ? (gy + 1) : gy;
  let days = 355666 + (365 * gy) + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) + gd + g_d_m[gm - 1];
  let jy = -1595 + (33 * Math.floor(days / 12053));
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) { jy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
  let jm, jd;
  if (days < 186) { jm = 1 + Math.floor(days / 31); jd = 1 + (days % 31); }
  else { jm = 7 + Math.floor((days - 186) / 30); jd = 1 + ((days - 186) % 30); }
  return [jy, jm, jd];
}

function jalaliToGregorian(jy, jm, jd) {
  jy += 1595;
  let days = -355668 + (365 * jy) + (Math.floor(jy / 33) * 8) + Math.floor(((jy % 33) + 3) / 4) + jd + ((jm < 7) ? (jm - 1) * 31 : ((jm - 7) * 30) + 186);
  let gy = 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) {
    gy += 100 * Math.floor(--days / 36524);
    days %= 36524;
    if (days >= 365) days++;
  }
  gy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) { gy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
  let gd = days + 1;
  const sal_a = [0, 31, ((gy % 4 === 0 && gy % 100 !== 0) || (gy % 400 === 0)) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm = 0;
  while (gm < 13 && gd > sal_a[gm]) { gd -= sal_a[gm]; gm++; }
  return [gy, gm, gd];
}

function toJalaliStr(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const [jy, jm, jd] = gregorianToJalali(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  return `${jy}/${String(jm).padStart(2, "0")}/${String(jd).padStart(2, "0")}`;
}

function addDaysISO(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function isLate(deadlineStr) {
  if (!deadlineStr) return false;
  const dl = new Date(deadlineStr);
  if (isNaN(dl.getTime())) return false;
  return new Date() > dl;
}

function daysUntil(deadlineStr) {
  const dl = new Date(deadlineStr);
  if (isNaN(dl.getTime())) return null;
  return Math.ceil((dl - new Date()) / 86400000);
}

function parseFiles(str) {
  try { const a = JSON.parse(str || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}

function escapeHtml(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// تماس با تلگرام همراه با تلاش مجدد در صورت برخورد با محدودیت نرخ ارسال (429)
async function telegramApi(method, body) {
  const url = `https://api.telegram.org/bot${TOKEN}/${method}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    let res;
    try {
      res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    } catch (e) { await sleep(500); continue; }
    if (res.status === 429) {
      let retryAfter = 1.5;
      try { const j = await res.clone().json(); retryAfter = (j?.parameters?.retry_after || 1.5); } catch (e) { /* noop */ }
      await sleep((retryAfter + 0.3) * 1000);
      continue;
    }
    if (!res.ok) {
      try {
        const errJson = await res.clone().json();
        console.error(`[telegramApi] خطا در ${method}:`, errJson?.description || res.status);
      } catch (e) { console.error(`[telegramApi] خطای ناشناخته در ${method}, status: ${res.status}`); }
    }
    return res;
  }
  return null;
}

async function postToMainGroup(text) {
  if (!MAIN_GROUP_ID) return;
  try { await telegramApi("sendMessage", { chat_id: MAIN_GROUP_ID, text, parse_mode: "Markdown" }); } catch (e) { /* noop */ }
}

async function reportToAdmins(env, reportText) {
  const admins = await env.DB.prepare("SELECT chat_id FROM users WHERE role LIKE '%admin%' AND chat_id != ''").all();
  for (const admin of admins.results) {
    await telegramApi("sendMessage", { chat_id: admin.chat_id, text: `📊 **[گزارش مدیریت سیستمی]**\n\n${reportText}`, parse_mode: "Markdown" });
    await sleep(100);
  }
}

async function getAdminChatIds(env) {
  const admins = await env.DB.prepare("SELECT chat_id FROM users WHERE role LIKE '%admin%' AND chat_id != ''").all();
  return admins.results.map(a => a.chat_id);
}

// امتیازدهی + ثبت در تاریخچه فعالیت + اطلاع‌رسانی
async function addScore(env, username, delta, reason, meta = {}) {
  if (!username) return;
  const names = username.split(",").map(x => x.trim()).filter(Boolean);
  const safeReason = mdSafe(reason);
  for (const uname of names) {
    await env.DB.prepare("UPDATE users SET score = score + ? WHERE username = ?").bind(delta, uname).run();
    const u = await env.DB.prepare("SELECT chat_id, score FROM users WHERE username = ?").bind(uname).first();
    try {
      await env.DB.prepare(
        "INSERT INTO activity_log (task_id, task_title, username, phase, action, delta, detail, created_at) VALUES (?,?,?,?,?,?,?,?)"
      ).bind(meta.taskId || null, meta.taskTitle || null, uname, meta.phase || null, meta.action || (delta >= 0 ? "reward" : "penalty"), delta, reason, nowIso()).run();
    } catch (e) { /* اگر activity_log نبود، صرف‌نظر کن */ }
    if (u?.chat_id) {
      const icon = delta >= 0 ? "🟢➕" : "🔴➖";
      await telegramApi("sendMessage", {
        chat_id: u.chat_id,
        text: `${icon} *تغییر امتیاز کارما*\n\n${delta >= 0 ? "+" : ""}${delta} امتیاز به دلیل:\n_${safeReason}_\n\n🏅 امتیاز فعلی شما: *${u.score}*`,
        parse_mode: "Markdown"
      });
      await sleep(100);
    }
  }
}

// عنوان پروژه‌ای که فرد الان مسئولش هست (برای برچسب «مشغول»)؛ null یعنی مشغول نیست
// 🆕 اصلاح‌شده: قبلاً با LIKE %username% چک می‌شد که هم می‌توانست نادرست با
// یوزرنیم‌های مشابه (زیررشته‌ای) مطابقت پیدا کند و هم بدون توجه به «بازه‌ی
// زمانی» واقعی مشغولیت، فرد را همیشه مشغول نشان می‌داد. حالا:
// ۱) عضویت با csvList دقیقاً (نه زیررشته‌ای) چک می‌شود.
// ۲) اگر rangeStart/rangeEnd داده شود، فقط وقتی «مشغول» در نظر گرفته می‌شود
//    که بازه‌ی مشغولیت فعلی او (از شروع مرحله تا مهلت همان مرحله) با بازه‌ی
//    درخواستی سرگروه هم‌پوشانی داشته باشد؛ در غیر این صورت (مثلاً کار او
//    زودتر از شروع نیاز جدید تمام می‌شود) دیگر اشتباهاً مشغول نشان داده نمی‌شود.
async function getUserBusyProject(env, username, rangeStart = null, rangeEnd = null) {
  const rows = await env.DB.prepare(
    "SELECT title, status, stage_start, deadline_note, deadline_type, deadline_edit, note_taker, typist, editor FROM tasks WHERE status NOT IN ('finished')"
  ).all();
  for (const t of rows.results) {
    const cfg = STAGE_COL[t.status];
    if (!cfg) continue;
    if (!csvList(t[cfg.responsible]).includes(username)) continue;
    if (rangeStart && rangeEnd) {
      const busyStart = t.stage_start ? t.stage_start.slice(0, 10) : rangeStart;
      const busyEnd = t[cfg.deadlineCol] || rangeEnd;
      const overlap = busyStart <= rangeEnd && rangeStart <= busyEnd;
      if (!overlap) continue;
    }
    return t.title;
  }
  return null;
}
async function isUserBusy(env, username) { return !!(await getUserBusyProject(env, username)); }
function todayISO() { return addDaysISO(0); }

// ---- تشخیص نوع فایل/رسانه‌ی ورودی (هر نوعی: سند، عکس، ویدیو، صدا، ویس، ویدیو-نوت، گیف، استیکر) ----
function detectIncomingFile(message) {
  if (message.document) return { id: message.document.file_id, type: "document" };
  if (message.photo && message.photo.length) return { id: message.photo[message.photo.length - 1].file_id, type: "photo" };
  if (message.video) return { id: message.video.file_id, type: "video" };
  if (message.audio) return { id: message.audio.file_id, type: "audio" };
  if (message.voice) return { id: message.voice.file_id, type: "voice" };
  if (message.video_note) return { id: message.video_note.file_id, type: "video_note" };
  if (message.animation) return { id: message.animation.file_id, type: "animation" };
  if (message.sticker) return { id: message.sticker.file_id, type: "sticker" };
  return null;
}

const FILE_TYPE_METHOD = { document: "sendDocument", photo: "sendPhoto", video: "sendVideo", audio: "sendAudio", voice: "sendVoice", video_note: "sendVideoNote", animation: "sendAnimation", sticker: "sendSticker" };
const FILE_TYPE_FIELD = { document: "document", photo: "photo", video: "video", audio: "audio", voice: "voice", video_note: "video_note", animation: "animation", sticker: "sticker" };
const FILE_TYPE_NO_CAPTION = new Set(["sticker", "video_note"]); // این دو نوع در Bot API کپشن را پشتیبانی نمی‌کنند

// ---- ارسال فایل/عکس/ویدیو/صدا/ویس/استیکر و ... ----
async function sendFileMessage(chatId, file, caption) {
  const method = FILE_TYPE_METHOD[file.type] || "sendDocument";
  const field = FILE_TYPE_FIELD[file.type] || "document";
  const canCaption = caption && !FILE_TYPE_NO_CAPTION.has(file.type);
  const opts = canCaption ? { caption, parse_mode: "Markdown" } : {};
  await telegramApi(method, { chat_id: chatId, [field]: file.id, ...opts });
  await sleep(120);
}
async function sendFilesToUser(chatId, filesArray, captionHeader) {
  if (!chatId) return;
  if (captionHeader) { await telegramApi("sendMessage", { chat_id: chatId, text: captionHeader, parse_mode: "Markdown" }); await sleep(120); }
  for (let i = 0; i < filesArray.length; i++) await sendFileMessage(chatId, filesArray[i], filesArray.length > 1 ? `📎 فایل ${i + 1} از ${filesArray.length}` : null);
}
async function forwardFilesTo(usernamesCsv, env, filesArray, caption) {
  if (!usernamesCsv) return;
  const names = usernamesCsv.split(",").map(x => x.trim()).filter(Boolean);
  for (const uname of names) {
    const tgt = await env.DB.prepare("SELECT chat_id FROM users WHERE username=?").bind(uname).first();
    if (tgt?.chat_id) {
      if (filesArray && filesArray.length) await sendFilesToUser(tgt.chat_id, filesArray, caption);
      else { await telegramApi("sendMessage", { chat_id: tgt.chat_id, text: caption, parse_mode: "Markdown" }); await sleep(100); }
    }
  }
}
async function ccFilesToAdmins(env, filesArray, caption) {
  const adminIds = await getAdminChatIds(env);
  for (const cid of adminIds) {
    if (filesArray && filesArray.length) await sendFilesToUser(cid, filesArray, caption);
    else { await telegramApi("sendMessage", { chat_id: cid, text: caption, parse_mode: "Markdown" }); await sleep(100); }
  }
}

// ---- اطلاع‌رسانی به یک «شناسه» که می‌تواند یوزرنیم یک عضو یا شناسه‌ی
// guest:<chatId> یک کاربر مهمان باشد ----
async function notifyUser(env, identifier, text) {
  if (!identifier) return;
  if (isGuestKey(identifier)) {
    const gChatId = guestChatIdFromKey(identifier);
    await telegramApi("sendMessage", { chat_id: gChatId, text, parse_mode: "Markdown" });
    await sleep(100);
    return;
  }
  const u = await env.DB.prepare("SELECT chat_id FROM users WHERE username=?").bind(identifier).first();
  if (u?.chat_id) { await telegramApi("sendMessage", { chat_id: u.chat_id, text, parse_mode: "Markdown" }); await sleep(100); }
}
async function notifyUsers(usernamesCsv, env, text) {
  if (!usernamesCsv) return;
  const names = usernamesCsv.split(",").map(x => x.trim()).filter(Boolean);
  for (const uname of names) await notifyUser(env, uname, text);
}
// یادآوری روزانه؛ دیگر قابل قطع (mute) توسط کاربر نیست و می‌تواند یک تب شیشه‌ای اختیاری هم داشته باشد
async function sendReminderToUsers(usernamesCsv, env, text, replyMarkup = null) {
  if (!usernamesCsv) return;
  const names = usernamesCsv.split(",").map(x => x.trim()).filter(Boolean);
  for (const uname of names) {
    const u = await env.DB.prepare("SELECT chat_id FROM users WHERE username=?").bind(uname).first();
    if (u?.chat_id) {
      await telegramApi("sendMessage", { chat_id: u.chat_id, text, parse_mode: "Markdown", reply_markup: replyMarkup || undefined });
      await sleep(100);
    }
  }
}
async function broadcastToAll(env, text, roleKeyword = null) {
  let q = "SELECT chat_id FROM users WHERE chat_id != ''";
  if (roleKeyword) q += ` AND role LIKE '%${roleKeyword}%'`;
  const users = await env.DB.prepare(q).all();
  for (const u of users.results) { await telegramApi("sendMessage", { chat_id: u.chat_id, text, parse_mode: "Markdown" }); await sleep(120); }
}

// ---- رسید خوانده‌شدن پیام مستقیم (بین دو عضو، یا بین ادمین و کاربر مهمان) ----
async function markDmUnread(env, fromIdentifier, toIdentifier, preview) {
  try {
    await env.DB.prepare("INSERT INTO unread_dms (from_username, to_username, preview, created_at) VALUES (?,?,?,?)")
      .bind(fromIdentifier, toIdentifier, (preview || "").slice(0, 200), nowIso()).run();
  } catch (e) { /* اگر جدول unread_dms هنوز Migrate نشده، صرف‌نظر کن */ }
}
async function flushReadReceipts(env, identifier, readerNameOverride = null) {
  if (!identifier) return;
  try {
    const rows = await env.DB.prepare("SELECT * FROM unread_dms WHERE to_username=?").bind(identifier).all();
    if (!rows.results || rows.results.length === 0) return;
    let readerName;
    if (readerNameOverride) readerName = mdSafe(readerNameOverride);
    else if (isGuestKey(identifier)) readerName = "کاربر مهمان";
    else {
      const reader = await env.DB.prepare("SELECT name FROM users WHERE username=?").bind(identifier).first();
      readerName = mdSafe(reader?.name || identifier);
    }
    const seenFrom = new Set();
    for (const r of rows.results) {
      if (seenFrom.has(r.from_username)) continue;
      seenFrom.add(r.from_username);
      await notifyUser(env, r.from_username, `👁 **رسید خوانده‌شدن**\n\nپیام شما توسط ${readerName} خوانده شد.`);
    }
    await env.DB.prepare("DELETE FROM unread_dms WHERE to_username=?").bind(identifier).run();
  } catch (e) { /* اگر جدول unread_dms هنوز Migrate نشده، صرف‌نظر کن */ }
}

// ---- ارسال پیام کاربر مهمان به همه‌ی ادمین‌ها ----
async function notifyAdminsOfGuestMessage(env, guestChatId, guestName, text) {
  const admins = await env.DB.prepare("SELECT username, chat_id FROM users WHERE role LIKE '%admin%' AND chat_id != ''").all();
  for (const admin of admins.results) {
    await telegramApi("sendMessage", {
      chat_id: admin.chat_id,
      text: `✉️ **پیام از کاربر مهمان**\n\n👤 ${mdSafe(guestName)}\n\n${mdSafe(text)}`,
      parse_mode: "Markdown",
      reply_markup: { inline_keyboard: [[{ text: "⚡️ پاسخ سریع", callback_data: `guest_reply:${guestChatId}` }]] }
    });
    await markDmUnread(env, guestKey(guestChatId), admin.username, text);
    await sleep(100);
  }
}

// ---- ارسال فایل دلخواه (HTML/CSV) به‌صورت مستقیم (multipart) ----
async function sendBlobDocument(chatId, filename, content, mime) {
  try {
    const form = new FormData();
    form.append("chat_id", chatId);
    form.append("document", new Blob([content], { type: mime }), filename);
    await fetch(`https://api.telegram.org/bot${TOKEN}/sendDocument`, { method: "POST", body: form });
  } catch (e) {
    await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ خطا در ساخت/ارسال فایل." });
  }
}

// ---- تنظیمات عمومی: موضوعات/دروس از پیش تعریف‌شده ----
async function getSubjectsList(env) {
  try {
    const row = await env.DB.prepare("SELECT value FROM settings WHERE key='subjects_list'").first();
    if (!row) return [];
    const a = JSON.parse(row.value || "[]");
    return Array.isArray(a) ? a : [];
  } catch (e) { return []; }
}
async function saveSubjectsList(env, list) {
  try {
    await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('subjects_list', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(JSON.stringify(list)).run();
  } catch (e) { /* اگر settings نبود صرف‌نظر کن */ }
}

// ---- تبدیل یک لیست یوزرنیم (جدا‌شده با کاما) به نام و نام‌خانوادگی افراد ----
async function namesFromUsernamesCsv(env, csv) {
  const list = (csv || "").split(",").map(x => x.trim()).filter(Boolean);
  if (list.length === 0) return "";
  const names = [];
  for (const uname of list) {
    const u = await env.DB.prepare("SELECT name FROM users WHERE username=?").bind(uname).first();
    names.push(u?.name || uname);
  }
  return names.join("، ");
}

// ============================= لیست‌های تلگرام (تجمیع‌شده در ۱-۲ پیام) =============================

async function sendListMessage(chatId, header, itemTexts, keyboardRows) {
  const parts = [];
  let current = header ? header + "\n\n" : "";
  for (const item of itemTexts) {
    if ((current + item + "\n\n").length > 3500 && current.length > 0) { parts.push(current); current = ""; }
    current += item + "\n\n";
  }
  parts.push(current);
  for (let i = 0; i < parts.length; i++) {
    const isLast = i === parts.length - 1;
    await telegramApi("sendMessage", {
      chat_id: chatId,
      text: parts[i].trim() || "—",
      parse_mode: "Markdown",
      reply_markup: isLast && keyboardRows ? { inline_keyboard: keyboardRows } : undefined
    });
    await sleep(150);
  }
}

function taskTagPrefix(t) {
  let s = "";
  if (t.priority) s += "🔴 فوری ";
  if (t.late_flag) s += "⚠️ دیرکرد ";
  return s;
}

// ============================= داشبورد گرافیکی وضعیت جزوه =============================
const STATUS_ORDER = { "نوت‌برداری": 0, "تایپ": 1, "ویرایش": 2, "بررسی نهایی": 3, "finished": 4 };
function progressBar(percent, slots = 8) {
  const p = Math.max(0, Math.min(100, percent || 0));
  const filled = Math.round((p / 100) * slots);
  return "🟩".repeat(filled) + "⬜".repeat(Math.max(0, slots - filled));
}
// درصد پیشرفت یک مرحله‌ی مشخص (نوت/تایپ/ویرایش) برای یک جزوه؛ اگر جزوه از آن
// مرحله عبور کرده باشد ۱۰۰٪، اگر هنوز نرسیده ۰٪، وگرنه بر اساس تعداد تحویل‌دهنده‌ها
function stagePercent(t, stageIdx, respCsv, subCsv) {
  const cur = STATUS_ORDER[t.status] ?? 0;
  if (cur > stageIdx) return 100;
  if (cur < stageIdx) return 0;
  const resp = csvList(respCsv).length;
  const sub = csvList(subCsv).length;
  return resp ? Math.round((sub / resp) * 100) : 0;
}
function riskLabel(daysLeft) {
  if (daysLeft === null || daysLeft === undefined) return "—";
  if (daysLeft < 0) return "🚨 تاخیر شده";
  if (daysLeft <= 1) return "🔴 بالا";
  if (daysLeft <= 3) return "🟠 متوسط";
  return "🟢 پایین";
}
// یک بلوک متنی کامل و گرافیکی از وضعیت یک جزوه (نوار پیشرفت هر مرحله + ددلاین + ریسک تاخیر)
function buildTaskDashboardBlock(t) {
  const notePct = stagePercent(t, 0, t.note_taker, t.note_submitted);
  const typePct = stagePercent(t, 1, t.typist, t.type_submitted);
  const editPct = stagePercent(t, 2, t.editor, t.edit_submitted);
  const curDeadline = t.status === "نوت‌برداری" ? t.deadline_note : (t.status === "تایپ" ? t.deadline_type : (t.status === "ویرایش" ? t.deadline_edit : null));
  const daysLeft = curDeadline ? daysUntil(curDeadline) : null;
  let block = `${taskTagPrefix(t)}📚 *${mdSafe(t.title)}*${t.subject ? ` (${mdSafe(t.subject)})` : ""}\n`;
  block += `📝 نوت‌برداری: ${progressBar(notePct)} ${notePct}%\n`;
  block += `⌨️ تایپ: ${progressBar(typePct)} ${typePct}%\n`;
  block += `🔍 ویرایش: ${progressBar(editPct)} ${editPct}%\n`;
  if (t.status === "بررسی نهایی") {
    block += `🕵️ در انتظار بررسی نهایی سرگروه\n`;
  } else if (t.status === "finished") {
    block += `✅ تکمیل‌شده\n`;
  } else if (curDeadline) {
    block += `⏰ ${daysLeft !== null ? (daysLeft < 0 ? `${Math.abs(daysLeft)} روز تاخیر` : `${daysLeft} روز تا ددلاین`) : "—"}\n`;
    block += `🚨 ریسک تأخیر: ${riskLabel(daysLeft)}\n`;
  }
  return block;
}

// ============================= 📅 تقویم کاری ۷ روز آینده =============================
const WEEKDAY_FA = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];
async function sendWorkCalendar(chatId, env) {
  const tasks = await env.DB.prepare("SELECT * FROM tasks WHERE status NOT IN ('finished')").all();
  let text = "🗓️ **تقویم کاری ۷ روز آینده**\n\n";
  let any = false;
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const dayName = WEEKDAY_FA[d.getUTCDay()];
    const items = [];
    for (const t of tasks.results) {
      if (t.status === "نوت‌برداری" && t.deadline_note === iso) items.push(`📝 ${mdSafe(t.title)} — تحویل نوت`);
      if (t.status === "تایپ" && t.deadline_type === iso) items.push(`⌨️ ${mdSafe(t.title)} — تحویل تایپ`);
      if (t.status === "ویرایش" && t.deadline_edit === iso) items.push(`🔍 ${mdSafe(t.title)} — تحویل ویرایش`);
    }
    if (items.length) {
      any = true;
      text += `📅 **${dayName}** (${toJalaliStr(iso)})\n${items.map(x => `   ${x}`).join("\n")}\n\n`;
    }
  }
  if (!any) text += "🎉 در ۷ روز آینده هیچ مهلتی برای جزوات فعال ثبت نشده است.";
  await telegramApi("sendMessage", { chat_id: chatId, text, parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "🔙 بازگشت به منو", callback_data: "nav:main_menu" }]] } });
}

async function sendMainMenu(chatId, env, userCheck) {
  const role = userCheck.role;
  const fresh = await env.DB.prepare("SELECT score, chosen_emoji FROM users WHERE username=?").bind(userCheck.username).first();
  const emojiPrefix = fresh?.chosen_emoji ? fresh.chosen_emoji + " " : "";
  let menuText = `🏆 **میز کار دیجیتال شما**\n━━━━━━━━━━━━━━━\n👤 *کاربر:* ${emojiPrefix}${mdSafe(userCheck.name)}\n🔑 *نام کاربری:* \`${mdSafe(userCheck.username)}\`\n🎭 *نقش دسترسی:* ${role.split('+')[0]}\n🏅 *امتیاز کارما:* ⭐ ${fresh?.score ?? userCheck.score ?? 100}\n━━━━━━━━━━━━━━━\n👇 جهت مدیریت کارها از دکمه‌های زیر استفاده کنید:`;
  let keyboard = [
    [{ text: "📋 مسئولیت‌های من" }, { text: "👤 پروفایل من" }],
    [{ text: "📥 بانک تسک‌های خالی" }],
    [{ text: "📂 وضعیت پروژه‌ها" }, { text: "🏆 رتبه‌بندی" }],
    [{ text: "🔎 جستجوی جزوه" }, { text: "📄 دریافت گزارش" }],
    [{ text: "📨 پیام به اعضا" }]
  ];
  if (role.includes("leader") || role.includes("admin")) {
    keyboard.splice(3, 0, [{ text: "🎯 تعریف جزوه جدید" }], [{ text: "📊 مدیریت جزوات" }]);
    keyboard.push([{ text: "📢 پیام به همه اعضا" }]);
  }
  if (role.includes("admin")) {
    keyboard.unshift([{ text: "➕ ساخت کاربر جدید" }], [{ text: "👥 مدیریت اعضا" }]);
  }
  await telegramApi("sendMessage", { chat_id: chatId, text: menuText, parse_mode: "Markdown", reply_markup: { keyboard, resize_keyboard: true } });
}

async function sendEmptyBank(chatId, env) {
  const tasks = await env.DB.prepare("SELECT * FROM tasks WHERE (status='نوت‌برداری' AND max_notes > 0) OR (status='تایپ' AND max_types > 0) OR (status='ویرایش' AND max_edits > 0) OR (status='🚨 بحرانی') ORDER BY priority DESC, id DESC").all();
  if (tasks.results.length === 0) { await telegramApi("sendMessage", { chat_id: chatId, text: "📥 *تسک خالی یا پروژه بدون مجری جهت رزرو یافت نشد.*", parse_mode: "Markdown" }); return; }
  const items = tasks.results.map(t => `${taskTagPrefix(t)}📚 *${mdSafe(t.title)}*${t.subject ? ` (${mdSafe(t.subject)})` : ""}\n⚡ نیازمند: ${STAGE_LABEL[t.status] || t.status}`);
  const kb = tasks.results.map(t => [{ text: `✋ رزرو: ${mdSafe(t.title)}`, callback_data: `claim_task:${t.id}` }]);
  kb.push([{ text: "🔙 بازگشت به منو", callback_data: "nav:main_menu" }]);
  await sendListMessage(chatId, "📥 **بانک تسک‌های خالی:**", items, kb);
}

async function sendActiveProjectsList(chatId, env) {
  const tasks = await env.DB.prepare("SELECT * FROM tasks WHERE status != 'finished' ORDER BY priority DESC, id DESC").all();
  if (tasks.results.length === 0) { await telegramApi("sendMessage", { chat_id: chatId, text: "🟢 *در حال حاضر هیچ پروژه فعالی وجود ندارد.*", parse_mode: "Markdown" }); return; }
  const items = [];
  for (const t of tasks.results) {
    const leaderName = await namesFromUsernamesCsv(env, t.created_by);
    items.push(`${buildTaskDashboardBlock(t)}👑 سرگروه: ${mdSafe(leaderName || "—")}`);
  }
  await sendListMessage(chatId, "📂 **لیست کامل پروژه‌های فعال:**", items, [[{ text: "📅 تقویم کاری ۷ روز آینده", callback_data: "work_calendar" }], [{ text: "🔙 بازگشت به منو", callback_data: "nav:main_menu" }]]);
}

async function sendCompletedProjectsList(chatId, env, isAdmin) {
  let q = "SELECT * FROM tasks WHERE status='finished' ORDER BY id DESC";
  if (!isAdmin) q += " LIMIT 5";
  const tasks = await env.DB.prepare(q).all();
  if (tasks.results.length === 0) { await telegramApi("sendMessage", { chat_id: chatId, text: "📭 *هنوز هیچ جزوه‌ای تکمیل نشده است.*", parse_mode: "Markdown" }); return; }
  const items = [];
  for (const t of tasks.results) {
    const leaderName = await namesFromUsernamesCsv(env, t.created_by);
    const noteNames = await namesFromUsernamesCsv(env, t.note_taker);
    const typeNames = await namesFromUsernamesCsv(env, t.typist);
    const editNames = await namesFromUsernamesCsv(env, t.editor);
    items.push(`📚 *${mdSafe(t.title)}*${t.subject ? ` (${mdSafe(t.subject)})` : ""}\n📝 ${mdSafe(noteNames) || "—"} | ⌨️ ${mdSafe(typeNames) || "—"} | 🔍 ${mdSafe(editNames) || "—"} | 👑 ${mdSafe(leaderName) || "—"}`);
  }
  const kb = tasks.results.map(t => {
    const row = [{ text: `📄 فایل: ${mdSafe(t.title)}`, callback_data: `get_final_file:${t.id}` }];
    if (isAdmin) row.push({ text: `♻️ بازگشایی`, callback_data: `reopen_task:${t.id}` });
    return row;
  });
  kb.push([{ text: "🔙 بازگشت به منو", callback_data: "nav:main_menu" }]);
  await sendListMessage(chatId, isAdmin ? "✅ **تاریخچه کامل جزوات تکمیل‌شده:**" : "✅ **۵ جزوه تکمیل‌شده اخیر:**", items, kb);
}

async function sendLeaderTaskManagement(chatId, env, userCheck) {
  const tasks = await env.DB.prepare("SELECT * FROM tasks ORDER BY priority DESC, id DESC").all();
  if (tasks.results.length === 0) { await telegramApi("sendMessage", { chat_id: chatId, text: "📂 *هیچ پروژه‌ای در دیتابیس ثبت نشده است.*", parse_mode: "Markdown" }); return; }
  const items = [];
  for (const t of tasks.results) {
    const noteNames = await namesFromUsernamesCsv(env, t.note_taker);
    const typeNames = await namesFromUsernamesCsv(env, t.typist);
    const editNames = await namesFromUsernamesCsv(env, t.editor);
    items.push(`${taskTagPrefix(t)}📚 *${mdSafe(t.title)}*${t.subject ? ` (${mdSafe(t.subject)})` : ""} — شناسه: /t${t.id}\n🛠️ ${t.plan_type === 'selective' ? '🔹 انتخابی' : '🔸 اجباری'} | 🔄 ${STAGE_LABEL[t.status] || t.status}\n📝 ${mdSafe(noteNames) || "❌"} (${toJalaliStr(t.deadline_note)}) | ⌨️ ${mdSafe(typeNames) || "❌"} (${toJalaliStr(t.deadline_type)}) | 🔍 ${mdSafe(editNames) || "❌"} (${toJalaliStr(t.deadline_edit)})`);
  }
  const kb = tasks.results.map(t => [{ text: `🔧 مدیریت: ${mdSafe(t.title)}`, callback_data: `leader_task_actions:${t.id}` }]);
  kb.push([{ text: "🔙 بازگشت به منو", callback_data: "nav:main_menu" }]);
  await sendListMessage(chatId, "📊 **مدیریت و وضعیت جزوات**\n(برای مدیریت مستقیم هر جزوه می‌توانید /t<شناسه> را هم بفرستید)", items, kb);
}

async function sendLeaderTaskActions(chatId, env, userCheck, taskId, msgId = null) {
  const t = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
  if (!t) return;
  const noteNames = await namesFromUsernamesCsv(env, t.note_taker);
  const typeNames = await namesFromUsernamesCsv(env, t.typist);
  const editNames = await namesFromUsernamesCsv(env, t.editor);
  let text = `${buildTaskDashboardBlock(t)}\n🛠️ ${t.plan_type === 'selective' ? '🔹 انتخابی' : '🔸 اجباری'}\n📝 ${mdSafe(noteNames) || "❌"} (${toJalaliStr(t.deadline_note)})\n⌨️ ${mdSafe(typeNames) || "❌"} (${toJalaliStr(t.deadline_type)})\n🔍 ${mdSafe(editNames) || "❌"} (${toJalaliStr(t.deadline_edit)})`;
  let kb = [[{ text: "⚙️ تغییر وضعیت دستی", callback_data: `manage_status:${t.id}` }, { text: t.priority ? "🔽 حذف فوریت" : "🚨 علامت فوری", callback_data: `toggle_priority:${t.id}` }]];
  if (t.status === "بررسی نهایی") kb.unshift([{ text: "✅ تایید نهایی و بستن پروژه", callback_data: `leader_review:${t.id}:approve` }, { text: "❌ ریجکت به ویراستار", callback_data: `leader_review:${t.id}:reject` }]);
  if (userCheck.role.includes("admin")) kb.push([{ text: "🗑️ حذف کامل این پروژه", callback_data: `delete_task:${t.id}` }]);
  kb.push([{ text: "🔙 بازگشت به لیست", callback_data: "proj_list_full" }]);
  const body = { chat_id: chatId, text, parse_mode: "Markdown", reply_markup: { inline_keyboard: kb } };
  if (msgId) await telegramApi("editMessageText", { ...body, message_id: msgId });
  else await telegramApi("sendMessage", body);
}

async function sendMyResponsibilities(chatId, env, userCheck) {
  const u = userCheck.username;
  const myTasks = await env.DB.prepare("SELECT * FROM tasks WHERE (note_taker LIKE ? AND status='نوت‌برداری') OR (typist LIKE ? AND status='تایپ') OR (editor LIKE ? AND status='ویرایش')").bind(`%${u}%`, `%${u}%`, `%${u}%`).all();

  if (myTasks.results.length === 0) {
    await telegramApi("sendMessage", { chat_id: chatId, text: "🎉 *فعلاً هیچ کار ناتمامی در مسئولیت‌های شما نیست.*", parse_mode: "Markdown" });
  } else {
    const items = myTasks.results.map(t => {
      let dl = t.status === "نوت‌برداری" ? t.deadline_note : (t.status === "تایپ" ? t.deadline_type : t.deadline_edit);
      const cfg = STAGE_COL[t.status];
      let progress = "";
      if (cfg) {
        const resp = csvList(t[cfg.responsible]);
        const sub = csvList(t[cfg.submittedCol]);
        if (resp.length > 1) progress = `\n👥 تحویل این بخش: ${sub.length} از ${resp.length} نفر`;
      }
      return `${taskTagPrefix(t)}📚 *${mdSafe(t.title)}*${t.subject ? ` (${mdSafe(t.subject)})` : ""}\n⚡ وظیفه: ${STAGE_LABEL[t.status] || t.status} | ⏰ مهلت: ${toJalaliStr(dl)}${progress}`;
    });
    const kb = myTasks.results.map(t => [{ text: `🔧 مدیریت: ${mdSafe(t.title)}`, callback_data: `resp_actions:${t.id}` }]);
    kb.push([{ text: "🔙 بازگشت به منو", callback_data: "nav:main_menu" }]);
    await sendListMessage(chatId, "📋 **مسئولیت‌های فعلی من:**", items, kb);
  }

  const futureTasks = await env.DB.prepare(
    `SELECT * FROM tasks WHERE status NOT IN ('finished') AND plan_type='mandatory' AND (
       (typist LIKE ? AND status='نوت‌برداری') OR
       (editor LIKE ? AND status IN ('نوت‌برداری','تایپ'))
    )`
  ).bind(`%${u}%`, `%${u}%`).all();
  if (futureTasks.results.length > 0) {
    let txt = "⏳ **مسئولیت‌های تعریف‌شده‌ای که نوبتشان هنوز نرسیده:**\n\n";
    for (const t of futureTasks.results) {
      const myRole = t.typist && t.typist.includes(u) && t.status === "نوت‌برداری" ? "تایپیست" : "ویراستار";
      txt += `📚 *${mdSafe(t.title)}* — نقش شما: ${myRole} (مرحله فعلی پروژه: ${STAGE_LABEL[t.status] || t.status})\n`;
    }
    await telegramApi("sendMessage", { chat_id: chatId, text: txt, parse_mode: "Markdown" });
  }
}

async function sendRespActions(chatId, env, userCheck, taskId, msgId = null) {
  const t = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
  if (!t) return;
  let dl = t.status === "نوت‌برداری" ? t.deadline_note : (t.status === "تایپ" ? t.deadline_type : t.deadline_edit);
  const cfg = STAGE_COL[t.status];
  let progress = "";
  if (cfg) {
    const resp = csvList(t[cfg.responsible]);
    const sub = csvList(t[cfg.submittedCol]);
    if (resp.length > 1) progress = `\n👥 تحویل این بخش: ${sub.length} از ${resp.length} نفر${sub.length ? ` (تحویل داده: ${mdSafe(sub.join('، '))})` : ""}`;
    if (cfg.submittedCol && sub.includes(userCheck.username)) progress += "\n✅ شما قبلاً بخش خودتان را تحویل داده‌اید.";
  }
  let text = `${taskTagPrefix(t)}📚 **جزوه:** *${mdSafe(t.title)}*${t.subject ? ` (${mdSafe(t.subject)})` : ""}\n⚡ وظیفه: ${STAGE_LABEL[t.status] || t.status}\n⏰ مهلت: ${toJalaliStr(dl)}${progress}\n\n📎 برای تحویل می‌توانید چند فایل، عکس، ویدیو، صدا یا حتی یک یادداشت متنی پشت سر هم بفرستید.`;
  let kb = [[{ text: "📤 ارسال فایل/متن و تحویل نهایی", callback_data: `submit_file:${t.id}` }], [{ text: "⏰ درخواست تمدید", callback_data: `req_extend:${t.id}` }, { text: "🆘 درخواست کمک", callback_data: `req_help:${t.id}` }]];
  if (t.status === "تایپ" || t.status === "ویرایش") kb.push([{ text: "❌ ریجکت کیفیت به مرحله قبل", callback_data: `reject_task:${t.id}` }]);
  kb.push([{ text: "🔙 بازگشت به لیست", callback_data: "myresp_list" }]);
  const body = { chat_id: chatId, text, parse_mode: "Markdown", reply_markup: { inline_keyboard: kb } };
  if (msgId) await telegramApi("editMessageText", { ...body, message_id: msgId });
  else await telegramApi("sendMessage", body);
}

// 🆘 سیستم درخواست کمک هوشمند: اول نوع فوریت را می‌پرسد، سپس اینکه کمک از
// یک فرد مشخص خواسته شود یا به‌صورت گروهی از همه‌ی هم‌نقش‌ها + ادمین‌ها
async function sendHelpMenu(chatId, env, taskId, msgId = null) {
  const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
  if (!task) return;
  const cfg = STAGE_COL[task.status];
  if (!cfg) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ در مرحله فعلی این جزوه امکان درخواست کمک نیست." }); return; }
  const body = {
    chat_id: chatId,
    text: `🆘 **چه کمکی لازم داری؟**\n\n📚 جزوه: *${mdSafe(task.title)}*\n🔄 مرحله فعلی: ${PHASE_LABEL[cfg.phase]}`,
    parse_mode: "Markdown",
    reply_markup: { inline_keyboard: [
      [{ text: `🆘 کمک عادی در ${PHASE_LABEL[cfg.phase]}`, callback_data: `help_target_menu:${taskId}:normal` }],
      [{ text: "🚨 کمک فوری (اضطراری)", callback_data: `help_target_menu:${taskId}:urgent` }],
      [{ text: "🔙 بازگشت", callback_data: `resp_actions:${taskId}` }]
    ] }
  };
  if (msgId) await telegramApi("editMessageText", { ...body, message_id: msgId });
  else await telegramApi("sendMessage", body);
}

async function sendLeaderDefinedTasks(chatId, env, userCheck) {
  const isAdmin = userCheck.role.includes("admin");
  const tasks = isAdmin
    ? await env.DB.prepare("SELECT * FROM tasks WHERE status != 'finished' ORDER BY id DESC").all()
    : await env.DB.prepare("SELECT * FROM tasks WHERE status != 'finished' AND created_by = ? ORDER BY id DESC").bind(userCheck.username).all();
  if (tasks.results.length === 0) { await telegramApi("sendMessage", { chat_id: chatId, text: "📭 *هیچ جزوه فعالی که شما تعریف کرده باشید یافت نشد.*", parse_mode: "Markdown" }); return; }
  const items = [];
  for (const t of tasks.results) {
    const leaderName = await namesFromUsernamesCsv(env, t.created_by);
    const noteNames = await namesFromUsernamesCsv(env, t.note_taker);
    const typeNames = await namesFromUsernamesCsv(env, t.typist);
    const editNames = await namesFromUsernamesCsv(env, t.editor);
    items.push(`📚 *${mdSafe(t.title)}*${t.subject ? ` (${mdSafe(t.subject)})` : ""}\n🔄 ${STAGE_LABEL[t.status] || t.status} | 👑 ${mdSafe(leaderName)}\n📝 ${mdSafe(noteNames) || "—"} | ⌨️ ${mdSafe(typeNames) || "—"} | 🔍 ${mdSafe(editNames) || "—"}`);
  }
  const kb = tasks.results.map(t => [{ text: `✏️ مدیریت اعضا: ${mdSafe(t.title)}`, callback_data: `task_assign_menu:${t.id}` }]);
  kb.push([{ text: "🔙 بازگشت به منو", callback_data: "nav:main_menu" }]);
  await sendListMessage(chatId, "📌 **مسئولیت‌های تعریف‌شده در پروژه‌های فعال:**", items, kb);
}

async function sendTaskAssignMenu(chatId, taskId, msgId = null) {
  const body = {
    chat_id: chatId,
    text: "✏️ کدام بخش این جزوه را می‌خواهید مدیریت کنید؟",
    reply_markup: { inline_keyboard: [
      [{ text: "✏️ ویرایش نوت‌بردار(ها)", callback_data: `edit_assign:${taskId}:note` }, { text: "✏️ ویرایش تایپیست(ها)", callback_data: `edit_assign:${taskId}:type` }],
      [{ text: "✏️ ویرایش ویراستار(ها)", callback_data: `edit_assign:${taskId}:edit` }],
      [{ text: "✉️ پیام برای مسئولین این جزوه", callback_data: `msg_assignees:${taskId}` }],
      [{ text: "🔙 بازگشت به لیست", callback_data: "proj_defined" }]
    ] }
  };
  if (msgId) await telegramApi("editMessageText", { ...body, message_id: msgId });
  else await telegramApi("sendMessage", body);
}

async function sendLeaderboard(chatId, env) {
  const members = await env.DB.prepare("SELECT username, name, score, chosen_emoji FROM users ORDER BY score DESC").all();
  let table = "🏆 **جدول رتبه‌بندی کلی (تجمعی):**\n\n";
  members.results.forEach((m, i) => {
    let medal = i === 0 ? "🥇 " : (i === 1 ? "🥈 " : (i === 2 ? "🥉 " : "🔹 "));
    let tag = m.username === ADMIN_USERNAME ? " *(Admin)*" : "";
    table += `${medal}${m.chosen_emoji ? m.chosen_emoji + " " : ""}${mdSafe(m.name)}${tag} ➡️ ⭐ *${m.score}* — /${mdSafe(m.username)}\n`;
  });
  table += "\n👆 برای دیدن پروفایل عمومی هرکس، روی شناسه‌ی /یوزرنیم او بزنید.";
  await telegramApi("sendMessage", { chat_id: chatId, text: table, parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "🔙 بازگشت به منو", callback_data: "nav:main_menu" }]] } });
}

async function sendMonthlyLeaderboard(chatId, env) {
  try {
    const since = new Date(Date.now() - 30 * 86400000).toISOString();
    const rows = await env.DB.prepare("SELECT username, SUM(delta) as total FROM activity_log WHERE created_at >= ? GROUP BY username ORDER BY total DESC LIMIT 15").bind(since).all();
    if (!rows.results.length) { await telegramApi("sendMessage", { chat_id: chatId, text: "📭 در ۳۰ روز اخیر فعالیتی ثبت نشده است." }); return; }
    let text = "📅 **رتبه‌بندی ۳۰ روز اخیر:**\n\n";
    for (let i = 0; i < rows.results.length; i++) {
      const r = rows.results[i];
      const u = await env.DB.prepare("SELECT name, chosen_emoji FROM users WHERE username=?").bind(r.username).first();
      let medal = i === 0 ? "🥇 " : (i === 1 ? "🥈 " : (i === 2 ? "🥉 " : "🔹 "));
      text += `${medal}${u?.chosen_emoji ? u.chosen_emoji + " " : ""}${mdSafe(u?.name || r.username)} ➡️ ${r.total > 0 ? "+" : ""}${r.total} — /${mdSafe(r.username)}\n`;
    }
    await telegramApi("sendMessage", { chat_id: chatId, text, parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "🔙 بازگشت به منو", callback_data: "nav:main_menu" }]] } });
  } catch (e) {
    await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ این بخش نیاز به جدول activity_log دارد؛ Migration را اجرا کنید." });
  }
}

async function sendMyProfile(chatId, env, userCheck) {
  const fresh = await env.DB.prepare("SELECT * FROM users WHERE username=?").bind(userCheck.username).first();
  const score = fresh?.score ?? userCheck.score ?? 100;
  let statsText = "";
  try {
    const onTime = await env.DB.prepare("SELECT COUNT(*) c FROM activity_log WHERE username=? AND action='on_time_submit'").bind(userCheck.username).first();
    const late = await env.DB.prepare("SELECT COUNT(*) c FROM activity_log WHERE username=? AND action='late_submit'").bind(userCheck.username).first();
    const rejected = await env.DB.prepare("SELECT COUNT(*) c FROM activity_log WHERE username=? AND action='rejected'").bind(userCheck.username).first();
    const allUsers = await env.DB.prepare("SELECT username FROM users ORDER BY score DESC").all();
    const rank = allUsers.results.findIndex(u => u.username === userCheck.username) + 1;
    statsText = `\n\n✅ تحویل به‌موقع: ${onTime?.c || 0}\n⏰ تحویل با تاخیر: ${late?.c || 0}\n❌ ریجکت‌شده: ${rejected?.c || 0}\n🏆 رتبه: ${rank || "—"} از ${allUsers.results.length}`;
  } catch (e) { /* noop */ }
  const unlocked = getUnlockedEmojis(score);
  const text = `👤 **پروفایل من**\n\n📛 نام: ${mdSafe(fresh?.name || userCheck.name)}\n🔑 یوزرنیم: \`${mdSafe(userCheck.username)}\`\n🏅 امتیاز: ⭐ ${score}\n😀 ایموجی فعلی: ${fresh?.chosen_emoji || "—"} (${unlocked.length} ایموجی باز شده)${statsText}\n\n🌐 دیگران با فرستادن /${mdSafe(userCheck.username)} می‌توانند عکس و چند آمار کلی از پروفایل شما را ببینند.`;
  const replyMarkup = { inline_keyboard: [
      [{ text: fresh?.photo_file_id ? "🖼️ تغییر عکس پروفایل" : "🖼️ تنظیم عکس پروفایل", callback_data: "profile_photo_menu" }],
      [{ text: "⚙️ تنظیم نقش‌های تخصصی", callback_data: "profile_roles" }],
      [{ text: "😀 انتخاب ایموجی کنار اسم", callback_data: "profile_emoji_menu" }],
      [{ text: "🔑 تغییر رمز عبور", callback_data: "profile_change_pass" }],
      [{ text: "🔙 بازگشت به منو", callback_data: "nav:main_menu" }]
    ] };
  if (fresh?.photo_file_id) {
    const r = await telegramApi("sendPhoto", { chat_id: chatId, photo: fresh.photo_file_id, caption: text, parse_mode: "Markdown", reply_markup: replyMarkup });
    if (!r) {
      // اگر ارسال عکس با کپشن به هر دلیلی (مثلاً محدودیت طول کپشن) شکست خورد، عکس و متن را جدا ارسال کن تا چیزی گم نشود
      await telegramApi("sendPhoto", { chat_id: chatId, photo: fresh.photo_file_id });
      await telegramApi("sendMessage", { chat_id: chatId, text, parse_mode: "Markdown", reply_markup: replyMarkup });
    }
  } else {
    await telegramApi("sendMessage", { chat_id: chatId, text, parse_mode: "Markdown", reply_markup: replyMarkup });
  }
}

// ---- پروفایل عمومی یک عضو (قابل مشاهده برای هر عضو لاگین‌کرده‌ی دیگر) ----
// 🐞 اصلاح‌شده: قبلاً اگر ارسال sendPhoto با کپشن به هر دلیلی (خطای تلگرام،
// طول زیاد کپشن و ...) شکست می‌خورد، هیچ چیزی برای کاربر ارسال نمی‌شد و به
// نظر می‌رسید «عکس پروفایل نشان داده نمی‌شود». حالا نتیجه‌ی ارسال بررسی
// می‌شود و در صورت شکست، ابتدا خود عکس (بدون کپشن) و سپس متن جدا ارسال
// می‌گردد تا در هر حالتی چیزی برای کاربر گم نشود.
async function sendPublicProfile(chatId, env, target) {
  const allUsers = await env.DB.prepare("SELECT username FROM users ORDER BY score DESC").all();
  const rank = allUsers.results.findIndex(u => u.username === target.username) + 1;
  let statsText = "";
  try {
    const onTime = await env.DB.prepare("SELECT COUNT(*) c FROM activity_log WHERE username=? AND action='on_time_submit'").bind(target.username).first();
    const late = await env.DB.prepare("SELECT COUNT(*) c FROM activity_log WHERE username=? AND action='late_submit'").bind(target.username).first();
    const completed = await env.DB.prepare("SELECT COUNT(*) c FROM activity_log WHERE username=? AND action='completion_bonus'").bind(target.username).first();
    statsText = `\n✅ تحویل به‌موقع: ${onTime?.c || 0}\n⏰ تحویل با تاخیر: ${late?.c || 0}\n📚 پروژه‌های تکمیل‌شده: ${completed?.c || 0}`;
  } catch (e) { /* noop */ }
  const unlocked = getUnlockedEmojis(target.score || 0);
  const emojiPrefix = target.chosen_emoji ? target.chosen_emoji + " " : "";
  const caption = `👤 **پروفایل عمومی**\n\n📛 نام: ${emojiPrefix}${mdSafe(target.name)}\n🏅 امتیاز: ⭐ ${target.score}\n🏆 رتبه: ${rank || "—"} از ${allUsers.results.length}${statsText}\n😀 تعداد ایموجی باز شده: ${unlocked.length}`;
  const kb = { inline_keyboard: [[{ text: "🔙 بازگشت به منو", callback_data: "nav:main_menu" }]] };
  if (target.photo_file_id) {
    const r = await telegramApi("sendPhoto", { chat_id: chatId, photo: target.photo_file_id, caption, parse_mode: "Markdown", reply_markup: kb });
    if (!r) {
      // فال‌بک: اگر ارسال با کپشن شکست خورد، عکس تنها و سپس متن را جداگانه بفرست
      const r2 = await telegramApi("sendPhoto", { chat_id: chatId, photo: target.photo_file_id });
      await telegramApi("sendMessage", { chat_id: chatId, text: caption, parse_mode: "Markdown", reply_markup: kb });
      if (!r2) console.error(`[sendPublicProfile] عکس پروفایل ${target.username} حتی بدون کپشن هم ارسال نشد (احتمالاً file_id نامعتبر است).`);
    }
  } else {
    await telegramApi("sendMessage", { chat_id: chatId, text: caption, parse_mode: "Markdown", reply_markup: kb });
  }
}


// نکته: دکمه‌ی «قطع یادآوری روزانه» به‌طور کامل حذف شده است؛ یادآوری روزانه دیگر قابل خاموش‌کردن نیست.
async function sendRoleToggleMenu(chatId, userCheck, msgId = null) {
  let r = userCheck.role;
  let nT = r.includes("note") ? "✅ نوت‌بردار (فعال)" : "📝 نوت‌بردار";
  let tT = r.includes("type") ? "✅ تایپیست (فعال)" : "⌨️ تایپیست";
  let eT = r.includes("edit") ? "✅ ویراستار (فعال)" : "🔍 ویراستار";
  const body = {
    chat_id: chatId,
    text: "🎭 **تنظیم نقش‌های تخصصی شما در کارگروه:**\n\nروی هر گزینه‌ای که می‌خواهید کلیک کنید تا فعال یا غیرفعال شود:",
    parse_mode: "Markdown",
    reply_markup: { inline_keyboard: [
      [{ text: nT, callback_data: "toggle_my_role:note" }, { text: tT, callback_data: "toggle_my_role:type" }],
      [{ text: eT, callback_data: "toggle_my_role:edit" }],
      [{ text: "🔙 بازگشت به پروفایل", callback_data: "profile_open" }]
    ] }
  };
  if (msgId) await telegramApi("editMessageReplyMarkup", { chat_id: chatId, message_id: msgId, reply_markup: body.reply_markup });
  else await telegramApi("sendMessage", body);
}

async function sendEmojiMenu(chatId, env, userCheck) {
  const fresh = await env.DB.prepare("SELECT score FROM users WHERE username=?").bind(userCheck.username).first();
  const unlocked = getUnlockedEmojis(fresh?.score ?? 0);
  let rows = [];
  for (let i = 0; i < unlocked.length; i += 5) {
    rows.push(unlocked.slice(i, i + 5).map(e => ({ text: e, callback_data: `set_emoji:${e}` })));
  }
  rows.push([{ text: "❌ حذف ایموجی", callback_data: "set_emoji:" }]);
  rows.push([{ text: "🔙 بازگشت به پروفایل", callback_data: "profile_open" }]);
  await telegramApi("sendMessage", { chat_id: chatId, text: `😀 ایموجی مورد نظر برای نمایش کنار اسمتان را انتخاب کنید (${unlocked.length} مورد باز شده):`, reply_markup: { inline_keyboard: rows } });
}

async function sendAdminUserListConsolidated(chatId, env) {
  const allUsers = await env.DB.prepare("SELECT username, name, role, chat_id, score, suspended FROM users ORDER BY name").all();
  if (!allUsers.results.length) { await telegramApi("sendMessage", { chat_id: chatId, text: "📭 هیچ عضوی ثبت نشده است." }); return; }
  const items = allUsers.results.map(u => `${u.suspended ? "🚫 " : (u.chat_id ? "🟢 " : "⚫ ")}${mdSafe(u.name)} — /${mdSafe(u.username)} — [ ${mdSafe((u.role || "").split('+')[0])} ] — ⭐${u.score}`);
  await sendListMessage(chatId, "⚙️ **لیست همه‌ی اعضا:**\nبرای مدیریت هر عضو، دستور /یوزرنیم را بفرستید (مثلاً /example).", items, [[{ text: "🔙 بازگشت", callback_data: "members_panel" }]]);
}

async function sendAdminUserDetail(chatId, env, target) {
  const busyProj = await getUserBusyProject(env, target.username);
  const protectedAcc = isProtectedAdmin(target.username);
  let text = `👤 **جزئیات کاربر**\n\n📛 نام: ${target.chosen_emoji ? target.chosen_emoji + " " : ""}${mdSafe(target.name)}\n🔑 یوزرنیم: \`${mdSafe(target.username)}\`\n🎭 نقش: [ ${mdSafe(target.role)} ]\n🏅 امتیاز: ⭐ ${target.score}\n📡 اتصال: ${target.chat_id ? "🟢 متصل" : "⚫ آفلاین"}`;
  if (target.suspended) text += "\n🚫 **این کاربر تعلیق است**";
  if (busyProj) text += `\n🟡 مشغول: ${mdSafe(busyProj)}`;
  let kb = [];
  if (!protectedAcc) {
    kb.push([{ text: "🔄 عضو عادی", callback_data: `edit_user_role:${target.username}:member` }, { text: "🔄 سرگروه", callback_data: `edit_user_role:${target.username}:leader` }, { text: "🔄 ادمین", callback_data: `edit_user_role:${target.username}:admin` }]);
    kb.push([{ text: "🎭 مدیریت نقش‌های تخصصی (نوت/تایپ/ویرایش)", callback_data: `admin_role_menu:${target.username}` }]);
    kb.push([{ text: target.suspended ? "✅ رفع تعلیق" : "🚫 تعلیق کاربر", callback_data: `toggle_suspend:${target.username}` }]);
    kb.push([{ text: "🗑️ حذف کامل این کاربر", callback_data: `delete_user_db:${target.username}` }]);
  } else {
    text += "\n\n🔒 این حساب، ادمین اصلی سیستم است و قابل تغییر نقش/تعلیق/حذف نیست.";
  }
  kb.push([{ text: "✏️ ویرایش دستی امتیاز کارما", callback_data: `admin_edit_score:${target.username}` }]);
  kb.push([{ text: "📊 مشاهده تاریخچه فعالیت", callback_data: `hist_user:${target.username}` }]);
  kb.push([{ text: "🔙 بازگشت به منو", callback_data: "nav:main_menu" }]);
  if (target.photo_file_id) {
    const r = await telegramApi("sendPhoto", { chat_id: chatId, photo: target.photo_file_id, caption: text, parse_mode: "Markdown", reply_markup: { inline_keyboard: kb } });
    if (!r) {
      await telegramApi("sendPhoto", { chat_id: chatId, photo: target.photo_file_id });
      await telegramApi("sendMessage", { chat_id: chatId, text, parse_mode: "Markdown", reply_markup: { inline_keyboard: kb } });
    }
  } else {
    await telegramApi("sendMessage", { chat_id: chatId, text, parse_mode: "Markdown", reply_markup: { inline_keyboard: kb } });
  }
}

// 🆕 مدیریت نقش‌های تخصصی یک کاربر توسط ادمین: کنار هر نقش اگر برای آن شخص
// فعال باشد یک تیک سبز نمایش داده می‌شود و با لمس هرکدام، آن نقش برای همان
// شخص فعال/غیرفعال می‌شود (برخلاف قبل که فقط می‌شد نقش اضافه کرد نه حذف).
async function sendAdminRoleToggleMenu(chatId, env, targetUsername, msgId = null) {
  if (isProtectedAdmin(targetUsername)) { await telegramApi("sendMessage", { chat_id: chatId, text: "⛔️ نقش این حساب قابل تغییر نیست." }); return; }
  const u = await env.DB.prepare("SELECT role FROM users WHERE username=?").bind(targetUsername).first();
  if (!u) return;
  const r = u.role || "";
  const nT = r.includes("note") ? "✅ نوت‌بردار (فعال)" : "⬜️ نوت‌بردار (غیرفعال)";
  const tT = r.includes("type") ? "✅ تایپیست (فعال)" : "⬜️ تایپیست (غیرفعال)";
  const eT = r.includes("edit") ? "✅ ویراستار (فعال)" : "⬜️ ویراستار (غیرفعال)";
  const body = {
    chat_id: chatId,
    text: `🎭 مدیریت نقش‌های تخصصی \`${mdSafe(targetUsername)}\`:\nروی هر گزینه بزنید تا فعال/غیرفعال شود.`,
    parse_mode: "Markdown",
    reply_markup: { inline_keyboard: [
      [{ text: nT, callback_data: `admin_toggle_role:${targetUsername}:note` }],
      [{ text: tT, callback_data: `admin_toggle_role:${targetUsername}:type` }],
      [{ text: eT, callback_data: `admin_toggle_role:${targetUsername}:edit` }],
      [{ text: "🔙 بازگشت به جزئیات کاربر", callback_data: `admin_user_detail:${targetUsername}` }]
    ] }
  };
  if (msgId) await telegramApi("editMessageText", { ...body, message_id: msgId });
  else await telegramApi("sendMessage", body);
}

async function sendSubjectsPanel(chatId, env) {
  const list = await getSubjectsList(env);
  let text = "📚 **موضوعات/دروس از پیش تعریف‌شده:**\n\n" + (list.length ? list.map((s, i) => `${i + 1}. ${mdSafe(s)}`).join("\n") : "هنوز موضوعی ثبت نشده.");
  let kb = list.map(s => [{ text: `🗑️ حذف: ${mdSafe(s)}`, callback_data: `subj_del:${s}` }]);
  kb.push([{ text: "➕ افزودن موضوع جدید", callback_data: "subj_add_start" }]);
  kb.push([{ text: "🔙 بازگشت", callback_data: "members_panel" }]);
  await telegramApi("sendMessage", { chat_id: chatId, text, parse_mode: "Markdown", reply_markup: { inline_keyboard: kb } });
}

async function sendMembersPanelChoice(chatId) {
  await telegramApi("sendMessage", {
    chat_id: chatId, text: "👥 کدام بخش را می‌خواهید ببینید؟",
    reply_markup: { inline_keyboard: [
      [{ text: "📋 لیست همه اعضا", callback_data: "members_list" }],
      [{ text: "🔎 جستجوی عضو (نام/نام‌خانوادگی/یوزرنیم)", callback_data: "members_search" }],
      [{ text: "🔎 تاریخچه فعالیت عضو", callback_data: "members_history" }],
      [{ text: "📚 مدیریت موضوعات جزوات", callback_data: "members_subjects" }],
      [{ text: "🔙 بازگشت به منو", callback_data: "nav:main_menu" }]
    ] }
  });
}

async function sendUserHistory(chatId, env, username, displayName) {
  const rows = await env.DB.prepare("SELECT * FROM activity_log WHERE username=? ORDER BY created_at DESC LIMIT 40").bind(username).all();
  if (rows.results.length === 0) { await telegramApi("sendMessage", { chat_id: chatId, text: `📭 هیچ سابقه‌ای برای ${mdSafe(displayName)} یافت نشد.` }); return; }
  let text = `🔎 **تاریخچه فعالیت‌های ${mdSafe(displayName)} (\`${mdSafe(username)}\`):**\n\n`;
  for (const r of rows.results) {
    const d = (r.created_at || "").slice(0, 10);
    const deltaStr = r.delta > 0 ? `+${r.delta}` : `${r.delta}`;
    const line = `🗓️ ${d} | 📚 ${mdSafe(r.task_title || "—")} | ${PHASE_LABEL[r.phase] || r.phase || "—"} | ${deltaStr}⭐\n_${mdSafe(r.detail || "")}_\n\n`;
    if (text.length + line.length > 3800) break;
    text += line;
  }
  await telegramApi("sendMessage", { chat_id: chatId, text, parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "🔙 بازگشت به منو", callback_data: "nav:main_menu" }]] } });
}

// ---- جستجوی جزوه: ابتدا جستجوی دقیق (LIKE)، در صورت نبود نتیجه، جستجوی فازی ----
async function sendTaskSearchResultsRows(chatId, env, rows) {
  const items = [];
  for (const t of rows) {
    const noteNames = await namesFromUsernamesCsv(env, t.note_taker);
    const typeNames = await namesFromUsernamesCsv(env, t.typist);
    const editNames = await namesFromUsernamesCsv(env, t.editor);
    if (t.status === "finished") { items.push(`📚 *${mdSafe(t.title)}*${t.subject ? ` (${mdSafe(t.subject)})` : ""}\n✅ تکمیل‌شده | 📝 ${mdSafe(noteNames) || "—"} | ⌨️ ${mdSafe(typeNames) || "—"} | 🔍 ${mdSafe(editNames) || "—"}`); continue; }
    items.push(`${taskTagPrefix(t)}📚 *${mdSafe(t.title)}*${t.subject ? ` (${mdSafe(t.subject)})` : ""}\n🔄 ${STAGE_LABEL[t.status] || t.status}\n📝 ${mdSafe(noteNames) || "—"} (${toJalaliStr(t.deadline_note)}) | ⌨️ ${mdSafe(typeNames) || "—"} (${toJalaliStr(t.deadline_type)}) | 🔍 ${mdSafe(editNames) || "—"} (${toJalaliStr(t.deadline_edit)})`);
  }
  await sendListMessage(chatId, "🔎 **نتایج جستجو:**", items, [[{ text: "🔙 بازگشت به منو", callback_data: "nav:main_menu" }]]);
}

async function sendTaskSearchResults(chatId, env, query) {
  const rows = await env.DB.prepare("SELECT * FROM tasks WHERE title LIKE ? OR subject LIKE ? ORDER BY id DESC LIMIT 15").bind(`%${query}%`, `%${query}%`).all();
  if (!rows.results.length) { await telegramApi("sendMessage", { chat_id: chatId, text: "❌ جزوه‌ای با این عنوان/درس یافت نشد." }); return; }
  await sendTaskSearchResultsRows(chatId, env, rows.results);
}

// فاصله ویرایشی (Levenshtein) برای پیدا کردن نزدیک‌ترین عنوان به عبارت جستجو‌شده
function levenshtein(a, b) {
  a = String(a || "").toLowerCase(); b = String(b || "").toLowerCase();
  const m = a.length, n = b.length;
  if (m === 0) return n; if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] : 1 + Math.min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1]);
    }
  }
  return dp[m][n];
}

// اگر جستجوی دقیق چیزی پیدا نکرد، نزدیک‌ترین گزینه‌ها را یکی‌یکی پیشنهاد بده
async function handleTaskSearchQuery(chatId, env, query) {
  const rows = await env.DB.prepare("SELECT * FROM tasks WHERE title LIKE ? OR subject LIKE ? ORDER BY id DESC LIMIT 15").bind(`%${query}%`, `%${query}%`).all();
  if (rows.results.length) { await sendTaskSearchResultsRows(chatId, env, rows.results); return; }
  const all = await env.DB.prepare("SELECT id, title, subject FROM tasks ORDER BY id DESC").all();
  if (!all.results.length) { await telegramApi("sendMessage", { chat_id: chatId, text: "❌ هیچ جزوه‌ای در سیستم ثبت نشده است." }); return; }
  const scored = all.results
    .map(t => ({ id: t.id, dist: Math.min(levenshtein(query, t.title || ""), t.subject ? levenshtein(query, t.subject) : 999) }))
    .sort((a, b) => a.dist - b.dist);
  globalThis.sessionState[chatId] = { context: "FUZZY_TASK_SEARCH", candidates: scored.map(s => s.id), idx: 0 };
  await offerFuzzyTaskCandidate(chatId, env);
}

async function offerFuzzyTaskCandidate(chatId, env) {
  const st = globalThis.sessionState[chatId];
  if (!st || st.context !== "FUZZY_TASK_SEARCH") return;
  if (st.idx >= st.candidates.length) {
    delete globalThis.sessionState[chatId];
    await telegramApi("sendMessage", { chat_id: chatId, text: "❌ متأسفانه جزوه‌ی مورد نظر شما پیدا نشد. لطفاً دوباره با عبارت دیگری جستجو کنید." });
    return;
  }
  const tid = st.candidates[st.idx];
  const t = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(tid).first();
  if (!t) { st.idx++; await offerFuzzyTaskCandidate(chatId, env); return; }
  await telegramApi("sendMessage", {
    chat_id: chatId,
    text: `🔎 عنوان دقیقی که فرستادید پیدا نشد.\nآیا منظور شما این جزوه بود؟\n\n📚 *${mdSafe(t.title)}*${t.subject ? ` (${mdSafe(t.subject)})` : ""}`,
    parse_mode: "Markdown",
    reply_markup: { inline_keyboard: [[{ text: "✅ بله، همین است", callback_data: `fuzzy_task_yes:${t.id}` }, { text: "❌ خیر", callback_data: "fuzzy_task_no" }]] }
  });
}

// ---- گزارش پروژه‌ها (HTML رنگی، جایگزین CSV) ----
async function sendProjectsReport(chatId, env, fromISO, toISO, fromDisplay, toDisplay) {
  await telegramApi("sendMessage", { chat_id: chatId, text: "⏳ در حال ساخت گزارش..." });
  const tasks = await env.DB.prepare("SELECT * FROM tasks WHERE date(created_at) >= ? AND date(created_at) <= ? ORDER BY id ASC").bind(fromISO, toISO).all();
  const total = tasks.results.length;
  const completed = tasks.results.filter(t => t.status === 'finished').length;
  const incomplete = total - completed;
  const lateCount = tasks.results.filter(t => t.late_flag).length;

  let rows = "";
  for (const t of tasks.results) {
    const leader = await env.DB.prepare("SELECT name FROM users WHERE username=?").bind(t.created_by).first();
    const noteNames = await namesFromUsernamesCsv(env, t.note_taker);
    const typeNames = await namesFromUsernamesCsv(env, t.typist);
    const editNames = await namesFromUsernamesCsv(env, t.editor);
    const isGreen = t.status === 'finished';
    rows += `<div class="task ${isGreen ? 'green' : 'red'}">
      <h3>${escapeHtml(t.title)} ${t.subject ? `(${escapeHtml(t.subject)})` : ""}</h3>
      <p><b>وضعیت:</b> ${isGreen ? "✅ تکمیل و تایید نهایی شده" : `⏳ ${escapeHtml(STAGE_LABEL[t.status] || t.status)}${t.late_flag ? " — 🚨 دارای تاخیر" : ""}`}</p>
      <p><b>سرگروه ایجادکننده:</b> ${escapeHtml(leader?.name || "—")}</p>
      <p><b>نوت‌بردار:</b> ${escapeHtml(noteNames || "—")} — مهلت: ${toJalaliStr(t.deadline_note)}</p>
      <p><b>تایپیست:</b> ${escapeHtml(typeNames || "—")} — مهلت: ${toJalaliStr(t.deadline_type)}</p>
      <p><b>ویراستار:</b> ${escapeHtml(editNames || "—")} — مهلت: ${toJalaliStr(t.deadline_edit)}</p>
    </div>`;
  }

  const html = `<!DOCTYPE html>
<html dir="rtl" lang="fa">
<head><meta charset="UTF-8"><title>گزارش پروژه‌ها</title>
<style>
body{font-family:Tahoma,Arial,sans-serif;background:#f5f5f5;padding:20px;}
.summary{background:#222;color:#fff;padding:16px;border-radius:10px;margin-bottom:20px;display:flex;gap:20px;flex-wrap:wrap;}
.summary div{background:#333;padding:10px 16px;border-radius:8px;}
.task{border-radius:10px;padding:14px;margin-bottom:12px;border:2px solid;}
.task.green{background:#e6f9ec;border-color:#2ecc71;}
.task.red{background:#fdecea;border-color:#e74c3c;}
.task h3{margin:0 0 8px;}
.task p{margin:4px 0;font-size:14px;}
</style></head>
<body>
<h1>📄 گزارش پروژه‌ها (${fromDisplay} تا ${toDisplay})</h1>
<div class="summary">
  <div>📚 کل پروژه‌ها: ${total}</div>
  <div>✅ تکمیل‌شده: ${completed}</div>
  <div>⏳ ناتمام: ${incomplete}</div>
  <div>🚨 دارای تاخیر: ${lateCount}</div>
</div>
${rows || "<p>در این بازه پروژه‌ای ثبت نشده است.</p>"}
</body></html>`;

  await sendBlobDocument(chatId, "gozaresh-projects.html", html, "text/html");
  await telegramApi("sendMessage", { chat_id: chatId, text: "✅ گزارش ساخته شد. این فایل HTML است؛ برای دریافت PDF می‌توانید آن را در مرورگر باز کرده و از گزینه Print > Save as PDF استفاده کنید (ظاهر و رنگ‌بندی دقیقاً همینه که دیدید)." });
}

// ---- انتخاب اعضا برای پلن اجباری + برچسب مشغول به همراه نام پروژه ----
async function askMandatoryPhase(chatId, env, phase, showAll, msgId = null) {
  const state = globalThis.sessionState[chatId];
  if (!state) return;
  const roleKeyword = { note: "note", type: "type", edit: "edit" }[phase];
  const label = { note: "📝", type: "⌨️", edit: "🔍" }[phase];
  const phaseName = PHASE_ROLE_NAME[phase];
  const selectedArr = phase === "note" ? state.selected_notes : (phase === "type" ? state.selected_types : state.selected_editors);

  let q = "SELECT * FROM users WHERE role NOT LIKE '%admin%'";
  if (!showAll) q += ` AND role LIKE '%${roleKeyword}%'`;
  const users = await env.DB.prepare(q).all();

  // 🆕 بازه‌ی زمانی نیاز فعلی (از امروز تا مهلت همین مرحله در جزوه جدید)، تا
  // فقط کسی که واقعاً در همین بازه مشغول است «مشغول» نشان داده شود
  const rangeStart = todayISO();
  const rangeEnd = phase === "note" ? state.dl_n : (phase === "type" ? state.dl_t : state.dl_e);

  let keyboard = [];
  for (const u of users.results) {
    const busyProj = await getUserBusyProject(env, u.username, rangeStart, rangeEnd);
    const sel = selectedArr.includes(u.username);
    keyboard.push([{ text: `${sel ? "✅" : label} ${mdSafe(u.name)} (${u.username})${busyProj ? ` 🟡مشغول: ${mdSafe(busyProj)}` : ""}`, callback_data: `pick_mand:${phase}:${u.username}` }]);
  }
  if (users.results.length === 0) keyboard.push([{ text: "⚠️ کسی با این نقش تخصصی یافت نشد", callback_data: "noop" }]);
  keyboard.push([{ text: "💡 پیشنهاد بهترین گزینه", callback_data: `suggest_best:${phase}` }]);
  keyboard.push([{ text: "👥 نمایش همه اعضا (بدون فیلتر نقش)", callback_data: `show_all_mand:${phase}` }]);
  keyboard.push([{ text: `✅ تایید نهایی ${phaseName}‌ها ➡️`, callback_data: `confirm_mand:${phase}` }]);
  keyboard.push([{ text: "🔙 لغو و بازگشت به منو", callback_data: "cancel_wizard" }]);

  const body = {
    chat_id: chatId,
    text: `${label} **انتخاب ${phaseName}(ها):**\n\n${showAll ? "🔓 در حال نمایش همه اعضا هستید." : `🔎 فقط اعضایی که نقش «${phaseName}» را فعال کرده‌اند نمایش داده می‌شوند.`}\nروی نام هرکس بزنید تا انتخاب/لغو انتخاب شود:`,
    parse_mode: "Markdown",
    reply_markup: { inline_keyboard: keyboard }
  };
  if (msgId) await telegramApi("editMessageText", { ...body, message_id: msgId });
  else await telegramApi("sendMessage", body);
}

async function showEditAssignSelection(chatId, env, taskId, phase, msgId = null) {
  const state = globalThis.sessionState[chatId];
  if (!state) return;
  const phaseName = PHASE_ROLE_NAME[phase];
  const users = await env.DB.prepare("SELECT * FROM users WHERE role NOT LIKE '%admin%'").all();
  // 🆕 بازه‌ی مشغولیت را نسبت به مهلت واقعی همین مرحله در همین جزوه بسنج
  const taskRow = await env.DB.prepare("SELECT deadline_note, deadline_type, deadline_edit FROM tasks WHERE id=?").bind(taskId).first();
  const rangeStart = todayISO();
  const rangeEnd = taskRow ? (phase === "note" ? taskRow.deadline_note : (phase === "type" ? taskRow.deadline_type : taskRow.deadline_edit)) : null;
  let keyboard = [];
  for (const u of users.results) {
    const selected = state.selected.includes(u.username);
    const busyProj = await getUserBusyProject(env, u.username, rangeStart, rangeEnd);
    keyboard.push([{ text: `${selected ? "✅" : "⬜️"} ${mdSafe(u.name)} (${u.username})${busyProj ? ` 🟡مشغول: ${mdSafe(busyProj)}` : ""}`, callback_data: `toggle_assign:${u.username}` }]);
  }
  keyboard.push([{ text: "💾 ذخیره تغییرات", callback_data: "save_assign" }]);
  keyboard.push([{ text: "🔙 لغو و بازگشت", callback_data: "proj_defined" }]);
  const body = { chat_id: chatId, text: `✏️ **ویرایش ${phaseName}(ها) برای این جزوه**\n\nروی نام هرکس بزنید تا انتخاب/حذف شود. در پایان دکمه ذخیره را بزنید:`, parse_mode: "Markdown", reply_markup: { inline_keyboard: keyboard } };
  if (msgId) await telegramApi("editMessageText", { ...body, message_id: msgId });
  else await telegramApi("sendMessage", body);
}

async function proceedToDeadlineNote(chatId, state) {
  state.step = "GET_DL_NOTE";
  await telegramApi("sendMessage", { chat_id: chatId, text: "📅 مرحله **نوت‌برداری** چند روز دیگر (از امروز) باید تمام شود؟\nفقط عدد بفرستید (مثلاً 5):", parse_mode: "Markdown" });
}

async function proceedAfterSubject(chatId, state) {
  state.step = "GET_PLAN";
  await telegramApi("sendMessage", {
    chat_id: chatId,
    text: `📚 جزوه: *${mdSafe(state.title)}*\n📖 موضوع: ${mdSafe(state.subject) || "—"}\n\nلطفاً نوع فرآیند واگذاری کارها را مشخص کنید:`,
    parse_mode: "Markdown",
    reply_markup: { inline_keyboard: [
      [{ text: "🔹 پلن انتخابی (ظرفیت داوطلبانه عمومی)", callback_data: "plan_sel:selective" }],
      [{ text: "🔸 پلن اجباری (انتصاب مستقیم توسط شما)", callback_data: "plan_sel:mandatory" }],
      [{ text: "🔙 لغو", callback_data: "cancel_wizard" }]
    ] }
  });
}

async function sendDmUserPicker(chatId, env, userCheck) {
  const myTasks = await env.DB.prepare("SELECT * FROM tasks WHERE status NOT IN ('finished') AND (note_taker LIKE ? OR typist LIKE ? OR editor LIKE ?)").bind(`%${userCheck.username}%`, `%${userCheck.username}%`, `%${userCheck.username}%`).all();
  const coworkers = new Set();
  for (const t of myTasks.results) {
    [t.note_taker, t.typist, t.editor].forEach(csv => {
      (csv || "").split(",").map(x => x.trim()).filter(Boolean).forEach(u => { if (u !== userCheck.username) coworkers.add(u); });
    });
  }
  const all = await env.DB.prepare("SELECT username, name FROM users WHERE chat_id != '' AND username != ?").bind(userCheck.username).all();
  const sorted = all.results.slice().sort((a, b) => {
    const aC = coworkers.has(a.username) ? 0 : 1;
    const bC = coworkers.has(b.username) ? 0 : 1;
    return aC - bC;
  });
  let kb = sorted.slice(0, 60).map(u => [{ text: `${coworkers.has(u.username) ? "🟢 " : ""}${mdSafe(u.name)} (${u.username})`, callback_data: `dm_pick:${u.username}` }]);
  kb.push([{ text: "🔙 بازگشت به منو", callback_data: "nav:main_menu" }]);
  await telegramApi("sendMessage", { chat_id: chatId, text: "📨 **ارسال پیام به اعضا**\n\n🟢 یعنی هم‌اکنون با شما روی یک پروژه‌ی مشترک کار می‌کند.\nیک نفر را انتخاب کنید:", parse_mode: "Markdown", reply_markup: { inline_keyboard: kb } });
}

// ================================================================================
// ==============================  handleMessage  ================================
// ================================================================================

async function handleMessage(message, env) {
  const chatId = message.chat.id.toString();
  try {
    await handleMessageInner(message, env, chatId);
  } catch (e) {
    try { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ خطایی در پردازش درخواست شما رخ داد. لطفاً دوباره تلاش کنید یا با ادمین تماس بگیرید." }); } catch (e2) { /* noop */ }
  }
}

async function handleMessageInner(message, env, chatId) {
  const text = message.text || "";
  let userCheck = await env.DB.prepare("SELECT * FROM users WHERE chat_id = ?").bind(chatId).first();

  if (userCheck?.suspended) {
    await telegramApi("sendMessage", { chat_id: chatId, text: "🚫 حساب شما توسط مدیریت تعلیق شده و امکان استفاده از ربات را ندارید." });
    return;
  }

  if (userCheck) { await flushReadReceipts(env, userCheck.username); }
  else { await flushReadReceipts(env, guestKey(chatId), guestDisplayNameFromTgUser(message.from)); }

  if (text === "/cancel") {
    delete globalThis.sessionState[chatId];
    await telegramApi("sendMessage", { chat_id: chatId, text: "✅ عملیات لغو شد." });
    if (userCheck) await sendMainMenu(chatId, env, userCheck);
    return;
  }

  if (text.startsWith("/status ")) { await handleTaskSearchQuery(chatId, env, text.slice(8).trim()); return; }

  if (/^\/t\d+$/.test(text) && userCheck && (userCheck.role.includes("leader") || userCheck.role.includes("admin"))) {
    await sendLeaderTaskActions(chatId, env, userCheck, text.slice(2));
    return;
  }

  const st = globalThis.sessionState[chatId];

  if (st?.context === "GUEST_REPLY_COMPOSE" && text && userCheck?.role.includes("admin")) {
    const targetChatId = st.targetChatId;
    const replyToMsgId = st.replyToMsgId || null;
    delete globalThis.sessionState[chatId];
    const sentRes = await telegramApi("sendMessage", {
      chat_id: targetChatId,
      text: `✉️ **پاسخ ادمین (${mdSafe(userCheck.name)}):**\n\n${mdSafe(text.trim())}`,
      parse_mode: "Markdown",
      reply_to_message_id: replyToMsgId || undefined,
      allow_sending_without_reply: true,
      reply_markup: { inline_keyboard: [[{ text: "↩️ پاسخ", callback_data: `guest_dm_reply:${userCheck.username}:${message.message_id}` }]] }
    });
    await markDmUnread(env, userCheck.username, guestKey(targetChatId), text.trim());
    await telegramApi("sendMessage", { chat_id: chatId, text: "✅ پاسخ شما برای کاربر ارسال شد." });
    return;
  }

  if (st?.context === "GUEST_DM_TO_ADMIN" && text) {
    const targetAdminUsername = st.targetAdmin;
    const replyToMsgId = st.replyToMsgId || null;
    delete globalThis.sessionState[chatId];
    const fromName = guestDisplayNameFromTgUser(message.from);
    const admin = await env.DB.prepare("SELECT chat_id FROM users WHERE username=?").bind(targetAdminUsername).first();
    if (admin?.chat_id) {
      await telegramApi("sendMessage", {
        chat_id: admin.chat_id,
        text: `✉️ **پاسخ کاربر مهمان (${mdSafe(fromName)}):**\n\n${mdSafe(text.trim())}`,
        parse_mode: "Markdown",
        reply_to_message_id: replyToMsgId || undefined,
        allow_sending_without_reply: true,
        reply_markup: { inline_keyboard: [[{ text: "⚡️ پاسخ سریع", callback_data: `guest_reply:${chatId}:${message.message_id}` }]] }
      });
      await markDmUnread(env, guestKey(chatId), targetAdminUsername, text.trim());
    }
    await telegramApi("sendMessage", { chat_id: chatId, text: "✅ پیام شما ارسال شد." });
    return;
  }

  if (st?.context === "AWAITING_PROFILE_PHOTO" && userCheck) {
    if (message.photo && message.photo.length) {
      const fileId = message.photo[message.photo.length - 1].file_id;
      await env.DB.prepare("UPDATE users SET photo_file_id=? WHERE username=?").bind(fileId, userCheck.username).run();
      delete globalThis.sessionState[chatId];
      await telegramApi("sendMessage", { chat_id: chatId, text: "✅ عکس پروفایل شما با موفقیت ثبت شد." });
      return;
    } else if (text) {
      await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ لطفاً یک عکس ارسال کنید (یا برای انصراف /cancel بزنید)." });
      return;
    }
  }

  if (st?.context === "AWAITING_FILE") {
    const incomingFile = detectIncomingFile(message);
    if (incomingFile) {
      st.files = st.files || [];
      st.files.push(incomingFile);
      const noteCount = (st.notes || []).length;
      await telegramApi("sendMessage", {
        chat_id: chatId,
        text: `📎 فایل/رسانه شماره ${st.files.length} دریافت شد.\nمی‌توانید فایل، عکس، ویدیو، صدا یا یادداشت متنی بیشتری ارسال کنید یا با زدن دکمه زیر، ارسال را نهایی کنید:`,
        reply_markup: { inline_keyboard: [[{ text: `✅ اتمام ارسال (${st.files.length} فایل${noteCount ? ` + ${noteCount} یادداشت` : ""}) و تحویل نهایی`, callback_data: `finish_submission:${st.taskId}` }]] }
      });
      return;
    } else if (text === "/done" || text.trim() === "پایان") {
      if ((!st.files || st.files.length === 0) && (!st.notes || st.notes.length === 0)) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ هنوز فایل یا یادداشتی ارسال نکرده‌اید." }); return; }
      await processStageSubmission(chatId, env, userCheck, st.taskId, st.files || [], (st.notes || []).join("\n\n"));
      delete globalThis.sessionState[chatId];
      return;
    } else if (text) {
      st.notes = st.notes || [];
      st.notes.push(text.trim());
      await telegramApi("sendMessage", {
        chat_id: chatId,
        text: `📝 یادداشت متنی شما ثبت شد (مجموع یادداشت‌ها: ${st.notes.length}).\nمی‌توانید فایل/عکس/ویدیو/صدا هم اضافه کنید، یا با دکمه زیر ارسال را نهایی کنید. (لغو کامل: /cancel)`,
        reply_markup: { inline_keyboard: [[{ text: `✅ اتمام ارسال (${(st.files || []).length} فایل + ${st.notes.length} یادداشت) و تحویل نهایی`, callback_data: `finish_submission:${st.taskId}` }]] }
      });
      return;
    }
  }

  if (!userCheck && text === "/start") {
    const adminExists = await env.DB.prepare("SELECT * FROM users WHERE username = ?").bind(ADMIN_USERNAME).first();
    if (!adminExists) {
      await env.DB.prepare("INSERT INTO users (username, password, role, name, chat_id, score) VALUES (?, '1385m@85R', 'admin', 'مهدی قاسمی', ?, 100)").bind(ADMIN_USERNAME, chatId).run();
      userCheck = { username: ADMIN_USERNAME, role: "admin", name: "مهدی قاسمی", score: 100 };
      await reportToAdmins(env, `👑 حساب ادمین اصلی (مهدی قاسمی) فعال و به ربات متصل شد.`);
    }
  }

  if (st?.context === "WAITING_LOGIN" && !text.startsWith("/")) {
    if (text.includes(":")) {
      const [inputUser, inputPass] = text.split(":");
      const uName = inputUser.trim().toLowerCase();
      const pWord = inputPass.trim();
      const account = await env.DB.prepare("SELECT * FROM users WHERE username = ? AND password = ?").bind(uName, pWord).first();
      if (account) {
        if (account.suspended) { await telegramApi("sendMessage", { chat_id: chatId, text: "🚫 این حساب تعلیق شده و امکان ورود ندارد." }); return; }
        await env.DB.prepare("UPDATE users SET chat_id = ? WHERE username = ?").bind(chatId, uName).run();
        delete globalThis.sessionState[chatId];
        await telegramApi("sendMessage", { chat_id: chatId, text: `🎉 *ورود موفقیت‌آمیز بود!*\nخوش آمدید جناب/سرکار خانم ${mdSafe(account.name)}.\n\nجهت مشاهده گزینه‌ها دستور /menu را ارسال کنید.`, parse_mode: "Markdown" });
        await reportToAdmins(env, `👤 کاربر [${mdSafe(account.name)}] با نام کاربری \`${mdSafe(uName)}\` وارد حساب خود شد.`);
      } else {
        await telegramApi("sendMessage", { chat_id: chatId, text: "❌ *خطا:* یوزرنیم یا رمز عبور اشتباه است. دوباره تلاش کنید یا /start را بزنید.", parse_mode: "Markdown" });
      }
    } else {
      await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ فرمت ارسالی اشتباه است. لطفاً به صورت `username:password` ارسال کنید:" });
    }
    return;
  }

  if (text === "/start" && !userCheck) {
    await telegramApi("sendMessage", {
      chat_id: chatId,
      text: "👋 **به پورتال هوشمند مدیریت و بانک جزوات خوش آمدید** ✨\n\nلطفاً یکی از گزینه‌های زیر را انتخاب کنید:",
      parse_mode: "Markdown",
      reply_markup: { inline_keyboard: [
        [{ text: "🔑 ورود اعضا به سیستم (Login)", callback_data: "trigger_login" }],
        [{ text: "🚪 ادامه به عنوان مهمان (بدون لاگین)", callback_data: "guest_portal" }]
      ] }
    });
    return;
  }

  if (text === "/menu" && !userCheck) {
    await telegramApi("sendMessage", {
      chat_id: chatId,
      text: "🔒 شما وارد سیستم نشده‌اید. برای مشاهده وضعیت پروژه‌ها به‌عنوان مهمان می‌توانید از دکمه‌های زیر استفاده کنید، یا با /start وارد شوید.",
      reply_markup: { inline_keyboard: [
        [{ text: "📂 پروژه‌های فعال", callback_data: "proj_active" }],
        [{ text: "✅ جزوات تکمیل‌شده", callback_data: "proj_completed" }],
        [{ text: "📄 دریافت گزارش", callback_data: "guest_report_start" }],
        [{ text: "✉️ پیام به ادمین", callback_data: "guest_msg_admin" }]
      ] }
    });
    return;
  }

  if (text === "/menu" || text === "/start") {
    await sendMainMenu(chatId, env, userCheck);
    await telegramApi("sendMessage", { chat_id: chatId, text: "⚡ **دسترسی سریع شیشه‌ای اعضا:**", reply_markup: { inline_keyboard: [[{ text: "📊 رصد زنده وضعیت کل پروژه‌ها", callback_data: "proj_active" }], [{ text: "📅 تقویم کاری ۷ روز آینده", callback_data: "work_calendar" }]] } });
    return;
  }

  if (text === "➕ ساخت کاربر جدید" && userCheck?.role.includes("admin")) {
    globalThis.sessionState[chatId] = { context: "ADD_USER", step: "GET_ROLE" };
    await telegramApi("sendMessage", {
      chat_id: chatId, text: "🎭 سطح دسترسی پایه کاربر جدید را مشخص کنید:",
      reply_markup: { inline_keyboard: [
        [{ text: "عضو عادی (عوامل اجرایی)", callback_data: "user_role_select:member" }],
        [{ text: "سرگروه (Leader)", callback_data: "user_role_select:leader" }],
        [{ text: "مدیر (Admin)", callback_data: "user_role_select:admin" }],
        [{ text: "🔙 لغو", callback_data: "cancel_wizard" }]
      ] }
    });
    return;
  }

  if (text === "👥 مدیریت اعضا" && userCheck?.role.includes("admin")) { await sendMembersPanelChoice(chatId); return; }

  if (text.startsWith("/") && userCheck && !/^\/(start|menu|cancel|status|done|t\d+)\b/.test(text)) {
    const maybeUsername = text.slice(1).trim().toLowerCase();
    if (maybeUsername) {
      let target = await env.DB.prepare("SELECT * FROM users WHERE username=?").bind(maybeUsername).first();
      if (!target) {
        const allU = await env.DB.prepare("SELECT * FROM users").all();
        target = allU.results.find(u => mdSafe(u.username).toLowerCase() === maybeUsername) || null;
      }
      if (target) {
        if (userCheck.role.includes("admin")) await sendAdminUserDetail(chatId, env, target);
        else await sendPublicProfile(chatId, env, target);
        return;
      }
    }
  }

  if (text === "🔑 تغییر رمز عبور" || (st?.context === "CHANGE_PASS" && text)) {
    if (!st || st.context !== "CHANGE_PASS") {
      globalThis.sessionState[chatId] = { context: "CHANGE_PASS" };
      await telegramApi("sendMessage", { chat_id: chatId, text: "🔑 *لطفاً رمز عبور جدید خود را ارسال کنید:*", parse_mode: "Markdown" });
      return;
    }
    await env.DB.prepare("UPDATE users SET password = ? WHERE chat_id = ?").bind(text.trim(), chatId).run();
    delete globalThis.sessionState[chatId];
    await telegramApi("sendMessage", { chat_id: chatId, text: "✅ رمز عبور شما با موفقیت تغییر یافت." });
    return;
  }

  if (st?.context === "SEARCH_HISTORY" && text) {
    const qTerm = text.trim();
    const matches = await env.DB.prepare("SELECT username, name FROM users WHERE username LIKE ? OR name LIKE ?").bind(`%${qTerm}%`, `%${qTerm}%`).all();
    delete globalThis.sessionState[chatId];
    if (matches.results.length === 0) { await telegramApi("sendMessage", { chat_id: chatId, text: "❌ هیچ عضوی با این مشخصات یافت نشد." }); return; }
    if (matches.results.length === 1) await sendUserHistory(chatId, env, matches.results[0].username, matches.results[0].name);
    else {
      let kb = matches.results.slice(0, 10).map(m => [{ text: `${mdSafe(m.name)} (${m.username})`, callback_data: `hist_user:${m.username}` }]);
      await telegramApi("sendMessage", { chat_id: chatId, text: "چند نتیجه یافت شد، یک نفر را انتخاب کنید:", reply_markup: { inline_keyboard: kb } });
    }
    return;
  }

  // 🆕 جستجوی عضو بر اساس نام/نام‌خانوادگی/یوزرنیم (برای ادمین) و نمایش جزئیات کامل
  if (st?.context === "SEARCH_MEMBER_PROFILE" && text) {
    const qTerm = text.trim();
    const matches = await env.DB.prepare("SELECT * FROM users WHERE username LIKE ? OR name LIKE ?").bind(`%${qTerm}%`, `%${qTerm}%`).all();
    delete globalThis.sessionState[chatId];
    if (matches.results.length === 0) { await telegramApi("sendMessage", { chat_id: chatId, text: "❌ هیچ عضوی با این نام/یوزرنیم یافت نشد." }); return; }
    if (matches.results.length === 1) await sendAdminUserDetail(chatId, env, matches.results[0]);
    else {
      let kb = matches.results.slice(0, 15).map(m => [{ text: `${mdSafe(m.name)} (${m.username})`, callback_data: `admin_user_detail:${m.username}` }]);
      await telegramApi("sendMessage", { chat_id: chatId, text: "چند نتیجه یافت شد، یک نفر را انتخاب کنید:", reply_markup: { inline_keyboard: kb } });
    }
    return;
  }

  // 🆕 ویرایش دستی امتیاز کارما توسط ادمین (مقدار مطلق یا با + / - نسبی)
  if (st?.context === "ADMIN_EDIT_SCORE" && text) {
    const targetUsername = st.target;
    delete globalThis.sessionState[chatId];
    const raw = text.trim();
    const u = await env.DB.prepare("SELECT * FROM users WHERE username=?").bind(targetUsername).first();
    if (!u) { await telegramApi("sendMessage", { chat_id: chatId, text: "❌ کاربر یافت نشد." }); return; }
    let newScore;
    if (/^[+-]\d+$/.test(raw)) newScore = (u.score || 0) + parseInt(raw);
    else if (/^\d+$/.test(raw)) newScore = parseInt(raw);
    else { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ فرمت نامعتبر است. یک عدد صحیح (مثلاً 120) یا مقدار نسبی (مثلاً +15 یا -10) بفرستید." }); return; }
    if (newScore < 0) newScore = 0;
    const delta = newScore - (u.score || 0);
    await env.DB.prepare("UPDATE users SET score=? WHERE username=?").bind(newScore, targetUsername).run();
    try {
      await env.DB.prepare("INSERT INTO activity_log (task_id, task_title, username, phase, action, delta, detail, created_at) VALUES (?,?,?,?,?,?,?,?)")
        .bind(null, null, targetUsername, null, "admin_manual_edit", delta, `ویرایش دستی امتیاز توسط ادمین (${mdSafe(userCheck.name)})`, nowIso()).run();
    } catch (e) { /* noop */ }
    await notifyUser(env, targetUsername, `⚙️ **ویرایش دستی امتیاز**\n\nامتیاز شما توسط ادمین به ⭐ ${newScore} تغییر یافت.`);
    await telegramApi("sendMessage", { chat_id: chatId, text: `✅ امتیاز \`${mdSafe(targetUsername)}\` به ⭐ ${newScore} تغییر یافت.`, parse_mode: "Markdown" });
    return;
  }

  if (text === "🔎 جستجوی جزوه") {
    globalThis.sessionState[chatId] = { context: "SEARCH_TASK" };
    await telegramApi("sendMessage", { chat_id: chatId, text: "🔎 نام درس یا عنوان جزوه موردنظر را ارسال کنید:" });
    return;
  }
  if (st?.context === "SEARCH_TASK" && text) { delete globalThis.sessionState[chatId]; await handleTaskSearchQuery(chatId, env, text.trim()); return; }

  if (text === "📄 دریافت گزارش" && userCheck) {
    globalThis.sessionState[chatId] = { context: "REPORT_RANGE" };
    await telegramApi("sendMessage", { chat_id: chatId, text: "📄 **دریافت گزارش پروژه‌ها**\n\nبازه‌ی تاریخ شمسی مورد نظر را به این فرم بفرستید:\n`1405/05/01 - 1405/05/31`", parse_mode: "Markdown" });
    return;
  }
  if (st?.context === "REPORT_RANGE" && text) {
    delete globalThis.sessionState[chatId];
    const m = text.trim().match(/(\d{4})\/(\d{1,2})\/(\d{1,2})\s*-\s*(\d{4})\/(\d{1,2})\/(\d{1,2})/);
    if (!m) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ فرمت درست نیست. مثال درست: `1405/05/01 - 1405/05/31`", parse_mode: "Markdown" }); return; }
    const jy1 = parseInt(m[1]), jm1 = parseInt(m[2]), jd1 = parseInt(m[3]);
    const jy2 = parseInt(m[4]), jm2 = parseInt(m[5]), jd2 = parseInt(m[6]);
    const [gy1, gm1, gd1] = jalaliToGregorian(jy1, jm1, jd1);
    const [gy2, gm2, gd2] = jalaliToGregorian(jy2, jm2, jd2);
    const fromISO = `${gy1}-${String(gm1).padStart(2, "0")}-${String(gd1).padStart(2, "0")}`;
    const toISO = `${gy2}-${String(gm2).padStart(2, "0")}-${String(gd2).padStart(2, "0")}`;
    const fromDisp = `${jy1}/${String(jm1).padStart(2, "0")}/${String(jd1).padStart(2, "0")}`;
    const toDisp = `${jy2}/${String(jm2).padStart(2, "0")}/${String(jd2).padStart(2, "0")}`;
    await sendProjectsReport(chatId, env, fromISO, toISO, fromDisp, toDisp);
    return;
  }

  if (text === "📨 پیام به اعضا" && userCheck) { await sendDmUserPicker(chatId, env, userCheck); return; }
  if (st?.context === "DM_COMPOSE" && text) {
    const target = st.target;
    const replyToMsgId = st.replyToMsgId || null;
    delete globalThis.sessionState[chatId];
    const tgt = await env.DB.prepare("SELECT chat_id, name FROM users WHERE username=?").bind(target).first();
    if (!tgt?.chat_id) { await telegramApi("sendMessage", { chat_id: chatId, text: "❌ این کاربر در دسترس نیست." }); return; }
    await telegramApi("sendMessage", {
      chat_id: tgt.chat_id,
      text: `✉️ **پیام از ${mdSafe(userCheck.name)} (\`${mdSafe(userCheck.username)}\`):**\n\n${mdSafe(text.trim())}`,
      parse_mode: "Markdown",
      reply_to_message_id: replyToMsgId || undefined,
      allow_sending_without_reply: true,
      reply_markup: { inline_keyboard: [[{ text: "↩️ پاسخ سریع", callback_data: `dm_reply:${userCheck.username}:${message.message_id}` }]] }
    });
    await markDmUnread(env, userCheck.username, target, text.trim());
    await telegramApi("sendMessage", { chat_id: chatId, text: `✅ پیام شما برای ${mdSafe(tgt.name)} ارسال شد.` });
    return;
  }
  if (st?.context === "DM_TO_ADMIN" && text) {
    delete globalThis.sessionState[chatId];
    const fromName = guestDisplayNameFromTgUser(message.from);
    await notifyAdminsOfGuestMessageThreaded(env, chatId, fromName, text.trim(), message.message_id);
    await telegramApi("sendMessage", { chat_id: chatId, text: "✅ پیام شما برای ادمین‌ها ارسال شد." });
    return;
  }

  if (text === "📢 پیام به همه اعضا" && (userCheck?.role.includes("leader") || userCheck?.role.includes("admin"))) {
    globalThis.sessionState[chatId] = { context: "BROADCAST_COMPOSE" };
    await telegramApi("sendMessage", { chat_id: chatId, text: "📢 متن پیامی که می‌خواهید برای همه‌ی اعضا ارسال شود را بنویسید:" });
    return;
  }
  if (st?.context === "BROADCAST_COMPOSE" && text) {
    delete globalThis.sessionState[chatId];
    await broadcastToAll(env, `📢 **پیام همگانی از ${mdSafe(userCheck.name)} (${userCheck.role.includes("admin") ? "ادمین" : "سرگروه"}):**\n\n${mdSafe(text.trim())}`, null);
    await telegramApi("sendMessage", { chat_id: chatId, text: "✅ پیام همگانی برای همه‌ی اعضا ارسال شد." });
    return;
  }

  if (text === "📂 وضعیت پروژه‌ها") {
    await telegramApi("sendMessage", { chat_id: chatId, text: "کدام را می‌خواهید ببینید؟", reply_markup: { inline_keyboard: [[{ text: "📂 پروژه‌های فعال", callback_data: "proj_active" }], [{ text: "✅ جزوات تکمیل‌شده", callback_data: "proj_completed" }], [{ text: "📅 تقویم کاری ۷ روز آینده", callback_data: "work_calendar" }]] } });
    return;
  }
  if (text === "🏆 رتبه‌بندی") {
    await telegramApi("sendMessage", { chat_id: chatId, text: "کدام رتبه‌بندی؟", reply_markup: { inline_keyboard: [[{ text: "🏆 کلی (تجمعی)", callback_data: "lb_overall" }], [{ text: "📅 ماهانه (۳۰ روز اخیر)", callback_data: "lb_monthly" }]] } });
    return;
  }
  if (text === "👤 پروفایل من" && userCheck) { await sendMyProfile(chatId, env, userCheck); return; }
  if (text === "📊 مدیریت جزوات" && (userCheck?.role.includes("leader") || userCheck?.role.includes("admin"))) {
    await telegramApi("sendMessage", { chat_id: chatId, text: "کدام بخش؟", reply_markup: { inline_keyboard: [[{ text: "📋 لیست کامل پروژه‌ها", callback_data: "proj_list_full" }], [{ text: "📌 مسئولیت‌های تعریف‌شده", callback_data: "proj_defined" }]] } });
    return;
  }

  if (text === "📥 بانک تسک‌های خالی") { await sendEmptyBank(chatId, env); return; }

  if (text === "🎯 تعریف جزوه جدید" && (userCheck?.role.includes("leader") || userCheck?.role.includes("admin"))) {
    globalThis.sessionState[chatId] = { context: "NEW_TASK", step: "CHOOSE_MODE" };
    const prev = await env.DB.prepare("SELECT id, title FROM tasks WHERE created_by=? ORDER BY id DESC LIMIT 5").bind(userCheck.username).all();
    let kb = [[{ text: "🆕 شروع از صفر", callback_data: "new_task_scratch" }]];
    kb.push(...prev.results.map(p => [{ text: `📋 کپی از: ${mdSafe(p.title)}`, callback_data: `copy_task_tpl:${p.id}` }]));
    kb.push([{ text: "🔙 لغو", callback_data: "cancel_wizard" }]);
    await telegramApi("sendMessage", { chat_id: chatId, text: "✍️ جزوه جدید را چطور می‌خواهید تعریف کنید؟", reply_markup: { inline_keyboard: kb } });
    return;
  }

  if (text === "📋 مسئولیت‌های من") { await sendMyResponsibilities(chatId, env, userCheck); return; }

  // ==================== ویزارد ثبت‌نام کاربر جدید و ثبت جزوه ====================
  if (st) {
    const state = st;

    if (state.context === "ADD_USER") {
      if (state.step === "GET_USERNAME") {
        state.u = text.trim().toLowerCase();
        state.step = "GET_PASSWORD";
        await telegramApi("sendMessage", { chat_id: chatId, text: "🔑 *حالا رمز عبور کاربر را بفرستید:*", parse_mode: "Markdown" });
        return;
      } else if (state.step === "GET_PASSWORD") {
        state.p = text.trim();
        state.step = "GET_NAME";
        await telegramApi("sendMessage", { chat_id: chatId, text: "📛 *نام و نام خانوادگی او را بنویسید:*", parse_mode: "Markdown" });
        return;
      } else if (state.step === "GET_NAME") {
        await env.DB.prepare("INSERT INTO users (username, password, role, name, chat_id, score) VALUES (?, ?, ?, ?, '', 100)").bind(state.u, state.p, state.role_choice, text.trim()).run();
        await telegramApi("sendMessage", { chat_id: chatId, text: `🎉 کاربر با موفقیت ایجاد شد!\n\n👤 نام: ${text.trim()}\n🔑 یوزرنیم: ${state.u}\n🔒 رمز عبور: ${state.p}\n\nحالا این مشخصات را به شخص بدهید تا لاگین کند.` });
        await reportToAdmins(env, `➕ کاربر جدید [${mdSafe(text)}] با نام کاربری \`${mdSafe(state.u)}\` ایجاد شد.`);
        delete globalThis.sessionState[chatId];
        return;
      }
    }

    if (state.context === "ADD_SUBJECT" && text) {
      const list = await getSubjectsList(env);
      if (!list.includes(text.trim())) list.push(text.trim());
      await saveSubjectsList(env, list);
      delete globalThis.sessionState[chatId];
      await telegramApi("sendMessage", { chat_id: chatId, text: `✅ موضوع «${mdSafe(text.trim())}» اضافه شد.` });
      await sendSubjectsPanel(chatId, env);
      return;
    }

    if (state.context === "REJECT_TASK" && text) {
      await finalizeReject(chatId, env, userCheck, state.taskId, text.trim());
      delete globalThis.sessionState[chatId];
      return;
    }

    if (state.context === "LEADER_REJECT" && text) {
      await finalizeLeaderReject(chatId, env, userCheck, state.taskId, text.trim());
      delete globalThis.sessionState[chatId];
      return;
    }

    if (state.context === "MSG_ASSIGNEES" && text) {
      const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(state.taskId).first();
      delete globalThis.sessionState[chatId];
      if (!task) return;
      const allMembers = [task.note_taker, task.typist, task.editor].filter(Boolean).join(", ");
      if (!allMembers) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ هیچ مسئولی برای این جزوه ثبت نشده است." }); return; }
      await notifyUsers(allMembers, env, `✉️ **پیام از سرگروه درباره جزوه «${mdSafe(task.title)}»**\n\n${mdSafe(text.trim())}`);
      await telegramApi("sendMessage", { chat_id: chatId, text: "✅ پیام شما برای همه‌ی مسئولین این جزوه ارسال شد." });
      return;
    }

    if (state.context === "NEW_TASK") {
      if (state.step === "GET_TITLE") {
        state.title = text.trim();
        if (state.templateApplied && state.plan_type) {
          await proceedToDeadlineNote(chatId, state);
        } else {
          state.step = "GET_SUBJECT";
          const subs = await getSubjectsList(env);
          let kb = subs.map(s => [{ text: s, callback_data: `subj_pick:${s}` }]);
          kb.push([{ text: "🔙 لغو", callback_data: "cancel_wizard" }]);
          await telegramApi("sendMessage", { chat_id: chatId, text: "📚 موضوع/درس این جزوه را انتخاب کنید یا نام موضوع دلخواه را همینجا تایپ کنید (برای رد شدن: `-`):", parse_mode: "Markdown", reply_markup: subs.length ? { inline_keyboard: kb } : undefined });
        }
        return;
      }
      if (state.step === "GET_SUBJECT") {
        state.subject = text.trim() === "-" ? "" : text.trim();
        await proceedAfterSubject(chatId, state);
        return;
      }
      if (state.step === "GET_DL_NOTE") {
        const daysN = parseInt(text.trim());
        if (isNaN(daysN) || daysN < 0) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ لطفاً فقط یک عدد صحیح (تعداد روز) بفرستید، مثلاً 5" }); return; }
        state.dl_n = addDaysISO(daysN);
        state.step = "GET_DL_TYPE";
        await telegramApi("sendMessage", { chat_id: chatId, text: `✅ مهلت نوت‌برداری ثبت شد: ${toJalaliStr(state.dl_n)}\n\n📅 مرحله **تایپ** چند روز دیگر (از امروز) باید تمام شود؟ فقط عدد بفرستید:`, parse_mode: "Markdown" });
        return;
      }
      if (state.step === "GET_DL_TYPE") {
        const daysT = parseInt(text.trim());
        if (isNaN(daysT) || daysT < 0) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ لطفاً فقط یک عدد صحیح (تعداد روز) بفرستید، مثلاً 10" }); return; }
        state.dl_t = addDaysISO(daysT);
        state.step = "GET_DL_EDIT";
        await telegramApi("sendMessage", { chat_id: chatId, text: `✅ مهلت تایپ ثبت شد: ${toJalaliStr(state.dl_t)}\n\n📅 مرحله **ویرایش و ویراستاری** چند روز دیگر (از امروز) باید تمام شود؟ فقط عدد بفرستید:`, parse_mode: "Markdown" });
        return;
      }
      if (state.step === "GET_DL_EDIT") {
        const daysE = parseInt(text.trim());
        if (isNaN(daysE) || daysE < 0) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ لطفاً فقط یک عدد صحیح (تعداد روز) بفرستید، مثلاً 14" }); return; }
        state.dl_e = addDaysISO(daysE);
        if (state.plan_type === "selective") {
          state.step = "GET_COUNTS_SEL";
          await telegramApi("sendMessage", { chat_id: chatId, text: "🔢 ظرفیت مورد نیاز برای هر بخش را با خط تیره ارسال کنید:\n`تعداد نوت‌بردار - تعداد تایپیست - تعداد ویراستار`\n\n(مثال: 3-2-1):", parse_mode: "Markdown" });
        } else {
          state.step = "SELECTING_MANDATORY_WORKERS";
          if (!state.templateApplied) { state.selected_notes = []; state.selected_types = []; state.selected_editors = []; }
          await askMandatoryPhase(chatId, env, "note", false);
        }
        return;
      }
      if (state.step === "GET_COUNTS_SEL") {
        const [n, t, e] = text.split("-").map(x => parseInt(x.trim()));
        await env.DB.prepare(`INSERT INTO tasks
          (title, subject, note_taker, typist, editor, status, deadline_note, deadline_type, deadline_edit, file_id, plan_type, max_notes, max_types, max_edits, rating, created_by, created_at, stage_start, note_files, type_files, edit_files, priority, note_submitted, type_submitted, edit_submitted)
          VALUES (?, ?, '', '', '', 'نوت‌برداری', ?, ?, ?, '', 'selective', ?, ?, ?, '', ?, ?, ?, '[]', '[]', '[]', 0, '', '', '')`)
          .bind(state.title, state.subject || "", state.dl_n, state.dl_t, state.dl_e, n, t, e, userCheck.username, nowIso(), nowIso()).run();
        await telegramApi("sendMessage", { chat_id: chatId, text: "🚀 *پلن انتخابی با ظرفیت‌های مشخص شده فعال و عمومی شد!*", parse_mode: "Markdown" });
        await broadcastToAll(env, `🆕 **جزوه جدید برای رزرو باز شد!**\n\n📚 عنوان: *${mdSafe(state.title)}*\n📌 این پروژه به‌صورت انتخابی است — هر کس ظرفیت خالی دارد می‌تواند از «📥 بانک تسک‌های خالی» رزرو کند.`, null);
        await postToMainGroup(`🆕 جزوه جدید *${mdSafe(state.title)}* برای رزرو باز شد.`);
        delete globalThis.sessionState[chatId];
        return;
      }
    }
  }
}

// ============================= تحویل چند-مسئولیتی مراحل =============================
// تنظیمات هر مرحله: چه ستونی مسئولین را نگه می‌دارد، فایل‌ها و تحویل‌شده‌ها کجا
// ذخیره می‌شوند و مهلت مرحله در کدام ستون است.
const STAGE_COL = {
  "نوت‌برداری": { responsible: "note_taker", filesCol: "note_files", submittedCol: "note_submitted", deadlineCol: "deadline_note", phase: "note" },
  "تایپ": { responsible: "typist", filesCol: "type_files", submittedCol: "type_submitted", deadlineCol: "deadline_type", phase: "type" },
  "ویرایش": { responsible: "editor", filesCol: "edit_files", submittedCol: "edit_submitted", deadlineCol: "deadline_edit", phase: "edit" }
};
function csvList(str) { return (str || "").split(",").map(x => x.trim()).filter(Boolean); }
function addDaysToDateStr(dateStr, days) {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// وقتی یک مرحله با تاخیر تمام شد، به همان اندازه‌ی تاخیر، مهلت مرحله‌ی بعد را تمدید کن
async function applyDelayExtension(env, task, nextDeadlineCol, currentDeadline, wasLate) {
  if (!wasLate || !currentDeadline) return task[nextDeadlineCol];
  const daysLate = Math.max(1, Math.ceil((Date.now() - new Date(currentDeadline).getTime()) / 86400000));
  const newDl = addDaysToDateStr(task[nextDeadlineCol], daysLate);
  await env.DB.prepare(`UPDATE tasks SET ${nextDeadlineCol}=? WHERE id=?`).bind(newDl, task.id).run();
  return newDl;
}

// مرحله/مسئول بعدیِ یک جزوه، برای ارسال زودهنگام فایل‌ها به محض تحویل هرکس
// (بدون اینکه منتظر بقیه‌ی هم‌تیمی‌ها بمانیم)
function nextStageInfo(task) {
  if (task.status === "نوت‌برداری") return { list: task.typist, phaseLabel: PHASE_LABEL.type };
  if (task.status === "تایپ") return { list: task.editor, phaseLabel: PHASE_LABEL.edit };
  if (task.status === "ویرایش") return { list: task.created_by, phaseLabel: "بررسی سرگروه" };
  return null;
}

// وقتی «همه‌ی» مسئولین یک مرحله تحویل دادند، وضعیت رسمی پروژه را به مرحله بعد ببر.
// 🆕 چون فایل هر فرد همان لحظه‌ی تحویل او (در processStageSubmission) به مرحله‌ی
// بعد پیش‌فرستاده می‌شود، اینجا دیگر فایل‌ها را دوباره ارسال نمی‌کنیم (از اسپم
// و ارسال تکراری جلوگیری می‌شود) و فقط اعلام رسمیِ «شروع مهلت» را می‌فرستیم —
// به‌جز مرحله‌ی ویرایش که تحویل نهایی به سرگروه، همراه با دکمه‌های تایید/ریجکت،
// فقط همین‌جا (یک‌بار، در پایان کار) رخ می‌دهد.
async function advanceTaskToNextStage(chatId, env, task, mergedFiles, wasLate) {
  const fCount = mergedFiles.length;

  if (task.status === "نوت‌برداری") {
    const newTypeDl = await applyDelayExtension(env, task, "deadline_type", task.deadline_note, wasLate);
    await env.DB.prepare("UPDATE tasks SET status='تایپ', stage_start=?, late_flag=0, note_submitted='' WHERE id=?").bind(nowIso(), task.id).run();
    await notifyUsers(task.typist, env, `✅ **اعلام رسمی**\n\n📚 جزوه: *${mdSafe(task.title)}*\nنوت‌برداری توسط همه‌ی مسئولین این بخش تکمیل شد و اکنون رسماً نوبت شماست (فایل‌ها به‌مرور که هرکس تحویل می‌داد، پیش‌تر برایتان ارسال شده بود).\n⏰ مهلت شما: ${toJalaliStr(newTypeDl)}`);
    if (wasLate) await notifyUsers(task.typist, env, `⏰ **تمدید خودکار مهلت**\n\n📚 جزوه: *${mdSafe(task.title)}*\nبه‌دلیل تاخیر در مرحله نوت‌برداری، مهلت شما متناسب با آن تمدید شد.\n📅 مهلت جدید: ${toJalaliStr(newTypeDl)}`);
    await telegramApi("sendMessage", { chat_id: chatId, text: "✅ نوت‌برداری توسط همه‌ی مسئولین این بخش ثبت شد و پروژه رسماً وارد مرحله تایپ شد." });
  }
  else if (task.status === "تایپ") {
    const newEditDl = await applyDelayExtension(env, task, "deadline_edit", task.deadline_type, wasLate);
    await env.DB.prepare("UPDATE tasks SET status='ویرایش', stage_start=?, late_flag=0, type_submitted='' WHERE id=?").bind(nowIso(), task.id).run();
    await notifyUsers(task.editor, env, `✅ **اعلام رسمی**\n\n📚 جزوه: *${mdSafe(task.title)}*\nتایپ توسط همه‌ی مسئولین این بخش تکمیل شد و اکنون رسماً نوبت شماست (فایل‌ها به‌مرور که هرکس تحویل می‌داد، پیش‌تر برایتان ارسال شده بود).\n⏰ مهلت شما: ${toJalaliStr(newEditDl)}`);
    if (wasLate) await notifyUsers(task.editor, env, `⏰ **تمدید خودکار مهلت**\n\n📚 جزوه: *${mdSafe(task.title)}*\nبه‌دلیل تاخیر در مرحله تایپ، مهلت شما متناسب با آن تمدید شد.\n📅 مهلت جدید: ${toJalaliStr(newEditDl)}`);
    await telegramApi("sendMessage", { chat_id: chatId, text: "✅ تایپ توسط همه‌ی مسئولین این بخش تحویل داده شد و پروژه رسماً به ویراستاران ارجاع شد." });
    await askRatePrevious(chatId, task.id, "note", "نوت‌بردار(ها)");
  }
  else if (task.status === "ویرایش") {
    await env.DB.prepare("UPDATE tasks SET status='بررسی نهایی', stage_start=?, late_flag=0, edit_submitted='' WHERE id=?").bind(nowIso(), task.id).run();
    await telegramApi("sendMessage", { chat_id: chatId, text: "✅ ویرایش توسط همه‌ی مسئولین این بخش تحویل داده شد. پروژه جهت تایید نهایی برای سرگروه ارسال شد." });
    await askRatePrevious(chatId, task.id, "type", "تایپیست(ها)");
    const leaderTgt = await env.DB.prepare("SELECT chat_id FROM users WHERE username=?").bind(task.created_by).first();
    if (leaderTgt?.chat_id) {
      await sendFilesToUser(leaderTgt.chat_id, mergedFiles, `🕵️ **بررسی نهایی لازم است (نسخه کامل و نهایی)**\n\n📚 جزوه: *${mdSafe(task.title)}*\n(${fCount} فایل نهایی پیوست است)`);
      await telegramApi("sendMessage", {
        chat_id: leaderTgt.chat_id, text: `👆 فایل‌های نهایی جزوه *${mdSafe(task.title)}* را بررسی کرده و تصمیم بگیرید:`, parse_mode: "Markdown",
        reply_markup: { inline_keyboard: [[{ text: "✅ تایید نهایی و بستن پروژه", callback_data: `leader_review:${task.id}:approve` }, { text: "❌ ریجکت به ویراستار", callback_data: `leader_review:${task.id}:reject` }]] }
      });
    }
  }
}

// انتقال چند-مسئولیتی: هر فرد بخش خودش را تحویل می‌دهد، امتیاز می‌گیرد، و فایلش
// همان لحظه برای مرحله‌ی بعد پیش‌فرستاده می‌شود تا کار زودتر شروع شود؛ اما
// وضعیت رسمی جزوه فقط وقتی به مرحله بعد می‌رود که «همه‌ی» مسئولین فعلی تحویل
// داده باشند.
async function processStageSubmission(chatId, env, userCheck, taskId, filesArray, notesText = "") {
  const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
  if (!task) return;
  const cfg = STAGE_COL[task.status];
  if (!cfg) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ در حال حاضر این جزوه در مرحله‌ای نیست که بتوانید چیزی تحویل دهید (شاید قبلاً به مرحله دیگری منتقل شده)." }); return; }

  const responsibleList = csvList(task[cfg.responsible]);
  if (!responsibleList.includes(userCheck.username)) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ شما مسئول این بخش از این جزوه نیستید." }); return; }

  let submittedList = csvList(task[cfg.submittedCol]);
  if (submittedList.includes(userCheck.username)) { await telegramApi("sendMessage", { chat_id: chatId, text: "ℹ️ شما قبلاً تحویل خودتان را برای این مرحله ثبت کرده‌اید؛ منتظر بقیه مسئولین باشید." }); return; }

  const late = isLate(task[cfg.deadlineCol]);
  const early = daysUntil(task[cfg.deadlineCol]);
  const bonus = late ? 0 : ((early !== null && early >= 2) ? SCORE_EARLY : SCORE_ON_TIME);
  await addScore(env, userCheck.username, bonus,
    late ? `تحویل با تاخیر ${PHASE_LABEL[cfg.phase]} «${task.title}» (جریمه قبلاً اعمال شده)` : `تحویل ${PHASE_LABEL[cfg.phase]} «${task.title}»${bonus === SCORE_EARLY ? " (زودتر از موعد ✨)" : ""}`,
    { taskId, taskTitle: task.title, phase: cfg.phase, action: late ? "late_submit" : "on_time_submit" });

  const existingFiles = parseFiles(task[cfg.filesCol]);
  const taggedFiles = filesArray.map(f => ({ ...f, by: userCheck.username }));
  const mergedFiles = existingFiles.concat(taggedFiles);
  submittedList.push(userCheck.username);

  await env.DB.prepare(`UPDATE tasks SET ${cfg.filesCol}=?, ${cfg.submittedCol}=? WHERE id=?`).bind(JSON.stringify(mergedFiles), submittedList.join(", "), taskId).run();

  if (taggedFiles.length || notesText) {
    await ccFilesToAdmins(env, taggedFiles, `📋 [کپی ادمین] فایل‌های ${PHASE_LABEL[cfg.phase]} «${mdSafe(task.title)}» توسط ${mdSafe(userCheck.name)} (${mdSafe(userCheck.username)}) ارسال شد.${notesText ? `\n\n📝 یادداشت: ${mdSafe(notesText)}` : ""}`);
  }

  // 🆕 ارسال زودهنگام: به محض تحویل هر فرد، همان بخش او بلافاصله برای مرحله‌ی
  // بعد فرستاده می‌شود تا کار زودتر شروع شود — بدون اینکه وضعیت رسمی جزوه
  // تغییر کند (آن فقط وقتی اتفاق می‌افتد که همه‌ی مسئولین این بخش تمام کرده باشند)
  const nextInfo = nextStageInfo(task);
  if (nextInfo && nextInfo.list && taggedFiles.length) {
    await forwardFilesTo(nextInfo.list, env, taggedFiles, `📥 **پیش‌نویس زودهنگام**\n\nبخشی از فایل‌های ${PHASE_LABEL[cfg.phase]} جزوه *${mdSafe(task.title)}* توسط ${mdSafe(userCheck.name)} آماده و ارسال شد.\nمی‌توانید از همین حالا با این فایل شروع کنید؛ اعلام رسمی و شروع رسمیِ مهلت شما وقتی است که همه‌ی ${PHASE_ROLE_NAME[cfg.phase]}‌های این بخش کارشان را تحویل داده باشند.`);
  }

  const remaining = responsibleList.filter(u => !submittedList.includes(u));
  if (remaining.length > 0) {
    await telegramApi("sendMessage", { chat_id: chatId, text: `✅ تحویل شما ثبت شد و فایل شما برای شروع زودهنگام کار به مرحله بعد فرستاده شد.\n⏳ چون این بخش چند مسئول دارد، وضعیت رسمی جزوه زمانی به مرحله بعد می‌رود که همه تحویل داده باشند.\n👥 منتظر تحویل: ${mdSafe(remaining.join("، "))}` });
    await notifyUsers(remaining.join(", "), env, `ℹ️ **یادآوری هم‌تیمی**\n\n${mdSafe(userCheck.name)} بخش خودش را برای «${mdSafe(task.title)}» (${PHASE_LABEL[cfg.phase]}) تحویل داد. منتظر تحویل شما هم هستیم تا وضعیت رسمی پروژه به مرحله بعد برود.`);
    return;
  }

  await advanceTaskToNextStage(chatId, env, task, mergedFiles, late);
}

async function askRatePrevious(chatId, taskId, phase, label) {
  await telegramApi("sendMessage", {
    chat_id: chatId, text: `⭐ **امتیازدهی کیفیت کار مرحله قبل (${label})**\n\nلطفاً به کیفیت کار ${label} این جزوه امتیاز دهید:`, parse_mode: "Markdown",
    reply_markup: { inline_keyboard: [[
      { text: "⭐", callback_data: `rate_prev:${taskId}:${phase}:1` }, { text: "⭐⭐", callback_data: `rate_prev:${taskId}:${phase}:2` },
      { text: "⭐⭐⭐", callback_data: `rate_prev:${taskId}:${phase}:3` }, { text: "⭐⭐⭐⭐", callback_data: `rate_prev:${taskId}:${phase}:4` },
      { text: "⭐⭐⭐⭐⭐", callback_data: `rate_prev:${taskId}:${phase}:5` }
    ]] }
  });
}

async function finalizeReject(chatId, env, userCheck, taskId, reason) {
  const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
  if (!task) return;
  if (task.status === "تایپ") {
    await env.DB.prepare("UPDATE tasks SET status='نوت‌برداری', note_files='[]', note_submitted='', stage_start=? WHERE id=?").bind(nowIso(), taskId).run();
    await addScore(env, task.note_taker, SCORE_REJECT, `ریجکت کیفیت نوت‌برداری «${task.title}» توسط تایپیست: ${reason}`, { taskId, taskTitle: task.title, phase: "note", action: "rejected" });
    await notifyUsers(task.note_taker, env, `❌ **ریجکت شد!**\n\n📚 جزوه: *${mdSafe(task.title)}*\n📝 دلیل: ${mdSafe(reason)}\n\nلطفاً نوت‌برداری را اصلاح و مجدداً ارسال کنید.`);
    await telegramApi("sendMessage", { chat_id: chatId, text: "✅ جزوه با موفقیت به مرحله نوت‌برداری بازگردانده شد." });
    await reportToAdmins(env, `❌ جزوه *${mdSafe(task.title)}* توسط تایپیست ریجکت شد.\nدلیل: ${mdSafe(reason)}`);
  } else if (task.status === "ویرایش") {
    await env.DB.prepare("UPDATE tasks SET status='تایپ', type_files='[]', type_submitted='', stage_start=? WHERE id=?").bind(nowIso(), taskId).run();
    await addScore(env, task.typist, SCORE_REJECT, `ریجکت کیفیت تایپ «${task.title}» توسط ویراستار: ${reason}`, { taskId, taskTitle: task.title, phase: "type", action: "rejected" });
    await notifyUsers(task.typist, env, `❌ **ریجکت شد!**\n\n📚 جزوه: *${mdSafe(task.title)}*\n📝 دلیل: ${mdSafe(reason)}\n\nلطفاً فایل تایپ‌شده را اصلاح و مجدداً ارسال کنید.`);
    await telegramApi("sendMessage", { chat_id: chatId, text: "✅ جزوه با موفقیت به مرحله تایپ بازگردانده شد." });
    await reportToAdmins(env, `❌ جزوه *${mdSafe(task.title)}* توسط ویراستار ریجکت شد.\nدلیل: ${mdSafe(reason)}`);
  }
}

async function finalizeLeaderReject(chatId, env, userCheck, taskId, reason) {
  const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
  if (!task) return;
  await env.DB.prepare("UPDATE tasks SET status='ویرایش', edit_files='[]', edit_submitted='', stage_start=? WHERE id=?").bind(nowIso(), taskId).run();
  await addScore(env, task.editor, SCORE_REJECT, `ریجکت کیفیت ویرایش «${task.title}» توسط سرگروه: ${reason}`, { taskId, taskTitle: task.title, phase: "edit", action: "rejected" });
  await notifyUsers(task.editor, env, `❌ **ریجکت نهایی شد!**\n\n📚 جزوه: *${mdSafe(task.title)}*\n📝 دلیل: ${mdSafe(reason)}\n\nسرگروه کیفیت نهایی را کافی ندانست. لطفاً بازبینی و مجدداً ارسال کنید.`);
  await telegramApi("sendMessage", { chat_id: chatId, text: `❌ پروژه *${mdSafe(task.title)}* با ذکر دلیل به مرحله ویرایش بازگردانده شد.`, parse_mode: "Markdown" });
  await reportToAdmins(env, `❌ جزوه *${mdSafe(task.title)}* توسط سرگروه (بررسی نهایی) ریجکت شد.\nدلیل: ${mdSafe(reason)}`);
}

// ================================================================================
// ==============================  handleCallback  ================================
// ================================================================================

async function handleCallback(callbackQuery, env) {
  const chatId = callbackQuery.message.chat.id.toString();
  try {
    await handleCallbackInner(callbackQuery, env, chatId);
  } catch (e) {
    try { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ خطایی رخ داد، لطفاً دوباره تلاش کنید." }); } catch (e2) { /* noop */ }
  }
}

async function handleCallbackInner(callbackQuery, env, chatId) {
  const data = callbackQuery.data;
  const msgId = callbackQuery.message.message_id;
  let userCheck = await env.DB.prepare("SELECT * FROM users WHERE chat_id = ?").bind(chatId).first();
  await telegramApi("answerCallbackQuery", { callback_query_id: callbackQuery.id });

  if (userCheck?.suspended) { await telegramApi("sendMessage", { chat_id: chatId, text: "🚫 حساب شما تعلیق شده است." }); return; }

  if (userCheck) { await flushReadReceipts(env, userCheck.username); }
  else { await flushReadReceipts(env, guestKey(chatId), guestDisplayNameFromTgUser(callbackQuery.from)); }

  if (data === "noop") return;

  if (data === "trigger_login") {
    globalThis.sessionState[chatId] = { context: "WAITING_LOGIN" };
    await telegramApi("sendMessage", { chat_id: chatId, text: "🔑 لطفاً مشخصات کاربری خود را دقیقاً به فرمت زیر ارسال کنید:\n\n`username:password`" });
    return;
  }

  if (data === "guest_portal") {
    await telegramApi("sendMessage", {
      chat_id: chatId, text: "🎓 **پورتال عمومی دانشجویان (مهمان)**\nشما بدون لاگین وارد شده‌اید:",
      reply_markup: { inline_keyboard: [
        [{ text: "📂 پروژه‌های فعال", callback_data: "proj_active" }],
        [{ text: "✅ جزوات تکمیل‌شده", callback_data: "proj_completed" }],
        [{ text: "📄 دریافت گزارش", callback_data: "guest_report_start" }],
        [{ text: "✉️ پیام به ادمین", callback_data: "guest_msg_admin" }]
      ] }
    });
    return;
  }

  if (data === "guest_report_start") {
    globalThis.sessionState[chatId] = { context: "REPORT_RANGE" };
    await telegramApi("sendMessage", { chat_id: chatId, text: "📄 بازه‌ی تاریخ شمسی مورد نظر را به این فرم بفرستید:\n`1405/05/01 - 1405/05/31`", parse_mode: "Markdown" });
    return;
  }
  if (data === "guest_msg_admin") {
    globalThis.sessionState[chatId] = { context: "DM_TO_ADMIN" };
    await telegramApi("sendMessage", { chat_id: chatId, text: "✉️ پیام خود را برای ادمین‌ها بنویسید:" });
    return;
  }

  // ↩️ ادمین روی دکمه‌ی «پاسخ» زیر پیام یک کاربر مهمان کلیک کرده است
  if (data.startsWith("guest_reply:")) {
    if (!userCheck?.role.includes("admin")) return;
    const parts = data.split(":");
    const targetChatId = parts[1];
    const origMsgId = parts[2] ? parseInt(parts[2]) : null;
    globalThis.sessionState[chatId] = { context: "GUEST_REPLY_COMPOSE", targetChatId, replyToMsgId: origMsgId };
    await telegramApi("sendMessage", { chat_id: chatId, text: "✏️ متن پاسخ خود را برای این کاربر مهمان بنویسید:" });
    return;
  }

  // ↩️ کاربر مهمان روی دکمه‌ی «پاسخ» زیر پیام ادمین کلیک کرده تا دوباره
  // برای همان ادمین پیام بفرستد
  if (data.startsWith("guest_dm_reply:")) {
    const parts = data.split(":");
    const targetAdmin = parts[1];
    const origMsgId = parts[2] ? parseInt(parts[2]) : null;
    globalThis.sessionState[chatId] = { context: "GUEST_DM_TO_ADMIN", targetAdmin, replyToMsgId: origMsgId };
    await telegramApi("sendMessage", { chat_id: chatId, text: "✏️ پاسخ خود را بنویسید:" });
    return;
  }

  if (data === "cancel_wizard") {
    delete globalThis.sessionState[chatId];
    if (userCheck) await sendMainMenu(chatId, env, userCheck);
    else await telegramApi("sendMessage", { chat_id: chatId, text: "✅ عملیات لغو شد." });
    return;
  }

  if (data.startsWith("nav:")) {
    const target = data.split(":")[1];
    if (target === "main_menu") { if (userCheck) await sendMainMenu(chatId, env, userCheck); }
    return;
  }

  if (data === "proj_active") { await sendActiveProjectsList(chatId, env); return; }
  if (data === "proj_completed") { await sendCompletedProjectsList(chatId, env, !!userCheck?.role?.includes("admin")); return; }
  if (data === "proj_list_full" && userCheck) { await sendLeaderTaskManagement(chatId, env, userCheck); return; }
  if (data === "proj_defined" && userCheck) { await sendLeaderDefinedTasks(chatId, env, userCheck); return; }
  if (data === "myresp_list" && userCheck) { await sendMyResponsibilities(chatId, env, userCheck); return; }
  if (data === "lb_overall") { await sendLeaderboard(chatId, env); return; }
  if (data === "lb_monthly") { await sendMonthlyLeaderboard(chatId, env); return; }
  if (data === "members_panel" && userCheck?.role.includes("admin")) { await sendMembersPanelChoice(chatId); return; }
  if (data === "members_list" && userCheck?.role.includes("admin")) { await sendAdminUserListConsolidated(chatId, env); return; }
  if (data === "members_history" && userCheck?.role.includes("admin")) {
    globalThis.sessionState[chatId] = { context: "SEARCH_HISTORY" };
    await telegramApi("sendMessage", { chat_id: chatId, text: "🔎 نام یا نام‌کاربری عضو موردنظر را ارسال کنید:" });
    return;
  }
  // 🆕 جستجوی عضو بر اساس نام/نام‌خانوادگی/یوزرنیم
  if (data === "members_search" && userCheck?.role.includes("admin")) {
    globalThis.sessionState[chatId] = { context: "SEARCH_MEMBER_PROFILE" };
    await telegramApi("sendMessage", { chat_id: chatId, text: "🔎 نام، نام‌خانوادگی یا یوزرنیم عضو موردنظر را ارسال کنید:" });
    return;
  }
  if (data === "members_subjects" && userCheck?.role.includes("admin")) { await sendSubjectsPanel(chatId, env); return; }
  if (data === "subj_add_start" && userCheck?.role.includes("admin")) {
    globalThis.sessionState[chatId] = { context: "ADD_SUBJECT" };
    await telegramApi("sendMessage", { chat_id: chatId, text: "✍️ نام موضوع/درس جدید را بنویسید:" });
    return;
  }
  if (data.startsWith("subj_del:") && userCheck?.role.includes("admin")) {
    const name = data.slice("subj_del:".length);
    const list = (await getSubjectsList(env)).filter(s => s !== name);
    await saveSubjectsList(env, list);
    await sendSubjectsPanel(chatId, env);
    return;
  }
  if (data.startsWith("subj_pick:")) {
    const state = globalThis.sessionState[chatId];
    if (!state || state.context !== "NEW_TASK" || state.step !== "GET_SUBJECT") return;
    state.subject = data.slice("subj_pick:".length);
    await proceedAfterSubject(chatId, state);
    return;
  }

  // 🆕 جستجوی فازی جزوه: پاسخ به «آیا منظور شما این جزوه بود؟»
  if (data.startsWith("fuzzy_task_yes:")) {
    const tid = data.split(":")[1];
    delete globalThis.sessionState[chatId];
    const t = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(tid).first();
    if (!t) { await telegramApi("sendMessage", { chat_id: chatId, text: "❌ این جزوه دیگر در دسترس نیست." }); return; }
    await sendTaskSearchResultsRows(chatId, env, [t]);
    return;
  }
  if (data === "fuzzy_task_no") {
    const st = globalThis.sessionState[chatId];
    if (!st || st.context !== "FUZZY_TASK_SEARCH") return;
    st.idx++;
    await offerFuzzyTaskCandidate(chatId, env);
    return;
  }

  if (data === "profile_open" && userCheck) { await sendMyProfile(chatId, env, userCheck); return; }
  if (data === "profile_roles" && userCheck) { await sendRoleToggleMenu(chatId, userCheck); return; }
  if (data === "profile_change_pass" && userCheck) {
    globalThis.sessionState[chatId] = { context: "CHANGE_PASS" };
    await telegramApi("sendMessage", { chat_id: chatId, text: "🔑 *لطفاً رمز عبور جدید خود را ارسال کنید:*", parse_mode: "Markdown" });
    return;
  }
  if (data === "profile_emoji_menu" && userCheck) { await sendEmojiMenu(chatId, env, userCheck); return; }
  if (data === "profile_photo_menu" && userCheck) {
    const fresh = await env.DB.prepare("SELECT photo_file_id FROM users WHERE username=?").bind(userCheck.username).first();
    globalThis.sessionState[chatId] = { context: "AWAITING_PROFILE_PHOTO" };
    const kb = fresh?.photo_file_id ? { inline_keyboard: [[{ text: "❌ حذف عکس فعلی", callback_data: "profile_photo_remove" }]] } : undefined;
    await telegramApi("sendMessage", { chat_id: chatId, text: "🖼️ عکسی که می‌خواهید به‌عنوان عکس پروفایل عمومی شما ثبت شود را ارسال کنید.\n(این عکس برای سایر اعضای لاگین‌کرده که پروفایل شما را باز کنند قابل مشاهده خواهد بود.)\nبرای انصراف: /cancel", reply_markup: kb });
    return;
  }
  if (data === "profile_photo_remove" && userCheck) {
    await env.DB.prepare("UPDATE users SET photo_file_id='' WHERE username=?").bind(userCheck.username).run();
    delete globalThis.sessionState[chatId];
    await telegramApi("sendMessage", { chat_id: chatId, text: "✅ عکس پروفایل شما حذف شد." });
    return;
  }
  if (data.startsWith("set_emoji:") && userCheck) {
    const emoji = data.slice("set_emoji:".length);
    const fresh = await env.DB.prepare("SELECT score FROM users WHERE username=?").bind(userCheck.username).first();
    const unlocked = getUnlockedEmojis(fresh?.score ?? 0);
    if (emoji !== "" && !unlocked.includes(emoji)) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ هنوز به این ایموجی نرسیده‌اید." }); return; }
    await env.DB.prepare("UPDATE users SET chosen_emoji=? WHERE username=?").bind(emoji, userCheck.username).run();
    await telegramApi("sendMessage", { chat_id: chatId, text: emoji ? `✅ ایموجی ${emoji} کنار اسم شما فعال شد.` : "✅ ایموجی حذف شد." });
    return;
  }

  if (data === "menu_refresh") {
    await telegramApi("editMessageText", { chat_id: chatId, message_id: msgId, text: "✅ نقش‌های شما با موفقیت در لایه دیتابیس قفل شد.\nجهت بروزرسانی و اعمال دکمه‌ها دستور /menu یا /start را ارسال کنید." });
    return;
  }
  if (data.startsWith("toggle_my_role:") && userCheck) {
    const targetRole = data.split(":")[1];
    let currentRole = userCheck.role;
    let parts = currentRole.split("+");
    let baseRole = parts[0];
    let subRoles = parts.slice(1);
    if (subRoles.includes(targetRole)) subRoles = subRoles.filter(r => r !== targetRole);
    else subRoles.push(targetRole);
    let newRoleStr = [baseRole, ...subRoles].join("+");
    await env.DB.prepare("UPDATE users SET role = ? WHERE chat_id = ?").bind(newRoleStr, chatId).run();
    userCheck.role = newRoleStr;
    await sendRoleToggleMenu(chatId, userCheck, msgId);
    return;
  }

  if (data.startsWith("user_role_select:")) {
    globalThis.sessionState[chatId].role_choice = data.split(":")[1];
    globalThis.sessionState[chatId].step = "GET_USERNAME";
    await telegramApi("editMessageText", { chat_id: chatId, message_id: msgId, text: "✍️ *یک نام کاربری (یوزرنیم دلخواه) برای کاربر بنویسید:*", parse_mode: "Markdown" });
    return;
  }

  if (data.startsWith("edit_user_role:")) {
    if (!userCheck?.role.includes("admin")) return;
    const [_, targetUser, newRole] = data.split(":");
    if (isProtectedAdmin(targetUser)) { await telegramApi("sendMessage", { chat_id: chatId, text: "⛔️ نقش این حساب قابل تغییر نیست." }); return; }
    await env.DB.prepare("UPDATE users SET role = ? WHERE username = ?").bind(newRole, targetUser).run();
    await telegramApi("sendMessage", { chat_id: chatId, text: `✅ سطح دسترسی پایه \`${mdSafe(targetUser)}\` به [ ${newRole} ] تغییر یافت.`, parse_mode: "Markdown" });
    return;
  }

  // 🆕 مدیریت نقش‌های تخصصی یک کاربر توسط ادمین (باز کردن منو با تیک سبز)
  if (data.startsWith("admin_role_menu:")) {
    if (!userCheck?.role.includes("admin")) return;
    const targetUser = data.split(":")[1];
    await sendAdminRoleToggleMenu(chatId, env, targetUser, msgId);
    return;
  }
  // 🆕 فعال/غیرفعال کردن یک نقش تخصصی برای کاربر هدف توسط ادمین
  if (data.startsWith("admin_toggle_role:")) {
    if (!userCheck?.role.includes("admin")) return;
    const [_, targetUser, teamRole] = data.split(":");
    if (isProtectedAdmin(targetUser)) { await telegramApi("sendMessage", { chat_id: chatId, text: "⛔️ نقش این حساب قابل تغییر نیست." }); return; }
    const targetAcc = await env.DB.prepare("SELECT role FROM users WHERE username = ?").bind(targetUser).first();
    if (!targetAcc) return;
    let parts = targetAcc.role.split("+");
    let base = parts[0];
    let subs = parts.slice(1);
    const wasActive = subs.includes(teamRole);
    if (wasActive) subs = subs.filter(r => r !== teamRole);
    else subs.push(teamRole);
    const newRoleStr = [base, ...subs].join("+");
    await env.DB.prepare("UPDATE users SET role = ? WHERE username = ?").bind(newRoleStr, targetUser).run();
    await notifyUser(env, targetUser, `🎭 نقش تخصصی «${PHASE_ROLE_NAME[teamRole]}» توسط ادمین برای شما ${wasActive ? "غیرفعال" : "فعال"} شد.\nشما همچنان می‌توانید از «👤 پروفایل من ➡️ تنظیم نقش‌های تخصصی» این نقش را خودتان هم تغییر دهید.`);
    await sendAdminRoleToggleMenu(chatId, env, targetUser, msgId);
    return;
  }
  // 🆕 بازگشت به نمای جزئیات کاربر برای ادمین (استفاده در چند مسیر: جستجو، منوی نقش‌ها، ...)
  if (data.startsWith("admin_user_detail:")) {
    if (!userCheck?.role.includes("admin")) return;
    const targetUser = data.split(":")[1];
    const target = await env.DB.prepare("SELECT * FROM users WHERE username=?").bind(targetUser).first();
    if (!target) { await telegramApi("sendMessage", { chat_id: chatId, text: "❌ کاربر یافت نشد." }); return; }
    await sendAdminUserDetail(chatId, env, target);
    return;
  }
  // 🆕 شروع ویرایش دستی امتیاز یک کاربر
  if (data.startsWith("admin_edit_score:")) {
    if (!userCheck?.role.includes("admin")) return;
    const targetUser = data.split(":")[1];
    globalThis.sessionState[chatId] = { context: "ADMIN_EDIT_SCORE", target: targetUser };
    await telegramApi("sendMessage", { chat_id: chatId, text: `✏️ امتیاز جدید \`${mdSafe(targetUser)}\` را وارد کنید:\n• یک عدد صحیح مثل \`120\` برای تنظیم مقدار مطلق\n• یا مقدار نسبی مثل \`+15\` یا \`-10\` برای افزایش/کاهش نسبت به امتیاز فعلی`, parse_mode: "Markdown" });
    return;
  }

  if (data.startsWith("add_team_role:")) {
    if (!userCheck?.role.includes("admin")) return;
    const [_, targetUser, teamRole] = data.split(":");
    if (isProtectedAdmin(targetUser)) { await telegramApi("sendMessage", { chat_id: chatId, text: "⛔️ نقش این حساب قابل تغییر نیست." }); return; }
    const targetAcc = await env.DB.prepare("SELECT role FROM users WHERE username = ?").bind(targetUser).first();
    if (targetAcc) {
      let rStr = targetAcc.role;
      if (!rStr.includes(teamRole)) {
        rStr += "+" + teamRole;
        await env.DB.prepare("UPDATE users SET role = ? WHERE username = ?").bind(rStr, targetUser).run();
        await telegramApi("sendMessage", { chat_id: chatId, text: `✅ نقش تخصصی [ ${teamRole} ] به حساب کاربری \`${mdSafe(targetUser)}\` اضافه شد.`, parse_mode: "Markdown" });
      } else {
        await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ این کاربر از قبل دارای این نقش تخصصی بود." });
      }
    }
    return;
  }

  if (data.startsWith("toggle_suspend:")) {
    if (!userCheck?.role.includes("admin")) return;
    const targetUser = data.split(":")[1];
    if (isProtectedAdmin(targetUser)) { await telegramApi("sendMessage", { chat_id: chatId, text: "⛔️ این حساب قابل تعلیق نیست." }); return; }
    const target = await env.DB.prepare("SELECT suspended, name FROM users WHERE username=?").bind(targetUser).first();
    if (!target) return;
    const newVal = target.suspended ? 0 : 1;
    await env.DB.prepare("UPDATE users SET suspended=? WHERE username=?").bind(newVal, targetUser).run();
    await notifyUser(env, targetUser, newVal ? "🚫 حساب شما توسط مدیریت تعلیق شد." : "✅ تعلیق حساب شما لغو شد و می‌توانید دوباره از ربات استفاده کنید.");
    await telegramApi("sendMessage", { chat_id: chatId, text: newVal ? `🚫 کاربر ${mdSafe(target.name)} تعلیق شد.` : `✅ تعلیق کاربر ${mdSafe(target.name)} لغو شد.` });
    return;
  }

  if (data.startsWith("delete_user_db:")) {
    if (!userCheck?.role.includes("admin")) return;
    const targetUser = data.split(":")[1];
    if (isProtectedAdmin(targetUser)) { await telegramApi("sendMessage", { chat_id: chatId, text: "⛔️ این حساب قابل حذف نیست." }); return; }
    await env.DB.prepare("DELETE FROM users WHERE username = ?").bind(targetUser).run();
    await telegramApi("sendMessage", { chat_id: chatId, text: `🗑️ کاربر \`${mdSafe(targetUser)}\` با موفقیت کاملاً از دیتابیس حذف شد.`, parse_mode: "Markdown" });
    return;
  }

  if (data === "new_task_scratch") {
    const state = globalThis.sessionState[chatId]; if (!state) return;
    state.step = "GET_TITLE";
    await telegramApi("editMessageText", { chat_id: chatId, message_id: msgId, text: "✍️ *نام جزوه یا درس جدید را وارد کنید:*", parse_mode: "Markdown" });
    return;
  }
  if (data.startsWith("copy_task_tpl:")) {
    const state = globalThis.sessionState[chatId]; if (!state) return;
    const srcId = data.split(":")[1];
    const src = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(srcId).first();
    if (!src) return;
    state.subject = src.subject || "";
    state.plan_type = src.plan_type;
    state.templateApplied = true;
    if (src.plan_type === "mandatory") {
      state.selected_notes = (src.note_taker || "").split(",").map(x => x.trim()).filter(Boolean);
      state.selected_types = (src.typist || "").split(",").map(x => x.trim()).filter(Boolean);
      state.selected_editors = (src.editor || "").split(",").map(x => x.trim()).filter(Boolean);
    }
    state.step = "GET_TITLE";
    await telegramApi("editMessageText", { chat_id: chatId, message_id: msgId, text: `✅ تنظیمات از «${mdSafe(src.title)}» کپی شد.\n✍️ حالا نام جزوه جدید را بنویسید:` });
    return;
  }

  if (data.startsWith("plan_sel:")) {
    const state = globalThis.sessionState[chatId]; if (!state) return;
    state.plan_type = data.split(":")[1];
    state.step = "GET_DL_NOTE";
    await telegramApi("editMessageText", { chat_id: chatId, message_id: msgId, text: "📅 مرحله **نوت‌برداری** چند روز دیگر (از امروز) باید تمام شود؟\nفقط عدد بفرستید (مثلاً 5):", parse_mode: "Markdown" });
    return;
  }

  if (data.startsWith("show_all_mand:")) {
    const phase = data.split(":")[1];
    const state = globalThis.sessionState[chatId]; if (!state) return;
    state.lastShowAll = true;
    await askMandatoryPhase(chatId, env, phase, true, msgId);
    return;
  }
  if (data.startsWith("suggest_best:")) {
    const phase = data.split(":")[1];
    const state = globalThis.sessionState[chatId]; if (!state) return;
    const roleKeyword = { note: "note", type: "type", edit: "edit" }[phase];
    const candidates = await env.DB.prepare(`SELECT * FROM users WHERE role LIKE '%${roleKeyword}%' AND role NOT LIKE '%admin%' ORDER BY score DESC`).all();
    let picked = null;
    for (const c of candidates.results) { if (!(await isUserBusy(env, c.username))) { picked = c; break; } }
    if (!picked && candidates.results.length) picked = candidates.results[0];
    if (picked) {
      const key = phase === "note" ? "selected_notes" : (phase === "type" ? "selected_types" : "selected_editors");
      if (!state[key].includes(picked.username)) state[key].push(picked.username);
      await askMandatoryPhase(chatId, env, phase, !!state.lastShowAll, msgId);
    } else {
      await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ گزینه‌ای برای پیشنهاد یافت نشد." });
    }
    return;
  }
  if (data.startsWith("pick_mand:")) {
    const [_, phase, username] = data.split(":");
    const state = globalThis.sessionState[chatId]; if (!state) return;
    const key = phase === "note" ? "selected_notes" : (phase === "type" ? "selected_types" : "selected_editors");
    if (state[key].includes(username)) state[key] = state[key].filter(x => x !== username);
    else state[key].push(username);
    await askMandatoryPhase(chatId, env, phase, !!state.lastShowAll, msgId);
    return;
  }
  if (data.startsWith("confirm_mand:")) {
    const phase = data.split(":")[1];
    const state = globalThis.sessionState[chatId]; if (!state) return;
    if (phase === "note") {
      if (state.selected_notes.length === 0) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ حداقل یک نفر را انتخاب کنید." }); return; }
      state.lastShowAll = false;
      await askMandatoryPhase(chatId, env, "type", false);
    } else if (phase === "type") {
      if (state.selected_types.length === 0) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ حداقل یک نفر را انتخاب کنید." }); return; }
      state.lastShowAll = false;
      await askMandatoryPhase(chatId, env, "edit", false);
    } else if (phase === "edit") {
      if (state.selected_editors.length === 0) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ حداقل یک نفر را انتخاب کنید." }); return; }
      const notesStr = state.selected_notes.join(", ");
      const typesStr = state.selected_types.join(", ");
      const editsStr = state.selected_editors.join(", ");
      const insertRes = await env.DB.prepare(`INSERT INTO tasks
        (title, subject, note_taker, typist, editor, status, deadline_note, deadline_type, deadline_edit, file_id, plan_type, max_notes, max_types, max_edits, rating, created_by, created_at, stage_start, note_files, type_files, edit_files, priority, note_submitted, type_submitted, edit_submitted)
        VALUES (?, ?, ?, ?, ?, 'نوت‌برداری', ?, ?, ?, '', 'mandatory', 0, 0, 0, '', ?, ?, ?, '[]', '[]', '[]', 0, '', '', '')`)
        .bind(state.title, state.subject || "", notesStr, typesStr, editsStr, state.dl_n, state.dl_t, state.dl_e, userCheck.username, nowIso(), nowIso()).run();
      const newTaskId = insertRes?.meta?.last_row_id;

      await telegramApi("sendMessage", {
        chat_id: chatId,
        text: "🚀 *پلن اجباری با موفقیت قفل شد و پروژه به جریان افتاد.*\n\nاگر می‌خواهید توضیح تکمیلی درباره‌ی مسئولیت‌ها برای همه‌ی افراد ارسال کنید، از دکمه زیر استفاده کنید:",
        parse_mode: "Markdown",
        reply_markup: newTaskId ? { inline_keyboard: [[{ text: "✉️ ارسال توضیح تکمیلی به مسئولین", callback_data: `msg_assignees:${newTaskId}` }]] } : undefined
      });
      await reportToAdmins(env, `🎯 پروژه اجباری *${mdSafe(state.title)}* واگذار شد.`);
      await postToMainGroup(`🎯 پروژه *${mdSafe(state.title)}* تعریف و واگذار شد.`);
      await notifyUsers(notesStr, env, `🎯 **مسئولیت جدید به شما محول شد!**\n\n📚 جزوه: *${mdSafe(state.title)}*\n📝 نقش شما: نوت‌بردار\n⏰ مهلت: ${toJalaliStr(state.dl_n)}`);
      await notifyUsers(typesStr, env, `📌 **اطلاع‌رسانی مسئولیت آینده**\n\n📚 جزوه: *${mdSafe(state.title)}*\n⌨️ شما به‌عنوان تایپیست این پروژه انتخاب شده‌اید؛ پس از اتمام نوت‌برداری فایل برایتان ارسال می‌شود.`);
      await notifyUsers(editsStr, env, `📌 **اطلاع‌رسانی مسئولیت آینده**\n\n📚 جزوه: *${mdSafe(state.title)}*\n🔍 شما به‌عنوان ویراستار این پروژه انتخاب شده‌اید؛ پس از اتمام تایپ فایل برایتان ارسال می‌شود.`);
      delete globalThis.sessionState[chatId];
    }
    return;
  }

  if (data.startsWith("delete_task:")) {
    if (!userCheck?.role.includes("admin")) return;
    const taskId = data.split(":")[1];
    await env.DB.prepare("DELETE FROM tasks WHERE id = ?").bind(taskId).run();
    await telegramApi("sendMessage", { chat_id: chatId, text: `🗑️ پروژه با موفقیت کاملاً حذف شد.` });
    return;
  }
  if (data.startsWith("toggle_priority:")) {
    if (!(userCheck?.role.includes("leader") || userCheck?.role.includes("admin"))) return;
    const taskId = data.split(":")[1];
    const task = await env.DB.prepare("SELECT priority, title FROM tasks WHERE id=?").bind(taskId).first();
    if (!task) return;
    const newVal = task.priority ? 0 : 1;
    await env.DB.prepare("UPDATE tasks SET priority=? WHERE id=?").bind(newVal, taskId).run();
    await sendLeaderTaskActions(chatId, env, userCheck, taskId, msgId);
    return;
  }
  if (data.startsWith("reopen_task:")) {
    if (!userCheck?.role.includes("admin")) return;
    const taskId = data.split(":")[1];
    const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
    if (!task) return;
    await env.DB.prepare("UPDATE tasks SET status='ویرایش', edit_submitted='', stage_start=? WHERE id=?").bind(nowIso(), taskId).run();
    await telegramApi("sendMessage", { chat_id: chatId, text: `♻️ پروژه «${mdSafe(task.title)}» برای اصلاح مجدد بازگشایی شد.` });
    await notifyUsers(task.editor, env, `♻️ **بازگشایی برای اصلاح**\n\n📚 جزوه: *${mdSafe(task.title)}*\nاین پروژه توسط ادمین برای اصلاح دوباره باز شد.`);
    return;
  }
  if (data.startsWith("get_final_file:")) {
    const taskId = data.split(":")[1];
    const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
    if (!task) return;
    const files = parseFiles(task.edit_files);
    if (!files.length) { await telegramApi("sendMessage", { chat_id: chatId, text: "📭 فایل نهایی برای این جزوه ثبت نشده است." }); return; }
    await sendFilesToUser(chatId, files, `📄 فایل نهایی جزوه *${mdSafe(task.title)}*`);
    return;
  }
  if (data.startsWith("claim_task:")) {
    const taskId = data.split(":")[1];
    if (!userCheck) { await telegramApi("sendMessage", { chat_id: chatId, text: "🔒 برای رزرو مسئولیت باید وارد حساب کاربری خود شوید (/start)." }); return; }
    const task = await env.DB.prepare("SELECT * FROM tasks WHERE id = ?").bind(taskId).first();
    if (!task) return;
    const col = task.status === "نوت‌برداری" ? "note_taker" : (task.status === "تایپ" ? "typist" : "editor");
    const maxCol = task.status === "نوت‌برداری" ? "max_notes" : (task.status === "تایپ" ? "max_types" : "max_edits");
    const res = await env.DB.prepare(
      `UPDATE tasks SET ${col} = CASE WHEN ${col}='' OR ${col} IS NULL THEN ? ELSE ${col} || ', ' || ? END, ${maxCol} = ${maxCol} - 1 WHERE id = ? AND ${maxCol} > 0`
    ).bind(userCheck.username, userCheck.username, taskId).run();
    if (!res || !res.meta || res.meta.changes === 0) { await telegramApi("sendMessage", { chat_id: chatId, text: "❌ *متأسفانه ظرفیت این بخش همین الان توسط شخص دیگری تکمیل شد!*", parse_mode: "Markdown" }); return; }
    await telegramApi("sendMessage", { chat_id: chatId, text: `✅ مسئولیت با موفقیت در حساب کاربری شما رزرو شد.` });
    return;
  }

  if (data.startsWith("submit_file:")) {
    const taskId = data.split(":")[1];
    globalThis.sessionState[chatId] = { context: "AWAITING_FILE", taskId, files: [], notes: [] };
    await telegramApi("sendMessage", { chat_id: chatId, text: "📤 لطفاً فایل(های) نهایی خود را همین‌جا ارسال کنید (سند، عکس، ویدیو، صدا، ویس یا استیکر — می‌توانید چندتا پشت سر هم بفرستید) و/یا یک پیام متنی به‌عنوان یادداشت بنویسید. پس از اتمام، دکمه «اتمام ارسال» را بزنید یا /done را ارسال کنید." });
    return;
  }
  if (data.startsWith("finish_submission:")) {
    const taskId = data.split(":")[1];
    const state = globalThis.sessionState[chatId];
    if (!state || ((!state.files || state.files.length === 0) && (!state.notes || state.notes.length === 0))) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ فایل یا یادداشتی برای تحویل ثبت نشده است." }); return; }
    await processStageSubmission(chatId, env, userCheck, taskId, state.files || [], (state.notes || []).join("\n\n"));
    delete globalThis.sessionState[chatId];
    return;
  }
  if (data.startsWith("reject_task:")) {
    const taskId = data.split(":")[1];
    globalThis.sessionState[chatId] = { context: "REJECT_TASK", taskId };
    await telegramApi("sendMessage", { chat_id: chatId, text: "📝 لطفاً دلیل ریجکت را بنویسید (نکات کیفیتی که باید اصلاح شود):" });
    return;
  }
  if (data.startsWith("rate_prev:")) {
    const [_, taskId, phase, score] = data.split(":");
    const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
    if (!task) return;
    const target = phase === "note" ? task.note_taker : task.typist;
    const label = phase === "note" ? "نوت‌برداری" : "تایپ";
    await addScore(env, target, parseInt(score) * SCORE_QUALITY_MULT, `امتیاز کیفیت (${score}⭐) برای ${label} جزوه «${task.title}»`, { taskId, taskTitle: task.title, phase, action: "quality_rating" });
    await telegramApi("editMessageText", { chat_id: chatId, message_id: msgId, text: `✅ امتیاز شما (${score}⭐) با موفقیت ثبت شد. سپاس از بازخورد شما.` });
    return;
  }

  if (data.startsWith("leader_review:")) {
    const [_, taskId, action] = data.split(":");
    const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
    if (!task) return;
    if (userCheck.username !== task.created_by && !userCheck.role.includes("admin")) {
      await telegramApi("sendMessage", { chat_id: chatId, text: "⛔️ فقط سرگروه تعریف‌کننده این جزوه یا ادمین می‌تواند تصمیم بگیرد." });
      return;
    }
    if (action === "reject") {
      globalThis.sessionState[chatId] = { context: "LEADER_REJECT", taskId };
      await telegramApi("editMessageText", { chat_id: chatId, message_id: msgId, text: `📝 لطفاً دلیل ریجکت نهایی جزوه *${mdSafe(task.title)}* را بنویسید:`, parse_mode: "Markdown" });
      return;
    }
    globalThis.sessionState[chatId] = { context: "FINAL_SURVEY", taskId, stageQueue: ["note", "type", "edit"] };
    await telegramApi("editMessageText", { chat_id: chatId, message_id: msgId, text: `✅ پروژه *${mdSafe(task.title)}* تایید شد. حالا لطفاً به هر بخش امتیاز دهید.`, parse_mode: "Markdown" });
    await sendFinalSurveyStep(chatId, env, taskId, "note");
    return;
  }

  if (data.startsWith("final_rate:")) {
    const [_, taskId, phase, score] = data.split(":");
    const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
    if (!task) return;
    const target = phase === "note" ? task.note_taker : (phase === "type" ? task.typist : task.editor);
    const label = phase === "note" ? "نوت‌برداری" : (phase === "type" ? "تایپ" : "ویرایش");
    await addScore(env, target, parseInt(score) * SCORE_FINAL_MULT, `امتیاز نهایی سرگروه (${score}⭐) برای ${label} جزوه «${task.title}»`, { taskId, taskTitle: task.title, phase, action: "final_rating" });
    const nextMap = { note: "type", type: "edit", edit: null };
    const next = nextMap[phase];
    if (next) { await sendFinalSurveyStep(chatId, env, taskId, next); }
    else {
      await env.DB.prepare("UPDATE tasks SET status='finished' WHERE id=?").bind(taskId).run();
      const involved = [task.note_taker, task.typist, task.editor, task.created_by].filter(Boolean).join(", ");
      await addScore(env, involved, SCORE_COMPLETION_BONUS, `🎉 پاداش تکمیل موفق پروژه جزوه «${task.title}»`, { taskId, taskTitle: task.title, phase: null, action: "completion_bonus" });
      await telegramApi("sendMessage", { chat_id: chatId, text: `🎉 **پروژه «${mdSafe(task.title)}» با موفقیت بسته شد!**\nتمامی اعضای دخیل امتیاز پاداش تکمیل را دریافت کردند.`, parse_mode: "Markdown" });
      await reportToAdmins(env, `✨ پروژه جزوه *${mdSafe(task.title)}* کاملاً به پایان رسید، امتیازدهی شد و بسته شد.`);
      await postToMainGroup(`✅ جزوه *${mdSafe(task.title)}* تکمیل و بسته شد.`);
      delete globalThis.sessionState[chatId];
    }
    return;
  }

  if (data.startsWith("manage_status:")) {
    const taskId = data.split(":")[1];
    await telegramApi("editMessageText", {
      chat_id: chatId, message_id: msgId, text: "⚙️ **تغییر وضعیت دستی پروژه:**",
      reply_markup: { inline_keyboard: [
        [{ text: "⏳ نوت‌برداری", callback_data: `set_stat:${taskId}:نوت‌برداری` }],
        [{ text: "⌨️ تایپ", callback_data: `set_stat:${taskId}:تایپ` }],
        [{ text: "🔍 ویرایش", callback_data: `set_stat:${taskId}:ویرایش` }],
        [{ text: "🕵️ بررسی نهایی", callback_data: `set_stat:${taskId}:بررسی نهایی` }],
        [{ text: "✅ اتمام کامل", callback_data: `set_stat:${taskId}:finished` }],
        [{ text: "🔙 بازگشت", callback_data: "proj_list_full" }]
      ] }
    });
    return;
  }
  if (data.startsWith("set_stat:")) {
    const [_, taskId, newStatus] = data.split(":");
    const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
    await env.DB.prepare("UPDATE tasks SET status = ?, stage_start = ?, late_flag = 0, note_submitted = '', type_submitted = '', edit_submitted = '' WHERE id = ?").bind(newStatus, nowIso(), taskId).run();
    await telegramApi("editMessageText", { chat_id: chatId, message_id: msgId, text: `✅ وضعیت به [ ${STAGE_LABEL[newStatus] || newStatus} ] تغییر یافت.` });
    if (task) {
      const respMap = { "نوت‌برداری": task.note_taker, "تایپ": task.typist, "ویرایش": task.editor };
      const nowResponsible = respMap[newStatus];
      if (nowResponsible) await notifyUsers(nowResponsible, env, `⚙️ **تغییر وضعیت دستی**\n\n📚 جزوه: *${mdSafe(task.title)}*\nوضعیت پروژه به «${STAGE_LABEL[newStatus] || newStatus}» تغییر کرد و اکنون نوبت شماست.`);
    }
    return;
  }

  if (data.startsWith("req_extend:")) {
    const taskId = data.split(":")[1];
    const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
    if (!task) return;
    const phase = task.status === "نوت‌برداری" ? "note" : (task.status === "تایپ" ? "type" : (task.status === "ویرایش" ? "edit" : null));
    if (!phase) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ در مرحله فعلی امکان درخواست تمدید نیست." }); return; }
    const leader = await env.DB.prepare("SELECT chat_id FROM users WHERE username=?").bind(task.created_by).first();
    if (leader?.chat_id) {
      await telegramApi("sendMessage", {
        chat_id: leader.chat_id, text: `⏰ **درخواست تمدید مهلت**\n\n📚 جزوه: *${mdSafe(task.title)}*\n👤 درخواست‌دهنده: ${mdSafe(userCheck.name)} (\`${mdSafe(userCheck.username)}\`)\n🔄 مرحله: ${PHASE_LABEL[phase]}\n\nآیا با تمدید یک روزه مهلت موافقید؟\n(در صورت تایید، مهلت همه‌ی مراحل بعدی این جزوه هم یک روز تمدید می‌شود)`,
        parse_mode: "Markdown",
        reply_markup: { inline_keyboard: [[{ text: "✅ تایید (۱ روز تمدید)", callback_data: `ext_review:${taskId}:${phase}:${userCheck.username}:approve` }, { text: "❌ رد درخواست", callback_data: `ext_review:${taskId}:${phase}:${userCheck.username}:reject` }]] }
      });
    }
    await reportToAdmins(env, `⏰ کاربر \`${mdSafe(userCheck.username)}\` برای جزوه *${mdSafe(task.title)}* درخواست تمدید داده است.`);
    await telegramApi("sendMessage", { chat_id: chatId, text: "✅ درخواست تمدید شما برای سرگروه ارسال شد." });
    return;
  }
  if (data.startsWith("ext_review:")) {
    const [_, taskId, phase, reqUsername, action] = data.split(":");
    const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
    if (!task) return;
    if (userCheck.username !== task.created_by && !userCheck.role.includes("admin")) { await telegramApi("sendMessage", { chat_id: chatId, text: "⛔️ فقط سرگروه ایجادکننده این جزوه یا ادمین می‌تواند تصمیم بگیرد." }); return; }
    const col = phase === "note" ? "deadline_note" : (phase === "type" ? "deadline_type" : "deadline_edit");
    const roleCol = phase === "note" ? "note_taker" : (phase === "type" ? "typist" : "editor");
    if (action === "approve") {
      let newDl = task[col];
      const d = new Date(task[col]);
      if (!isNaN(d.getTime())) { d.setDate(d.getDate() + 1); newDl = d.toISOString().slice(0, 10); }
      await env.DB.prepare(`UPDATE tasks SET ${col} = ?, late_flag = 0 WHERE id = ?`).bind(newDl, taskId).run();
      await notifyUsers(task[roleCol], env, `✅ **تمدید مهلت تایید شد**\n\n📚 جزوه: *${mdSafe(task.title)}*\n🔄 مرحله: ${PHASE_LABEL[phase]}\n📅 مهلت جدید: ${toJalaliStr(newDl)}\n\n(این تمدید برای همه‌ی اعضای این بخش اعمال شد.)`);

      // 🆕 چون مهلت این مرحله یک روز عقب رفت، برای اینکه به مراحل بعدی فشار
      // نیاید، مهلت تمام مراحل «بعد از» این مرحله هم به همان اندازه (۱ روز) تمدید می‌شود
      const laterCols = phase === "note" ? [{ col: "deadline_type", role: task.typist }, { col: "deadline_edit", role: task.editor }]
        : (phase === "type" ? [{ col: "deadline_edit", role: task.editor }] : []);
      for (const item of laterCols) {
        const dd = new Date(task[item.col]);
        if (!isNaN(dd.getTime())) {
          dd.setDate(dd.getDate() + 1);
          const nv = dd.toISOString().slice(0, 10);
          await env.DB.prepare(`UPDATE tasks SET ${item.col} = ? WHERE id = ?`).bind(nv, taskId).run();
          if (item.role) await notifyUsers(item.role, env, `⏰ **تمدید زنجیره‌ای مهلت**\n\n📚 جزوه: *${mdSafe(task.title)}*\nبه‌دلیل تمدید مهلت یک مرحله قبل‌تر، مهلت شما هم ۱ روز تمدید شد.\n📅 مهلت جدید: ${toJalaliStr(nv)}`);
        }
      }

      await telegramApi("editMessageText", { chat_id: chatId, message_id: msgId, text: `✅ تمدید یک‌روزه برای *${mdSafe(task.title)}* تایید و برای همه‌ی اعضای این بخش (و مراحل بعدی) اعمال شد.\nمهلت جدید این مرحله: ${toJalaliStr(newDl)}`, parse_mode: "Markdown" });
    } else {
      await notifyUser(env, reqUsername, `❌ درخواست تمدید شما برای جزوه *${mdSafe(task.title)}* رد شد.`);
      await telegramApi("editMessageText", { chat_id: chatId, message_id: msgId, text: `❌ درخواست تمدید برای *${mdSafe(task.title)}* رد شد.`, parse_mode: "Markdown" });
    }
    return;
  }

  if (data.startsWith("edit_assign:")) {
    const [_, taskId, phase] = data.split(":");
    const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
    if (!task) return;
    if (userCheck.username !== task.created_by && !userCheck.role.includes("admin")) { await telegramApi("sendMessage", { chat_id: chatId, text: "⛔️ فقط سرگروه ایجادکننده یا ادمین می‌تواند ویرایش کند." }); return; }
    const col = phase === "note" ? "note_taker" : (phase === "type" ? "typist" : "editor");
    const current = (task[col] || "").split(",").map(x => x.trim()).filter(Boolean);
    globalThis.sessionState[chatId] = { context: "EDIT_ASSIGN", taskId, phase, col, originalList: current.slice(), selected: current.slice() };
    await showEditAssignSelection(chatId, env, taskId, phase);
    return;
  }
  if (data.startsWith("toggle_assign:")) {
    const uname = data.split(":")[1];
    const state = globalThis.sessionState[chatId];
    if (!state || state.context !== "EDIT_ASSIGN") return;
    if (state.selected.includes(uname)) state.selected = state.selected.filter(x => x !== uname);
    else state.selected.push(uname);
    await showEditAssignSelection(chatId, env, state.taskId, state.phase, msgId);
    return;
  }
  if (data === "save_assign") {
    const state = globalThis.sessionState[chatId];
    if (!state || state.context !== "EDIT_ASSIGN") return;
    const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(state.taskId).first();
    if (!task) return;
    if (userCheck.username !== task.created_by && !userCheck.role.includes("admin")) { await telegramApi("sendMessage", { chat_id: chatId, text: "⛔️ اجازه ندارید." }); return; }
    const newList = state.selected;
    const newStr = newList.join(", ");
    await env.DB.prepare(`UPDATE tasks SET ${state.col} = ? WHERE id = ?`).bind(newStr, state.taskId).run();
    const oldSet = new Set(state.originalList);
    const newSet = new Set(newList);
    const removed = state.originalList.filter(x => !newSet.has(x));
    const added = newList.filter(x => !oldSet.has(x));
    const unchanged = newList.filter(x => oldSet.has(x));
    const phaseName = PHASE_ROLE_NAME[state.phase];
    for (const uname of removed) await notifyUser(env, uname, `⚠️ **تغییر مسئولیت**\n\n📚 جزوه: *${mdSafe(task.title)}*\nشما دیگر به‌عنوان ${phaseName} این جزوه تعیین نشده‌اید (توسط سرگروه ویرایش شد).`);
    for (const uname of added) await notifyUser(env, uname, `🎯 **مسئولیت جدید**\n\n📚 جزوه: *${mdSafe(task.title)}*\nشما به‌عنوان ${phaseName} این جزوه اضافه شدید.`);
    for (const uname of unchanged) await notifyUser(env, uname, `📌 **بروزرسانی مسئولیت**\n\n📚 جزوه: *${mdSafe(task.title)}*\nلیست ${phaseName}(ها) این جزوه توسط سرگروه ویرایش شد. شما همچنان در این لیست هستید.`);
    await telegramApi("editMessageText", { chat_id: chatId, message_id: msgId, text: `✅ لیست ${phaseName}(ها) برای *${mdSafe(task.title)}* با موفقیت بروزرسانی شد.`, parse_mode: "Markdown" });
    delete globalThis.sessionState[chatId];
    return;
  }

  if (data.startsWith("hist_user:")) {
    if (!userCheck?.role.includes("admin")) return;
    const uname = data.split(":")[1];
    const u = await env.DB.prepare("SELECT name FROM users WHERE username=?").bind(uname).first();
    await sendUserHistory(chatId, env, uname, u?.name || uname);
    return;
  }

  if (data.startsWith("msg_assignees:")) {
    const taskId = data.split(":")[1];
    const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
    if (!task) return;
    if (userCheck.username !== task.created_by && !userCheck.role.includes("admin")) { await telegramApi("sendMessage", { chat_id: chatId, text: "⛔️ فقط سرگروه ایجادکننده یا ادمین می‌تواند برای مسئولین پیام بفرستد." }); return; }
    globalThis.sessionState[chatId] = { context: "MSG_ASSIGNEES", taskId };
    await telegramApi("sendMessage", { chat_id: chatId, text: `✉️ متن پیام/توضیح مسئولیت را برای همه‌ی افراد درگیر در جزوه *${mdSafe(task.title)}* بنویسید:`, parse_mode: "Markdown" });
    return;
  }

  if (data.startsWith("resp_actions:")) { await sendRespActions(chatId, env, userCheck, data.split(":")[1], msgId); return; }
  if (data.startsWith("leader_task_actions:")) { await sendLeaderTaskActions(chatId, env, userCheck, data.split(":")[1], msgId); return; }
  if (data.startsWith("task_assign_menu:")) { await sendTaskAssignMenu(chatId, data.split(":")[1], msgId); return; }

  // شروع تازه‌ی یک گفتگو (بدون ریپلای، از لیست انتخاب اعضا)
  if (data.startsWith("dm_pick:")) {
    const target = data.split(":")[1];
    globalThis.sessionState[chatId] = { context: "DM_COMPOSE", target, replyToMsgId: null };
    await telegramApi("sendMessage", { chat_id: chatId, text: "✉️ متن پیام خود را بنویسید:" });
    return;
  }
  // 🆕 پاسخ به یک پیام مشخص (ریپلای زنجیره‌ای) — پاسخ روی همان پیام اصلی در چت طرف مقابل نمایش داده می‌شود
  if (data.startsWith("dm_reply:")) {
    const parts = data.split(":");
    const target = parts[1];
    const origMsgId = parts[2] ? parseInt(parts[2]) : null;
    globalThis.sessionState[chatId] = { context: "DM_COMPOSE", target, replyToMsgId: origMsgId };
    await telegramApi("sendMessage", { chat_id: chatId, text: "✉️ متن پاسخ خود را بنویسید:" });
    return;
  }

  // 📊 پاسخ سریع به «امروز روی جزوه وقت می‌گذارم / نمی‌گذارم»
  if (data.startsWith("today_commit:")) {
    const [_, taskId, choice] = data.split(":");
    const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
    if (!task) return;
    const choiceText = choice === "yes" ? "✅ امروز روی جزوه وقت می‌گذارم" : "❌ امروز وقت نمی‌گذارم";
    await telegramApi("editMessageReplyMarkup", { chat_id: chatId, message_id: msgId, reply_markup: { inline_keyboard: [[{ text: `پاسخ ثبت شد: ${choiceText}`, callback_data: "noop" }]] } });
    if (task.created_by) {
      await notifyUser(env, task.created_by, `📊 **اعلام وضعیت روزانه**\n\n👤 ${mdSafe(userCheck?.name || "")} (\`${mdSafe(userCheck?.username || "")}\`)\n📚 جزوه: *${mdSafe(task.title)}*\n\nپاسخ: ${choiceText}`);
    }
    return;
  }

  // 🆘 سیستم درخواست کمک هوشمند
  if (data.startsWith("req_help:")) {
    const taskId = data.split(":")[1];
    await sendHelpMenu(chatId, env, taskId, msgId);
    return;
  }
  if (data.startsWith("help_target_menu:")) {
    const [_, taskId, urgency] = data.split(":");
    const body = {
      chat_id: chatId, message_id: msgId,
      text: "کمک را از چه کسی بخواهیم؟",
      reply_markup: { inline_keyboard: [
        [{ text: "🎯 از یک هم‌نقش خاص", callback_data: `help_pool:${taskId}:${urgency}:same` }],
        [{ text: "🌐 از یک عضو دیگر (خارج از نقش)", callback_data: `help_pool:${taskId}:${urgency}:all` }],
        [{ text: "📢 از همه هم‌نقش‌ها + ادمین‌ها (اولین قبول‌کننده برنده است)", callback_data: `help_broadcast:${taskId}:${urgency}` }],
        [{ text: "🔙 بازگشت", callback_data: `req_help:${taskId}` }]
      ] }
    };
    await telegramApi("editMessageText", body);
    return;
  }
  if (data.startsWith("help_pool:")) {
    const [_, taskId, urgency, pool] = data.split(":");
    const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
    if (!task) return;
    const cfg = STAGE_COL[task.status];
    if (!cfg) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ در این مرحله امکان درخواست کمک نیست." }); return; }
    const phase = cfg.phase;
    let q = "SELECT username, name FROM users WHERE role NOT LIKE '%admin%' AND username != ?";
    if (pool === "same") q += ` AND role LIKE '%${phase}%'`;
    const candidates = await env.DB.prepare(q).bind(userCheck.username).all();
    if (!candidates.results.length) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ گزینه‌ای یافت نشد." }); return; }
    const rangeStart = todayISO();
    const rangeEnd = task[cfg.deadlineCol];
    let kb = [];
    for (const c of candidates.results) {
      const busyProj = await getUserBusyProject(env, c.username, rangeStart, rangeEnd);
      kb.push([{ text: `${mdSafe(c.name)} (${c.username})${busyProj ? ` 🟡مشغول: ${mdSafe(busyProj)}` : ""}`, callback_data: `help_send:${taskId}:${phase}:${c.username}:${urgency}` }]);
    }
    kb.push([{ text: "🔙 بازگشت", callback_data: `help_target_menu:${taskId}:${urgency}` }]);
    await telegramApi("sendMessage", { chat_id: chatId, text: "یک نفر را برای درخواست کمک انتخاب کنید:", reply_markup: { inline_keyboard: kb } });
    return;
  }
  if (data.startsWith("help_send:")) {
    const [_, taskId, phase, targetUsername, urgency] = data.split(":");
    const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
    if (!task) return;
    const tgt = await env.DB.prepare("SELECT chat_id FROM users WHERE username=?").bind(targetUsername).first();
    if (tgt?.chat_id) {
      await telegramApi("sendMessage", {
        chat_id: tgt.chat_id,
        text: `${urgency === "urgent" ? "🚨 **درخواست کمک فوری**" : "🆘 **درخواست کمک**"}\n\n👤 ${mdSafe(userCheck.name)} (\`${mdSafe(userCheck.username)}\`) برای جزوه *${mdSafe(task.title)}* (${PHASE_LABEL[phase]}) از شما کمک خواسته است. آیا می‌پذیرید؟`,
        parse_mode: "Markdown",
        reply_markup: { inline_keyboard: [[{ text: "🤝 قبول کمک", callback_data: `help_review:${taskId}:${phase}:${userCheck.username}:${targetUsername}:accept` }, { text: "❌ نمی‌توانم", callback_data: `help_review:${taskId}:${phase}:${userCheck.username}:${targetUsername}:reject` }]] }
      });
    }
    await telegramApi("sendMessage", { chat_id: chatId, text: "✅ درخواست کمک برای فرد انتخابی ارسال شد." });
    return;
  }
  if (data.startsWith("help_review:")) {
    const [_, taskId, phase, requesterUsername, targetUsername, action] = data.split(":");
    if (userCheck?.username !== targetUsername) return;
    const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
    if (!task) return;
    if (action === "accept") {
      const col = phase === "note" ? "note_taker" : (phase === "type" ? "typist" : "editor");
      await env.DB.prepare(`UPDATE tasks SET ${col} = CASE WHEN ${col}='' OR ${col} IS NULL THEN ? ELSE ${col} || ', ' || ? END WHERE id = ?`).bind(targetUsername, targetUsername, taskId).run();
      await addScore(env, targetUsername, SCORE_HELP_ACCEPT_BONUS, `کمک به «${task.title}» (${PHASE_LABEL[phase]})`, { taskId, taskTitle: task.title, phase, action: "help_accepted" });
      await notifyUser(env, requesterUsername, `✅ ${mdSafe(userCheck.name)} درخواست کمک شما برای «${mdSafe(task.title)}» را پذیرفت و اکنون در این مسئولیت همراه شماست.`);
      await telegramApi("editMessageText", { chat_id: chatId, message_id: msgId, text: `✅ پذیرفتید! اکنون شما هم مسئول ${PHASE_LABEL[phase]} «${mdSafe(task.title)}» هستید و می‌توانید از «📋 مسئولیت‌های من» فایل تحویل دهید.` });
    } else {
      await notifyUser(env, requesterUsername, `❌ ${mdSafe(userCheck.name)} در حال حاضر نمی‌تواند کمک کند.`);
      await telegramApi("editMessageText", { chat_id: chatId, message_id: msgId, text: "❌ رد شد." });
    }
    return;
  }

  // 🆕 درخواست کمک گروهی: به همه‌ی هم‌نقش‌ها + ادمین‌ها (و در حالت فوری، سرگروه)
  // اطلاع می‌دهد؛ اولین کسی که «🤝 قبول کمک» را بزند برنده می‌شود (race-safe:
  // با UPDATE ... WHERE status='open' تضمین می‌شود که فقط یک نفر برنده شود).
  if (data.startsWith("help_broadcast:")) {
    const [_, taskId, urgency] = data.split(":");
    const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
    if (!task) return;
    const cfg = STAGE_COL[task.status];
    if (!cfg) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ در این مرحله امکان درخواست کمک نیست." }); return; }
    let reqId = null;
    try {
      const ins = await env.DB.prepare("INSERT INTO help_requests (task_id, phase, requester, urgency, status, created_at) VALUES (?,?,?,?,?,?)")
        .bind(taskId, cfg.phase, userCheck.username, urgency, "open", nowIso()).run();
      reqId = ins?.meta?.last_row_id;
    } catch (e) { /* اگر جدول هنوز آماده نشده باشد */ }
    if (!reqId) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ خطا در ثبت درخواست کمک؛ کمی بعد دوباره امتحان کنید." }); return; }
    const recipients = await env.DB.prepare(
      `SELECT username, chat_id FROM users WHERE chat_id != '' AND username != ? AND (role LIKE '%${cfg.phase}%' OR role LIKE '%admin%')`
    ).bind(userCheck.username).all();
    let recList = recipients.results.slice();
    const already = new Set(recList.map(r => r.username));
    if (urgency === "urgent" && task.created_by && task.created_by !== userCheck.username && !already.has(task.created_by)) {
      const leaderRow = await env.DB.prepare("SELECT username, chat_id FROM users WHERE username=?").bind(task.created_by).first();
      if (leaderRow?.chat_id) recList.push(leaderRow);
    }
    if (!recList.length) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ در حال حاضر هم‌نقش یا ادمین در دسترسی برای اطلاع‌رسانی یافت نشد." }); return; }
    const headline = urgency === "urgent" ? "🚨 **درخواست کمک فوری**" : "🆘 **درخواست کمک**";
    for (const r of recList) {
      await telegramApi("sendMessage", {
        chat_id: r.chat_id,
        text: `${headline}\n\n👤 ${mdSafe(userCheck.name)} برای ${PHASE_LABEL[cfg.phase]} جزوه *${mdSafe(task.title)}* درخواست کمک دارد.\n\nهر کس زودتر بزند، این مسئولیت به او هم اضافه می‌شود.`,
        parse_mode: "Markdown",
        reply_markup: { inline_keyboard: [[{ text: "🤝 قبول کمک", callback_data: `help_accept:${reqId}` }]] }
      });
      await sleep(80);
    }
    await telegramApi("sendMessage", { chat_id: chatId, text: `✅ درخواست کمک شما برای ${recList.length} نفر (هم‌نقش‌ها و ادمین‌ها${urgency === "urgent" ? " و سرگروه" : ""}) ارسال شد. هر کس زودتر قبول کند، به تیم اضافه می‌شود.` });
    return;
  }
  if (data.startsWith("help_accept:")) {
    const reqId = data.split(":")[1];
    if (!userCheck) return;
    const reqRow = await env.DB.prepare("SELECT * FROM help_requests WHERE id=?").bind(reqId).first();
    if (!reqRow) { await telegramApi("sendMessage", { chat_id: chatId, text: "❌ این درخواست کمک دیگر معتبر نیست." }); return; }
    if (reqRow.requester === userCheck.username) { await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ شما نمی‌توانید درخواست کمک خودتان را بپذیرید." }); return; }
    if (reqRow.status !== "open") {
      await telegramApi("editMessageReplyMarkup", { chat_id: chatId, message_id: msgId, reply_markup: { inline_keyboard: [[{ text: "❌ قبلاً توسط فرد دیگری پذیرفته شد", callback_data: "noop" }]] } });
      await telegramApi("sendMessage", { chat_id: chatId, text: "❌ متأسفانه این درخواست کمک قبلاً توسط فرد دیگری پذیرفته شده است." });
      return;
    }
    const upd = await env.DB.prepare("UPDATE help_requests SET status='accepted', accepted_by=? WHERE id=? AND status='open'").bind(userCheck.username, reqId).run();
    if (!upd || !upd.meta || upd.meta.changes === 0) {
      await telegramApi("editMessageReplyMarkup", { chat_id: chatId, message_id: msgId, reply_markup: { inline_keyboard: [[{ text: "❌ قبلاً توسط فرد دیگری پذیرفته شد", callback_data: "noop" }]] } });
      await telegramApi("sendMessage", { chat_id: chatId, text: "❌ متأسفانه این درخواست کمک قبلاً توسط فرد دیگری پذیرفته شده است." });
      return;
    }
    const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(reqRow.task_id).first();
    if (task) {
      const cfg = STAGE_COL[task.status];
      if (cfg && cfg.phase === reqRow.phase) {
        const col = cfg.responsible;
        await env.DB.prepare(`UPDATE tasks SET ${col} = CASE WHEN ${col}='' OR ${col} IS NULL THEN ? ELSE ${col} || ', ' || ? END WHERE id = ?`).bind(userCheck.username, userCheck.username, reqRow.task_id).run();
        await addScore(env, userCheck.username, SCORE_HELP_ACCEPT_BONUS, `کمک گروهی به «${task.title}» (${PHASE_LABEL[reqRow.phase]})`, { taskId: reqRow.task_id, taskTitle: task.title, phase: reqRow.phase, action: "help_accepted" });
      }
      await notifyUser(env, reqRow.requester, `✅ ${mdSafe(userCheck.name)} درخواست کمک شما برای «${mdSafe(task.title)}» را پذیرفت و اکنون در این مسئولیت همراه شماست.`);
      await telegramApi("editMessageReplyMarkup", { chat_id: chatId, message_id: msgId, reply_markup: { inline_keyboard: [[{ text: "✅ شما این کمک را پذیرفتید", callback_data: "noop" }]] } });
      await telegramApi("sendMessage", { chat_id: chatId, text: `✅ پذیرفتید! اکنون شما هم مسئول ${PHASE_LABEL[reqRow.phase]} «${mdSafe(task.title)}» هستید.` });
    } else {
      await telegramApi("sendMessage", { chat_id: chatId, text: "⚠️ این جزوه دیگر در دسترس نیست." });
    }
    return;
  }

  // 🗓️ تقویم کاری ۷ روز آینده (برای همه اعضا)
  if (data === "work_calendar") { await sendWorkCalendar(chatId, env); return; }
}

async function sendFinalSurveyStep(chatId, env, taskId, phase) {
  const task = await env.DB.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
  const label = phase === "note" ? "📝 نوت‌بردار(ها)" : (phase === "type" ? "⌨️ تایپیست(ها)" : "🔍 ویراستار(ها)");
  const names = phase === "note" ? task.note_taker : (phase === "type" ? task.typist : task.editor);
  await telegramApi("sendMessage", {
    chat_id: chatId, text: `⭐ **نظرسنجی نهایی پروژه «${mdSafe(task.title)}»**\n\nبه ${label}: \`${mdSafe(names || "—")}\` چه امتیازی می‌دهید؟`, parse_mode: "Markdown",
    reply_markup: { inline_keyboard: [[
      { text: "⭐", callback_data: `final_rate:${taskId}:${phase}:1` }, { text: "⭐⭐", callback_data: `final_rate:${taskId}:${phase}:2` },
      { text: "⭐⭐⭐", callback_data: `final_rate:${taskId}:${phase}:3` }, { text: "⭐⭐⭐⭐", callback_data: `final_rate:${taskId}:${phase}:4` },
      { text: "⭐⭐⭐⭐⭐", callback_data: `final_rate:${taskId}:${phase}:5` }
    ]] }
  });
}

// 🆕 نسخه‌ی زنجیره‌ای notifyAdminsOfGuestMessage: message_id پیام اصلی مهمان
// را هم در دکمه‌ی پاسخ هر ادمین جاسازی می‌کند تا وقتی ادمین پاسخ می‌دهد،
// آن پاسخ در چت مهمان دقیقاً روی همان پیام او ریپلای شود (نه اینکه گم شود).
async function notifyAdminsOfGuestMessageThreaded(env, guestChatId, guestName, text, guestMsgId) {
  const admins = await env.DB.prepare("SELECT username, chat_id FROM users WHERE role LIKE '%admin%' AND chat_id != ''").all();
  for (const admin of admins.results) {
    await telegramApi("sendMessage", {
      chat_id: admin.chat_id,
      text: `✉️ **پیام از کاربر مهمان**\n\n👤 ${mdSafe(guestName)}\n\n${mdSafe(text)}`,
      parse_mode: "Markdown",
      reply_markup: { inline_keyboard: [[{ text: "⚡️ پاسخ سریع", callback_data: `guest_reply:${guestChatId}:${guestMsgId}` }]] }
    });
    await markDmUnread(env, guestKey(guestChatId), admin.username, text);
    await sleep(100);
  }
}

// یادآوری صبحگاهی روزانه + تب شیشه‌ای «امروز وقت می‌گذارم / نمی‌گذارم»
// یادآوری‌های ددلاین: در نوبت «morning» همیشه برای همه‌ی جزوات فعال (همراه با
// دکمه‌ی «امروز وقت می‌گذارم؟») فرستاده می‌شود؛ در نوبت‌های دیگر روز فقط برای
// جزواتی که به ددلاین نزدیک‌تر می‌شوند فرستاده می‌شود — یعنی هرچه به ددلاین
// نزدیک‌تر باشیم، تعداد یادآوری‌های همان روز بیشتر می‌شود.
async function sendDeadlineReminders(env, slot) {
  const active = await env.DB.prepare("SELECT * FROM tasks WHERE status NOT IN ('finished')").all();
  for (const t of active.results) {
    const cfg = STAGE_COL[t.status];
    if (!cfg) continue;
    const dl = t[cfg.deadlineCol];
    if (!dl) continue;
    const target = t[cfg.responsible];
    if (!target) continue;
    const daysLeft = daysUntil(dl);

    let shouldSend = false;
    if (slot === "morning") shouldSend = true; // نوبت صبح: همیشه یادآوری کلی برای همه
    else if (daysLeft !== null) {
      if (daysLeft <= 0) shouldSend = true; // امروز آخرین مهلت یا گذشته از آن: در تمام نوبت‌های روز
      else if (daysLeft === 1 && (slot === "midday" || slot === "evening" || slot === "night")) shouldSend = true;
      else if (daysLeft <= 3 && (slot === "evening" || slot === "night")) shouldSend = true;
    }
    if (!shouldSend) continue;

    const jdl = toJalaliStr(dl);
    let msg;
    if (daysLeft === null) msg = `☀️ **یادآوری**\n\n📚 جزوه: *${mdSafe(t.title)}*\n⏰ مهلت شما: ${jdl}\nفراموش نکنید!`;
    else if (daysLeft < 0) msg = `🔴🔴🔴 **مهلت شما گذشته است!**\n\n📚 جزوه: *${mdSafe(t.title)}*\n⏰ مهلت: ${jdl} (${Math.abs(daysLeft)} روز تاخیر)\nلطفاً هرچه زودتر تحویل دهید.`;
    else if (daysLeft === 0) msg = `🚨🚨 **امروز آخرین مهلت است!**\n\n📚 جزوه: *${mdSafe(t.title)}*\nمهلت شما امروز (${jdl}) به پایان می‌رسد.`;
    else if (daysLeft === 1) msg = `🚨 **فقط ۱ روز مانده!**\n\n📚 جزوه: *${mdSafe(t.title)}*\nفردا (${jdl}) آخرین مهلت شماست!`;
    else if (daysLeft === 2) msg = `⚠️⚠️ **۲ روز مانده**\n\n📚 جزوه: *${mdSafe(t.title)}*\n⏰ مهلت: ${jdl}`;
    else if (daysLeft === 3) msg = `⚠️ **۳ روز مانده**\n\n📚 جزوه: *${mdSafe(t.title)}*\n⏰ مهلت: ${jdl}`;
    else msg = `☀️ **یادآوری**\n\n📚 جزوه: *${mdSafe(t.title)}*\n⏰ مهلت شما: ${jdl}\nفراموش نکنید!`;

    // دکمه‌ی «امروز وقت می‌گذارم؟» فقط یک‌بار در روز (نوبت صبح) پرسیده می‌شود
    // تا اسپم نشود؛ نوبت‌های بعدی فقط متن یادآوری هستند.
    const kb = slot === "morning" ? { inline_keyboard: [[
      { text: "✅ امروز روی جزوه وقت می‌گذارم", callback_data: `today_commit:${t.id}:yes` },
      { text: "❌ امروز وقت نمی‌گذارم", callback_data: `today_commit:${t.id}:no` }
    ]] } : null;
    await sendReminderToUsers(target, env, msg, kb);
    await sleep(80);
  }
}

async function checkPanicDeadlines(env) {
  const active = await env.DB.prepare("SELECT * FROM tasks WHERE status NOT IN ('finished') AND late_flag = 0").all();
  for (const t of active.results) {
    let dl, responsible, stageLabel, phaseCode;
    if (t.status === "نوت‌برداری") { dl = t.deadline_note; responsible = t.note_taker; stageLabel = "نوت‌برداری"; phaseCode = "note"; }
    else if (t.status === "تایپ") { dl = t.deadline_type; responsible = t.typist; stageLabel = "تایپ"; phaseCode = "type"; }
    else if (t.status === "ویرایش") { dl = t.deadline_edit; responsible = t.editor; stageLabel = "ویرایش"; phaseCode = "edit"; }
    else continue;
    if (isLate(dl) && responsible) {
      await env.DB.prepare("UPDATE tasks SET late_flag = 1 WHERE id = ?").bind(t.id).run();
      await addScore(env, responsible, SCORE_LATE_DAILY_PENALTY, `عبور از مهلت مقرر ${stageLabel} برای «${t.title}»`, { taskId: t.id, taskTitle: t.title, phase: phaseCode, action: "late_penalty" });
      await reportToAdmins(env, `⚠️ پروژه *${mdSafe(t.title)}* در مرحله ${stageLabel} از مهلت (${toJalaliStr(dl)}) عبور کرده است. مسئول: ${mdSafe(responsible)}`);
      await sleep(80);
    }
  }
}

async function maybeSendWeeklyReport(env) {
  if (new Date().getUTCDay() !== 6) return;
  try {
    const since = new Date(Date.now() - 7 * 86400000).toISOString();
    const completed = await env.DB.prepare("SELECT COUNT(*) c FROM tasks WHERE status='finished'").first();
    const lateCount = await env.DB.prepare("SELECT COUNT(*) c FROM activity_log WHERE action='late_penalty' AND created_at >= ?").bind(since).first();
    const top = await env.DB.prepare("SELECT username, SUM(delta) as total FROM activity_log WHERE created_at >= ? GROUP BY username ORDER BY total DESC LIMIT 3").bind(since).all();
    let text = `🗓️ **گزارش هفتگی سیستم**\n\n✅ کل جزوات تکمیل‌شده تاکنون: ${completed?.c || 0}\n⚠️ دیرکردهای ثبت‌شده در ۷ روز اخیر: ${lateCount?.c || 0}\n\n🏆 برترین‌های این هفته:\n`;
    for (const r of top.results) {
      const u = await env.DB.prepare("SELECT name FROM users WHERE username=?").bind(r.username).first();
      text += `🔹 ${mdSafe(u?.name || r.username)}: ${r.total > 0 ? "+" : ""}${r.total}\n`;
    }
    await reportToAdmins(env, text);
  } catch (e) { /* اگر activity_log نبود، از گزارش صرف‌نظر کن */ }
}

async function remindLeadersPendingReview(env) {
  const pending = await env.DB.prepare("SELECT * FROM tasks WHERE status='بررسی نهایی'").all();
  for (const t of pending.results) {
    await notifyUser(env, t.created_by, `🕵️ **یادآوری بررسی نهایی**\n\n📚 جزوه *${mdSafe(t.title)}* منتظر تایید نهایی شماست. ویراستار فایل نهایی را ارسال کرده؛ لطفاً هرچه زودتر بررسی کنید.`);
    await sleep(80);
  }
}
