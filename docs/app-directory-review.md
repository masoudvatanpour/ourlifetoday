# Our Life Today app directory review (historical)

> This snapshot predates the public directory and Studio access changes.
> Use the [current public app review](public-app-review.md) for visibility, entry points and findings.

The signed-in directory at `/apps/` groups apps by purpose. The Arcade is independent of Family Goals. Rental Brain is visible only to the assigned Google account.

## App entry points

| App | Destination | Launch check |
| --- | --- | --- |
| Storekeeper | `/apps/storekeeper/` | Mehr Market daily check-in |
| Auto Service Copilot | `/apps/auto/` | Northline Auto Care workshop |
| Turnkey Clean | `/apps/clean/` | Booking and operations demo |
| Pete’s Handyman Help | `/apps/handyman/` | Local demo with sample-data notice |
| Family Goals | `/goals` | Shared Google account and profile picker |
| Rental Brain | `/rentals` | Account-scoped property and activity lists |
| Little Wins Arcade | `/games/` | Little Wins Arcade with 20 games |
| Security Vulnerability TLDR | [Pulse](https://pulse-security-digest-4k7.masoud-vatanpour.chatgpt.site) | Daily briefing with separate access controls |
| Family Storybooks | `/studio/family-books` | Signed-in Studio bookshelf and encrypted classic collection |
| Family OS | family.ourlifetoday.com | Public page returned HTTP 200 and the expected title |
| Meal Planner | meals.ourlifetoday.com | Public page returned HTTP 200 and the expected title |

External apps have their own sign-in and access policies. No family account, booking or transaction was used. The separate www homepage still describes a game under Kids Goals. Its source is outside this repository.

## Arcade

The former directory duplicated the catalog and listed one game twice. The Arcade also used different layouts for the first ten games and the five family games. The unified grid now has five sections.

| Section | Little Wins Arcade |
| --- | --- |
| Family favorites | Guess the Animal, I Spy, Story Builder, Guinea Pig Café |
| Adventures | Dino Egg Adventure, Three Heroes Star Adventure, Mystery at Moonlight Manor, Dragon Academy |
| Action | Orbit Rescue, Moon Lander, Neon Snake, Prism Break |
| Puzzles | Maze Explorer, Mosaic Flip, River Crossing, Garden Flow |
| Learning & memory | Memory Match, Pattern Pop, Word Scramble, Dino Math |

Memory Match retains `/games/?mode=free` and `/games/?mode=timed`. Returning to the catalog clears the mode so reloading stays in the catalog. All other games have their own page and a link back, including Dino Egg Adventure.

Run `node --test` and `npm run build` after editing the catalog. Check the narrow layout and follow each category shortcut in a browser. When adding a game, add its card only in `public/games/index.html`, include its artwork and return link, and for directory-based games register both URL forms in `vercel.json`.
