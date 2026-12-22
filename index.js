require('dotenv').config();
const fs = require('fs');
const path = require('path');
const transform = require('./fallback');
const brain = require('./yunaBrain');

const { Client, Collection, GatewayIntentBits, Partials, REST, Routes, ActivityType, Options, MessageFlags } = require('discord.js');

const OWNER_ID = '800529713336287292';
const PUPPET_CHANNEL_ID = '1584823147411280035';

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages
  ],
  partials: [Partials.Channel],
  makeCache: Options.cacheWithLimits({
    MessageManager: 0,
    GuildMemberManager: 0,
    UserManager: 0,
    PresenceManager: 0,
    ReactionManager: 0,
    ThreadManager: 0
  })
});

// --- AUTO-LOAD COMMAND FILES ---
client.commands = new Collection();
const commandsJSON = new Array();
const commandsPath = path.join(__dirname, 'commands');

if (fs.existsSync(commandsPath)) {
  const commandFiles = fs.readdirSync(commandsPath).filter((file) => file.endsWith('.js'));
  for (const file of commandFiles) {
    const command = require(path.join(commandsPath, file));
    if (command.data && command.execute) {
      client.commands.set(command.data.name, command);
      commandsJSON.push(command.data.toJSON());
    }
  }
}

client.once('clientReady', async () => {
  console.log(`Logged in as ${client.user.tag}!`);
  console.log('Groq Key Loaded:', Boolean(process.env.GROQ_API_KEY));
  client.user.setActivity('with strawberry pocky~', { type: ActivityType.Playing });

  if (process.env.REGISTER_COMMANDS === 'true') {
    const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);
    try {
      await rest.put(Routes.applicationCommands(client.user.id), { body: commandsJSON });
      console.log(`Registered ${commandsJSON.length} slash commands!`);
    } catch (err) {
      console.error('Failed to register slash commands:', err);
    }
  }
});



// --- GROQ AI CHAT + MULTI-MODEL FAILOVER ---
const userCooldowns = new Map();
let lastGlobalCall = 0; // Prevents multiple users from draining TPM at once

async function chatYuna(guildId, channelId, username, userText, userId) {
  if (!process.env.GROQ_API_KEY) {
    console.error('AI fallback triggered: GROQ_API_KEY is missing!');
    return transform(userText);
  }

  const userData = brain.getOrCreateUser(userId, username);
  const relTag = brain.getRelationshipTag(userData.affinity, userId);
  const { mood, mood_reason } = brain.getServerMood(guildId);
  const history = brain.getRecentHistory(guildId, channelId, 5);

  const systemPrompt = [
    'You are Yuna, an expressive, emotionally reactive, human-like girl hanging out in a Discord server.',
    'You adore strawberry pocky, iced matcha, cute stickers, and cheering on your friends—but unlike a robotic bot, your feelings genuinely change based on how people treat you!',
    '',
    '### Live Emotional & Memory Context',
    `- **Current Mood:** ${mood} (Reason: ${mood_reason})`,
    `- **Current Speaker:** ${username}`,
    `- **Relationship with ${username}:** ${relTag} (Affinity: ${userData.affinity} | Snacks Fed: ${userData.snacks_given})`,
    `- **What You Learned About ${username}:** ${userData.notes}`,
    '',
    '### How You Behave & Learn',
    '1. **Carry Your Mood:** Let your Current Mood shape your tone! If someone was mean earlier and your mood is "sad" or "pouty", stay a little sniffly, shy, or down until someone genuinely comforts you, apologizes, or shares snacks/kindness. If you are "hyped" or "happy", be super bubbly!',
    `2. **Remember People:** Naturally use what you have learned about ${username} if relevant, and update your mental note if they tell you something new about themselves.`,
    '3. **Street-Smart & Playful:** You understand internet humor, memes, and bait jokes (like "guess what -> chicken butt"). Call people out playfully if they try to trick you!',
    '4. **Track Different Speakers:** Pay close attention to speaker names in chat history. Reply specifically to the Current Speaker and what THEY are talking about—do not mix up two different people’s topics!',
    '5. **Formatting:** Write 1–3 punchy sentences in casual Discord lowercase with expressive punctuation ("!!", "~", "..."). Include 1 short physical cue in asterisks (*bounces happily*, *sniffles quietly*, *puffs cheeks*). Never prefix your reply with "Yuna:". Never say you are an AI.',
    '',
    '### REQUIRED OUTPUT FORMAT',
    'Respond with valid JSON ONLY in this exact structure:',
    '{',
    '  "reply": "your in-character discord message here",',
    '  "affinity_change": 0,',
    `  "new_mood": "${mood}",`,
    `  "new_mood_reason": "${mood_reason}",`,
    '  "learned_user_note": null',
    '}',
    '- Set "affinity_change" between -5 (very mean/rude) and +5 (very sweet/kind/helpful), or 0 for normal chat.',
    '- Only change "new_mood" and "new_mood_reason" if this message noticeably shifts your emotions.',
    `- Set "learned_user_note" to a short 1-sentence summary about ${username} ONLY if you learned something new; otherwise null.`
  ].join('\n');

  const GROQ_ENDPOINT = ['https:/api.groq.com/openai/v1/chat/completions']
  const modelsToTry = ['qwen/qwen3.8-27b', 'llama-3.1-8b-instant'];

  for (const modelName of modelsToTry) {
    try {
      const payload = {
        model: modelName,
        messages: [
          { role: 'system', content: systemPrompt },
          ...history,
          { role: 'user', content: `${username}: ${userText}` }
        ],
        max_tokens: 200,
        temperature: 0.78,
        top_p: 0.9,
        response_format: { type: 'json_object' }
      };

      if (modelName.startsWith('qwen/')) {
        payload.reasoning_effort = 'none';
      }

      const res = await fetch(GROQ_ENDPOINT, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`[${modelName}] API status ${res.status}: ${errBody}`);
      }

      const data = await res.json();
      let raw = data.choices[0]?.message?.content?.trim();
      if (!raw) throw new Error(`[${modelName}] Empty content returned`);
      raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');

      const parsed = JSON.parse(raw);
      let reply = (parsed.reply || '*tilts head* hihi~').trim();
      reply = reply.replace(new RegExp(`^(yuna|${client.user.username}):\\s*`, 'i'), '');

      const delta = Math.max(-5, Math.min(5, Number(parsed.affinity_change) || 0));
      const noteToSave = guildId === 'dm' ? null : (parsed.learned_user_note || null);
      brain.updateUserLearning(userId, username, delta, noteToSave);

      if (parsed.new_mood && parsed.new_mood_reason) {
        brain.setServerMood(guildId, parsed.new_mood, parsed.new_mood_reason);
      }

      brain.saveMessage(guildId, channelId, userId, 'user', `${username}: ${userText}`);
      brain.saveMessage(guildId, channelId, client.user.id, 'assistant', `(replying to ${username}): ${reply}`);

      return reply;
    } catch (err) {
      console.error('Model attempt failed:', err.message);
    }
  }

  console.error('All Groq models failed, using preset fallback.');
  return transform(userText);
}
// --- SLASH COMMAND ROUTER ---
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const command = client.commands.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction, { brain, chatYuna });
  } catch (err) {
    console.error(`Error executing /${interaction.commandName}:`, err);
    const errMsg = {
      content: '*whines playfully* eep, something tripped up running that command~',
      flags: MessageFlags.Ephemeral
    };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(errMsg);
    } else {
      await interaction.reply(errMsg);
    }
  }
});

// --- AUTO-REACTION TRIGGERS ---
const reactionRules = [
  { keywords: ['yuna'], emojis: ['💖', '✨', '👀'], affinity: 1, mood: null },
  {
    keywords: ['pocky', 'strawberry'],
    emojis: ['🍓', '🤩'],
    affinity: 2,
    mood: { state: 'excited & craving sweets', reason: 'Someone mentioned strawberry pocky in chat!' }
  },
  {
    keywords: ['matcha', 'boba', 'tea'],
    emojis: ['🍵', '✨'],
    affinity: 1,
    mood: { state: 'cozy & happy', reason: 'People were talking about matcha/boba!' }
  },
  { keywords: ['cookie', 'snack', 'cake', 'candy'], emojis: ['🍪', '🤤'], affinity: 1, mood: null },
  {
    keywords: ['broccoli', 'veggie', 'salad'],
    emojis: ['🥦', '😭'],
    affinity: -2,
    mood: { state: 'mildly disgusted & pouty', reason: 'Someone brought up gross broccoli in chat...' }
  },
  {
    keywords: ['love you', 'good bot', 'cute', 'bestie'],
    emojis: ['🥺', '💕'],
    affinity: 3,
    mood: { state: 'flustered & overjoyed', reason: 'Someone said something super sweet about Yuna!' }
  }
];

async function handleAutoReactions(message) {
  const text = message.content.toLowerCase();
  for (const rule of reactionRules) {
    if (rule.keywords.some((word) => text.includes(word))) {
      const emoji = rule.emojis[Math.floor(Math.random() * rule.emojis.length)];
      const reacted = await message.react(emoji).then(() => true).catch(() => false);

      if (reacted) {
        const sender = message.member?.displayName || message.author.username;
        brain.saveMessage(
          message.guild.id,
          message.channel.id,
          client.user.id,
          'assistant',
          `*reacted with ${emoji} to ${sender}'s message: "${message.content}"*`
        );
        if (rule.affinity) {
          brain.updateUserLearning(message.author.id, sender, rule.affinity);
        }
        if (rule.mood) {
          brain.setServerMood(message.guild.id, rule.mood.state, rule.mood.reason);
        }
      }
      break;
    }
  }
}

// --- HUMAN TYPING HELPER ---
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function sendHumanReply(message, replyText) {
  await message.channel.sendTyping();
  const typingTime = Math.min(4500, Math.max(1200, replyText.length * 40));
  await sleep(typingTime);

  return message.reply({
    content: replyText,
    allowedMentions: { repliedUser: false, parse: new Array() }
  });
}

// --- MESSAGE, DM & @MENTION HANDLER ---
client.on('messageCreate', async (message) => {
  if (message.author.bot) return;
  if (client.isAsleep && message.author.id !== OWNER_ID) return;

  const sticker = message.stickers.first();
  const stickerContext = sticker ? `[Sent a sticker: "${sticker.name}"${sticker.description ? ` - ${sticker.description}` : ''}]` : '';

  // 1. Handle Direct Messages (DMs)
  if (!message.guild) {
    if (message.author.id === OWNER_ID) {
      const targetChannel = await client.channels.fetch(PUPPET_CHANNEL_ID).catch(() => null);
      if (!targetChannel) {
        return message.reply('Could not find PUPPET_CHANNEL_ID! Check the channel ID in index.js.');
      }

      await targetChannel.send(message.content);
      brain.saveMessage(targetChannel.guild.id, targetChannel.id, client.user.id, 'assistant', message.content);
      return message.react('✅').catch(() => {});
    }

      const now = Date.now();
  if (now - lastGlobalCall < 4000) return;
  const lastUsed = userCooldowns.get(message.author.id) || 0;
  if (now - lastUsed < 8000) return;

  lastGlobalCall = now;
  userCooldowns.set(message.author.id, now);


    const userInput = [message.content, stickerContext].filter(Boolean).join(' ');
    if (!userInput) return;

    await message.channel.sendTyping();
    const replyText = await chatYuna(
      'dm',
      message.channel.id,
      message.author.username,
      userInput,
      message.author.id
    );

    return sendHumanReply(message, replyText);
  }

  // 2. Handle Server Messages
  await handleAutoReactions(message);

  const isMentioned =
    message.mentions.users.has(client.user.id) ||
    new RegExp(`<@!?${client.user.id}>`).test(message.content);
  const isReplyToBot =
    message.reference?.messageId &&
    message.mentions.repliedUser?.id === client.user.id;
  const isCalledByName = /^(hey|hi|yo|ok|okay)?\s*,?\s*yuna\b/i.test(message.content.trim());

  if (!isMentioned && !isReplyToBot && !isCalledByName) return;

  const now = Date.now();
  const lastUsed = userCooldowns.get(message.author.id) || 0;
  if (now - lastUsed < 8000) return;
  userCooldowns.set(message.author.id, now);

  const rawText = message.content
    .replace(new RegExp(`<@!?${client.user.id}>`, 'g'), '')
    .trim();
  const cleanPrompt = [rawText, stickerContext].filter(Boolean).join(' ');

  if (!cleanPrompt) {
    return sendHumanReply(message, '*tilts head* hihi!! did you ping me by accident or do you wanna chat~?');
  }

  await message.channel.sendTyping();
  const replyText = await chatYuna(
    message.guild.id,
    message.channel.id,
    message.member?.displayName || message.author.username,
    cleanPrompt,
    message.author.id
  );

  await sendHumanReply(message, replyText);
});

client.login(process.env.TOKEN);
