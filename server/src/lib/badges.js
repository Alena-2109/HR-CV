// Achievement definitions + SVG panel renderer (bonus). Pure functions; caller supplies stats.

export const BADGE_DEFS = [
  { key: "first_project", label: "First Project", icon: "🚀", test: (s) => s.projects >= 1 },
  { key: "ten_projects", label: "10 Projects", icon: "📦", test: (s) => s.projects >= 10 },
  { key: "first_cv", label: "First CV", icon: "📄", test: (s) => s.cvs >= 1 },
  { key: "five_cvs", label: "5 CVs", icon: "🗂️", test: (s) => s.cvs >= 5 },
  { key: "liked", label: "Liked", icon: "❤️", test: (s) => s.likes >= 1 },
  { key: "twentyfive_likes", label: "25 Likes", icon: "🌟", test: (s) => s.likes >= 25 },
];

export function computeBadges(stats) {
  return BADGE_DEFS.map((b) => ({ key: b.key, label: b.label, icon: b.icon, earned: b.test(stats) }));
}

function esc(s) {
  return String(s).replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]));
}

// Renders a nice SVG panel; earned badges are highlighted, locked ones dimmed.
export function badgesSvg(name, stats) {
  const badges = computeBadges(stats);
  const cardW = 150, cardH = 90, gap = 14, perRow = 3, pad = 24;
  const rows = Math.ceil(badges.length / perRow);
  const width = pad * 2 + perRow * cardW + (perRow - 1) * gap;
  const height = 90 + rows * (cardH + gap);

  const cards = badges
    .map((b, i) => {
      const col = i % perRow, row = Math.floor(i / perRow);
      const x = pad + col * (cardW + gap);
      const y = 76 + row * (cardH + gap);
      const fill = b.earned ? "#0d6efd" : "#e9ecef";
      const text = b.earned ? "#ffffff" : "#adb5bd";
      return `
      <g transform="translate(${x},${y})">
        <rect width="${cardW}" height="${cardH}" rx="12" fill="${fill}"/>
        <text x="${cardW / 2}" y="40" font-size="30" text-anchor="middle">${b.icon}</text>
        <text x="${cardW / 2}" y="70" font-size="13" fill="${text}" text-anchor="middle" font-family="Segoe UI, Arial">${esc(b.label)}</text>
      </g>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="${width}" height="${height}" rx="16" fill="#f8f9fa" stroke="#dee2e6"/>
    <text x="${pad}" y="40" font-size="22" font-weight="bold" font-family="Segoe UI, Arial" fill="#212529">${esc(name)}</text>
    <text x="${pad}" y="62" font-size="13" font-family="Segoe UI, Arial" fill="#6c757d">${stats.projects} projects · ${stats.cvs} CVs · ${stats.likes} likes</text>
    ${cards}
  </svg>`;
}
