// Everything that is said or asked in the game. Edit freely. {n} = the player's name.
export const HOSTS = { green: 'HYPEMAN NIELS', purple: 'HYPEMAN ALBERT', pikpik: 'PIKI PIKI', birkir: 'BIRKIR BIRKIR' };

export const INTRO = [
  ['green', "HYPE HYPE!! Welcome to the NEW YEAR'S GAME! HYPE!"],
  ['pikpik', 'Piki piki!'],
  ['purple', 'Listen up! A hole has been ripped open between our world and the Monster Dimension!'],
  ['green', 'What was THAT?! Something crawled out. It is called PIKI PIKI! Tiny legs. Huge eyes. Ten thousand volts.'],
  ['pikpik', 'Piki piki! Piki piki!'],
  ['purple', 'We have to catch it and seal the hole before midnight, or there IS no new year! Hype hype!'],
  ['green', 'Find Piki Piki. Sneak up on it. But make sure it does NOT see you...'],
  ['purple', '...or it drops a THUNDER right on your head! HYPE!'],
];
export const AFTER_RUN = [
  ['green', 'YES! Great work! HYPE!'],
  ['purple', 'Now beat it in battle, so we can lock it inside a Catch Capsule!'],
  ['pikpik', 'Piki piki piki!'],
  ['green', 'Hurry up! Midnight is coming! HYPE HYPE!'],
];
export const AFTER_LOSS = [
  ['green', 'What the FUCK?! Hype?!'],
  ['purple', 'What have you DONE? You were supposed to BEAT Piki Piki!'],
  ['pikpik', 'Piki piki!'],
  ['green', 'This means the END OF THE WORLD! Hype hype hype HYPE!!'],
];
export const BIRKIR_SPEECH = [
  ['birkir', 'Hahahaha! Birkir birkir! How STUPID you all are!'],
  ['birkir', 'I will ERASE this dimension, and bring every last one of my monsters here! Haha! BIRKIR BIRKIR!'],
];
export const LAVA_SPEECH = [['birkir', 'Haha! Birkir birkir! So... you think you KNOW each other?']];
// When only one team is left. The last line is shouted while the portal swallows him.
export const FINALE = [
  ['birkir', 'Haha! Next question! It is... uh... wait.'],
  ['birkir', 'Oh dang. I have no more questions. I was NOT prepared for this scenario.'],
  ['birkir', 'Why is it suddenly so windy in here?'],
  ['birkir', 'Oh nooooo! BIRKIR BIRKIR!'],
];
export const RULES = [                     // what the board shows
  'The question is about one of you. That player types the TRUTH.',
  'A player from another team types a LIE.',
  'The partner picks the answer they think is true.',
  'Right: you win 70 coins. Wrong: you lose a life.',
  'Your turn to lie, and you have 100 coins? Challenge the other team to THUNDER ROULETTE.',
  'You have two lives. The last team hanging wins!',
];
export const RULES_TALK = [                // what the hosts say, and which line on the board lights up (0 = the first)
  ['green', "Hype hype! It's us! Live from outer space! Listen closely, because this could save your life.", -1],
  ['purple', "First, your team gets a question about one of you. If it's about you, type the true answer on your phone.", 0],
  ['green', "Meanwhile, somebody from another team types a lie. Make it a good one!", 1],
  ['purple', "Then your partner sees both answers, and has to choose the true one.", 2],
  ['green', "If you're right, you win seventy coins. If you're wrong, you lose a life, and you drop closer to the lava!", 3],
  ['purple', "When it's your turn to lie, and you have a hundred coins, you can challenge the other team to Thunder Roulette!", 4],
  ['green', "You have two lives, and the last team hanging wins. Good luck, everybody! Hype hype!", 5],
];
// Birkir Birkir's comments. {n} = the player's name. Keep {n} in every line: he says the name out loud.
export const RIGHT = [
  'Well, well. Back in one piece, {n}?',
  'You got lucky this time, {n}.',
  'Birkir... even a blind monster finds a snack, {n}.',
  'Correct. I hate it when that happens, {n}.',
  'Did you two practise this in the car, {n}?',
  'Fine! Take your filthy coins, {n}!',
  'Correct? I had already warmed up the lava for you, {n}!',
  'Ugh. True friendship, {n}. Disgusting. Birkir birkir!',
  'Impressive, {n}. Now do it without sweating.',
  'Right answer. Wrong haircut, {n}.',
  'You actually listen to each other? How creepy, {n}.',
  'Do not smile at me, {n}. I still have the lever.',
];
export const WRONG = [
  'WRONG! Birkir birkir! Have you two even met, {n}?',
  'Hahaha! And you call yourself a friend, {n}?',
  'Closer to the lava, {n}. It is lovely this time of year.',
  'Was that your real answer, {n}, or did you sit on your phone?',
  'Somebody is sleeping on the sofa tonight, {n}!',
  'I have eaten rocks that were smarter than you, {n}.',
  'Birkir birkir! That lie was terrible, and you STILL bought it, {n}!',
  'Do you smell that, {n}? That is your hair.',
  'Beautiful. Simply beautiful. Do it again, {n}!',
  'Your partner will remember this forever, {n}. So will I.',
  'I almost feel sorry for you, {n}. Almost. Haha!',
  'Next time, try using the OTHER half of your brain, {n}.',
];
export const LATE = ['Tick tock, {n}! Too slow! Birkir birkir!', 'Did you fall asleep, {n}? The lava did not!'];
export const DEN = ['Welcome to my back room. Birkir birkir. Nobody leaves without a shock.', 'Oh, I love this game! Six fuses. One of them is very, very angry.'];
export const DEN_SAFE = ['Click! How boring.', 'Nothing? Try again.', 'Not yet. Birkir birkir...', 'I can hear your heart from here.',
  'You are sweating on my table, {n}.', 'Lucky fingers, {n}. For now.', 'Boo! Haha! You jumped, {n}!', 'One fuse closer, {n}. Tick tock.', 'Still alive, {n}? How annoying.', 'Pull it like you mean it next time, {n}!'];
export const DEN_ZAP = ['BIRKIR BIRKIR! Crispy, {n}!', 'Hahaha! Medium rare, {n}!'];
export const ENDING = [
  ['purple', 'Ah... ah... ACHOO! Space is FREEZING. Hype...'],
  ['green', 'But you did it! Birkir fell back through the hole, and the hole is SEALED! *sniff* Hype!'],
  ['purple', 'Give it up for your champions... {w}! HYPE HYPE!'],
  ['green', 'HAPPY NEW YEAR! HYYYYPE!! ...Does anyone have a tissue?'],
];
export const ATTACKS = [
  ['PARTY POPPER BARRAGE', 'Loud. Colourful. Mostly paper.'], ['CORK CANNON', 'Aim away from the good glasses.'], ['SPARKLER SLASH', 'Leaves a very pretty wound.'],
  ['CONFETTI STORM', 'You will be cleaning this up until March.'], ['MIDNIGHT KICK', 'Exactly twelve kicks.'], ['MARZIPAN METEOR', 'Dense. Sweet. Devastating.'],
  ['KARAOKE SCREAM', 'The monster knows this song. It hates it.'], ['RESOLUTION PUNCH', 'Strong now. Gone by February.'], ['LEFTOVER BOMB', 'Do not ask how old it is.'], ['DISCO LASER', 'Stolen from a 1997 school dance.'],
];
export const CAPTIONS = { left: 'One player has no partner. Pick a team to join!' };

// [question on the TV, question for the player, three spare lies]
export const QUESTIONS = [
  ["What is {n}'s favourite colour?", 'What is your favourite colour?', ['Green', 'Purple', 'Black']],
  ["What is {n}'s favourite food?", 'What is your favourite food?', ['Sushi', 'Lasagne', 'Tacos']],
  ['What food does {n} refuse to eat?', 'What food do you refuse to eat?', ['Olives', 'Liver', 'Mushrooms']],
  ['What is {n} most afraid of?', 'What are you most afraid of?', ['Spiders', 'Heights', 'Being alone']],
  ['What would {n} buy first after winning the lottery?', 'What would you buy first after winning the lottery?', ['A house', 'A boat', 'A sports car']],
  ['Which country does {n} most want to visit?', 'Which country do you most want to visit?', ['Japan', 'Brazil', 'New Zealand']],
  ["What is {n}'s go-to karaoke song?", 'What is your go-to karaoke song?', ['Dancing Queen', 'Wonderwall', 'Barbie Girl']],
  ["What was {n}'s first job?", 'What was your first job?', ['Paper round', 'Dishwasher', 'Babysitter']],
  ['What does {n} do first in the morning?', 'What do you do first in the morning?', ['Check the phone', 'Drink coffee', 'Snooze']],
  ["What is {n}'s worst habit?", 'What is your worst habit?', ['Being late', 'Biting nails', 'Interrupting']],
  ['Which animal would {n} be?', 'Which animal would you be?', ['A cat', 'An otter', 'A bear']],
  ["What is {n}'s favourite film?", 'What is your favourite film?', ['Shrek', 'Titanic', 'The Matrix']],
  ['Which superpower would {n} choose?', 'Which superpower would you choose?', ['Flying', 'Invisibility', 'Time travel']],
  ["What is {n}'s favourite drink?", 'What is your favourite drink?', ['Cola', 'Beer', 'Iced coffee']],
  ["What is {n}'s dream job?", 'What is your dream job?', ['Astronaut', 'Rock star', 'Chef']],
  ['What did {n} want to be as a child?', 'What did you want to be as a child?', ['Firefighter', 'Vet', 'Footballer']],
  ["What is {n}'s favourite pizza topping?", 'What is your favourite pizza topping?', ['Pepperoni', 'Pineapple', 'Ham']],
  ['What always makes {n} angry?', 'What always makes you angry?', ['Slow walkers', 'Loud chewing', 'Traffic']],
  ['Who would {n} invite to dinner, dead or alive?', 'Who would you invite to dinner, dead or alive?', ['Grandma', 'Elvis', 'Einstein']],
  ["What is {n}'s hidden talent?", 'What is your hidden talent?', ['Juggling', 'Whistling', 'Impressions']],
  ["What is {n}'s favourite season?", 'What is your favourite season?', ['Summer', 'Autumn', 'Winter']],
  ['What one thing would {n} bring to a desert island?', 'What one thing would you bring to a desert island?', ['A knife', 'A phone', 'A pillow']],
  ['Which app does {n} use too much?', 'Which app do you use too much?', ['Instagram', 'TikTok', 'YouTube']],
  ["What is {n}'s favourite snack?", 'What is your favourite snack?', ['Crisps', 'Liquorice', 'Popcorn']],
  ["What is {n}'s New Year's resolution?", "What is your New Year's resolution?", ['Exercise more', 'Sleep more', 'Save money']],
  ['How many cups of coffee does {n} drink a day?', 'How many cups of coffee do you drink a day?', ['0', '2', '5']],
  ["What is {n}'s lucky number?", 'What is your lucky number?', ['7', '13', '42']],
  ["What is {n}'s favourite TV series?", 'What is your favourite TV series?', ['Friends', 'The Office', 'Breaking Bad']],
  ['Which chore does {n} hate the most?', 'Which chore do you hate the most?', ['Dishes', 'Laundry', 'Vacuuming']],
  ['What would {n} be famous for?', 'What would you be famous for?', ['Singing', 'A scandal', 'An invention']],
  ["What is {n}'s favourite ice cream flavour?", 'What is your favourite ice cream flavour?', ['Vanilla', 'Chocolate', 'Liquorice']],
  ['What was the last thing {n} bought online?', 'What was the last thing you bought online?', ['Shoes', 'A charger', 'A book']],
  ['What would {n} name a pet monster?', 'What would you name a pet monster?', ['Steve', 'Fluffy', 'Destroyer']],
  ["What is {n}'s favourite band or artist?", 'What is your favourite band or artist?', ['ABBA', 'Queen', 'Metallica']],
  ['What time does {n} go to bed on a weekday?', 'What time do you go to bed on a weekday?', ['22:00', '23:30', '01:00']],
  ["What is {n}'s favourite board game?", 'What is your favourite board game?', ['Monopoly', 'Chess', 'Ludo']],
  ["Which decade fits {n}'s soul best?", 'Which decade fits your soul best?', ['The 70s', 'The 80s', 'The 90s']],
  ['What did {n} last cry over?', 'What did you last cry over?', ['A film', 'Onions', 'A football match']],
  ["What is {n}'s favourite sport?", 'What is your favourite sport?', ['Football', 'Handball', 'Darts']],
  ["What is {n}'s favourite smell?", 'What is your favourite smell?', ['Fresh bread', 'Rain', 'Petrol']],
  ['What would {n} order at a fast food place?', 'What would you order at a fast food place?', ['Nuggets', 'A cheeseburger', 'Just fries']],
  ['What was {n} known for at school?', 'What were you known for at school?', ['Being late', 'Being loud', 'Good grades']],
  ["What is {n}'s favourite holiday tradition?", 'What is your favourite holiday tradition?', ['The food', 'The presents', 'The fireworks']],
  ['Which language would {n} love to speak?', 'Which language would you love to speak?', ['Spanish', 'Japanese', 'Italian']],
  ['What would {n} do in a zombie apocalypse?', 'What would you do in a zombie apocalypse?', ['Hide', 'Fight', 'Become a zombie']],
  ["What is {n}'s guilty pleasure?", 'What is your guilty pleasure?', ['Reality TV', 'Eating in bed', 'Singing in the shower']],
  ["What is {n}'s dream car?", 'What is your dream car?', ['A Porsche', 'A camper van', 'A Tesla']],
  ['What can {n} not leave the house without?', 'What can you not leave the house without?', ['Headphones', 'Lip balm', 'Coffee']],
];
export const TEAM_NAMES = ['Volt Vandals', 'The Sparklers', 'Lava Lovers', 'Hype Machine', 'Low Poly Legends', 'Cork Commandos'];
export const BOT_NAMES = ['Pixel', 'Turbo', 'Disco', 'Nugget', 'Vera', 'Bongo', 'Kiki', 'Zorro', 'Lasse', 'Mango', 'Rocket', 'Frida'];
