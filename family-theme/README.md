# Our Life Today family theme

The main React app implements the directory and Kids Goals directly. These CSS files cover the three independent frontends launched from that directory. Changes to the directory cannot style pages on other origins.

## Apply in each frontend

Copy `base.css` and the app stylesheet into the corresponding project. Import both after the existing stylesheet in the entry module. The base import comes first.

| Project | Host | Second stylesheet |
| --- | --- | --- |
| Family OS | family.ourlifetoday.com | family.css |
| Meal Planner | meals.ourlifetoday.com | meals.css |
| Rental Brain | rental.ourlifetoday.com | rental.css |

For example, in Meal Planner add these imports after the Tailwind import.

```js
import './base.css';
import './meals.css';
```

Rebuild and deploy each project independently. Keep the existing application routes, login and storage. The styles use the current Tailwind classes and DOM structure. Recheck them after component changes. On desktop, check the fixed sidebar, task lists, planner grid, properties list and dialogs. Below 900px, check that the bottom navigation clears scrollable content and the keyboard.

## Optional local preview

In a Chromium browser that permits unpacked extensions, open `chrome://extensions`, enable Developer mode and choose **Load unpacked**. Select this directory containing `manifest.json`. Reload the three apps. Remove the extension to restore the original appearance. It injects CSS only on the three listed HTTPS hosts. It contains no JavaScript and makes no data requests.
