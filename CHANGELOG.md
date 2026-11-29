# Changelog

All notable changes to hdtracker. Each version is also published as a [GitHub release](https://github.com/dvnkln/hdtracker/releases) with a ready-to-use Docker image.

<!-- Changes since the last release are collected under "## Upcoming release" right below this
     comment – the heading only exists while there are such changes. On release it becomes
     "## X.Y.Z – date". Sections (leave out empty ones): ### ✨ New, ### 🔧 Improved, ### 🐛 Fixed,
     ### 🗑️ Removed, and on release ### ⬆️ Updating (what users have to do when updating). -->

## 0.15.0 – 2026-11-29

Movie series in order of release, and the letter you are at in long libraries.

### ✨ New

- 🔤 Long libraries: scroll fast and see the letter you are at; drag the handle at the edge to jump through the alphabet – on phones, too.

### 🔧 Improved

- 🔍 Movie search: the parts of a movie series now stand together, in order of release (e.g. all Underworld movies from 2003 to 2016) instead of shuffled. The library and the streaming page do the same.

### 🐛 Fixed

- 🧩 Anime series with web shorts (like Pokémon Concierge) no longer show the shorts as the seasons instead of the TV series.

### ⬆️ Updating

- Nothing to do: pull the new image and restart. After the first start, your movies are loaded again once in the background (a few minutes with many movies) – until then, movie series in the library may still stand in A–Z.

## 0.14.2 – 2026-11-23

One small fix: the seasons of some anime series.

### 🐛 Fixed

- 🧩 Anime series whose later parts continue through films (like Code Geass) now list their real seasons as seasons instead of under “OVAs, specials & spin-offs”

### ⬆️ Updating

Nothing to do – pull the new image and restart.

## 0.14.1 – 2026-11-02

Fixes from a review of the whole code, and stronger protection against password guessing.

### 🔧 Improved

- 🔒 Stronger protection against password guessing: many login attempts sent at the same moment can no longer slip past the block after 5 wrong passwords, a right password in between no longer resets the count, and with IPv6 the block covers the whole network of the address (/64), not just one of its many addresses.

### 🐛 Fixed

- 📬 Emptying the inbox (or just opening it) no longer swallows notices that arrived after the page was opened – they stay unread until you see them.
- 📬 A notice that arrived in the same second you opened the inbox no longer stays unread on your next visit.
- 📺 A series marked as watched without ticking single episodes no longer gets the episodes of later seasons ticked off when the library is loaded again (for example after changing the content language) – only what had aired when you marked it.
- 🌙 The nightly refresh of movies and series no longer stops when Wikidata, which supplies the direct links to streaming services, is busy.
- 🔒 A locked account no longer receives notifications on its devices, Pushover, ntfy or webhooks.
- ⏱️ “Run now” on a maintenance task that is already running now says so, instead of reporting it as done.

### ⬆️ Updating

- Nothing to do: pull the new image and restart.

## 0.14.0 – 2026-11-02

Filter your library by release, and movies count as released when they are out where you live.

### ✨ New

- 🗓️ Filter your library by release: released, Early Access (games) or announced.

### 🔧 Improved

- 🎬 Whether a movie is out now follows your region: it counts as released once it was in cinemas or out at home there – not when it premiered somewhere else.
- 💬 A detail page no longer turns into an error page when its data source fails after you changed something on it (e.g. added the title): it stays as it was and a short message at the top says why.

### ⬆️ Updating

- Nothing to do: pull the new image and restart. After the first start, your movies are loaded again once in the background (a few minutes with many movies) – until then the release filter may show every movie as released.

## 0.13.1 – 2026-10-28

A fix for the anime search after 0.13.0.

### 🐛 Fixed

- 🔍 Marking several titles from one search no longer swaps the results for an error: the search is kept for a while instead of being asked again after every change of status, and if the data source fails anyway, the results and an open window stay and a short message at the top says why.

### ⬆️ Updating

- Nothing to do: pull the new image and restart.

## 0.13.0 – 2026-10-28

Anime now feel like series: seasons, movies and OVAs that belong together are stacked into one poster, tracking a season tracks the series, and new seasons are announced.

### ✨ New

- 🧩 Anime as series: in the search and in your library, seasons, movies and OVAs that belong together are stacked into one poster. The seasons stand where you are (the season you are watching), everything else of a series is grouped by its status, and the poster shows the part that counts there. Tap a stack to see its parts in order, each with its own status. Movies, OVAs and specials on their own get a small label.
- 📣 New seasons are announced: when a series or anime you track gets a new season, you find it in your inbox and – if you get notified about releases – as a push message, at your usual hour. A new anime season comes into your library as planned by itself.

### 🔧 Improved

- 📺 Tracking an anime season now tracks the series, like a TV series: when you add a season, the later seasons come along as planned and the earlier ones as watched – or as planned, if you plan to start the series (movies and OVAs stay up to you). Seasons already in your library are left as they are.
- 🔔 One bell and one invitation for all seasons of an anime series: in the window of a series in your library, muting or inviting covers all its seasons at once (movies and OVAs keep their own). An invitation to the seasons of a series is one card in your inbox, and a new season keeps the bell of the ones before.
- 📊 The window of an anime series shows your progress over its seasons like a TV series does, folds the seasons you have watched into one line and highlights the next one.
- 🧩 Anime series you already track get their missing seasons once after the update (later ones as planned, earlier ones like the season you are on). Where you share only some seasons of a series with somebody, its window says so – inviting adds the rest. Profile pictures on a stack now only show who shares all of its seasons.
- 💬 When a data source fails (e.g. AniList slowing down, TMDB not reachable), opening a title or searching no longer leads to an error page: you stay where you were and a short message at the top says why. The same goes for ticking off episodes.
- 🐢 Adding many anime in a row no longer runs into AniList's limit: loading details in the background now leaves room for your searches. If AniList does slow things down, hdtracker says how many seconds it takes and waits instead of asking again (which only made the wait longer).
- 🔝 Short messages (an invitation sent, a data source failing) now all appear at the top, also above an open window – no longer under the windows that come up from the bottom.

### 🐛 Fixed

- 🔍 The x in the search field only clears it now, so you can type a new search right away – on a phone it used to close the whole search.

### ⬆️ Updating

- Nothing to do: pull the new image and restart.
- After the first start, hdtracker reloads the details of your library once in the background, then fills in the missing seasons of the anime series you track. With many anime this can take a few minutes; stacks and new seasons appear as soon as it is done.

## 0.12.1 – 2026-10-23

A tidier and more complete “What runs where”.

### 🔧 Improved

- **What runs where**: titles you can only rent or buy now show up with the streaming service they belong to – Amazon Video with Prime Video, the Apple TV Store with Apple TV, MagentaTV with Magenta TV+, YouTube with YouTube Premium – on a tab of their own right next to each area, beside what is in the subscription. Stores that only rent and sell (Sky Store, maxdome, Videoload …) have tiles of their own in the same list. The “No subscription” tile is gone.
- **What runs where**: smaller tiles, all the same height, also with long service names; a play sign counts what is in the subscription, a bag what is to rent or buy.
- **What runs where**: hide services you never use – the pencil next to the heading turns every tile into a switch. Hidden ones wait at the end of the page.
- **What runs where**: the services are sorted A–Z; a button next to the heading switches to most titles first, and the choice is remembered.
- **What runs where**: movies, series and anime can be folded away, and their headings stay at the top while you scroll – like in the library.
- The library shows no fold arrow when there is only one section – that section is simply always open.
- All pages start at the same distance below the header – the dashboard sat noticeably lower, others slightly higher.
- Channels booked through Prime Video or Apple TV (like “ARD Plus Amazon Channel”) no longer appear as a service of their own when the service itself is not listed – on the detail page, in the library filter and on “What runs where”.

### 🐛 Fixed

- The first heading of the library no longer jumps a little when the page loads.

### ⬆️ Updating

Just pull the new image – nothing else to do. After the update, hdtracker loads your library once in the background so the streaming services are tidied up right away; this takes a few minutes for a large library.

## 0.12.0 – 2026-10-23

See at a glance what runs where.

### ✨ New

- **What runs where**: a new page behind the screen icon in the header lists everything you watch or plan to watch by streaming service. Tap a service to see its titles and change their status right there; titles in no subscription have a tile of their own.

### ⬆️ Updating

Just pull the new image – nothing else to do.

## 0.11.1 – 2026-10-23

Tidier streaming logos.

### 🔧 Improved

- Each streaming service is listed once: plans (with ads, kids) and channels via Prime Video or Apple TV no longer show up as extra logos – on the detail page and in the library filter.
- Streaming logos of anime lead straight to the anime on the service when AniList knows the link (e.g. Crunchyroll), instead of a search there.

### ⬆️ Updating

Just pull the new image – nothing else to do. After the update, hdtracker loads your library once in the background so the logos are tidied up right away; this takes a few minutes for a large library.

## 0.11.0 – 2026-10-22

Find out where to get a game – and filter your games by store and platform.

### ✨ New

- Games show where to get them: logos of Steam, Epic, GOG, PlayStation, Xbox, Nintendo eShop, itch.io, App Store, Google Play, Meta Quest and Game Jolt on the game's page, each a direct link (PlayStation and Xbox open the store of your country)
- Filter games in the library by store and by platform – together they only show what a store sells for that platform (no PlayStation Store for Xbox)

### 🔧 Improved

- “PC (Microsoft Windows)” is now just “Windows”

### 🐛 Fixed

- The search in the header no longer switches back to the area you chose last (e.g. movies) after you looked at a title in another area

### ⬆️ Updating

Just pull the new image – nothing else to do. After the update, hdtracker loads your library once in the background so the stores show up; this takes a few minutes for a large library.

## 0.10.6 – 2026-10-21

Clearer error messages when a data source has a problem.

### 🐛 Fixed

- Error messages from TMDB, IGDB, AniList and Wikidata now say what happened, including the reason the service gives (for example “The AniList API has been temporarily disabled”)
- “Check your .env” only appears for TMDB and IGDB, which need a key – AniList and Wikidata now say they are refusing requests
- “Too many requests” is said in words, and a service that sends a page instead of data is reported as such instead of with a technical message
- A wrong IGDB client secret shows the IGDB message instead of a Twitch error

### ⬆️ Updating

Just pull the new image – nothing else to do.

## 0.10.5 – 2026-10-20

Notifications look right away from home.

### 🐛 Fixed

- Push notifications show their pictures away from home too: the app's own symbols and the profile photos you have seen come from your device, instead of a letter and a plain bell when your hdtracker cannot be reached

### ⬆️ Updating

Just pull the new image – nothing else to do. Open the installed app once afterwards so it picks up the new version.

## 0.10.4 – 2026-10-15

A quick fix for the library.

### 🐛 Fixed

- In the library, a section heading near the bottom no longer covers the labels of the navigation bar

### ⬆️ Updating

Just pull the new image – nothing else to do.

## 0.10.3 – 2026-10-15

A touch of polish for the library's headings.

### 🔧 Improved

- The headings of the library stick right where they stand instead of first sliding up a little, and the posters scrolling by fade out softly below them

### ⬆️ Updating

Just pull the new image – nothing else to do.

## 0.10.2 – 2026-10-15

A small update: the library keeps its headings in view while you scroll.

### 🔧 Improved

- In the library, the heading of a section stays at the top while its titles scroll by, until the next section takes over – and the filter stays next to it

### 🐛 Fixed

- The filter of the library no longer slides over the header when scrolling

### ⬆️ Updating

Just pull the new image – nothing else to do.

## 0.10.1 – 2026-10-13

A tidier search for games.

### 🐛 Fixed

- The search for games no longer lists single updates, packs and mods of a game (“Spiritfarer: Lily Update”)

### ⬆️ Updating

Just pull the new image.

## 0.10.0 – 2026-10-13

Find things in a big library: filters by genre, streaming service and who you track with – and tracking together got quieter.

### ✨ New

- **Filter the library:** a funnel next to the first heading of an area narrows it down – to what you track together (with everybody, with one person, or not shared at all), to a streaming service that has the title in its flat rate, to a genre. Several filters work together: “comedies or action films, at this service, with this person”. The numbers behind the entries tell how many titles each choice would leave, and the address of the page remembers the filters, so a reload or the way back from a title keeps them
- **Quieter marking of shared titles:** who tracks a title along is now shown small in the lower corner of its poster instead of large at the top. And under Settings → General you choose how – with the profile pictures of the others or with just a small symbol
- **Empty the inbox:** a small bin next to “News” deletes the news you have read, without waiting for the week to pass

### 🔧 Improved

- The inbox puts first what waits for a decision: invitations for you, then the ones you sent, then the news. Long lists show their first three entries and unfold on a tap – news you have not read are never folded away
- A push message about tracking together now shows the profile photo of the person it is about – or two figures in the colours of the logo, if they have none – instead of the app icon a second time

### 🐛 Fixed

- Inviting somebody to several titles in more than one go now gives them a push message each time – before, a later message silently replaced the earlier one on their device
- The search for games now also finds editions of a game (“Spiritfarer: Farewell Edition”); they are listed after the games themselves

### ⬆️ Updating

Just pull the new image.

## 0.9.1 – 2026-10-13

Small touch-ups after 0.9.0: the same things now look the same wherever they are, and a few rare slips are fixed.

### 🔧 Improved

- In the window that changes the status of a title, the bell and the symbol for tracking together now look and sit like on the page of the title: round, right below title and year
- Invitations are tidier, in the inbox and on the page of a title: “Accept”, “Decline” and the trailer are one row of round buttons, and the inbox shows a bigger poster and the whole title
- The line that describes hdtracker under Settings → About now speaks of tracking together, not watching

### 🐛 Fixed

- On the dashboard, a title tracked with more people than there is room for pictures now shows “+2” for the rest instead of leaving them out
- In settings that save at once, a second choice made right after the first could flip back by itself and get lost
- In the library, Ctrl+A or a Shift+click right after unfolding a section could miss the titles in it

### ⬆️ Updating

Just pull the new image.

## 0.9.0 – 2026-10-12

Track a title together with somebody: one state for both, an inbox for what is new, and a link to the trailer.

### ✨ New

- **Track together:** on the page of a title in your library, the new symbol next to the bell invites another user. Who accepts takes over your status and watched episodes – from then on both of you keep them up to date, and the symbol shows who tracks along. Anybody can go on alone again and keeps the state as a copy of their own. Invitations wait in the inbox until they are answered, and you can get a push message when you are invited, when your invitation is answered or when somebody stops tracking along – each with a switch of its own under Settings → Notifications. In the library and on the dashboard, small profile pictures on a poster show who tracks along. To invite somebody to several titles at once, hold a poster in the library and tap the others; on a computer a right click or Ctrl+click starts it, Shift+click takes a whole range and Ctrl+A everything you see
- **Inbox:** the bell in the header collects what is new for you, with a number while something is unread – releases of titles you track (the same ones the dashboard lists as recently released, whether or not you use push messages), invitations, and what others did with titles you track together. Opening it marks everything as read, a look at the dashboard marks the releases; what you have read disappears after a week
- **Trailer:** the page of a title links to its trailer where the data source knows one – also right in an invitation, to have a look before answering. It is a link to the video site (YouTube); nothing is loaded from there before you tap it. Titles already in your library get their link shortly after the update

### 🔧 Improved

- On a computer the dashboard shows what was released and what is coming up as posters, like the library, instead of one narrow list in the middle – each with what happens and when. Phones keep the list by day
- The window that changes the status of a title now also holds its bell and the invitations – no detour to the page of the title
- The bell on the page of a title is always there for titles of your library: switched off, you hear nothing about this title – neither in the inbox nor as a push message
- Settings → Maintenance is tidier: the tasks are one list – each row says when the task runs and how its last run went, a tap unfolds its description, schedule and “Run now”. The switch of a task now saves at once
- On a computer the scrollbar now floats over the page as a slim handle in the style of the theme, instead of taking a strip at the right edge – header and navigation reach the edge of the window. It shows while you scroll and can be dragged
- After an update of the server, an app that was left open (a tab, the installed app) notices the new version and loads itself afresh on the next change of page – before, it kept showing the old interface until it was reloaded by hand

### ⬆️ Updating

Just pull the new image. Shortly after the first start, hdtracker loads the titles of your library once more in the background to get their trailer links. Tracking together needs a second account: [Users](https://github.com/dvnkln/hdtracker/wiki/Users#tracking-together).

## 0.8.0 – 2026-10-12

hdtracker is no longer for one person only: an admin can add accounts, and everybody gets a library of their own.

### ✨ New

- **Several users:** an admin creates accounts under Settings → Users – nobody can register themselves. A new account gets a temporary password that is shown once; on the first login its owner chooses their own. Everybody has a library, a dashboard and settings of their own (language, theme, shown areas, notifications, …); what is set for the whole installation (content language, region, connection, maintenance) stays with the admins. Accounts can be made admin, locked (keeps everything, login refused) or deleted. The admin sees how many titles somebody tracks, never which
- **Profile:** under Settings → Account everybody can choose a display name – what others see instead of the name used to log in – and a profile picture. Without a picture of your own, the first letter of your name stands on a colour (roll another one if you do not like it). An uploaded photo is cut to a small square and stored without the data the camera wrote into the file

### 🔧 Improved

- Your profile picture now sits at the top right instead of the gear and the log-out icon: a tap opens a small menu that shows who is logged in and leads to the settings and to logging out
- An empty library, an empty dashboard and a search without results show a small pictogram and a few words instead of a paragraph of text
- Choosing a password tells you while typing whether it is long enough and whether both entries match
- The login page of a device now also remembers the language last used there (as it already did the theme)
- Webhook and ntfy targets for notifications are reserved for admins unless an admin allows them for everybody (Settings → Users) – they make the server call an address of the user's choice

### ⬆️ Updating

**Make a backup first** (Settings → Maintenance → Backups → Run now, then download it): this version restructures the database on the first start, and going back to 0.7.0 afterwards is only possible with that backup. Then just pull the new image. Your account becomes the admin and keeps its library and settings. How to add others: [Users](https://github.com/dvnkln/hdtracker/wiki/Users).

## 0.7.0 – 2026-10-06

hdtracker can now tell you when something from your library comes out.

### ✨ New

- **Push notifications:** hdtracker tells you on your phone or computer when something from your library comes out – new episodes and seasons, cinema and home releases, game releases (what shows up under “Recently released” on the dashboard). No extra app or account: switch it on per device under Settings → Notifications (needs HTTPS; on iPhone and iPad hdtracker must be installed to the home screen). Choose one message per title or one summary a day and the hour they are sent from; opened up, a message shows the poster of the title, a summary the posters of the day side by side. The bell on a title's page mutes that title
- **More ways to be notified:** besides your own devices, messages can go to [Pushover](https://pushover.net) (with your own application token, optionally only to some of your devices, with the picture attached), to [ntfy](https://ntfy.sh) (ntfy.sh or your own server, with picture and icon) and to a **webhook** – an address of your choice with content you write yourself, using placeholders like `{{title}}` (works with Gotify, Home Assistant and similar). All of them are one list of targets under Settings → Notifications: each has a name, a switch that keeps its settings when off, and its own test button; several of a kind are possible

### 🔧 Improved

- Settings are saved the moment you choose: General, Notifications and the anime switch under Server no longer need a “Save” button (content language and region keep theirs, because changing them loads the whole library again)
- Settings → About names the icon set (Lucide) and the font of the wordmark (Outfit)

### ⬆️ Updating

Just pull the new image – the database is updated on start. Notifications are off until you switch them on; how to set them up, and who can read a message with each kind of target: [Notifications](https://github.com/dvnkln/hdtracker/wiki/Notifications).

## 0.6.1 – 2026-10-04

Three small corrections.

### 🔧 Improved

- Series with a single season show their progress once (at the top) instead of twice
- Anime without any known streaming offer say so instead of showing nothing

### 🐛 Fixed

- Settings → Server: the hint for the content language said titles in your library keep their language – they are loaded again in the new language

### ⬆️ Updating

Just pull the new image – nothing else to do.

## 0.6.0 – 2026-10-03

Anime catch up with series: episode titles and where to watch in your region.

### ✨ New

- **Episode titles for anime:** the detail page shows the episode list with titles, images and descriptions like for series. They come from TMDB, in English like everything else about anime; which TMDB season belongs to an anime is looked up in the community list [anibridge-mappings](https://github.com/anibridge/anibridge-mappings) and checked against the air date. Anime without a reliable match keep the grid of episode numbers. Can be switched off under Settings → Server
- **Where to watch anime:** matched anime show the streaming offers of their season for your region (via JustWatch) instead of AniList's links, which are not checked for any region

### 🔧 Improved

- Loading details after an import or after changing language or region is about four times faster: the direct links to streaming services are looked up for many titles at once instead of one by one
- Wrong passwords and blocked addresses are written to the container log (never the password itself), so attacks become visible and tools like fail2ban can react; the server overview shows how many addresses are blocked right now
- The dashboard opens much faster with very large libraries (thousands of titles)
- The dashboard has a main heading for screen readers

### ⬆️ Updating

Just pull the new image – the database is updated automatically on start, your library stays as it is.

- **Anime:** on the first start, hdtracker downloads the mapping list and loads your anime again, so episode titles and streaming offers appear within a minute or so – nothing to do.
- **If you restrict outgoing connections:** hdtracker now also talks to `github.com` and `release-assets.githubusercontent.com` (the mapping list, once a week) and `query.wikidata.org` (direct links for many titles at once). Without them everything else keeps working. Details: [Privacy and security](https://github.com/dvnkln/hdtracker/wiki/Privacy-and-security).

## 0.5.1 – 2026-10-03

A round of hardening and polish: better login protection behind a reverse proxy, a server overview, and fewer requests to the data sources.

### 🔧 Improved

- **Login protection:** repeated wrong passwords now block an address for longer each time (1, 5, then 15 minutes). Behind a reverse proxy, hdtracker can now tell visitors apart: Settings → Server → Connection shows how your request arrived and lets you confirm the proxy – with one click, or with a key where Docker hides the addresses (ready-made lines for Nginx Proxy Manager, Caddy, Traefik and nginx; the key stays hidden until you ask to see it)
- **Server overview** (Settings → Server): shows at a glance whether everything is fine – HTTPS, reverse proxy, data source keys, background tasks, titles still loading – and a few facts such as version, running since and storage used
- **Hardened against attacks from other websites:** hdtracker now tells the browser to load and run only what comes from your own server, and not to let other pages embed it
- **Even fewer requests to the data sources:** anime and games are now loaded in batches (up to 25 anime or 50 games with a single request) – after an import, a large anime library is ready in seconds instead of minutes. Watched series that have ended are only checked once a week instead of every night
- Titles that were removed at TMDB, IGDB or AniList are no longer retried and reported as errors every night: they keep what is stored, show a note on their page and are listed in the server overview
- Errors (a page that does not exist, a data source that is not reachable) now show a proper page in the look of the app, in your language and theme
- Settings: “Save” and similar buttons stay greyed out until there is something to save or send (a changed value, a chosen file, all fields filled in)
- Maintenance: a small arrow next to “How often” puts a task back to its default schedule – it only appears when the schedule was changed

### ⬆️ Updating

Just pull the new image – the database is updated automatically on start, your library stays as it is.

- **Behind a reverse proxy:** open Settings → Server → Connection through the proxy once and confirm it there. Until then everything works as before, but all visitors share one block after wrong passwords. Details: [HTTPS and installing as an app](https://github.com/dvnkln/hdtracker/wiki/HTTPS-and-installing-as-an-app).

## 0.5.0 – 2026-10-02

Themes, an export, and a library that opens without waiting.

### ✨ New

- **Themes** (Settings → Appearance): choose how hdtracker looks – “System” follows your device (the new default), or pick dark (as before) or light; the well-known palettes Tokyo Night, Dracula and SynthWave '84; and the character themes Cyberpunk, Retro 95, Terminal and Breadbin. A small preview shows each theme; the login page follows the theme last used on the device
- **Export your library** (Settings → Data): downloads everything as a CSV file – statuses, watched episodes and anime progress. The file has the format of Yamtrack and can be imported there or into hdtracker again
- **Dashboard order**: both lists can be reversed with one tap on the calendar button next to their heading (newest or oldest first, next or latest first); your choice is remembered on all your devices

### 🔧 Improved

- **Titles in your library open instantly**: details and images of a title are loaded in the background as soon as you add it and refreshed every night, so detail pages no longer wait for TMDB, IGDB or AniList
- The nightly refresh is much gentler on the data sources: one request per title instead of two or three; watched movies and anime and completed games are refreshed once a week, dropped titles once a month (they were never refreshed before); direct streaming links (Wikidata) are only looked up once a month
- Maintenance shows how many titles are preloaded; a long “Run now” keeps running in the background instead of blocking the page
- Settings → About lists Wikidata as a data source

### 🐛 Fixed

- Anime that have not started yet and have no exact start date were treated as already released: they were missing on the dashboard and their statuses were not locked

### ⬆️ Updating

Just pull the new image – the database is updated automatically on start, your library stays as it is. Two things you will notice:

- **The look may change:** hdtracker now follows the light/dark setting of your device. If your device is set to light and you prefer the old look, choose “Dark” under Settings → Appearance.
- **After the first start,** hdtracker loads details and images for your whole library once in the background. This takes a few minutes for large libraries (anime take the longest); you can keep using the app meanwhile.

## 0.4.0 – 2026-10-02

Your browser now only talks to your own hdtracker: images are fetched and stored by the server.

### ✨ New

- **Images are loaded through your own server**: posters, episode images and logos are fetched and stored by hdtracker – your browser no longer contacts TMDB, IGDB or AniList at all. The posters of your library are kept ready, so they show up right away
- **Clean up images**: a new maintenance task removes stored images that were not needed for 30 days or are too old. It cannot be switched off, because the data sources limit how long images may be kept

### 🔧 Improved

- Maintenance shows how much space images, database and backups use, and how much a clean-up freed
- Games: dates are now simply called “Early Access” and “Release”, on the dashboard and on the detail page

### ⬆️ Updating

Just pull the new image – the database is updated automatically on start, your library stays as it is. Images are now stored in the folder `/data/images` inside the volume (roughly 50 kB per poster); it fills up as you use the app and does not need to be backed up. If you restrict outgoing connections of the server, allow `image.tmdb.org`, `images.igdb.com` and `s4.anilist.co` – see [Privacy and security](https://github.com/dvnkln/hdtracker/wiki/Privacy-and-security).

## 0.3.0 – 2026-10-01

Early access games are marked, statuses only make sense for titles that are out, and a forgotten password can be reset.

### ✨ New

- **Early access games are marked**: “Early Access” next to the year and on the detail page, and the full release shows up on the dashboard once it has a date. As soon as the full version is out, the mark disappears
- **Reset a forgotten password** (or username) with a command in the container: `docker exec hdtracker node reset-password.js` – see the [wiki](https://github.com/dvnkln/hdtracker/wiki/Reset-your-password)

### 🔧 Improved

- **Titles that are not out yet can only be set to “Planned”** – the other statuses are greyed out. If a release date is wrong, double-tap the greyed-out status to set it anyway
- Maintenance: the tasks used most come first, switched-off tasks are listed last
- Settings → About links to the [documentation](https://github.com/dvnkln/hdtracker/wiki)

### ⬆️ Updating

Just pull the new image – the database is updated automatically on start, your library stays as it is. After the first start, hdtracker reloads release dates for your games and for recent titles once in the background; this takes a moment for large libraries.

## 0.2.0 – 2026-09-29

A tidier settings area, the option to hide what you don't track, and a much more reliable import.

### ✨ New

- **Hide areas** you don't track (e.g. anime or games): they disappear from navigation, search and the dashboard; their data is kept but no longer refreshed. The import asks what to do with titles of hidden areas
- **Change your username** (Settings → Account)
- **About page** in the settings: version (click it to see what's new in that release), links to GitHub, issues and license, and the data sources

### 🔧 Improved

- **Settings reorganized**: a sidebar on computers and a list on phones, with the areas General, Account, Data, Server, Maintenance and About. The import is now under Settings → Data
- **Faster, gentler background loading**: movies/series, games and anime load at the same time; requests are spaced out per service and retried when a service asks to slow down
- After an import, titles still loading show a pulsing “…”, and the import page shows how many are left
- Titles without a release year show “TBA” instead of a dash
- Dashboard: titles without a date are collapsed under “Date not announced”
- Search field, content and bottom navigation are aligned on one centre axis on large screens

### 🐛 Fixed

- After an import, loading posters, descriptions and release dates continues after a restart instead of waiting for the nightly refresh
- Game search finds titles made only of very common words, such as the _We Were Here_ series, and shows exact name matches first

### ⬆️ Updating

Just pull the new image – the database is updated automatically on start, your library stays as it is.

## 0.1.0 – 2026-09-27

First release.

### ✨ New

- **Four separate areas** – movies, series, anime and games, each with search and a library grouped by status
- **Dashboard** – recently released and upcoming: new episodes, new seasons, cinema and home releases, game releases
- **Episode tracking** – single episodes, whole seasons or entire shows, with upcoming air dates
- **Spoiler protection** – images and descriptions of unwatched episodes are blurred (optional)
- **Where to watch** – streaming, rent and buy offers for your region via JustWatch
- **Import from Yamtrack** – statuses, watched episodes and anime progress from a CSV export
- **Installable as an app** – add it to your home screen (requires HTTPS)
- **Maintenance built in** – nightly refresh of release dates, optional scheduled database backups
- **English and German** interface, adjustable content language and region
