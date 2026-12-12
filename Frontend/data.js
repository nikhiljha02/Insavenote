export const PIN = "1234"; // demo PIN for locked notes

/* ---------- data & helpers ---------- */
export const SC = ["#b8776e", "#2a6fdb", "#5b8f66", "#d9822b", "#a24fd0", "#2f9e9e", "#d94f6e", "#6f7f93"];
export const TAG_COLORS = ["#2a6fdb", "#d9822b", "#2f9e6f", "#a24fd0", "#d94f6e", "#6f7f93"];
export const SHAPES = ["dash", "solid", "half"];
export const GROUPS = [
  { k: "Ideas", c: SC[0], r: "dash" },
  { k: "Research", c: SC[1], r: "solid" },
  { k: "Drafts", c: SC[2], r: "half" },
];
export const NOW = Date.now(), MIN = 6e4, HR = 36e5;
export const mk = (id, g, title, tags, pinned, locked, t, body) => ({ id, g, title, tags, pinned, locked, t: NOW - t, body });
export const SEED = [
  mk(1, "Ideas", "Training", ["hr", "planning"], true, false, 2 * MIN, "Ongoing training opportunities can boost employee morale and retention rates.\n\n• Types of training\n• Mentorship programs\n• Skill-sharing sessions\n\nPair every new hire with a mentor for the first 90 days."),
  mk(2, "Ideas", "Team Building", ["team", "culture"], false, false, 3 * HR, "• Importance of teamwork\n• Activities to foster collaboration\n• Remote team-building ideas\n• Measuring team effectiveness\n\nStrong team dynamics can lead to improved productivity and job satisfaction."),
  mk(3, "Research", "Company Culture", ["culture", "hr"], true, false, 5 * HR, "A positive company culture can attract top talent and enhance employee engagement.\n\n• Defining company values\n• Creating an inclusive environment\n• Celebrating diversity\n• Encouraging feedback"),
  mk(4, "Research", "Work-Life Balance", ["hr", "team"], false, false, 12 * HR, "• Flexible working hours\n• Remote work policies\n• Importance of mental health\n• Encouraging breaks\n\nPromoting work-life balance can reduce burnout and increase productivity."),
  mk(5, "Research", "Employee Engagement", ["culture"], false, false, 24 * HR, "Engaged employees are more likely to contribute to company goals and stay longer.\n\n• Understanding employee needs\n• Feedback mechanisms\n• Recognition programs"),
  mk(6, "Research", "Salary benchmarks", ["private", "hr"], false, true, 30 * HR, "Engineering band review: compare against the 2026 market survey before the January cycle. Share only with the leadership group."),
  mk(7, "Drafts", "Performance Management", ["hr", "planning"], false, false, 48 * HR, "Draft framework for quarterly check-ins.\n\n• Set goals together\n• Review progress monthly\n• Keep feedback specific and timely"),
  mk(8, "Drafts", "Succession Planning", ["planning"], false, false, 60 * HR, "Identify critical roles and the people who could grow into them over the next two years.\n\n• Map key roles\n• Build development plans"),
  mk(9, "Drafts", "Conflict Resolution", ["team"], false, false, 72 * HR, "A short guide for managers.\n\n• Listen before responding\n• Find shared goals\n• Agree on next steps and follow up"),
  mk(10, "Drafts", "Exit interview notes", ["private", "team"], false, true, 90 * HR, "Themes from the last three exit interviews. Keep them anonymous before sharing with the wider team."),
];

export const tagColor = (t) => {
  let h = 0;
  for (const ch of t) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TAG_COLORS[h % TAG_COLORS.length];
};
export const ago = (t) => {
  const m = Math.round((Date.now() - t) / MIN);
  if (m < 1) return "Just now";
  if (m < 60) return `${m} minutes ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} ${h === 1 ? "hour" : "hours"} ago`;
  const d = Math.round(h / 24);
  return `${d} ${d === 1 ? "day" : "days"} ago`;
};
