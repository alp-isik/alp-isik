# Hi, I'm Alp

I build full-stack web apps with React, Node.js, Express and SQL. I'm in year 2 at Noroff in Oslo.

- **[Cellverse](https://alp-isik.github.io/cellverse/)**: the time, sun and weather of any place on Earth, in pixel art. Open it live.
- **[ChoreLog](https://github.com/alp-isik/chorelog)**: a chore tracker with points, made for my own household.
- **[Pull the Lever](https://github.com/alp-isik/pull-the-lever)**: a game of trolley problems. See how many players chose the same.

Contact: [alp@isik.no](mailto:alp@isik.no) | [LinkedIn](https://www.linkedin.com/in/alp-isik)

## Projects

### Cellverse

<a href="https://alp-isik.github.io/cellverse/"><img src="https://raw.githubusercontent.com/alp-isik/cellverse/main/media/globe.gif" alt="Cellverse: the globe turns through one day, with day on one side, city lights on the night side and the big cities with their names" width="400"></a> <a href="https://alp-isik.github.io/cellverse/"><img src="https://raw.githubusercontent.com/alp-isik/cellverse/main/media/tour.gif" alt="Cellverse: the camera goes once around a pixel-art world, through summer, autumn, winter and spring" width="400"></a>

A living world clock: the real time, season, sun and weather of any place on Earth, drawn in pixel art. A globe lets you fly down into a city, and the scene can turn into mosaic tiles or ASCII. All of it is drawn in code on a canvas, with plain JavaScript and no libraries. The land and climate data are built once offline from public maps and ERA5, and a screenshot tool checks that a refactor keeps every pixel. GitHub Actions runs the unit tests and puts the page online.

[Open it live](https://alp-isik.github.io/cellverse/) · [Code](https://github.com/alp-isik/cellverse)

### ChoreLog

<a href="https://github.com/alp-isik/chorelog"><img src="https://raw.githubusercontent.com/alp-isik/chorelog/main/docs/screenshot.webp" alt="ChoreLog: the Chores page on a phone, with the points of this month in the color of each person and a Log button on each chore, in light and dark mode" width="320"></a> <a href="https://github.com/alp-isik/chorelog"><img src="https://raw.githubusercontent.com/alp-isik/chorelog/main/docs/household.webp" alt="ChoreLog: the Household page on a phone, with a podium, the points and the role of each person and the invite code, in light and dark mode" width="320"></a>

A chore tracker for phones, made for real use in my own household. Members log the chores they do and earn points. Admins set up the chores. This is my main full-stack project:

- **API:** Express, Sequelize and MySQL, with owner, admin and member roles, invite codes, JWT auth and rate limits.
- **Front end:** React, React Router and Tailwind CSS, in light and dark mode.
- **Tests:** more than 200 API tests with Jest and Supertest, and front-end tests with Vitest.

[Code](https://github.com/alp-isik/chorelog) · No live demo yet.

### Pull the Lever

<a href="https://github.com/alp-isik/pull-the-lever"><img src="https://raw.githubusercontent.com/alp-isik/pull-the-lever/main/docs/screenshots/play.webp" alt="Pull the Lever: the trolley took the side track, and 81% of players made the same choice" width="640"></a>

A game of trolley problems. Pick a track, then see how many players made the same choice. A React and Tailwind CSS front end on an Express API with Sequelize and SQLite. Players need no account: a cookie keeps their votes.

[Code](https://github.com/alp-isik/pull-the-lever) · No live demo yet.

## What I work with

- **Back end:** Node.js, Express, REST APIs, Sequelize, MySQL, SQLite, JWT auth
- **Front end:** React, React Router, Tailwind CSS, Vite
- **Testing:** Jest, Supertest, Vitest
- **Cloud and DevOps:** Docker, Docker Compose, GitHub Actions
- **Also used at school:** Azure (App Service, Container Registry, Azure SQL), SQL Server, MongoDB with Mongoose, microservices with an API gateway, Power BI, TypeScript, Passport, Swagger, EJS, Bootstrap
- **Learning now:** information security
