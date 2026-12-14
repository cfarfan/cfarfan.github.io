# cfarfan.github.io

The hub for my animated crash courses. Each course is its own repo and GitHub Pages site, built on the same
static lesson engine:

| Course | Site | Repo |
|---|---|---|
| Forward Deployed Engineer | https://cfarfan.github.io/fde-roadmap-lessons/ | [fde-roadmap-lessons](https://github.com/cfarfan/fde-roadmap-lessons) |
| Blind 75 | https://cfarfan.github.io/blind75-lessons/ | [blind75-lessons](https://github.com/cfarfan/blind75-lessons) |

Plain HTML and CSS, no build. To add a course: add a card in `index.html`, its color (`.c-<id>`) in `style.css`,
and set `home: 'https://cfarfan.github.io/'` in the course's `courses/index.js` so its landing links back here.
