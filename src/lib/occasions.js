/*
 * Holidays and festivals the site can dress up for. Used by the site, the
 * admin's theme picker and the server (api/site.js), so keep it plain data.
 *
 * `days(year)` gives [first, last] as "YYYY-MM-DD". Occasions that have it
 * switch on by themselves in "Follow the calendar" mode; the rest have dates
 * that move from town to town or are not marked in Ghana, so the admin
 * chooses them by hand.
 */

const DAY = 86_400_000;
const iso = (time) => new Date(time).toISOString().slice(0, 10);
const at = (year, month, day) => Date.UTC(year, month - 1, day);
const span = (start, length = 1) => [iso(start), iso(start + (length - 1) * DAY)];
const fixed = (month, day, length) => (year) => span(at(year, month, day), length);

/* nth (1, 2, 3...) weekday (0 = Sunday) of a month. */
const nth = (month, weekday, n, length) => (year) => {
  const first = at(year, month, 1);
  const shift = (weekday - new Date(first).getUTCDay() + 7) % 7;
  return span(first + (shift + (n - 1) * 7) * DAY, length);
};

function easterSunday(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  return at(year, Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1);
}

/* Calculated Islamic date. The sighting of the moon can move it by a day. */
const hijri = (month, day, length) => (year) => {
  const format = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { month: "numeric", day: "numeric", timeZone: "UTC" });
  for (let time = at(year, 1, 1); time < at(year + 1, 1, 1); time += DAY) {
    const parts = Object.fromEntries(format.formatToParts(time).map((part) => [part.type, part.value]));
    if (Number(parts.month) === month && Number(parts.day) === day) return span(time, length);
  }
  return null;
};

/* accent: buttons and links. ink: text and dark panels. paper: page tint. extra: decorations. */
export const PALETTES = {
  christmas: { deep: true, accent: "#e23a3a", accentDim: "#b92626", ink: "#0d3324", paper: "#f3f8f4", extra: ["#e23a3a", "#1f9d61", "#f4c430"] },
  gold: { accent: "#c98a08", accentDim: "#96660a", ink: "#17152f", paper: "#fbf7ec", extra: ["#f4c430", "#c98a08", "#8d8bd6"] },
  ghana: { deep: true, accent: "#e0383a", accentDim: "#b3222a", ink: "#073823", paper: "#fbf8ec", extra: ["#e0383a", "#fcd116", "#0a8a50"] },
  eid: { accent: "#129a6b", accentDim: "#0b7350", ink: "#0a3038", paper: "#f0f8f5", extra: ["#129a6b", "#e5b93c", "#4fbfa5"] },
  easter: { accent: "#a566dd", accentDim: "#7f3fbb", ink: "#2b1a4a", paper: "#f8f4fc", extra: ["#a566dd", "#f2c94c", "#5fb98a"] },
  love: { deep: true, accent: "#e63e74", accentDim: "#bd2358", ink: "#431022", paper: "#fdf3f6", extra: ["#e63e74", "#ff9db9", "#7a3b1e"] },
  kente: { accent: "#d97706", accentDim: "#a85a05", ink: "#1f2a12", paper: "#fbf7ed", extra: ["#d97706", "#2f8f4e", "#c0392b"] },
  sea: { accent: "#1c8fc4", accentDim: "#126b95", ink: "#0a2c47", paper: "#f0f7fb", extra: ["#1c8fc4", "#f4c430", "#e8663d"] },
  harvest: { accent: "#4f9a2f", accentDim: "#39751f", ink: "#1d3312", paper: "#f6f9ef", extra: ["#4f9a2f", "#e6a817", "#a5672a"] },
  fire: { accent: "#e8551c", accentDim: "#b93d0d", ink: "#33120b", paper: "#fdf5f0", extra: ["#e8551c", "#f7b32b", "#c0261c"] },
  halloween: { accent: "#ee6c12", accentDim: "#b94e05", ink: "#24133d", paper: "#f7f3fb", extra: ["#ee6c12", "#7c3aed", "#24133d"] },
  lunar: { deep: true, accent: "#dd2e2e", accentDim: "#ad1c1c", ink: "#3f0d12", paper: "#fdf5ee", extra: ["#dd2e2e", "#f0b429", "#f7d774"] },
  colours: { deep: true, accent: "#d63b9a", accentDim: "#a92477", ink: "#1f1f54", paper: "#f9f5fc", extra: ["#d63b9a", "#1ca7c4", "#f2b705", "#4caf50"] },
};

const GH = "Holidays in Ghana";
const FEST = "Traditional festivals in Ghana";
const WORLD = "Around the world";
export const OCCASION_GROUPS = [GH, FEST, WORLD];

const list = (group, rows) =>
  rows.map(([id, name, greeting, palette, motif, when, days]) => ({ id, name, greeting, palette, motif, when, days: days || null, group }));

export const OCCASIONS = [
  ...list(GH, [
    ["new-year", "New Year", "Afehyia pa! Happy New Year", "gold", "spark", "31 December to 2 January", (year) => [`${year}-12-31`, `${year + 1}-01-02`]],
    ["constitution-day", "Constitution Day", "Happy Constitution Day, Ghana", "ghana", "star", "7 January", fixed(1, 7)],
    ["valentine", "Valentine's and National Chocolate Day", "Happy Valentine's and Chocolate Day", "love", "heart", "14 February", fixed(2, 14)],
    ["independence", "Independence Day", "Happy Independence Day, Ghana", "ghana", "star", "6 March", (year) => span(at(year, 3, 4), 3)],
    ["eid-al-fitr", "Eid al-Fitr and Shaqq Day", "Eid Mubarak! Barka da Sallah", "eid", "moon", "End of Ramadan", hijri(10, 1, 2)],
    ["easter", "Easter", "Happy Easter", "easter", "egg", "Good Friday to Easter Monday", (year) => span(easterSunday(year) - 2 * DAY, 4)],
    ["may-day", "Workers' Day", "Happy May Day to every worker", "sea", "star", "1 May", fixed(5, 1)],
    ["mothers-day", "Mother's Day", "Happy Mother's Day", "love", "flower", "Second Sunday in May", nth(5, 0, 2)],
    ["africa-day", "Africa Day", "Happy Africa Day", "ghana", "drum", "25 May", fixed(5, 25)],
    ["eid-al-adha", "Eid al-Adha", "Eid al-Adha Mubarak! Barka da Sallah", "eid", "moon", "During Hajj", hijri(12, 10, 2)],
    ["fathers-day", "Father's Day", "Happy Father's Day", "sea", "star", "Third Sunday in June", nth(6, 0, 3)],
    ["republic-day", "Republic Day", "Happy Republic Day, Ghana", "ghana", "star", "1 July", fixed(7, 1)],
    ["founders-day", "Founders' Day", "Happy Founders' Day, Ghana", "ghana", "star", "21 September", fixed(9, 21)],
    ["farmers-day", "Farmers' Day", "Happy Farmers' Day. Ayekoo!", "harvest", "leaf", "First Friday in December", nth(12, 5, 1)],
    ["christmas", "Christmas and Boxing Day", "Merry Christmas! Afehyia pa", "christmas", "snow", "18 to 26 December", (year) => span(at(year, 12, 18), 9)],
  ]),
  ...list(FEST, [
    ["aboakyer", "Aboakyer (Winneba)", "Happy Aboakyer Festival", "kente", "drum", "First Saturday in May", nth(5, 6, 1)],
    ["bakatue", "Bakatue (Elmina)", "Happy Bakatue Festival", "sea", "fish", "First Tuesday in July", nth(7, 2, 1)],
    ["fetu-afahye", "Fetu Afahye (Cape Coast)", "Happy Fetu Afahye", "kente", "drum", "First Saturday in September", nth(9, 6, 1)],
    ["homowo", "Homowo (Ga)", "Happy Homowo to all Ga people", "harvest", "drum", "August or September, by town"],
    ["asafotufiami", "Asafotufiami (Ada)", "Happy Asafotufiami", "fire", "drum", "Around August"],
    ["hogbetsotso", "Hogbetsotso (Anlo)", "Happy Hogbetsotso", "kente", "drum", "November"],
    ["odwira", "Odwira (Akuapem)", "Happy Odwira Festival", "gold", "drum", "September or October"],
    ["akwasidae", "Akwasidae (Asante)", "Happy Akwasidae", "gold", "drum", "Every six weeks"],
    ["kwahu-easter", "Kwahu Easter", "Happy Kwahu Easter", "sea", "spark", "Easter weekend"],
    ["damba", "Damba (Dagbon)", "Happy Damba Festival", "kente", "drum", "Date moves each year"],
    ["bugum", "Bugum, the fire festival (Dagbon)", "Happy Bugum Festival", "fire", "flame", "Date moves each year"],
    ["kundum", "Kundum (Nzema and Ahanta)", "Happy Kundum Festival", "harvest", "drum", "August to November, by town"],
    ["yam-festival", "Yam festival", "Happy Yam Festival", "harvest", "leaf", "Around August to October"],
  ]),
  ...list(WORLD, [
    ["halloween", "Halloween", "Happy Halloween", "halloween", "pumpkin", "31 October"],
    ["thanksgiving", "Thanksgiving", "Happy Thanksgiving", "fire", "leaf", "Fourth Thursday in November (USA)"],
    ["lunar-new-year", "Chinese New Year", "Happy Lunar New Year", "lunar", "lantern", "January or February"],
    ["st-patricks", "St Patrick's Day", "Happy St Patrick's Day", "harvest", "clover", "17 March"],
    ["holi", "Holi", "Happy Holi", "colours", "flower", "March"],
    ["diwali", "Diwali", "Happy Diwali", "gold", "flame", "October or November"],
    ["hanukkah", "Hanukkah", "Happy Hanukkah", "sea", "flame", "November or December"],
    ["womens-day", "International Women's Day", "Happy International Women's Day", "easter", "flower", "8 March"],
    ["earth-day", "Earth Day", "Happy Earth Day", "harvest", "leaf", "22 April"],
    ["juneteenth", "Juneteenth", "Happy Juneteenth", "ghana", "star", "19 June (USA)"],
    ["black-friday", "Black Friday", "Black Friday is here", "gold", "spark", "Friday after Thanksgiving"],
    ["kwanzaa", "Kwanzaa", "Happy Kwanzaa", "ghana", "flame", "26 December to 1 January"],
  ]),
];

export const occasionById = (id) => OCCASIONS.find((item) => item.id === id) || null;

/* Ghana keeps GMT all year, so the UTC date is the date in Ghana. */
export const ghanaToday = () => iso(Date.now());

/* Dated occasions around a day, soonest first: { occasion, from, to }. */
export function calendar(today = ghanaToday()) {
  const year = Number(today.slice(0, 4));
  return OCCASIONS.filter((occasion) => occasion.days)
    .flatMap((occasion) => [year - 1, year, year + 1].map((y) => ({ occasion, range: occasion.days(y) })))
    .filter(({ range }) => range && range[1] >= today)
    .map(({ occasion, range: [from, to] }) => ({ occasion, from, to }))
    .sort((a, b) => a.from.localeCompare(b.from));
}

const length = ({ from, to }) => Date.parse(to) - Date.parse(from);

/* Today's occasion; a short one wins over a long one it falls inside. */
export function occasionOn(today = ghanaToday()) {
  const current = calendar(today).filter(({ from }) => from <= today).sort((a, b) => length(a) - length(b));
  return current[0]?.occasion || null;
}

export const DEFAULT_THEME = { mode: "auto", occasion: "", greeting: "", until: "" };

/* Checks a saved choice. Anything unknown falls back to following the calendar. */
export function normalizeTheme(raw) {
  const mode = ["auto", "manual", "off"].includes(raw?.mode) ? raw.mode : "auto";
  if (mode !== "manual") return { ...DEFAULT_THEME, mode };
  if (!occasionById(raw.occasion)) return DEFAULT_THEME;
  const greeting = Array.from(String(raw.greeting || ""), (char) => (char.charCodeAt(0) < 32 ? " " : char)).join("").trim().slice(0, 90);
  const until = /^\d{4}-\d{2}-\d{2}$/.test(raw.until || "") ? raw.until : "";
  return { mode, occasion: raw.occasion, greeting, until };
}

/* What to show now: { occasion, greeting } or null for the everyday look. */
export function resolveTheme(raw, today = ghanaToday()) {
  const theme = normalizeTheme(raw);
  if (theme.mode === "off") return null;
  if (theme.mode === "manual" && !(theme.until && theme.until < today)) {
    const occasion = occasionById(theme.occasion);
    return { occasion, greeting: theme.greeting || occasion.greeting };
  }
  const occasion = occasionOn(today);
  return occasion && { occasion, greeting: occasion.greeting };
}
