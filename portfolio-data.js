/* ============================================================================
   ALIMODES — Central site configuration & portfolio data (Persian / RTL)
   ----------------------------------------------------------------------------
   This ONE file controls the whole portfolio + contact setup.

   * Add a project      -> append an object to ALIMODES_PORTFOLIO.
   * Remove a project   -> delete its object.
   * Edit a title/video -> change the field here; the grid updates itself.
   * Hide a project     -> set `featured: false`.
   * Change the email   -> edit ALIMODES_CONFIG.email (used by the CTA + footer).
   * Set a live preview -> set `previewUrl` on a project. When empty the preview
                          modal shows a graceful fallback instead of a fake iframe.

   No HTML or other JS needs to be touched. Loaded by index.html via
   <script src="portfolio-data.js"> before the main script.
   ============================================================================ */

window.ALIMODES_CONFIG = {
  siteName: "ALIMODES",
  // Used for the "let's work together" CTA and the footer link.
  email: "alishojaei898@gmail.com",
  // Prefilled mailto subject.
  emailSubject: "درخواست طراحی وب‌سایت — ALIMODES",
  // Prefilled mailto body. Use real newlines (\n) for line breaks.
  emailBody:
    "سلام ALIMODES،\n\n" +
    "برای طراحی یک وب‌سایت با شما تماس می‌گیرم.\n\n" +
    "توضیحات پروژه:\n\n\n" +
    "منتظر پاسخ شما هستم.",
  // Verified social links only. Leave the array empty to show no socials.
  socials: [],
};

window.ALIMODES_PORTFOLIO = [
  {
    id: "project-01",
    title: "کالاپا — حرکت تعاملی",
    category: "تجربه سه‌بعدی",
    description:
      "یک تجربه وب سه‌بعدی و روایی با حرکت سیال، بافت‌های نارگیل و پیمایش سینمایی که محصول را در مرکز روایت قرار می‌دهد.",
    year: "۲۰۲۶",
    video: "compressed/InShot_20261205_005229360.mp4",
    poster: "assets/alimodes-motion-01-poster.jpg",
    // Live, self-contained website that loads inside the preview modal.
    previewUrl: "web motion3d/index.html",
    // Original media aspect ratio (width / height) — used to size the frame.
    ratio: [1920, 886],
    featured: true,
  },
  {
    id: "project-02",
    title: "گرویتی — استودیو دیجیتال",
    category: "هویت و وب‌سایت",
    description:
      "هویت بصری و صفحه فرود یک استودیوی دیجیتال با گرافیک ذرات تعاملی که به حرکت ماوس و اندازه صفحه واکنش نشان می‌دهد.",
    year: "۲۰۲۶",
    video: "compressed/InShot_20261205_005412437.mp4",
    poster: "assets/alimodes-motion-02-poster.jpg",
    previewUrl: "Gravity-Digital-Studio-indexhtml.html",
    ratio: [1920, 882],
    featured: true,
  },
  {
    id: "project-03",
    title: "لائوکون — برنز و زمان",
    category: "روایت تصویری",
    description:
      "روایت تصویری یک اثر کلاسیک با تایپوگرافی ادیتوریال، پالت برنزی و حرکتی آرام که حس زمان و مصالح را منتقل می‌کند.",
    year: "۲۰۲۶",
    video: "compressed/InShot_20261205_005517330.mp4",
    poster: "assets/alimodes-motion-03-poster.jpg",
    previewUrl: "Laocon-Bronze-and-Time-indexhtml.html",
    ratio: [1920, 882],
    featured: true,
  },
  {
    id: "project-04",
    title: "آف‌فرم — دراپ خیابانی",
    category: "فروشگاه و برند",
    description:
      "صفحه فرود یک برند پوشاک خیابانی با تایپوگرافی جسورانه، نوارهای متحرک و ساختار فروشگاهی مینیمال و معاصر.",
    year: "۲۰۲۶",
    video: "compressed/InShot_20261205_005633048.mp4",
    poster: "assets/alimodes-motion-04-poster.jpg",
    previewUrl: "OFFFORM-Street-Drop-Drop-001.html",
    ratio: [1920, 886],
    featured: true,
  },
  {
    id: "project-05",
    title: "تری د لوک — ران‌وی",
    category: "تجربه تعاملی",
    description:
      "تجربه خرید تعاملی با ران‌وی مجازی؛ هر استایل با حرکت انتخاب می‌شود و محصولات به‌صورت مستقیم نمایش داده می‌شوند.",
    year: "۲۰۲۶",
    video: "compressed/InShot_20261205_005748715.mp4",
    poster: "assets/alimodes-motion-05-poster.jpg",
    previewUrl: "index-runway-experiment.html",
    ratio: [1920, 878],
    featured: true,
  },
  {
    id: "project-06",
    title: "لوپ‌استک — حرکت بی‌پایان",
    category: "موشن",
    description:
      "مجموعه‌ای از حلقه‌های حرکتی بی‌درز که هویت یک استودیوی موشن را در قالبی سریع، مینیمال و ماندگار بازگو می‌کند.",
    year: "۲۰۲۶",
    video: "compressed/InShot_20261205_005912577.mp4",
    poster: "assets/alimodes-motion-06-poster.jpg",
    previewUrl: "Loopstack-indexhtml.html",
    ratio: [1920, 880],
    featured: true,
  },
];
