// تصویرسازی‌های اساطیری صورت‌های فلکی — خط‌نگاری ساده و شفاف که پس از کامل‌شدن صورت فلکی
// در دستگاه مختصات ۱۰۰×۱۰۰ (هم‌اندازهٔ جعبهٔ ستاره‌ها) پشت ستاره‌ها رسم می‌شود.

const GOLD_FILL = 'rgba(255, 205, 110, 0.11)';
const GOLD_STROKE = 'rgba(255, 222, 152, 0.56)';
const GOLD_SOFT = 'rgba(255, 222, 152, 0.32)';

let ACTIVE = null;

function base(ctx, fill = GOLD_FILL, stroke = GOLD_STROKE, lw = 1.6) {
  ctx.fillStyle = ACTIVE ? (fill === GOLD_FILL ? ACTIVE.fill : fill) : fill;
  ctx.strokeStyle = ACTIVE ? (stroke === GOLD_STROKE ? ACTIVE.stroke : stroke) : stroke;
  ctx.lineWidth = lw * (ACTIVE ? ACTIVE.lwScale || 1 : 1);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}
function path(ctx, d, fill = true, stroke = true) {
  const p = new Path2D(d);
  if (fill) ctx.fill(p);
  if (stroke) ctx.stroke(p);
}
function ellipse(ctx, x, y, rx, ry, rot = 0, fill = true) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  if (fill) ctx.fill();
  ctx.stroke();
}
function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

const FIGURES = {
  // برساووش: پهلوان با شمشیر آخته و سر مدوسا
  Per(ctx) {
    base(ctx);
    // شنل
    path(ctx, 'M46 30 C 30 38 20 58 18 88 C 30 82 40 84 48 94 C 46 74 52 50 58 34 Z');
    // تن و پاها
    path(ctx, 'M46 30 C 52 26 60 30 62 38 L 58 62 C 54 72 48 82 44 94 L 36 92 C 40 78 44 66 46 58 L 40 36 Z');
    // سر
    ellipse(ctx, 53, 19, 7.2, 8.2);
    // کلاه (بال)
    path(ctx, 'M47 14 Q 42 5 55 8 Q 60 12 59 17', false, true);
    // شمشیر آخته
    line(ctx, 63, 34, 86, 4);
    path(ctx, 'M86 4 L 90 9 L 82 12 L 79 9 Z');
    line(ctx, 60, 38, 67, 31);
    // دست دیگر با سر مدوسا
    line(ctx, 60, 39, 70, 55);
    ellipse(ctx, 73, 60, 6.4, 6.8);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      path(ctx, `M${73 + Math.cos(a) * 6} ${60 + Math.sin(a) * 6} q ${Math.cos(a) * 5} ${Math.sin(a) * 5 - 3} ${Math.cos(a) * 8} ${Math.sin(a) * 8}`, false, true);
    }
    // پاها
    path(ctx, 'M46 62 L 34 96 L 40 98 L 52 68 Z');
    path(ctx, 'M54 64 L 56 96 L 62 96 L 60 66 Z');
  },
  // دوپیکر: دو برادر دوقلو
  Gem(ctx) {
    base(ctx);
    // برادر ایستادهٔ اول (سمت چپ)
    ellipse(ctx, 31, 19, 7, 7.6);
    path(ctx, 'M24 29 Q 31 25 38 29 L 42 62 L 38 94 L 24 94 L 22 62 Z');
    line(ctx, 25, 34, 14, 55);
    line(ctx, 37, 34, 44, 50);
    // برادر دوم (سمت راست)
    ellipse(ctx, 62, 17, 7, 7.6);
    path(ctx, 'M55 27 Q 62 23 69 27 L 73 60 L 69 94 L 55 94 L 53 60 Z');
    line(ctx, 56, 32, 46, 50);
    line(ctx, 68, 32, 82, 52);
    // دست‌های به هم رسیده
    line(ctx, 44, 50, 46, 50);
    // نیزه/چوب‌دستی کوتاه
    line(ctx, 14, 55, 8, 94);
    // ستارهٔ کوچک بالای سر (نماد جاودانگی)
    base(ctx, 'rgba(255, 230, 160, 0.2)', GOLD_STROKE, 1.2);
    path(ctx, 'M47 3 l 2 4 4.4 .6 -3.2 3 .8 4.4 -4 -2.2 -4 2.2 .8 -4.4 -3.2 -3 4.4 -.6 z');
  },
  // شیر نِمی
  Leo(ctx) {
    base(ctx);
    // دُم
    path(ctx, 'M24 56 C 12 56 4 44 8 26 C 10 36 16 42 24 42', false, true);
    // تن
    ellipse(ctx, 48, 55, 30, 17);
    // پاها
    path(ctx, 'M28 64 L 25 88 L 33 88 L 36 68 Z');
    path(ctx, 'M46 68 L 44 88 L 52 88 L 55 68 Z');
    path(ctx, 'M67 65 L 68 88 L 76 88 L 75 62 Z');
    // یال
    ctx.save();
    ctx.strokeStyle = GOLD_SOFT;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      line(ctx, 80 + Math.cos(a) * 13, 46 + Math.sin(a) * 14, 80 + Math.cos(a) * 21, 46 + Math.sin(a) * 22);
    }
    ctx.restore();
    base(ctx);
    ellipse(ctx, 80, 46, 15, 16);
    // سر و پوزه
    path(ctx, 'M86 38 Q 97 40 96 49 Q 93 56 84 55 Z');
    ellipse(ctx, 84, 42, 1.4, 1.4, 0, true);
    // پنجه‌های جلو
    path(ctx, 'M72 66 L 72 88 L 80 88 L 80 64 Z');
    path(ctx, 'M84 62 L 86 87 L 94 87 L 92 58 Z');
    // گوش
    ellipse(ctx, 74, 33, 3.4, 4, -0.3);
  },
  // شکارچی (جبار)
  Ori(ctx) {
    base(ctx);
    // سر
    ellipse(ctx, 50, 12, 7, 8);
    // تنه
    path(ctx, 'M36 20 L 64 22 L 58 58 L 42 58 Z');
    // دامن/زره
    path(ctx, 'M38 58 L 62 56 L 70 72 L 44 80 L 30 70 Z');
    // کمربند
    base(ctx, 'rgba(255, 230, 160, 0.2)', GOLD_STROKE, 1.8);
    path(ctx, 'M35 59 L 65 56 L 66 61 L 35 64 Z');
    base(ctx);
    // پاها
    path(ctx, 'M44 74 L 36 98 L 44 100 L 56 76 Z');
    path(ctx, 'M56 76 L 70 95 L 77 91 L 66 68 Z');
    // بازوی راست با گرز (بالا)
    line(ctx, 63, 25, 74, 12);
    base(ctx, 'rgba(255, 230, 160, 0.18)', GOLD_STROKE, 1.8);
    path(ctx, 'M70 14 L 80 2 L 86 6 L 77 18 Z');
    base(ctx);
    // بازوی چپ با پوست شیر/سپر
    line(ctx, 37, 24, 22, 38);
    ellipse(ctx, 18, 46, 13, 16, -0.2);
    path(ctx, 'M8 40 Q 14 34 21 40', false, true);
    path(ctx, 'M10 52 Q 17 46 25 52', false, true);
    // ستاره‌های کمربند روی زره
    [43, 48, 53].forEach((x, i) => {
      ctx.beginPath();
      ctx.arc(x, 60 - i * 0.8, 1.3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 240, 200, 0.85)';
      ctx.fill();
    });
  },
  // چنگ اورفئوس (شلیاق)
  Lyr(ctx) {
    base(ctx);
    // کاسهٔ چنگ
    path(ctx, 'M26 90 C 20 72 30 66 42 74 L 58 74 C 70 66 80 72 74 90 C 62 98 38 98 26 90 Z');
    // بازوها
    path(ctx, 'M34 74 C 30 44 40 20 56 12 C 62 10 64 16 58 20 C 46 28 42 48 46 74', false, true);
    path(ctx, 'M66 74 C 70 44 60 20 56 12', false, true);
    // خرک بالایی
    line(ctx, 50, 16, 64, 16);
    // سیم‌ها
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 235, 180, 0.5)';
    ctx.lineWidth = 0.9;
    [42, 47, 52, 57, 62, 67].forEach((x, i) => {
      line(ctx, x, 22 + Math.abs(i - 2.5) * 1.6, x, 82);
    });
    ctx.restore();
    // پایه
    base(ctx, 'rgba(255, 205, 110, 0.16)', GOLD_STROKE, 1.8);
    path(ctx, 'M38 92 L 62 92 L 66 97 L 34 97 Z');
  },
  // دلو: مرد ساقی که از کوزه آب می‌ریزد
  Aqr(ctx) {
    base(ctx);
    // سر و تنه
    ellipse(ctx, 30, 22, 7, 7.8);
    path(ctx, 'M22 32 Q 30 28 39 32 L 46 64 L 38 88 L 22 86 L 20 60 Z');
    // بازوها
    line(ctx, 24, 38, 14, 48);
    line(ctx, 38, 38, 50, 48);
    // کوزه
    base(ctx, 'rgba(255, 205, 110, 0.2)', GOLD_STROKE, 1.8);
    path(ctx, 'M40 42 Q 52 38 62 44 L 58 58 Q 50 62 42 56 Z');
    path(ctx, 'M62 44 Q 68 46 68 52 L 60 54', false, true);
    // جریان آب
    ctx.save();
    ctx.strokeStyle = 'rgba(140, 215, 255, 0.62)';
    ctx.lineWidth = 1.7;
    path(ctx, 'M64 48 C 78 56 86 66 84 82', false, true);
    path(ctx, 'M60 52 C 70 62 72 72 68 88', false, true);
    ctx.restore();
    // موج‌های آب
    ctx.save();
    ctx.strokeStyle = 'rgba(140, 215, 255, 0.5)';
    ctx.lineWidth = 1.5;
    for (let row = 0; row < 3; row++) {
      const y = 86 + row * 5;
      ctx.beginPath();
      for (let x = 30; x <= 96; x += 8) {
        ctx.quadraticCurveTo(x + 2, y - 3, x + 4, y);
        ctx.quadraticCurveTo(x + 6, y + 3, x + 8, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  },
  // خرس بزرگ
  UMa(ctx) {
    base(ctx);
    // دُم بلند (دستهٔ ملاقه)
    path(ctx, 'M40 52 C 26 52 12 60 4 72 C 14 70 26 64 40 62 Z');
    // بدن
    ellipse(ctx, 60, 50, 28, 19);
    // سر
    ellipse(ctx, 88, 36, 12, 11);
    ellipse(ctx, 93, 45, 7, 5, 0.2);
    ellipse(ctx, 82, 27, 4, 4);
    // گوش‌ها
    ellipse(ctx, 82, 27, 3.6, 3.8);
    ellipse(ctx, 91, 25, 3.4, 3.6);
    // چشم و بینی
    ctx.fillStyle = 'rgba(255, 235, 190, 0.8)';
    ctx.beginPath();
    ctx.arc(91, 35, 1.2, 0, Math.PI * 2);
    ctx.arc(98, 46, 1.5, 0, Math.PI * 2);
    ctx.fill();
    // چهار پا
    path(ctx, 'M38 62 L 32 88 L 40 88 L 46 66 Z');
    path(ctx, 'M50 66 L 48 88 L 56 88 L 58 66 Z');
    path(ctx, 'M68 66 L 68 88 L 76 88 L 76 64 Z');
    path(ctx, 'M79 60 L 82 86 L 90 86 L 86 58 Z');
    // پنجه‌ها
    ctx.save();
    ctx.strokeStyle = GOLD_SOFT;
    ctx.lineWidth = 1.1;
    [35, 51, 71, 85].forEach((x) => line(ctx, x, 86, x + 0.5, 80));
    ctx.restore();
  },
  // خرس کوچک
  UMi(ctx) {
    base(ctx);
    // دُم رو به بالا (دستهٔ ملاقه)
    path(ctx, 'M42 46 C 40 30 42 14 45 3 C 48 16 48 32 50 46 Z');
    // بدن
    ellipse(ctx, 50, 64, 17, 20, -0.15);
    // سر
    ellipse(ctx, 42, 34, 11, 10);
    ellipse(ctx, 36, 27, 4, 4);
    ellipse(ctx, 47, 25, 4, 4);
    ctx.fillStyle = 'rgba(255, 235, 190, 0.8)';
    ctx.beginPath();
    ctx.arc(38, 34, 1.2, 0, Math.PI * 2);
    ctx.arc(32, 38, 1.4, 0, Math.PI * 2);
    ctx.fill();
    // پاها
    path(ctx, 'M40 78 L 34 97 L 42 97 L 47 82 Z');
    path(ctx, 'M50 83 L 50 98 L 58 98 L 57 82 Z');
    path(ctx, 'M60 75 L 66 96 L 73 94 L 66 72 Z');
  },
  // گاوران با چوبدستی
  Boo(ctx) {
    base(ctx);
    // سر
    ellipse(ctx, 42, 22, 7.4, 8);
    // تنه
    path(ctx, 'M34 31 Q 43 27 52 31 L 56 58 L 48 74 L 34 70 L 31 52 Z');
    // بازوها
    line(ctx, 35, 36, 20, 46);
    line(ctx, 52, 36, 64, 50);
    // پاها
    path(ctx, 'M48 72 L 64 95 L 72 95 L 58 68 Z');
    path(ctx, 'M36 70 L 34 94 L 42 94 L 44 72 Z');
    // چوبدستی بلند
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 222, 152, 0.75)';
    ctx.lineWidth = 2;
    line(ctx, 14, 4, 22, 96);
    ctx.restore();
    // سگ‌های گاوران (دو سگ کوچک کنار پاها)
    base(ctx, 'rgba(255, 205, 110, 0.08)', GOLD_SOFT, 1.3);
    ellipse(ctx, 80, 78, 9, 5);
    ellipse(ctx, 88, 72, 4.4, 4);
    line(ctx, 73, 76, 68, 68);
    line(ctx, 78, 82, 77, 92);
    line(ctx, 85, 82, 86, 92);
    ellipse(ctx, 26, 84, 8, 4.6);
    ellipse(ctx, 32, 79, 4, 3.6);
    line(ctx, 20, 82, 17, 76);
    line(ctx, 24, 88, 24, 94);
    line(ctx, 30, 88, 30, 94);
  },
  // اسب بالدار (پگاسوس)
  Peg(ctx) {
    base(ctx);
    // بال پشتی
    path(ctx, 'M38 30 C 26 14 12 8 2 6 C 8 16 14 24 18 32 C 24 26 30 26 38 30 Z');
    path(ctx, 'M42 28 C 38 10 42 2 50 0 C 50 10 54 20 58 28 Z');
    // بدن
    ellipse(ctx, 40, 48, 26, 16);
    // گردن و سر
    path(ctx, 'M56 36 C 66 28 78 26 86 32 L 98 44 C 96 52 88 52 82 48 L 74 42 C 66 46 62 50 58 52 Z');
    // گوش و یال
    path(ctx, 'M84 30 L 86 22 L 90 29 Z');
    ctx.save();
    ctx.strokeStyle = GOLD_SOFT;
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 4; i++) path(ctx, `M${72 + i * 5} ${34 + i * 2} q -4 4 -6 9`, false, true);
    ctx.restore();
    // چشم
    ctx.fillStyle = 'rgba(255, 235, 190, 0.85)';
    ctx.beginPath();
    ctx.arc(90, 38, 1.3, 0, Math.PI * 2);
    ctx.fill();
    // پاهای جلو و عقب
    path(ctx, 'M56 56 L 58 84 L 65 84 L 64 54 Z');
    path(ctx, 'M66 54 L 74 82 L 81 80 L 73 50 Z');
    path(ctx, 'M22 58 L 16 84 L 23 86 L 30 60 Z');
    path(ctx, 'M38 62 L 36 86 L 44 86 L 49 62 Z');
    // دُم
    path(ctx, 'M14 46 C 4 48 -2 54 2 64 C 8 56 14 54 22 54 Z');
  },
  // ارابه‌ران با افسار و بز بر دوش
  Aur(ctx) {
    base(ctx);
    // سر
    ellipse(ctx, 56, 22, 7.2, 7.8);
    // تنه
    path(ctx, 'M48 31 Q 57 27 66 31 L 68 62 L 60 72 L 48 66 Z');
    // بازوها (افسارها)
    line(ctx, 49, 37, 32, 44);
    line(ctx, 66, 36, 80, 26);
    // پاها
    path(ctx, 'M55 70 L 60 94 L 68 94 L 63 68 Z');
    path(ctx, 'M50 68 L 44 92 L 52 94 L 57 70 Z');
    // بز کوچک بر دوش (سمت چپ)
    base(ctx, 'rgba(255, 205, 110, 0.14)', GOLD_STROKE, 1.5);
    ellipse(ctx, 22, 30, 9, 5.4);
    ellipse(ctx, 12, 26, 4, 4.2);
    path(ctx, 'M10 22 q -1 -5 -4 -6 M13 22 q 0 -5 3 -6', false, true);
    line(ctx, 18, 35, 17, 42);
    line(ctx, 25, 35, 25, 42);
    // افسارها
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 222, 152, 0.5)';
    ctx.lineWidth = 1.2;
    path(ctx, 'M32 44 C 20 56 18 70 24 88', false, true);
    path(ctx, 'M80 26 C 90 44 88 66 74 84', false, true);
    ctx.restore();
    // چرخ ارابه
    base(ctx, 'rgba(255, 205, 110, 0.06)', GOLD_SOFT, 1.4);
    ellipse(ctx, 86, 84, 12, 12);
    ellipse(ctx, 86, 84, 4, 4);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      line(ctx, 86 + Math.cos(a) * 4, 84 + Math.sin(a) * 4, 86 + Math.cos(a) * 12, 84 + Math.sin(a) * 12);
    }
  },
  // اژدهای لادون
  Dra(ctx) {
    // بدن مارپیچی ضخیم
    ctx.save();
    ctx.strokeStyle = GOLD_FILL;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    const body = new Path2D('M20 86 C 8 68 22 52 44 44 C 66 36 90 32 92 20 C 92 10 68 8 46 14 C 28 19 16 26 10 20');
    ctx.stroke(body);
    ctx.strokeStyle = GOLD_STROKE;
    ctx.lineWidth = 1.6;
    ctx.stroke(new Path2D('M20 80 C 8 62 22 46 44 38 C 66 30 84 28 86 20 C 86 14 66 12 46 18 C 30 23 18 30 12 24'));
    ctx.stroke(new Path2D('M20 92 C 8 74 22 58 44 50 C 66 42 94 38 96 22 C 96 12 70 4 46 10 C 28 15 14 22 8 16'));
    ctx.restore();
    // سر اژدها
    base(ctx, 'rgba(255, 205, 110, 0.18)', GOLD_STROKE, 1.8);
    path(ctx, 'M12 80 C 2 82 0 92 8 98 C 18 102 26 94 24 86 Z');
    ctx.fillStyle = 'rgba(255, 235, 190, 0.9)';
    ctx.beginPath();
    ctx.arc(10, 88, 1.5, 0, Math.PI * 2);
    ctx.fill();
    path(ctx, 'M6 80 q -5 -4 -2 -9 M14 78 q 3 -5 8 -4', false, true);
    // تیغه‌های پشت
    base(ctx, GOLD_FILL, GOLD_SOFT, 1.2);
    [[30, 56], [52, 40], [76, 28], [60, 8], [30, 14]].forEach(([x, y]) => {
      path(ctx, `M${x} ${y} l 2 -6 l 4 3 l 3 -5 l 2 7 z`);
    });
  },
  // قوی سپید در پرواز
  Cyg(ctx) {
    base(ctx);
    // بال بالا
    path(ctx, 'M48 38 C 54 22 64 10 82 4 C 76 14 74 22 76 30 C 68 26 60 30 54 42 Z');
    ctx.save();
    ctx.strokeStyle = GOLD_SOFT;
    ctx.lineWidth = 1.2;
    path(ctx, 'M58 28 q 10 -8 18 -10 M64 30 q 8 -5 14 -6', false, true);
    ctx.restore();
    // بال پایین
    path(ctx, 'M44 44 C 34 54 22 62 6 66 C 16 58 22 52 26 44 C 32 48 38 46 44 44 Z');
    ctx.save();
    ctx.strokeStyle = GOLD_SOFT;
    ctx.lineWidth = 1.2;
    path(ctx, 'M32 52 q -10 6 -18 8 M26 48 q -8 5 -12 7', false, true);
    ctx.restore();
    // بدن
    base(ctx);
    ellipse(ctx, 48, 44, 13, 8, -0.35);
    // دُم
    path(ctx, 'M38 40 C 32 28 28 18 24 10 C 34 18 42 28 48 38 Z');
    // گردن بلند و سر
    path(ctx, 'M54 42 C 64 46 72 56 80 68 C 88 74 96 78 99 86 C 92 88 84 86 78 80 C 70 72 62 64 52 52 Z');
    path(ctx, 'M98 85 L 100 91 L 94 88 Z');
    ctx.fillStyle = 'rgba(255, 235, 190, 0.9)';
    ctx.beginPath();
    ctx.arc(90, 80, 1.2, 0, Math.PI * 2);
    ctx.fill();
  },
};

/* ============================================================
   رندر هنری «اطلس آسمان»: چند لایهٔ نور، گرادیان رنگی، هالهٔ سحابی،
   خط دور روشن و غبار ستاره‌ای — با کشیدن روی بوم خارج‌صفحه برای سرعت
   ============================================================ */
let artCache = new Map();

function seededRand(seed) {
  let s = (seed * 9301 + 49297) % 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/** جزئیات تزئینی هم‌سبک برای هر صورت فلکی (روی بوم ۱۰۰×۱۰۰) */
function drawPlateFlourish(ctx, id) {
  // حلقهٔ ظریف اطلس نجومی با درجه‌بندی
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 222, 160, 0.17)';
  ctx.lineWidth = 0.55;
  ctx.setLineDash([2.5, 3.2]);
  ctx.beginPath();
  ctx.arc(50, 50, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(160, 200, 255, 0.15)';
  ctx.beginPath();
  ctx.arc(50, 50, 43.2, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r1 = i % 6 === 0 ? 41.5 : 43.2;
    ctx.strokeStyle = i % 6 === 0 ? 'rgba(255, 222, 160, 0.32)' : 'rgba(170, 200, 255, 0.2)';
    ctx.lineWidth = i % 6 === 0 ? 0.8 : 0.45;
    ctx.beginPath();
    ctx.moveTo(50 + Math.cos(a) * r1, 50 + Math.sin(a) * r1);
    ctx.lineTo(50 + Math.cos(a) * 46, 50 + Math.sin(a) * 46);
    ctx.stroke();
  }
  ctx.restore();

  // غبار ستاره‌ای اطراف پیکر
  const rnd = seededRand(id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 7));
  ctx.save();
  for (let i = 0; i < 34; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 18 + rnd() * 30;
    const x = 50 + Math.cos(a) * r;
    const y = 50 + Math.sin(a) * r * 0.92;
    const s = 0.35 + rnd() * 0.9;
    const warm = rnd() > 0.45;
    const g = ctx.createRadialGradient(x, y, 0, x, y, s * 4.2);
    g.addColorStop(0, warm ? 'rgba(255, 236, 190, 0.85)' : 'rgba(170, 215, 255, 0.8)');
    g.addColorStop(0.35, warm ? 'rgba(255, 210, 130, 0.28)' : 'rgba(130, 180, 255, 0.25)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, s * 4.2, 0, Math.PI * 2);
    ctx.fill();
    if (i % 5 === 0) {
      ctx.strokeStyle = 'rgba(255, 238, 200, 0.4)';
      ctx.lineWidth = 0.42;
      ctx.beginPath();
      ctx.moveTo(x - s * 2.6, y);
      ctx.lineTo(x + s * 2.6, y);
      ctx.moveTo(x, y - s * 2.6);
      ctx.lineTo(x, y + s * 2.6);
      ctx.stroke();
    }
  }
  ctx.restore();

  // پیچک‌های ظریف نور در گوشه‌ها
  ctx.save();
  ctx.strokeStyle = 'rgba(190, 170, 255, 0.15)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(8, 88);
  ctx.bezierCurveTo(20, 96, 34, 94, 42, 99);
  ctx.moveTo(92, 12);
  ctx.bezierCurveTo(80, 4, 66, 6, 58, 1);
  ctx.stroke();
  ctx.restore();
}

function renderArt(id, sizePx, dpr) {
  const cssPad = sizePx * 1.5;
  const key = `${id}:${Math.round(cssPad)}:${Math.round(dpr * 100)}`;
  const cached = artCache.get(key);
  if (cached) return cached;

  const fn = FIGURES[id];
  if (!fn) return null;
  const W = Math.max(8, Math.round(cssPad * dpr));
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = W;
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, W, W);
  // مختصات محلی ۱۰۰×۱۰۰ قرینه با مرکز بوم
  const k = (sizePx * dpr) / 100;
  const setLocal = () => {
    c.setTransform(k, 0, 0, k, W / 2 - 50 * k, W / 2 - 50 * k);
  };

  // ۱) هالهٔ گرم و سرد پشت پیکر
  {
    const g = c.createRadialGradient(W * 0.46, W * 0.44, W * 0.05, W / 2, W / 2, W * 0.52);
    g.addColorStop(0, 'rgba(120, 140, 255, 0.22)');
    g.addColorStop(0.42, 'rgba(255, 200, 120, 0.14)');
    g.addColorStop(0.72, 'rgba(140, 90, 220, 0.1)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, W);
  }

  // ۲) لایهٔ تابش نرم (glow) از پیکر
  c.save();
  setLocal();
  c.globalCompositeOperation = 'lighter';
  if ('filter' in c) c.filter = `blur(${Math.max(2, k * 2.4)}px)`;
  ACTIVE = {
    fill: 'rgba(255, 196, 96, 0.5)',
    stroke: 'rgba(255, 208, 120, 0.75)',
    lwScale: 2.2,
  };
  fn(c);
  ACTIVE = null;
  c.restore();

  // ۳) پیکر اصلی: گرادیان سرد به گرم (آبی نیلی → بنفش → طلایی)
  c.save();
  setLocal();
  const bodyGrad = c.createLinearGradient(8, 96, 94, 6);
  bodyGrad.addColorStop(0, 'rgba(58, 84, 210, 0.5)');
  bodyGrad.addColorStop(0.32, 'rgba(108, 86, 214, 0.5)');
  bodyGrad.addColorStop(0.62, 'rgba(214, 132, 186, 0.48)');
  bodyGrad.addColorStop(0.84, 'rgba(255, 196, 108, 0.56)');
  bodyGrad.addColorStop(1, 'rgba(255, 236, 196, 0.72)');
  const strokeGrad = c.createLinearGradient(10, 92, 94, 6);
  strokeGrad.addColorStop(0, 'rgba(180, 205, 255, 0.78)');
  strokeGrad.addColorStop(0.5, 'rgba(255, 232, 192, 0.86)');
  strokeGrad.addColorStop(1, 'rgba(255, 244, 214, 0.96)');
  ACTIVE = { fill: bodyGrad, stroke: strokeGrad, lwScale: 0.92 };
  fn(c);
  ACTIVE = null;
  c.restore();

  // ۴) ته‌رنگ داخلی: نور سرد از بالا-راست و گرمای طلایی از پایین-چپ فقط روی پیکر
  c.save();
  setLocal();
  c.globalCompositeOperation = 'source-atop';
  const shade = c.createLinearGradient(100, 0, 0, 100);
  shade.addColorStop(0, 'rgba(170, 215, 255, 0.26)');
  shade.addColorStop(0.45, 'rgba(120, 100, 220, 0.06)');
  shade.addColorStop(1, 'rgba(255, 180, 90, 0.24)');
  c.fillStyle = shade;
  c.fillRect(-4, -4, 108, 108);
  const hl = c.createRadialGradient(34, 28, 2, 34, 28, 58);
  hl.addColorStop(0, 'rgba(255, 246, 224, 0.24)');
  hl.addColorStop(1, 'rgba(255, 246, 224, 0)');
  c.fillStyle = hl;
  c.fillRect(-4, -4, 108, 108);
  c.restore();

  // ۵) خط دور روشن و درخشان برای خوانایی روی آسمان
  c.save();
  setLocal();
  c.globalCompositeOperation = 'lighter';
  if ('filter' in c) c.filter = `blur(${Math.max(0.6, k * 0.35)}px)`;
  ACTIVE = {
    fill: 'rgba(255, 255, 255, 0)',
    stroke: 'rgba(255, 235, 195, 0.85)',
    lwScale: 0.62,
  };
  fn(c);
  ACTIVE = null;
  c.restore();

  // ۶) جزئیات تزئینی اطلس
  c.save();
  setLocal();
  drawPlateFlourish(c, id);
  c.restore();

  if (artCache.size > 26) artCache.clear();
  artCache.set(key, canvas);
  return canvas;
}

/** رسم چهرهٔ اساطیری با سبک نگارگری نجومی؛ alpha برای محو‌شدن نرم هنگام کامل‌شدن */
export function drawMythFigure(ctx, id, cx, cy, size, alpha = 1) {
  const fn = FIGURES[id];
  if (!fn || alpha <= 0) return;
  const m = typeof ctx.getTransform === 'function' ? ctx.getTransform() : { a: 1 };
  const dpr = Math.min(3, Math.max(1, m.a || 1));
  const art = renderArt(id, size, dpr);
  if (!art) return;
  const pad = size * 1.5;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha)) * 0.95;
  ctx.drawImage(art, cx - pad / 2, cy - pad / 2, pad, pad);
  ctx.restore();
}
