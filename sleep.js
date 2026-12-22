const { SlashCommandBuilder, PresenceUpdateStatus, ActivityType, MessageFlags } = require('discord.js');

const OWNER_ID = '800529713336287292';

module.exports = {
  data: new SlashCommandBuilder()
    .setName('sleep')
    .setDescription('Put Yuna to sleep or wake her up (Owner only)'),

  async execute(interaction) {
    if (interaction.user.id !== OWNER_ID) {
      return interaction.reply({
        content: '*yawns* you’re not my parent!—you can’t tell me when my bedtime is!!',
        flags: MessageFlags.Ephemeral
      });
    }

    // Toggle sleep flag stored directly on the client
    interaction.client.isAsleep = !interaction.client.isAsleep;

    if (interaction.client.isAsleep) {
      interaction.client.user.setPresence({
        status: PresenceUpdateStatus.Idle,
        activities: [{ name: 'zzz...', type: ActivityType.Custom }]
      });

      return interaction.reply({
        content: '*yawns softly and curls up with a blanket* nighty night... going to sleep now~ 💤',
        flags: MessageFlags.Ephemeral
      });
    } else {
      interaction.client.user.setPresence({
        status: PresenceUpdateStatus.Online,
        activities: [{ name: 'Cookies baking', type: ActivityType.Watching }]
      });

      return interaction.reply({
        content: '*stretches arms and rubs eyes* mmm... i’m awake!! hihi everyone~ ✨',
        flags: MessageFlags.Ephemeral
      });
    }
  }
};
