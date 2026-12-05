/* ============================================================================
   ALIMODES — Central site configuration & portfolio data
   ----------------------------------------------------------------------------
   This ONE file controls the whole portfolio + contact setup.

   * Add a project      -> append an object to ALIMODES_PORTFOLIO.
   * Remove a project   -> delete its object.
   * Edit a title/video -> change the field here; the grid updates itself.
   * Hide a project     -> set `featured: false`.
   * Change the email   -> edit ALIMODES_CONFIG.email (used by the CTA + footer).

   No HTML or other JS needs to be touched. Loaded by index.html via
   <script src="portfolio-data.js"> before the main script.
   ============================================================================ */

window.ALIMODES_CONFIG = {
  siteName: "ALIMODES",
  // Used for the "LET'S WORK TOGETHER" CTA and the footer link.
  email: "alishojaei898@gmail.com",
  // Prefilled mailto subject — edit to taste.
  emailSubject: "Website Design Inquiry — ALIMODES",
  // Prefilled mailto body. Use real newlines (\n) for line breaks.
  emailBody:
    "Hello ALIMODES,\n\n" +
    "I'm interested in discussing a website design project.\n\n" +
    "Project details:\n\n\n" +
    "Looking forward to hearing from you.",
  // Verified social links only. Leave the array empty to show no socials.
  // Example shape: { label: "Instagram", url: "https://instagram.com/…" }
  socials: [],
};

window.ALIMODES_PORTFOLIO = [
  {
    id: "project-01",
    title: "Project 01",
    category: "Motion",
    description: "",
    year: "2026",
    video: "compressed/InShot_20261205_005229360.mp4",
    poster: "assets/alimodes-motion-01-poster.jpg",
    // Original media aspect ratio (width / height) — used to size the frame.
    ratio: [1920, 886],
    featured: true,
  },
  {
    id: "project-02",
    title: "Project 02",
    category: "Motion",
    description: "",
    year: "2026",
    video: "compressed/InShot_20261205_005412437.mp4",
    poster: "assets/alimodes-motion-02-poster.jpg",
    ratio: [1920, 882],
    featured: true,
  },
  {
    id: "project-03",
    title: "Project 03",
    category: "Motion",
    description: "",
    year: "2026",
    video: "compressed/InShot_20261205_005517330.mp4",
    poster: "assets/alimodes-motion-03-poster.jpg",
    ratio: [1920, 882],
    featured: true,
  },
  {
    id: "project-04",
    title: "Project 04",
    category: "Motion",
    description: "",
    year: "2026",
    video: "compressed/InShot_20261205_005633048.mp4",
    poster: "assets/alimodes-motion-04-poster.jpg",
    ratio: [1920, 886],
    featured: true,
  },
  {
    id: "project-05",
    title: "Project 05",
    category: "Motion",
    description: "",
    year: "2026",
    video: "compressed/InShot_20261205_005748715.mp4",
    poster: "assets/alimodes-motion-05-poster.jpg",
    ratio: [1920, 878],
    featured: true,
  },
  {
    id: "project-06",
    title: "Project 06",
    category: "Motion",
    description: "",
    year: "2026",
    video: "compressed/InShot_20261205_005912577.mp4",
    poster: "assets/alimodes-motion-06-poster.jpg",
    ratio: [1920, 880],
    featured: true,
  },
];
