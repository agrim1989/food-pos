// MongoDB init script — runs once on first container start.
// NOTE: Do NOT create indexes here — Beanie handles all index creation on startup.
// Creating indexes here causes conflicts (unique vs non-unique same name).

db = db.getSiblingDB("food_pos");
print("✅  MongoDB food_pos database ready — indexes managed by Beanie");
