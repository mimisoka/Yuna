const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'yuna_memory.json');
const CREATOR_ID = '1405546157957972050';

let store = {
  chat: {},
  users: {},
  server_state: {}
};

if (fs.existsSync(DB_PATH)) {
  try {
    store = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  } catch (err) {
    console.error('Failed to parse yuna_memory.json, starting fresh:', err);
  }
}

function saveStore() {
  fs.writeFileSync(DB_PATH, JSON.stringify(store, null, 2));
}

function saveMessage(guildId, channelId, userId, role, content) {
  const key = `${guildId}:${channelId}`;
  if (!store.chat[key]) store.chat[key] = new Array();
  store.chat[key].push({ role, content, ts: Math.floor(Date.now() / 1000) });

  if (store.chat[key].length > 30) {
    store.chat[key] = store.chat[key].slice(-30);
  }
  saveStore();
}

function getRecentHistory(guildId, channelId, limit = 8) {
  const key = `${guildId}:${channelId}`;
  const history = store.chat[key] || new Array();
  return history.slice(-limit).map(({ role, content }) => ({ role, content }));
}

function clearChannelHistory(guildId, channelId) {
  const key = `${guildId}:${channelId}`;
  delete store.chat[key];
  saveStore();
}

function getOrCreateUser(userId, username) {
  if (!store.users[userId]) {
    store.users[userId] = {
      username,
      affinity: 0,
      snacks_given: 0,
      notes: 'Just met!'
    };
    saveStore();
  }
  return store.users[userId];
}

function updateUserLearning(userId, username, affinityDelta, newNote = null, incrementSnacks = false) {
  const user = getOrCreateUser(userId, username);
  user.username = username;
  user.affinity += affinityDelta;
  if (incrementSnacks) user.snacks_given += 1;
  if (newNote) user.notes = newNote;

  saveStore();
  return { affinity: user.affinity, snacks_given: user.snacks_given, notes: user.notes };
}

function getServerMood(guildId) {
  if (!store.server_state[guildId]) {
    store.server_state[guildId] = {
      mood: 'bubbly & happy',
      mood_reason: 'Just hanging out in the server!',
      updated_at: Math.floor(Date.now() / 1000)
    };
    saveStore();
  }
  return store.server_state[guildId];
}

function setServerMood(guildId, mood, reason) {
  store.server_state[guildId] = {
    mood,
    mood_reason: reason,
    updated_at: Math.floor(Date.now() / 1000)
  };
  saveStore();
}

function getRelationshipTag(affinity, userId = null) {
  if (userId === CREATOR_ID) return 'Beloved Creator (Made Yuna!)';
  if (affinity >= 50) return 'Certified Bestie (Adored)';
  if (affinity >= 15) return 'Close Friend';
  if (affinity >= 0) return 'Friendly Acquaintance';
  if (affinity >= -15) return "On Thin Ice (Hurt Yuna's feelings)";
  return 'Broccoli Traitor (Mean to Yuna)';
}

module.exports = {
  saveMessage,
  getRecentHistory,
  clearChannelHistory,
  getOrCreateUser,
  updateUserLearning,
  getServerMood,
  setServerMood,
  getRelationshipTag
};
