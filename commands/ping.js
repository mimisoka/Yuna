const { SlashCommandBuilder, MessageFlags } = require('discord.js');

const fallbackReplies = [
  '*bounces excitedly* HIIII!! i was literally just hoping someone would ping me!!',
  '*sparkles* present and accounted for!! what are we doing today?!',
  '*waves both hands* pong!! ehehe, you called~?',
  '*claps hands* yay, attention!! i am 100% awake and ready to help!!'
];

let isPingCooldown = false;

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Check if Yuna is awake!'),

  async execute(interaction, { chatYuna }) {
    if (isPingCooldown) {
      return interaction.reply({
        content: '*eheh~* too fast, give it a couple seconds~',
        flags: MessageFlags.Ephemeral
      });
    }

    isPingCooldown = true;
    setTimeout(() => { isPingCooldown = false; }, 5000);

    await interaction.deferReply();

    try {
      const reply = await chatYuna(
        interaction.guildId,
        interaction.channelId,
        interaction.member?.displayName || interaction.user.username,
        '(just poked you with /ping to see if you are awake!)',
        interaction.user.id
      );

      await interaction.editReply(reply);
    } catch (err) {
      const randomReply = fallbackReplies[Math.floor(Math.random() * fallbackReplies.length)];
      await interaction.editReply(randomReply);
    }
  }
};
