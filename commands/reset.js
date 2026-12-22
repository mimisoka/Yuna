const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const brain = require('../yunaBrain');

const OWNER_ID = '800529713336287292';

module.exports = {
  data: new SlashCommandBuilder()
    .setName('reset')
    .setDescription('Wipe Yuna’s short-term memory in this channel (Mods/Owner only)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  async execute(interaction) {
    const isOwner = interaction.user.id === OWNER_ID;
    const isMod = interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages);

    if (!isOwner && !isMod) {
      return interaction.reply({
        content: '*puffs cheeks* nu-uh!! only my creator or server mods can wipe my memory~',
        flags: MessageFlags.Ephemeral
      });
    }

    brain.clearChannelHistory(interaction.guildId, interaction.channelId);

    await interaction.reply({
      content: '*sparkles* all cleared! fresh start, let’s gooo~',
      flags: MessageFlags.Ephemeral
    });
  }
};
