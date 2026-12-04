// WordloomWords — the clue deck. Every entry is an original clue written
// for this game; every answer is 4-8 capital letters, A-Z only, unique.
// The loom picks answers from this deck in seeded-shuffled order.
(function (root) {
  'use strict';

  var DECK = [
    // Animals
    { answer: 'ELEPHANT', clue: 'The largest land animal, with a trunk', category: 'ANIMALS' },
    { answer: 'GIRAFFE', clue: 'Tallest animal, nibbles leaves from treetops', category: 'ANIMALS' },
    { answer: 'PENGUIN', clue: 'Flightless bird that waddles on the ice', category: 'ANIMALS' },
    { answer: 'DOLPHIN', clue: 'Clever sea mammal that clicks and whistles', category: 'ANIMALS' },
    { answer: 'OCTOPUS', clue: 'Eight-armed sea creature with three hearts', category: 'ANIMALS' },
    { answer: 'LEOPARD', clue: 'Spotted big cat, a fast climber', category: 'ANIMALS' },
    { answer: 'TURTLE', clue: 'Slow reptile that carries its home', category: 'ANIMALS' },
    { answer: 'RABBIT', clue: 'Long-eared hopper that loves carrots', category: 'ANIMALS' },
    { answer: 'MONKEY', clue: 'Tree-swinging primate with a tail', category: 'ANIMALS' },
    { answer: 'PANDA', clue: 'Black-and-white bamboo eater', category: 'ANIMALS' },
    { answer: 'TIGER', clue: 'Striped big cat of Asia', category: 'ANIMALS' },
    { answer: 'EAGLE', clue: 'Sharp-eyed bird of prey', category: 'ANIMALS' },
    // Food
    { answer: 'BANANA', clue: 'Yellow fruit monkeys love to peel', category: 'FOOD' },
    { answer: 'CHEESE', clue: 'Made from milk, melted on pizza', category: 'FOOD' },
    { answer: 'CARROT', clue: 'Orange root that rabbits love', category: 'FOOD' },
    { answer: 'COOKIE', clue: 'Sweet baked treat with chocolate chips', category: 'FOOD' },
    { answer: 'PIZZA', clue: 'Cheesy flatbread with toppings', category: 'FOOD' },
    { answer: 'PASTA', clue: 'Italian noodles served in sauce', category: 'FOOD' },
    { answer: 'HONEY', clue: 'Golden sweetness made by bees', category: 'FOOD' },
    { answer: 'APPLE', clue: 'Fruit that keeps the doctor away', category: 'FOOD' },
    { answer: 'BREAD', clue: 'Baked staple, sliced for sandwiches', category: 'FOOD' },
    { answer: 'MANGO', clue: 'Sweet tropical stone fruit', category: 'FOOD' },
    // Nature
    { answer: 'FOREST', clue: 'A large area covered with trees', category: 'NATURE' },
    { answer: 'RIVER', clue: 'Flowing water that runs to the sea', category: 'NATURE' },
    { answer: 'OCEAN', clue: 'Vast salty water covering most of Earth', category: 'NATURE' },
    { answer: 'MOUNTAIN', clue: 'Very high land that climbers ascend', category: 'NATURE' },
    { answer: 'DESERT', clue: 'Dry sandy land with little rain', category: 'NATURE' },
    { answer: 'VOLCANO', clue: 'Mountain that erupts with lava', category: 'NATURE' },
    { answer: 'MEADOW', clue: 'Grassy field full of wildflowers', category: 'NATURE' },
    { answer: 'ISLAND', clue: 'Land surrounded by water', category: 'NATURE' },
    { answer: 'SUNSET', clue: 'The sun sinking below the horizon', category: 'NATURE' },
    { answer: 'RAINBOW', clue: 'Arc of colours after the rain', category: 'NATURE' },
    // Home
    { answer: 'KITCHEN', clue: 'The room where meals are cooked', category: 'HOME' },
    { answer: 'BEDROOM', clue: 'The room with a bed for sleeping', category: 'HOME' },
    { answer: 'LANTERN', clue: 'Portable light carried in a glass case', category: 'HOME' },
    { answer: 'CANDLE', clue: 'Wax stick that burns with a flame', category: 'HOME' },
    { answer: 'MIRROR', clue: 'Glass that shows your reflection', category: 'HOME' },
    { answer: 'PILLOW', clue: 'Soft cushion you rest your head on', category: 'HOME' },
    // Body & music & sport & space & weather
    { answer: 'ELBOW', clue: 'Joint in the middle of your arm', category: 'BODY' },
    { answer: 'SHOULDER', clue: 'Joint where your arm meets your body', category: 'BODY' },
    { answer: 'GUITAR', clue: 'Six-string instrument you strum', category: 'MUSIC' },
    { answer: 'PIANO', clue: 'Instrument with black and white keys', category: 'MUSIC' },
    { answer: 'VIOLIN', clue: 'Small string instrument played with a bow', category: 'MUSIC' },
    { answer: 'SOCCER', clue: 'Game played by kicking a ball into a goal', category: 'SPORT' },
    { answer: 'TENNIS', clue: 'Racket game played over a net', category: 'SPORT' },
    { answer: 'ROCKET', clue: 'Vehicle that blasts off into space', category: 'SPACE' },
    { answer: 'PLANET', clue: 'Earth is one; it orbits a star', category: 'SPACE' },
    { answer: 'COMET', clue: 'Icy space rock with a glowing tail', category: 'SPACE' },
    { answer: 'BREEZE', clue: 'A gentle wind on a warm day', category: 'WEATHER' },
    { answer: 'STORM', clue: 'Wild weather with rain and thunder', category: 'WEATHER' }
  ];

  var api = { DECK: DECK };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WordloomWords = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
