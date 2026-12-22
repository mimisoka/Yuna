const { SlashCommandBuilder } = require('discord.js');
const brain = require('../yunaBrain');

const snackData = {
  pocky: {
    points: 15,
    mood: 'overjoyed & bubbly',
    reason: 'Someone just fed Yuna strawberry pocky!',
    replies: [
      '***STRAWBERRY POCKY?!*** you literally just became my favorite person in the whole server!! *nom nom nom*~ ',
      'AHHH MY FAVORITE!! ehehe~, thank you so much, i owe you infinite headpats now!! :p'
    ]
  },
  matcha: {
    points: 12,
    mood: 'warm & energized',
    reason: 'Sipping on delicious iced matcha!',
    replies: [
      'iced matcha!! immaculate taste, 10/10, you are officially a VIP~',
      'ooh, how did you know i was craving matcha?! you’re the best!! :D'
    ]
  },
  cookie: {
    points: 10,
    mood: 'cozy & happy',
    reason: 'Munching on a warm chocolate chip cookie!',
    replies: [
      'warm cookie!! you’re spoiling me so much today~ :p',
      'for me?! ehehe, i’m gonna guard this cookie with my life!!'
    ]
  },
  broccoli: {
    points: -20,
    mood: 'pouty & betrayed',
    reason: 'Someone tried to feed Yuna raw broccoli...',
    replies: [
      '...is that... broccoli?! *pouts dramatically and hides behind hands* why are you bullying me like this?! :C',
      ' i asked for snacks, not tree-shaped punishment!! bring pocky to fix this immediately!!'
    ]
  }
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('pocky')
    .setDescription('Feed Yuna a snack :p')
    .addStringOption((option) =>
      option
        .setName('snack')
        .setDescription('Pick what to give Yuna')
        .setRequired(true)
        .addChoices(
          { name: ' Strawberry Pocky', value: 'pocky' },
          { name: ' Iced Matcha', value: 'matcha' },
          { name: ' Chocolate Chip Cookie', value: 'cookie' },
          { name: ' Raw Broccoli', value: 'broccoli' }
        )
    ),

  async execute(interaction) {
    const choice = interaction.options.getString('snack');
    const snack = snackData[choice];
    const reply = snack.replies[Math.floor(Math.random() * snack.replies.length)];

    // Update affinity + increment snacks_given in SQLite
    const updatedUser = brain.updateUserLearning(
      interaction.user.id,
      interaction.user.username,
      snack.points,
      null,
      true // increment snacks_given
    );

    // Shift Yuna's live server mood!
    if (interaction.guildId) {
      brain.setServerMood(interaction.guildId, snack.mood, snack.reason);
    }

    await interaction.reply(
      `**${interaction.user.username}** gave Yuna a snack! *(Affection: **${updatedUser.affinity}**)*\n${reply}`
    );
  }
};
