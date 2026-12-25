// Switches of new features: the Worker variable FEATURES names the open ones ("step,safe,easy,food,offline"). Not set = all off.
// step = more weight by each move's own rep range · safe = kcal limits, under 18, rest day advice · easy = the first three workouts · food = log food without typing kcal
// · offline = the app opens without a connection (public/sw.js).
// This is only the start value: the owner opens and closes them on the admin page (src/switches.js), and that choice then counts.
// On the test site it stands in wrangler.test.jsonc; on the real site it is a variable set on the platform, so a feature is closed there without a new deploy.
export const FEATURE_KEYS = ["step", "safe", "easy", "food", "offline"];
export const features = (env) => { const on = String((env && env.FEATURES) || "").split(",").map((x) => x.trim()); return FEATURE_KEYS.filter((k) => on.includes(k)); };
