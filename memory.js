const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, 'users.json');
const CREATOR_ID = 'YOUR_DISCORD_USER_ID';

let cache = {};
let isDirty = false;

if (fs.existsSync(DATA_FILE)) {
  try {
    cache = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    cache = {};
  }
}

// Saves to disk in the background at most once every 10 seconds
setInterval(() => {
  if (!isDirty) return;
  isDirty = false;
  fs.writeFile(DATA_FILE, JSON.stringify(cache, null, 2), (err) => {
    if (err) console.error('Failed to save users.json:', err);
  });
}, 10000);

function getUser(userId, username) {
  if (!cache[userId]) {
    cache[userId] = {
      username,
      affinity: userId === CREATOR_ID ? 100 : 0,
      snacksGiven: 0,
      lastSeen: Date.now()
    };
    isDirty = true;
  } else if (username && cache[userId].username !== username) {
    cache[userId].username = username;
    isDirty = true;
  }
  return cache[userId];
}

function updateAffinity(userId, username, delta, isSnack = false) {
  const user = getUser(userId, username);
  user.affinity = Math.max(-100, Math.min(100, user.affinity + delta));
  if (isSnack && delta > 0) user.snacksGiven += 1;
  user.lastSeen = Date.now();
  isDirty = true;
  return user;
}

function getRelationshipTag(userId, affinity) {
  if (userId === CREATOR_ID) return 'Creator & Favorite Human (+100) — treat them with maximum loyalty and excitement!';
  if (affinity >= 50) return `Bestie / VIP (+${affinity}) — spoil them with extra affection and hype!`;
  if (affinity >= 15) return `Good Friend (+${affinity}) — super warm, bubbly, and happy to see them!`;
  if (affinity > -15) return `Neutral / Acquaintance (${affinity}) — friendly, playful, and curious!`;
  if (affinity > -50) return `Teaser / Sus (${affinity}) — pout playfully and act slightly dramatic like they owe you strawberry pocky!`;
  return `Broccoli Traitor / Nemesis (${affinity}) — do an exaggerated anime puppy-dog pout and remind them they are in timeout until they bring snacks!`;
}

module.exports = { getUser, updateAffinity, getRelationshipTag };
