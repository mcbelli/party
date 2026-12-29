# Automatic tests

These run on GitHub after every change (see the **Actions** tab). They open the pages in real browsers and use them the way people do. They use a stand-in database, so they never touch real games or sign-ups.

| Test | What it covers |
|---|---|
| `browsers.mjs` | Chrome, Firefox and Safari's engine (WebKit), at phone size. Full games of each kind, the Shakespeare planner, and what happens when a page breaks |
| `iphone.mjs` | The real Safari app on a simulated iPhone, playing against two other browsers |
| `old-phones.sh` | A 2018 Chrome, and an older copy of Safari's JavaScript engine that has the bug that broke these pages on iOS 15 |
| `rules/rules.mjs` | Who can read and change what in the database, checked in Firebase's own emulator |

To run the browser tests on your own computer: `cd tests && npm install && npx playwright install && node browsers.mjs`
