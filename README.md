# Hi, I'm Alp

I'm looking for a position as a full-stack developer. I build web apps with React, Node.js, Express and SQL, and I study back-end development at Noroff in Oslo: year 2, with an A on average in year 1.

- **[Meanwhile](https://alp.isik.no/meanwhile/)**: the Earth as it is right now, with live cameras all over the world. Open it live.
- **[ChoreLog](https://github.com/alp-isik/chorelog)**: my main full-stack project, a chore tracker for any household. React, Express and MySQL, with more than 700 API tests.
- **[Pull the Lever](https://github.com/alp-isik/pull-the-lever)**: a game of trolley problems. See how many players chose the same.
- **[Chef Sloth](https://alp.isik.no/chef-sloth/)**: a small app with easy recipes, for the phone in the kitchen. Open it live.

Portfolio: [alp.isik.no](https://alp.isik.no) ([how it is built](https://github.com/alp-isik/alp-isik/blob/main/docs/README.md)) | Contact: [alp@isik.no](mailto:alp@isik.no) | [LinkedIn](https://www.linkedin.com/in/alp-isik)

## Projects

### Meanwhile

<a href="https://alp.isik.no/meanwhile/"><img src="https://raw.githubusercontent.com/alp-isik/meanwhile/main/docs/globe.webp" alt="Meanwhile: the Earth with its clouds, day on one side and night on the other, and a light blue dot for each live camera" width="640"></a>

A calm window on the entire world, like a screensaver. A globe shows the Earth as it is now, with day and night, the city lights and the latest clouds. Each dot is a live camera with its local time and weather: volcanoes in Hawaii, the Alps, the coast of Japan, the South Pole. Plain JavaScript and three.js. The browser gets the weather and most pictures from public sources itself, and one small Cloudflare Worker keeps the secret key for the webcams of Windy.

[Open it live](https://alp.isik.no/meanwhile/) · [Code](https://github.com/alp-isik/meanwhile)

### ChoreLog

<a href="https://github.com/alp-isik/chorelog"><img src="https://raw.githubusercontent.com/alp-isik/chorelog/main/docs/screenshot.webp" alt="ChoreLog: the Chores page on a phone, with the points of this month in the color of each person and a round check to log each chore, in light and dark mode" width="320"></a> <a href="https://github.com/alp-isik/chorelog"><img src="https://raw.githubusercontent.com/alp-isik/chorelog/main/docs/household.webp" alt="ChoreLog on a phone: the Points page with a podium and streaks in light mode, and the People page with everyone's role in dark mode" width="320"></a>

A chore tracker for a phone and a computer, for any household: a family, a couple or a shared flat. Members log the chores they do and earn points. Admins set up the chores.

- **API:** Express, Sequelize and MySQL, with owner, admin and member roles, invite codes, JWT auth and rate limits.
- **Front end:** React, React Router and Tailwind CSS, in light and dark mode.
- **Tests:** more than 700 API tests with Jest and Supertest, more than 1,000 front-end tests with Vitest, and the main flows in Chrome with Playwright.

[Code](https://github.com/alp-isik/chorelog) · No live demo yet.

### Pull the Lever

<a href="https://github.com/alp-isik/pull-the-lever"><img src="https://raw.githubusercontent.com/alp-isik/pull-the-lever/main/docs/screenshots/play.webp" alt="Pull the Lever: the trolley took the side track, and 81% of the demo votes made the same choice" width="640"></a>

A game of trolley problems. Pick a track, then see how many players made the same choice. A React and Tailwind CSS front end on an Express API with Sequelize and SQLite. Players need no account: a cookie keeps their votes. The votes in the picture are demo votes.

[Code](https://github.com/alp-isik/pull-the-lever) · No live demo yet.

### Chef Sloth

<a href="https://alp.isik.no/chef-sloth/"><img src="https://raw.githubusercontent.com/alp-isik/chef-sloth/main/docs/chef-sloth.webp" alt="Chef Sloth: the food page on a computer, the tiramisu on a phone, and the first page at night with a sleepy sloth on the slider" width="640"></a>

More than 100 easy recipes for food, desserts and drinks. A slider asks how lazy you are today, and then keeps only what takes little work. Pick an allergy, and the recipes that need that food leave the list. React and Tailwind CSS. The recipes are text files, and the build stops at a mistake in one.

[Open it live](https://alp.isik.no/chef-sloth/) · [Code](https://github.com/alp-isik/chef-sloth)

## What I work with

- **Back end:** Node.js, Express, REST APIs, Sequelize, MySQL, SQLite, JWT auth
- **Front end:** React, React Router, Tailwind CSS, Vite
- **Testing:** Jest, Supertest, Vitest, Playwright
- **Cloud and DevOps:** Docker, Docker Compose, GitHub Actions
- **Also used at school:** Azure (App Service, Container Registry, Azure SQL), SQL Server, MongoDB with Mongoose, microservices with an API gateway, Power BI, TypeScript, Passport, Swagger, EJS, Bootstrap
- **Learning now:** information security
