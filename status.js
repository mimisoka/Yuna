const { SlashCommandBuilder, ActivityType, MessageFlags } = require('discord.js');

const OWNER_ID = '800529713336287292';

module.exports = {
  data: new SlashCommandBuilder()
    .setName('status')
    .setDescription('Change Yuna’s Discord status')
    .addStringOption((option) =>
      option
        .setName('type')
        .setDescription('What Yuna is doing')
        .setRequired(true)
        .addChoices(
          { name: 'Playing', value: 'Playing' },
          { name: 'Watching', value: 'Watching' },
          { name: 'Listening to', value: 'Listening' },
          { name: 'Competing in', value: 'Competing' }
        )
    )
    .addStringOption((option) =>
      option
        .setName('text')
        .setDescription('The status message (e.g. "with strawberry pocky~")')
        .setRequired(true)
        .setMaxLength(100)
    ),

  async execute(interaction) {
    if (interaction.user.id !== OWNER_ID) {
      return interaction.reply({
        content: '*nu-uh!! only my creator gets to mess with my status~',
        flags: MessageFlags.Ephemeral
      });
    }

    const typeChoice = interaction.options.getString('type');
    const text = interaction.options.getString('text');

    const activityMap = {
      Playing: ActivityType.Playing,
      Watching: ActivityType.Watching,
      Listening: ActivityType.Listening,
      Competing: ActivityType.Competing
    };

    interaction.client.user.setActivity(text, { type: activityMap[typeChoice] });

    await interaction.reply({
      content: `*sparkles* status updated!! now showing: **${typeChoice} ${text}**~`,
      flags: MessageFlags.Ephemeral
    });
  }
};
