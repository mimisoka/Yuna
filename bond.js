const { SlashCommandBuilder } = require('discord.js');
const brain = require('../yunaBrain');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('bond')
    .setDescription('Check how much Yuna likes you (or someone else)!')
    .addUserOption((option) =>
      option.setName('user').setDescription('Who to check (defaults to you)')
    ),

  async execute(interaction) {
    const target = interaction.options.getUser('user') || interaction.user;
    const profile = brain.getOrCreateUser(target.id, target.username);
    const statusText = brain.getRelationshipTag(profile.affinity);

    await interaction.reply(
      `💖 **Yuna’s Bond with ${target.username}:**\n` +
      `• **Status:** ${statusText} *(Affection: ${profile.affinity})*\n` +
      `• **Snacks Fed:** ${profile.snacks_given}\n` +
      `• **What Yuna Remembers:** *${profile.notes}*`
    );
  }
};
