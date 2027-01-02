// All projects of the black print. A new project is one entry here, plus one film and its first picture: its section, its
// drawing and the link on top follow by themselves. The album has pages of its own.
//
//   film      in site/films/, and `picture` is its first frame. `screen` is the size of the
//             app in it, in the pixels that the app itself sees
//   line      optional: one line with a smile, under what it is
//   links     live: only when a stranger can open it
//   layers    from what you see down to the data, 2 to 5. `parts` are real names from the code,
//             `draw` says how they hang together: "path" (a request goes along), "tables" or "parts"
//   code      in a layer, optional: 5 to 15 real lines behind one of its parts, from the file at `commit`
//   action    optional: one thing a person does. The first step shows all of its result on the screen: `film` plays from
//             one second to another, or `later` is a film that takes the place of the first one. The other steps go the
//             same way again through the layers (1 is the top). A step stands on a `part`, or on the screen `at` a place
//             (0 to 1 across, 0 to 1 down), and `code` is the real name or address of it
//   detail    optional: one hard thing to play with, drawn by the file of its `kind` in details/. `note` is an optional line
//             under it, for who writes code
//   hardPart  optional: a real problem, and how it was solved
//   proof     optional: one number, and in its `label` where it comes from
export const projects = [
  {
    id: 'meanwhile',
    name: 'Meanwhile',
    about:
      'The real Earth as it is right now, calm like a screensaver: day and night, the clouds, and live cameras all over the world.',
    film: 'films/meanwhile/globe-day.mp4',
    picture: 'black-print/img/meanwhile/globe-day.webp',
    pictureText: 'The Earth from space: day over America, clouds, and small blue dots for the live cameras',
    screen: { width: 1080, height: 748 },
    links: { live: 'https://alp.isik.no/meanwhile/', code: 'https://github.com/alp-isik/meanwhile' },
    commit: '7bfdbdf4035c849ecf397603fa5b493ad3cfab86',
    layers: [
      {
        name: 'What you see',
        text: 'The Earth, with blue dots where the live cameras stand. After 10 quiet seconds the buttons go away.',
        tools: ['JavaScript', 'Vite'],
      },
      {
        name: 'The light',
        text: 'The graphics card works out the day, the night, the clouds and the snow for every pixel.',
        tools: ['three.js', 'WebGL 2'],
        draw: 'parts',
        parts: ['day', 'twilight', 'night', 'clouds', 'snow'],
      },
      {
        name: 'The world',
        text: 'Finds where the sun and the moon stand, the place you search, and the weather there.',
        tools: ['JavaScript'],
        draw: 'parts',
        parts: ['sun', 'moon', 'search', 'weather', 'tour'],
        code: {
          part: 'sun',
          file: 'src/globe/sky/sun.js',
          from: 29,
          why: 'Where is the sun right now? The days since the year 2000 go in, and out comes the place on Earth that has it straight overhead. The day, the night and the city lights of the globe follow from it.',
          text: `export function getSunPoint(date) {
  const days = getDays(date);
  const meanLongitude = 280.46 + 0.9856474 * days;
  const anomaly = (357.528 + 0.9856003 * days) * DEGREES;
  const along = meanLongitude + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly);
  return getPointUnder(date, along, 0);
}`,
        },
      },
      {
        name: 'The data',
        text: 'Maps and 65,000 places, built once from open data. The cameras and the weather come live, and one small server part keeps a secret key.',
        tools: ['Node.js', 'Python'],
        draw: 'parts',
        parts: ['earth', 'lights', 'snow maps', 'places', 'cameras'],
      },
    ],
    detail: {
      kind: 'globe',
      title: 'Where is it night right now?',
      text: 'This is the Earth at this minute. Play one day, and watch the night go around it.',
      note: 'The line between day and night is stored nowhere. It is worked out from the date and the time, with the same formulas as in the app.',
    },
    hardPart: {
      problem: 'Sharp maps of the whole Earth are heavy, and nobody wants to wait in front of a black screen.',
      answer:
        'So a small Earth stands there first. Then the fine one takes its place, the clouds come, and the land gets sharp only where you look.',
    },
    proof: {
      label: 'Measured',
      text: 'the first maps weigh 40 KB together. The fine ones weigh 640 KB, and come after them.',
    },
    action: {
      name: 'Turn to the night side',
      steps: [
        {
          layer: 1,
          at: [0.47, 0.36],
          text: 'It is day in America. At the same moment it is night in Europe, and its cities shine. Here is how the globe knows.',
          later: { film: 'films/meanwhile/globe-night.mp4', picture: 'black-print/img/meanwhile/globe-night.webp' },
        },
        {
          layer: 4,
          part: 'lights',
          text: 'The lights of the cities are a map that NASA made of the Earth at night.',
        },
        {
          layer: 3,
          part: 'sun',
          text: 'From the date and the time, the app works out where the sun stands straight overhead.',
          code: 'getSunPoint',
        },
        {
          layer: 2,
          part: 'night',
          text: 'The graphics card asks for every pixel: how high is the sun here? Where it is down, the lights come on.',
        },
        {
          layer: 1,
          at: [0.47, 0.36],
          text: 'The same Earth at the same moment, seen from its other side.',
        },
      ],
    },
  },
  {
    id: 'chorelog',
    name: 'ChoreLog',
    about:
      'An app for the chores at home, on a phone or a computer. One tap logs a chore, you earn points, and everyone sees who did what.',
    film: 'films/chorelog/list-night.mp4',
    picture: 'img/chorelog/list-night.webp',
    pictureText: 'The list of chores on a phone, with a round button to log each one',
    screen: { width: 390, height: 742 },
    line: 'So who took out the trash? Now there is proof.',
    links: { code: 'https://github.com/alp-isik/chorelog' },
    commit: '067e1a20aea4ba366e3210b1784ee1ded5818efa',
    layers: [
      {
        name: 'What you see',
        text: 'One app for the phone and the computer, in light and dark mode. One tap logs a chore, with Undo right there.',
        tools: ['React', 'Tailwind CSS'],
      },
      {
        name: 'The logic',
        text: 'Keeps each log on the phone until the server has it, also after a reload.',
        tools: ['React Router', 'Vite'],
        draw: 'parts',
        parts: ['Chores', 'Points', 'History', 'People'],
      },
      {
        name: 'The server',
        text: 'Checks who you are and what you may do, then saves the chore.',
        tools: ['Node.js', 'Express', 'JWT'],
        draw: 'path',
        parts: ['routes', 'middleware', 'controllers', 'services', 'models'],
        code: {
          part: 'services',
          file: 'backend/services/log.js',
          from: 22,
          why: 'On a bad connection the same chore can arrive twice. This finds the first one, so it counts once. Do two tries come at the same moment? Then the database itself refuses the second one: that is the code of “logs”.',
          text: `// The log this person sent before with the same requestId, or null: its answer got lost, and
// the app tries again.
async function findSentLog(currentUser, choreId, requestId) {
  if (typeof requestId !== 'string') {
    return null
  }
  return Log.findOne({
    where: { userId: currentUser.id, choreId, requestId },
    include: logIncludes(currentUser.householdId),
  })
}`,
        },
      },
      {
        name: 'The data',
        text: 'Who did what, and when. The points are worked out fresh each time, never stored.',
        tools: ['MySQL', 'Sequelize'],
        draw: 'tables',
        parts: ['users', 'households', 'chores', 'chore options', 'logs', 'categories'],
        code: {
          part: 'logs',
          file: 'backend/models/Log.js',
          from: 35,
          why: 'When two tries arrive at the same moment, the database itself refuses the second one.',
          text: `      {
        name: 'logs_request',
        unique: true,
        fields: ['userId', 'choreId', 'requestId'],
      },`,
        },
      },
    ],
    detail: {
      kind: 'double-log',
      title: 'Sent twice. Does it count twice?',
      text: 'Log a chore. The signal drops, so your phone has to send it again. Watch the two numbers.',
      note: 'Both tries carry the same random id, so the server finds the chore that it already has. Tested with more than 700 tests of the server, on a real database.',
    },
    action: {
      name: 'Log a chore',
      steps: [
        {
          layer: 1,
          at: [0.89, 0.64],
          text: 'One tap on “Take out the trash”, and there are 3 points. Here is what happened in that moment.',
          film: [0.9, 3],
        },
        {
          layer: 2,
          part: 'Chores',
          text: 'The app gives this log a random id, and sends it.',
          code: 'POST /api/chores/:id/logs',
        },
        { layer: 3, part: 'routes', text: 'The server finds the way for this address.' },
        { layer: 3, part: 'middleware', text: 'Are you logged in, and in a household? If not, it ends here.' },
        { layer: 3, part: 'controllers', text: 'Takes what you sent, and hands it on.', code: 'logChore' },
        {
          layer: 3,
          part: 'services',
          text: 'Was this id here before? Then it does not count twice.',
          code: 'logChore',
        },
        { layer: 3, part: 'models', text: 'Turns the log into one new row.', code: 'Log' },
        { layer: 4, part: 'logs', text: 'The row: who, which chore and when. No points in it.' },
        { layer: 3, part: 'services', text: 'On the way back it works out the points.', code: 'logPoints' },
        { layer: 1, at: [0.89, 0.64], text: 'The answer is back: +3 pts, and everyone at home can see it.' },
      ],
    },
  },
  {
    id: 'pull-the-lever',
    name: 'Pull the Lever',
    about: 'A game of hard choices: who does the tram hit? Pick a track, then see how many people would do the same.',
    film: 'films/pull-the-lever/vote-night.mp4',
    picture: 'img/pull-the-lever/vote-night.webp',
    pictureText: 'A blue toy tram after a vote: 93 percent would do the same',
    screen: { width: 450, height: 573 },
    line: 'One stranger, or your ex’s brand new car? The tram is a toy. The guilt is real.',
    links: { code: 'https://github.com/alp-isik/pull-the-lever' },
    commit: 'b6dccec5c12f611361a879c65ee476a13e0c094b',
    layers: [
      {
        name: 'What you see',
        text: 'A painted toy world, with trams, people and your ex’s car. I designed the pictures, and AI painted them.',
        tools: ['React', 'Tailwind CSS'],
      },
      {
        name: 'The logic',
        text: 'The whole drive of the tram is worked out before it starts, so it runs smoothly.',
        tools: ['Web Animations API', 'React Router', 'Vite'],
        draw: 'parts',
        parts: ['tram', 'cast', 'land', 'motion', 'sound'],
        code: {
          part: 'motion',
          file: 'client/src/components/scene/motion/timing.js',
          from: 60,
          why: 'The tram speeds up, cruises and brakes with the formulas from physics class.',
          text: `// How far the tram has driven on a route, seconds after it set off.
export function getDistanceAt(route, seconds) {
  const { topSpeed, rampSeconds, rampDistance, cruiseSeconds, cruiseDistance } =
    getDriveParts(route);
  if (seconds <= rampSeconds) {
    return (POWER * seconds * seconds) / 2;
  }
  const cruiseEnd = rampSeconds + cruiseSeconds;
  if (seconds <= cruiseEnd) {
    return rampDistance + topSpeed * (seconds - rampSeconds);
  }
  const braking = Math.min(seconds - cruiseEnd, rampSeconds);
  return rampDistance + cruiseDistance + topSpeed * braking - (POWER * braking * braking) / 2;
}`,
        },
      },
      {
        name: 'The server',
        text: "Takes your vote and answers with everyone's. You need no account.",
        tools: ['Node.js', 'Express'],
        draw: 'path',
        parts: ['middleware', 'routes', 'services', 'models'],
        code: {
          part: 'services',
          file: 'server/src/services/votes.js',
          from: 97,
          why: 'It does not look first and save after, because two votes could slip in between. It saves in one step: did you vote before? Then your new pick takes the place of the old one.',
          text: `  try {
    // One statement (INSERT ... ON CONFLICT DO UPDATE) on the unique key of player and dilemma, so the player has one
    // vote at every moment. No transaction: on SQLite, votes at the same moment would lock each other.
    await Vote.upsert({ playerId, dilemmaId, optionId });
  } catch (error) {
    if (error instanceof ForeignKeyConstraintError) {
      throw dilemmaGoneError();
    }
    throw error;
  }`,
        },
      },
      {
        name: 'The data',
        text: 'A unique key in the database keeps one vote for each player on a dilemma, also when many people vote at the same moment.',
        tools: ['SQLite', 'Sequelize'],
        draw: 'tables',
        parts: ['dilemmas', 'options', 'votes', 'messages'],
      },
    ],
    detail: {
      kind: 'drive',
      title: 'Would you pull the lever?',
      text: 'A trolley is heading for five people tied to the track. Pull the lever, and it hits one person tied to the side track instead.',
    },
    hardPart: {
      problem: 'In my tests, votes at the same moment locked each other and froze the server.',
      answer:
        'Now each vote is one simple write, and a unique key in the database keeps one vote for each player. Votes no longer lock each other.',
    },
    proof: { label: 'Tested', text: 'with 100 players who vote at once: no vote is lost' },
    action: {
      name: 'Vote once',
      steps: [
        {
          layer: 1,
          at: [0.75, 0.8],
          text: 'You pick “Pull it”, and 93% would do the same. (These are demo votes.) Here is how your vote got there.',
          film: [0.4, 4],
        },
        {
          layer: 2,
          part: 'motion',
          text: 'The tram leaves at once. It does not wait for the server.',
          code: 'POST /api/dilemmas/:id/votes',
        },
        { layer: 3, part: 'middleware', text: 'Checks where the vote comes from.' },
        { layer: 3, part: 'routes', text: 'Reads which dilemma it is, and what you picked.' },
        {
          layer: 3,
          part: 'services',
          text: 'Saves your vote. If you voted before, the newest one counts.',
          code: 'saveVote',
        },
        { layer: 3, part: 'models', text: 'Turns the vote into one row.', code: 'Vote' },
        { layer: 4, part: 'votes', text: 'The row: which player, which dilemma, which pick. No name.' },
        { layer: 3, part: 'services', text: 'Counts the votes of everyone.', code: 'getDilemmaResults' },
        {
          layer: 1,
          at: [0.5, 0.35],
          text: 'The tram arrives, and so does the answer: how many would do the same.',
        },
      ],
    },
  },
  {
    id: 'chef-sloth',
    name: 'Chef Sloth',
    about:
      'Easy food, desserts and drinks for little work, on the phone in the kitchen. Slide the sloth to say how lazy you are, and the list gets shorter.',
    film: 'films/chef-sloth/slider-night.mp4',
    picture: 'img/chef-sloth/slider-night.webp',
    pictureText: 'The list of recipes on a phone, with a sloth on a slider that asks how lazy you are',
    screen: { width: 390, height: 742 },
    line: 'How lazy are you today? The sloth does not judge.',
    links: { live: 'https://alp.isik.no/chef-sloth/', code: 'https://github.com/alp-isik/chef-sloth' },
    commit: 'f533d764a906df3bd077533201dc899643238d5a',
    layers: [
      {
        name: 'What you see',
        text: 'Big photos in the list, and big steps for who is cooking. The photos of the food are AI-generated.',
        tools: ['React', 'Tailwind CSS'],
      },
      {
        name: 'The logic',
        text: 'Runs on your phone: what is lazy enough, what you cannot eat, and the amounts for more people.',
        tools: ['JavaScript'],
        draw: 'parts',
        parts: ['laziness', 'allergies', 'amounts', 'search', 'shopping list'],
        code: {
          part: 'laziness',
          file: 'src/laziness.js',
          from: 32,
          why: 'This decides what stays in the list. Only the time that your hands are busy counts: a pot that cooks alone is no work.',
          text: `// A recipe that does not say its work shows only when the slider is off.
export function fitsLaziness(recipe, lazy) {
  if (lazy === '') {
    return true
  }
  const minutes = workMinutes(recipe)
  return minutes !== null && minutes <= Number(lazy)
}`,
        },
      },
      {
        name: 'The build',
        text: 'Turns the text files into the pages, so the app needs no server. A recipe with a mistake never goes online.',
        tools: ['Node.js', 'Vite'],
        draw: 'path',
        parts: ['readRecipes', 'parseRecipe', 'checkRecipe', 'pageHead'],
        code: {
          part: 'readRecipes',
          file: 'build/readRecipes.js',
          from: 112,
          why: 'The build looks through all recipes first, and then stops once, with every mistake in one list: the file, and what to change.',
          text: `function stopAt(problems) {
  if (problems.length > 0) {
    throw new Error(\`Fix the recipes first:\\n\\n\${problems.join('\\n')}\\n\`)
  }
}`,
        },
      },
      {
        name: 'The data',
        text: 'One text file for each recipe, with its picture, and a table that says which food has which allergen.',
        tools: ['Markdown'],
        draw: 'parts',
        parts: ['recipes', 'pictures', 'foodAllergens'],
      },
    ],
    detail: {
      kind: 'servings',
      title: 'Cook for 2 or for 12',
      text: 'The recipe is written once. Pick how many people eat, and every amount follows, also inside the steps.',
    },
    hardPart: {
      problem: 'An allergen can hide: in a sauce from a jar, in a step, or in another recipe that this one uses.',
      answer:
        'So the build looks up every ingredient, follows the links to other recipes, and stops at a food that it does not know.',
    },
    proof: {
      label: 'Tested',
      text: 'with each of the 19 allergies, on every page: no recipe is without its sign',
    },
    action: {
      name: 'Slide the sloth',
      steps: [
        {
          layer: 1,
          at: [0.52, 0.42],
          text: 'All the way to “5 min”, and 110 recipes become 26. Here is how the list knows.',
          film: [1, 4.4],
        },
        {
          layer: 4,
          part: 'recipes',
          text: 'One line in the file of a recipe says how long your hands are busy.',
          code: 'work: 5 min',
        },
        { layer: 3, part: 'parseRecipe', text: 'The build reads that line, long before you open the app.' },
        {
          layer: 3,
          part: 'checkRecipe',
          text: 'Is it a number of minutes? If not, nothing goes online.',
          code: 'checkWork',
        },
        {
          layer: 2,
          part: 'laziness',
          text: 'On your phone: 5 minutes or less stays. A drink that names no time counts as 5.',
          code: 'fitsLaziness',
        },
        {
          layer: 2,
          part: 'allergies',
          text: 'Did you pick an allergy? Then a dish that needs that food goes too.',
          code: 'listFitting',
        },
        { layer: 1, at: [0.52, 0.42], text: 'The short list is there at once, and the sloth is asleep.' },
      ],
    },
  },
];
