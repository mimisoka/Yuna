// this when the bot ded - it say dis stuff
const fallbackReplies = [
  "*snores* h..Huh? im tryna sleep...",
  "W-What?! Say that again later, I'm busy right now...!",
  "Give me a second! Ill be there in a second~!!",
  "I'm not ignoring you or anything, just a bit busy...!"
];

module.exports = () => {
  return fallbackReplies[Math.floor(Math.random() * fallbackReplies.length)];
};
