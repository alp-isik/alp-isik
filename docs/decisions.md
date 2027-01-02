# Decisions

What the site does on purpose, and why.

## Two looks

- **The black print is the front page, the photo album is one click away.** The black print shows how the apps work inside, and that is what a developer looks for. The album shows the same projects as a story.
- **After a link, the second tap of a double tap does nothing on what the first one put there** ([second-tap.js](../site/second-tap.js), for both looks). Why: a double click on "Photo album" pressed the lamp of the album too, and the album stayed in the other light on the next visit. Each tap on a button counts.
- **The way to the other look is easy to see from every page.** On the desk of the album lies a sheet of black print, with a drawing that comes apart and a button with its name. Its arrow stands before the name and points left, so it reads as the way back. A phone and a tablet have no room for it: there a strip of the same paper lies on the first page, over the postcard. On the black print the way back is a button next to the ways to reach me. Why: nobody found the small grey link that both looks had before.
- **Old addresses still work.** The album stood at `/` first, so `/#lever` opens that page of the album. The black print stood at `/black-print/` for a short time, so that leads to the front page.
- **Each look has its own files, and both show the same films and pictures.** A fact that stands in both must be the same: `tests/two-looks.spec.js` compares them.
- **The README of the profile and the front page show the same projects**, with the same links and numbers: `tests/readme.spec.js` compares them. Why: a new app came into the README and was missing on the front page, and a visitor may see only one of the two.

## The black print

- **It is made for somebody who has never heard of me.** So the first line is my road, not only my school: that is what I have and others do not. The words must make sense with no help.

- **Everything is drawn in one color.** The only color is in the apps, in my photo and in the things on my road, so the eye goes there.
- **The drawings are the signature of the page, so every project shows its own, and none is hidden.** On a wide screen each one opens by itself once, a moment after it came into view: the app is seen whole first, and nobody has to find out that it opens. A drawing that the visitor closed stays closed. With less motion all are open from the start.
- **An action shows its result first, then how it happened.** A press on "Turn to the night side" gives the whole night within a second. Only then the layers come apart and the light goes through them. The other way round the page looked broken: boxes came, and the night only at the end. The screen of the app never gets darker, and it keeps its result to the last step. So a drawing that did not open yet waits for the action, not for the scroll.
- **The visitor always wins over an action.** A hand on the slider pauses it, a scroll by hand is never pulled back, and out of view it waits. It also waits for its film on a slow line, so the words never run ahead of the picture.
- **A stand-in font with the widths of Jost** shows until Jost is here (`page.css`). With a plain fallback, everything under the name moved 74 px on a phone.
- **Only the way to the current step has a line.** It leaves a part on the side of the next layer, and goes behind the layers in between, so it crosses no words.
- **Each open stack stands exactly in the middle of its paper**, with the same room left and right. The apps have different shapes, so without this each drawing leans to another side (`--start` in `drawing.css`).
- **A joke stands next to what it is about**, and each one only once on this page: the exits at cabin crew, the trash at ChoreLog, the ex's car at Pull the Lever, the sloth at Chef Sloth. A line that needs something from further down the page to make sense does not go at the top.
- **The layers come apart one after the other**, and the slider always comes to rest at a whole layer. It is one plain line at the top, and only the texts stand under the layers. Under the drawing, with ticks, it crossed the lines to the texts and looked like a second scale. There is one view of it for everybody: a drag does not turn it.
- **On a phone the layers stand below each other**, and stay closed until a tap: the page is long enough.
- **A finger that scrolls the page changes nothing on its way.** The browser moves a ruler before it knows that the finger scrolls, so the ruler goes back when it does (`scale.js`, `drawing.js`).
- **A phone that turns goes on at the same part of the page** (`keep-place.js`). The page gets another height then, and the drawing that the visitor looked at was two screens away. The tram and the globe show as a whole.
- **One line divides the page into its parts**, with the same room above and below it. It is brighter than the lines inside a project.
- **How I got here is a road with a thing from each stop**, the same five things as in the photo album. They say what each time was before anybody reads a word, and they tie the two looks together. The last stop is free: that is the job I look for. The years stand there as words: a line to scale takes work to read.
- **It is dark by day too.** A blueprint has one color of paper.
- **The name and the contact stay at the top.** When the title block has scrolled away, it grows small: a bar with the photo, the name, the mail, the CV, GitHub and LinkedIn. So it is always clear whose page this is, and the contact is one click away. The whole block would take a third of the window.
  - They are the same elements as in the block, moved by CSS (`title-bar.css`), not a copy: a screen reader and the Tab key meet each one once. The block keeps its height, so the page does not move.
  - `--bar` is the height of the bar. `scroll-padding-top` uses it, so a link and the focus never stop under it. A new thing that sticks to the top starts at `var(--bar)`.
  - On a wide screen the names of the projects join it when their row has scrolled away, and the one that is read now is marked. Why: the page is long, and the way to the next project was only at its top. They show only where all of them fit in one line, which the script measures, so a new project needs no new width.
  - On a phone the buttons are icons, so all four fit from 320 px. A window that is lower than 480 px, such as a phone on its side, gets no bar.

### Its details

- **Each project has one detail to play with**, under the words "Try it". It shows how one hard thing works, with the rules and the numbers of the real app, and never something the app does not do. When an app changes that rule, change its file in `site/black-print/js/details/` too.
- **On the globe the city stays in view and the light moves over it.** In the app the light is always the one of now, and only the globe turns. Here the hour can move, and the line between day and night must cross the city when the sun crosses the horizon in the picture next to it.
  - **Its first picture has both day and night in it, at every hour.** The view stands up to 60 degrees east or west of the city, where the sun rises or sets at that moment. Why: with the city in the middle, the whole globe was dark in the evening, and nobody saw what it is about.
  - **"Play one day" turns only the light.** The globe stands still for 24 hours in 7 seconds, and then it is now again. Why: after a press on a city everything changed at once, so visitors learned "another city", and not that the sun decides. A hand on the ruler, the globe or a city ends it. With less motion it goes in 8 steps.
  - **No degrees.** Visitors took the way of the sun for a temperature. So it has the ground under the horizon, the times of sunrise and sunset, and a sentence that says until when it is day or night.
  - **The cities stand right under the globe on a phone**, and globe, cities, time, button and ruler are in one view at 390 x 844. Why: under the ruler, a person who picked a city did not see the globe turn. On a computer they stand over the time.
  - **A dot on the globe can be pressed**, 24 px around it, and under a mouse it shows its name. The list stays for the keys and a screen reader.
  - **Tromsø is in the list** because it has days with no sunrise, and days with no sunset.
- **The ruler of the globe has no end, the one of the servings does.** A day goes on at 00:00 after 24:00, so a drag or an arrow key past one end comes in at the other. A number of servings really ends.
- **The example of Pull the Lever is one real question of the game**, with its words, its people and both answers. Why: with only a lever to pull, there was nothing to choose, and choosing is what the game is about.
  - Each answer says its price ("kills 5 people"), so nobody has to count the people, who are small on a phone.
  - The people are `site/img/pull-the-lever/drive-people.webp`, made from the large paintings of the game: a column for each person, a row for each face. They fly and land as in the game, without the blood.
  - Where a person is follows only from how far the tram is. So they fall and stand up with a drag and with "Rewind", with no code of its own.
  - The five are tied behind the turnout, where the two tracks lie apart, and the one next to their middle. Why: on the curve it did not read as two tracks. They stand a bit closer together than in the game, so a phone shows all of them before the first press. They land close to the stop of the tram, so a phone shows them next to it.
  - After the drive the line of the game and "Rewind" take the place of the answers, in the same room. No percentages: the game is not online, so there are no real votes to show.
- **The plan of the drive shows as outlines of the tram, not as a graph.** An answer draws the tram at 9 moments along its track, and then the tram drives through them: everybody sees that the plan was right. Why: a graph with "px/s" said nothing to somebody who does not code.
  - Between two outlines goes the same time, so they stand close together where the tram is slow. The next one lies over the later ones, and covers them: with all lines to see it was a tangle.
  - On a phone the first picture shows everything, from the tram to the last person, and the view comes closer when the tram leaves. So the plan needs no moving view there.
  - On a wide screen the view goes along the plan and back before the tram leaves, because the tram keeps its size. It goes only so far that the front of the tram stays in the picture: when it went to the end, people asked where their tram was.
  - The tram itself is the handle, and a slider that nobody sees is there for the keys and a screen reader. "Rewind" is in the game too, and goes as fast as there.
- **The tram on the drawn track is the painted one of the game**, in the colors of Oslo, the same as in the film of the project. The page is white lines on black, with the real app as the one thing in color, and a tram of lines did not look like a tram. The paintings are `site/img/pull-the-lever/drive-tram-*.webp`, made from the painting of the game.
  - The track is drawn from the side and from above, like the tram: in the curve the sleepers lie as its front does. Its curve is a bit longer than in the game, and the side track a bit nearer, so the tram is never steeper than it is painted. The speed and the rule for the wheels are those of the game.
  - The paintings are straight, so each car leans along the rail on its own, and the tram bends at its bellows. As one stiff picture, the wheels in the middle stood next to the rail in the curve.
  - The drawing goes along with the tram on a wide screen too, evenly, so a tram that is dragged stays under the hand: with the whole drive in view at once, the tram was too small.
- **The lever is the painted one of the game, and it stands at the switch.** It was an icon in a button under the track, and what the game is named after looked like an afterthought. The pictures are `site/img/pull-the-lever/drive-lever-*.webp`, cut out of the painting of the game: the box, the box with a green lamp, and the arm, which turns on its own.
  - A hand pulls it over or presses it, and the blades, the rods and the light of the tracks go with it. Let go halfway, it goes to the nearest side.
  - It does the same as "Pull it". The two answers are the buttons for the keys and a screen reader, and the lever is only for a hand.
  - It leans a little now and then until the first answer, and never with reduced motion.
- **The land is one bit for each dot** (3 KB), from the world map of Postcard Earth, an older app of mine, whose coasts are from Natural Earth (public domain): `scripts/globe/make-land.py`.
- **The chore that is sent twice is a little story with one button**, and ends with two large numbers: Sent 2, Counted 1. Why: with a table, the ids and a switch for the signal, a visitor did not get it. The id stands in the line under it, for who writes code.
  - **Its title asks, and the numbers answer.** "Sent twice, counted once" gave the end away before the first press.
  - **When the answer is lost, the server says "Saved. Your phone does not know."** Next to "Not logged" on the phone, a bare "Counted 1" looked like a bug.
- **In that story the answer gets lost, not the chore on its way there.** A chore that never arrives is the easy case: nothing was saved.
- **The recipe starts with how many people eat, not with its file.** The slider is the first thing to touch, and the amounts are the largest thing in the drawing. A sign stands for a fixed amount: 100 g flour, one egg, 125 ml milk. So each row grows by one sign for 2 more people, and half a sign is really half. The words for an amount are those of the app, also "1 1/2 eggs" for 3. Why: with the file next to the page, people skipped the code and saw only small numbers change.
- **The recipe file is closed, and its mistake is the one a cook makes.** The recipe is a real one, with its real line numbers. Without the curly brackets a count in a step would stay the same, so the build stops. An amount with a unit, such as 250 ml, needs no brackets. One button opens the file and makes the mistake, and the page says what would have gone wrong: "2 eggs for 12 people, not 6". Why: behind a small "See the file" nobody found it, and nobody saw what the check is for. The amounts above stay as they are: what is online is the last good build.
- **A detail out of view draws nothing.**
- **The films of Meanwhile show only its globe, both at the same moment:** day in America, night in Europe. The pictures of the cameras belong to their owners, so none is in a film. The app runs with its saved answers, so a new film looks the same.
- **The prints of Meanwhile show its own cameras, and only the one of the whole app counts the webcams of Windy too** (`scripts/pictures/meanwhile.js`). Why: Windy asks for its name next to its dots, and a print of only the globe has no words. The number in the app is the one that a visitor sees online. Istanbul and London are older prints: so near, the app needs land that only a live service has.

- **The black print shows Chef Sloth only at night:** that page is always dark. The album has a film for the day too.
- **The small films have the color range of a video, not of a photo** (`scripts/films/encode.js`). Why: Chrome plays the range of a photo too bright by day and too dark at night, so the film did not match its first picture.

## The book of the album

- **The shut album is seen from right above.** Only a little of its thickness looks out at the open side, nothing at the foot.
- **The cover has one gold stamp for each project**, in the order of the tabs, all with the same line weight and on the same base line (`scripts/pictures/gold.html`). On a wide screen they stand in one row, on a phone in two rows of two: four in a row would be too small there.
- **The shut album lies in the middle of the screen, with nothing next to it.** The book itself is the button. It slides over while its cover turns, so the open book is in the middle too.
- **It opens by itself once per visit**, on the pages with the photo. A click, a key or a scroll ends the opening. With reduced motion, or an address of a page, it does not play. It also waits for the pictures of the cover: on a very slow line the album is open at once.
- **"Hi, I'm Alp." is a real page of the book**, not only a part of the opening. Back always goes one page back, and the book shuts only after its first page.
- **Fast presses count from the page that you go to**, not from the one that still loads. Else four presses move one page.
- **Fast taps turn pages, and never follow a link that comes under the finger on the way.** Why: four taps on the cover went through "Black print" on the third page, out of the album.
- **The last words are a card on the back cover.** On a phone they are a page.
- **Every page has a small number at its foot, and the number turns the page.** The corners of the paper lie flat.
- **A click turns the page only on empty paper**, next to the page numbers and the arrow keys. A drag from the outer edge turns it too. A click on a picture, a caption, a label or a text stays on the page: it should not take the visitor away.
- **On a phone a tap on the page turns it, with no arrow buttons:** the left side goes back, the rest goes on, also on a picture, because there is hardly any empty paper. A swipe does the same. Links and buttons do their own work. The first page says it once, in handwriting. There is no bar and no page number at the foot: the page gets the room.
- **The browser's Back button only does its own job:** it goes to the page before, also with the puzzle cube or the code box open. A page never changes what the buttons of the browser do. The cube and the box have a Close button and Escape.
- **The picture comes first, then the buttons**, on every page of an app.
- **The tabs stand at the side of the book**, and a far tab flips through all the pages on the way.
- **Each project has the color of its app**, on its tab, its titles and its buttons: the blue of the camera dots in Meanwhile, the blue-violet that ChoreLog has at night, the red knob of Pull the Lever, the gold of Chef Sloth. About me keeps its own soft green.
- **The projects on Hello are four prints of the same size.** One larger print over three small ones leaves no room for their names on a phone. A print has one button, "Live", or "Code" while the app is not online. Both stand on the pages of the app.

## What moves in the album

- **Only the real apps move.** The pencil drawings are part of the paper: they never draw themselves, fade in or load late.
- **Only `transform` and `opacity` change while a page turns.** The site must be smooth on a normal laptop and phone, so there is no video that follows the scroll.
- **Reduced motion is respected:** no turns, no slides, and the films wait for a click.

## The desk of the album

- **Everything has its real size.** One scale for the whole desk comes from the height of the shut album (36 cm), and the real sizes stand in one table in `scripts/pictures/desk.py`. A new thing gets one line there. A big thing may lie partly outside of the window, but nothing covers the book, a tab, a switch or another thing. The tabs lie over the edge of the saucer: next to them the window would cut the cup in half.
- **A phone and an upright tablet show only the album.** There is no room next to it, and tiny things would look wrong.
- **The lamp is the switch for day and night, the speaker the one for the sound.** They stand at the top right, where people look for them. Each has one slide switch on it: the knob shows what is on now, and the slot glows. On a phone only the two switches show, next to the tabs.
- **No text on hover, anywhere.** Every control has a name for a screen reader.
- **The sound starts off, and the choice is not saved.** A page that makes a sound by itself is rude.
- **Light has one direction.** By day it comes from a window at the upper left, at night from the lamp at the upper right. Every shadow follows it.
- **The puzzle cube can be solved, and nothing of it loads before the click on it.** Most visitors never pick it up, so they do not pay for it. It has no counter, timer or best score. The one on the desk is made of painted tiles, and the page lays them in a new order, so it lies there the way a visitor left it.
- **The black print on the desk is a real sheet, an A5.** The puzzle cube holds it down, and the open book lies on its right side, never on its words. On the last page the lowest tab comes next to the words, so there the button folds into two lines. Its paper, dots, lines and angles are those of the real page, and it is drawn in the page itself, so it is sharp at every size. At night its lines take the light of the lamp.
- **The things lie tidy:** level, in line, with even spaces.

## The words

- **Plain and short.** A line that needs a second read goes.
- **One code link for each app: "Read the code".** Only the black print also links to single files: from the lines of code that it shows, at the commit they are from. Its text and that of the file must be the same, to the letter (`npm run code:check`).
- **"What I work with" is four plain lists**, right under the name. Why: a recruiter reads what he can do first, and then sees the projects that prove it.
- **In the album, handwriting only on the pictures.** The text on the pages is Fraunces in its roundest cut (SOFT 100): easy to read.

## The code

- **No framework and no build step.** It is two pages, so plain files are the simplest thing that works.
- **Without its script the black print shows everything but the projects**, and says where their code is.
- **Without its script the album still shows Hello**, with the mail and the links: also when the script breaks at its start or takes longer than 6 seconds. The rest needs the script, so it stays away.
- **It is live on GitHub Pages.** The site is only files, so it needs no server of its own.
- **Every project with a page stands in a folder of this address:** `alp.isik.no/meanwhile/`. The domain stands on this repo, so its deploy brings the files of each app too (`scripts/apps/`). Why not an address of its own for each app: one address to remember, one certificate, and what a browser kept for an app stays. So no folder of `site/` may have the name of a project.
- **Each app builds and checks itself in its own repo.** The deploy here takes the last files that went online there, from the page of that repo at `alp-isik.github.io/<app>/built.tar.gz`. Why: an app that fails its checks cannot hold the site back, no token is needed, and that file never runs out, as the saved files of a run do. An app that does not answer stops the deploy, and the site online stays whole.
- **A new app:** its repo packs its files as Meanwhile does (`deploy-pages.yml` there), its paths work under `/<app>/`, and its name goes into `scripts/apps/list.js`, and into `site/404.html` when it has a 404 page of its own.
- **`404.html` shows the page that an app has for a wrong address.** GitHub Pages knows only one 404 page for the whole address.
- **All pages of the album are in one HTML file**, so a screen reader and a search engine find every word.
- **The pictures of the book and the desk come from scripts.** Never edit one by hand: change the script or the painting, and run it again.
