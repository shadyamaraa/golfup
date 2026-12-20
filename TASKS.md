# TASKS.md

## Workflow Tasks

- [ ] Use a branch for larger changes instead of editing `main` directly.
- [ ] Pull latest from GitHub before starting work on another PC.
- [ ] Keep `AGENTS.md`, `CLAUDE.md`, and `PROJECT_NOTES.md` updated when workflow or architecture changes.

## Product Backlog

- [ ] Add marshal/manage desktop timetable view.
- [ ] Add booking status flow: pending, confirmed, cancelled.
- [ ] Send marshal notifications for new games.
- [ ] Consider mapping `manage.ubgolf.club` to a manage route or separate manage app.
- [ ] Improve admin panel layout for desktop operations.
- [ ] Add clearer notification cleanup/status handling. (V2's notices
      screen has a read state and its own clearing rules since 2026-12-07 —
      `apps/mobile/README.md`, «The notices»; V1's list is as it was.)
- [ ] M Cup: decide on Firebase Auth so scorer access can be enforced by
      database rules, not only in the UI. See `docs/mcup-match-play.md`.
- [ ] M Cup phase 2 (spec §27): push notifications, player and pair
      statistics, historical results.
- [ ] Casual formats phase 3: a cross-group scramble leaderboard — rank every
      team in the game by net total, not only the 2 v 2 inside each group.
- [ ] GHIN, when the USGA grants production: games and tournaments play off
      the GHIN index, and the app's own «HCP индекс» stays only for members
      with no GHIN number (decided 2026-11-20; nothing changes before
      production). Then run `scripts/ghin-courses.mjs` again to confirm the
      course and tee-set ids. See `docs/ghin.md` («Not done yet»).
      In V2 the app's own index is gone altogether (decided 2026-12-07): a
      member with no GHIN number gets an «HCP» an admin enters — see
      `docs/handicap-terms.md`.
- [ ] Weather source (Open-Meteo), for the owner to decide before V2 is in
      the stores: its free service is for non-commercial use, and its data
      (CC BY 4.0) asks for a link beside it. V2 shows the link; V1's home
      strip and game page show none. A paid plan changes only `forecastUrl`
      in `packages/core/src/weather.js` (read on open-meteo.com 2026-12-07).
- [ ] V1 games feed: a card says «Дүүрсэн» when the game's *first* group is
      full, even with free seats in the others, and writes the count with
      the waiting list in it («6 / 4»). V2 counts seats instead
      (`gameSeats` in `packages/core/src/game-list.js`). Decide whether V1
      follows (found 2026-12-07; V1 left as it is).
- [ ] V2, making a game — for the owner to decide (2026-12-07; see
      `apps/mobile/README.md`, «Making a game»):
      - Paying a tee time by QPay: off in V1 (`TEE_QPAY_ENABLED`), drawn
        as «Удахгүй» in V2. When it is switched on, V2 follows the design:
        pay first, then the game is made.
      - Finding a member to invite reads the whole public members list,
        and the time check reads every game. An index on the members'
        names and on a game's `date` would let the app ask for the few it
        needs; both are changes to `database.rules.json`.
      - A game does not record the hole it starts from, so the design's
        «1-р нүхнээс эхэлнэ» is not shown: the booked tee time's tee
        («T1», «T10») would have to be saved on the game.
      - Whether a tee must be chosen when a game is made (now optional,
        as in V1).
      - What a Handicap Index® player's handicap in a game starts from
        (proposed: the Course Handicap™ for the game's tee). Until then V2
        shows only a handicap entered for that game.
- [ ] V2, the scorecard — for the owner to decide (2026-12-07; see
      `apps/mobile/README.md`, «The scorecard»):
      - Whether the net reports follow the flight chosen, as the design
        draws them (four players, place «3 / 4»), or cover the whole
        game, as V1's printed reports do. Built: the whole game.
      - «Линк хуулах»: the design's button needs a clipboard module, to
        be added on the owner's machine with `npx expo install
        expo-clipboard`. Until then the button is «Хуваалцах», the
        phone's share sheet.
      - On a real phone, still to try: the share sheet, printing V1's
        page from the in-app browser, and a camera reading the QR code.
      - The cards of the other formats (match play, Skins, Stableford,
        the team formats) still open V1's page.
- [ ] V2, score entry — for the owner to decide (2026-12-07; see
      `apps/mobile/README.md`, «Score entry»):
      - **Decided by the owner (2026-12-07, on a decision card): a round
        entered in V2 does not move V1's own index, and that stays.** V1's
        scorer turns a full card of a member with a GHIN® number into a
        record under `rounds/` and works the index out again; V2 works out
        no handicap and writes none of that, and no Cloud Function is to
        do it for such rounds.
      - With no connection, strokes entered in V2 are held only while the
        app stays open (Firebase JS SDK). Holding them through a closed
        app needs the native SDK, so a development build and the
        developer accounts.
      - **The hole's map opens inside the app** since 2026-12-16, in a
        frame (`react-native-webview`; `apps/mobile/README.md`, «The
        hole's map in a frame»); the in-app browser is one press away
        from it. For the owner:
        - On a real phone, still to try, on an iPhone and on Android: the
          map in the frame (2D, 3D, its own hole picker), the phone's
          question about the position and the player's dot on the map —
          and on an iPhone whether the question comes back each time the
          map is opened — the bar under the status bar, the map over the
          home bar, «Хөтчөөр нээх» over the frame, Android's back button.
          If the map does not work in the frame on some phone, «Хөтчөөр
          нээх» is the old way.
        - **The app asks for the phone's position in its own name now**
          (`app.json`: the two Android permissions and the words of the
          iPhone's question). The App Store's and Google Play's forms
          have to say so when the app is submitted: used while the app
          is open, to show the player on the hole's map; not kept, not
          sent.
      - The larger stepper proposed on the design canvas (row 92, buttons
        58) is not built; the sizes are constants in
        `apps/mobile/src/score/parts.tsx`.
      - Whether the figure beside a name stays V1's running net, or
        becomes gross against par as the design's notes once had it.
        Built: V1's.
      - The other formats' score entry (match play, Skins, Stableford,
        the team formats) still opens V1's page.
      - On a real phone, still to try: the whole screen — it has written
        no real stroke yet.
- [ ] V2, the club hub and Account — for the owner to decide (2026-12-07;
      see `apps/mobile/README.md`, «The club hub», «Account», «The
      language»):
      - **Account's rows open the app's own screens** since
        2026-12-11 — the member's own page (19) and the form for their
        own details (20): see the entries «V2, the member's own page»
        and «V2, the member's own details» below. The admin's row
        alone still opens V1's page. Every row of the hub opens a
        screen of the app since 2026-12-10.
      - «Чансаа ба статистик» opens the app's own ranking (18) since
        2026-12-10: see the entry «V2, the ranking» below. That
        screen's two other tabs are the app's own too since the same
        day (18b): see «V2, a season's eagles and birdies and its
        figures» below.
      - «Гишүүд» opens the app's own list (17) since 2026-12-10: see
        the entry «V2, the members' list» below.
      - «Дасгалжуулагч» opens the app's own coaching (16) since
        2026-12-10: see the entries «V2, coaching's first page» and «V2,
        a coach's page, booking a lesson and moving one» below.
      - «Хоолны цэс» opens the app's own menu (14) since 2026-12-09: see
        the entry «V2, the food menu and the checkout» below.
      - «Миний захиалга» opens the app's own orders (15) since
        2026-12-09: see the entry «V2, the member's orders» below.
      - «Мэдэгдэл» opens the app's own notices (02) since 2026-12-07:
        see the entry below.
      - The member's order is read by key, from sixty hours back (twelve
        until 2026-12-09; the entry «V2, the member's orders» says why):
        no index is needed, but the club's orders of those hours come
        down and the app keeps the member's own. One member's orders
        alone need an index on `orders` by `createdBy` — a change to
        `database.rules.json`, which waits for a yes.
      - «148 гишүүн» on the members row is not shown: it means reading
        the whole members list each time, or a counter the server keeps
        (a function and a deploy).
      - Korean: V1 speaks it, the app does not (it has no dictionary).
        Wanted in V2?
      - «2026 оноос гишүүн» is the year the member's record was made, the
        year V1's profile shows. If the club's membership year is another
        one, it needs a field of its own.
      - «Талбай · Тийтайм захиалах» and «Үйл явдал» stand under «Тун
        удахгүй», as in V1 and the design, though the «+» already books a
        tee time and tournaments exist: keep, rename or drop them?
      - Whether the admin's row belongs in the app, and whether «Хэл»
        stays on Account or moves into the settings (both in the plan).
      - The bottom bar's rolling ball is built since 2026-12-08: see the
        entry «V2, the bottom bar» below.
      - On a real phone, still to try: both screens, the change of
        language (every screen is drawn again, and where the member is
        should stay), the in-app browser, and the phone's own browser for
        the admin console.
- [ ] V2, the notices — for the owner to decide (2026-12-07; see
      `apps/mobile/README.md`, «The notices»):
      - **How long a notice is kept.** V1 removes a notice the moment it
        is opened; the plan's question for this screen is whether V2
        keeps a history, and for how long. Built: a notice about a game
        stays until the game starts (V1's rule, the design's own line)
        and is removed from the database a day later; any other (a
        match's result, a lesson) is removed seven days after it was
        read, and stays while unread. The two numbers are
        `CLEAR_AFTER_START_MS` and `KEEP_READ_MS` in
        `apps/mobile/src/notices/notices-model.ts`.
      - **«Нэгдэх» on an invitation does not join at one press**: the
        plan's other question. Since 2026-12-07 joining is the app's own
        (the entry below), and the card's button leads to where the join
        is made — the game's page, or the step before a booked tee time —
        as V1's leads to its game page. Should one press on the card
        join a game that has no tee time booked?
      - **«Татгалзах» tells nobody**, as in V1, and does not ask first.
        Should the organiser be told?
      - **V1's bell counts what was read in the app**, until V1 removes
        it: V1 does not know `readAt`. Should V1's bell and list follow
        (a V1 change)?
      - **A tournament's notices are worded by the server**, in Mongolian
        only, and not as the design words them; they also say «Флайт 3»
        where the app's rule is «3-р флайт». Changing that is a change to
        `functions/` and a deploy, which is the owner's to ask for. The
        list of what an organiser changed («Цаг: 14:00 → 15:00») is
        written by V1's edit page, in Mongolian only too.
      - **A game moved to a later day**: an invitation still goes at the
        old start, in V1 and in V2, because V1 tells only the players of
        a change and the invitation keeps the date it was sent with.
      - **An invitation kept after it was read** makes V1's duplicate
        check (`saveNotification`: same game, kind and sender) pass over
        a second invitation from the same person to the same game. The
        first still stands on the yellow block, so nothing is lost; no
        second phone notification is sent.
      - **Anyone can write, change or delete a notice**:
        `database.rules.json` leaves `notifications/` open to all
        (`games/` too). The app trusts nothing in a record; closing it is
        a change to the rules, which waits for the owner's yes.
      - The home screen's invitations follow the notices now: one stays
        until its game starts (before: until a day after), and turning
        it down removes every invitation to that game.
      - On a real phone, still to try: the whole screen — it has marked
        or removed no real notice yet — and the back gesture. (A
        tournament's row opens the app's own page since 2026-12-08.)
- [ ] V2, joining a game and leaving it — for the owner to decide
      (2026-12-07; see `apps/mobile/README.md`, «Joining a game and
      leaving it»):
      - **Pay first, or the seat first**, once paying a tee time by QPay
        is switched on (the plan's question for 04b). Built: the seat
        first, paid at the clubhouse, as V1 does today; «QPay» is drawn
        as «Удахгүй».
      - **The last player leaving a booked game** sends the club an
        empty list of players, in V1 and in V2; the booking itself
        stays. Should the booking be cancelled then, or the last player
        be told to delete the game instead?
      - **The organiser leaving their own booked game**: the booking
        stays in their name at the club, in V1 and in V2, though they no
        longer play. Wanted so?
      - **A member who gets a seat because someone left** is told only
        «… тоглолтоос гарлаа», and is added to the club's booking with
        no word of what the seat costs. A notice of their own («Та
        суудалтай боллоо») is a new kind of notice: the server's push
        wording (`functions/`) would have to know it, which is a change
        and a deploy for the owner to ask for.
      - **The function that sends the club the players** (`/api/sync-players`,
        `syncBookingPlayers` in `functions/index.js`) passes on whatever
        list it is handed, from anyone: it does not ask who is calling
        and does not look at the game's roster. Two phones sending at
        nearly the same moment can leave the club with the older list;
        the app sends again when it sees the roster moved under it
        (three times at most). Making the list on the server from the
        game itself would close both: a change to `functions/` and a
        deploy, the owner's to ask for.
      - **V1's agreement dialog** («Та нөхцөлийг зөвшөөрч байна уу?»,
        with the game's description; `showJoinConfirmModal` in
        `src/app.js`) is not called from anywhere in V1, so the app has
        none either. Wanted before joining?
      - **Asking before leaving** and **«Хүлээлгийн жагсаалтад орох»** on
        a full game are the app's own (V1 leaves at one press and its
        button always says «Нэгдэх»). Should V1 follow?
      - On a real phone, still to try: all of it — no real game has been
        joined or left from the app, and the club's booking system has
        not been called.
- [ ] V2, the booking's money on a game's page — for the owner to decide
      (2026-12-07; see `apps/mobile/README.md`, «The booking's money»).
      Built: on a booked tee time the page asks the club what the
      booking costs and who has paid, and writes the answer on the game,
      as V1's page does — so «Таны green fee» stands on the page after a
      join made in the app.
      - **Whose seats are paid.** The organiser is told how many
        («төлсөн 1/3»), as in V1. The game holds who. Should the
        organiser see «Төлсөн» beside each player (the plan's question
        on 04)?
      - **«Нийт дүн»** is the label over the booking's total, under the
        booking code. V1 says «MTBogd-ийн бодит үнэ: …». Which one?
      - **The function the club is read through** (`/api/mtbogd`,
        `mtbogdProxy` in `functions/index.js`) passes on any GET or POST
        to the club's booking system with the server's key, for anyone:
        it does not ask who is calling. A booking's payment status, as
        V1 reads it, lists each seat with a name and a phone number, and
        a booking's id is a number. Asking for the caller's sign-in
        there, and letting through only what the apps use, is a change
        to `functions/` and a deploy — the owner's to ask for. (The same
        holds for `/api/sync-players`, above.)
      - On a real phone, still to try: all of it — the club has not been
        asked from the app, and nothing has been written on a real game.
- [ ] V2, the organiser's adding, removing and inviting on a game's page
      — for the owner to decide (2026-12-07; see `apps/mobile/README.md`,
      «The organiser's hand on the players»). Built: «Нэмэх» on a flight
      with a free seat, «⋯» on a player's row with «Тоглолтоос хасах»,
      and «Урих», for the same members and until the same time as on
      V1's page.
      - **Nobody is told** when the organiser adds or removes a player —
        not the player, not the others, not the member who moves up —
        in V1 and in V2. The app says so before either is done. Should
        the player get a notice? It can be the one V1 sends when a game
        is edited («Тоглолт засагдлаа»), with words of its own, which
        needs no change on the server; or a new kind of notice, whose
        push wording the server (`functions/`) would have to know.
      - **Several members added at one press** (one write, one list to
        the club), or one at a time as now?
      - **An invitation cannot be taken back**, and a member who said no
        cannot be invited again: the game's list only grows, in V1 and
        in V2. Wanted?
      - **An admin who is not the organiser** can add and remove players
        but not invite, as in V1. And an admin can take the organiser
        out of their own game. Wanted so?
      - **Is an admin invited as a member is?** V1's game page leaves
        every admin out of the list to invite; V1's create page — and so
        the app's wizard — offers them. The app follows each page as it
        is. Which one is meant?
      - **The «⋯» menu** holds one line. What else belongs there?
      - On a real phone, still to try: all of it — no real game's players
        have been changed from the app, and nobody has been invited.
- [ ] V2, editing a game and deleting it — for the owner to decide
      (2026-12-07; see `apps/mobile/README.md`, «Editing a game and
      deleting it»). Built: the pencil on a game's page opens the game in
      the wizard's three steps, for its organiser and for an admin, and
      «Тоглолтыг устгах» is at the foot of the first; who may and until
      when are V1's rules. A delete cancels the tee time booked at the
      club.
      - **The round** (18 holes or nine, and which nine) cannot be changed
        once a game is made, as in V1. Should the organiser be able to?
      - **A flight of more than four.** V1's edit form goes to eight; the
        app offers one to four, and more only on a game that already has
        it. Which is meant? And a booked game's flight size is not held
        against the seats its tee time has at the club, in V1 or in V2.
      - **No notice for a new format, scoring or tee**, in V1 and in V2:
        the players are told of a new day, time, course, flight size,
        notes and audience only. The app says so before the save. Should
        they be told of these too?
      - **Nobody's other games are looked at when a game is moved**, in V1
        and in V2, so a player can be left in two games within two hours.
        Refuse the move, or tell the organiser who is affected?
      - **In the hour after the tee time** a change is saved only when the
        game is moved to a time still to come with it (V1's rule: a game
        is not saved with its tee time gone). Should the notes, the format
        or the tee of a game being played be editable as they are?
      - **An old game nobody scored** is an admin's to remove. In the app
        that is possible only while the wizard opens, the hour after the
        tee time; after that it is V1's page. Wanted in the app, or in the
        admin console when that is built?
      - **The booking code** is shown in the wizard to the organiser
        alone, as on the game's page. Should an admin who edits or deletes
        somebody's game see it? They are the one told to call the club
        when a cancel fails.
      - **The players are not told when the club cancels a game's
        booking.** The app now says it to the organiser, under the booking
        code. Should everyone in the game get a notice? That is the
        server's to send (`functions/`): a change and a deploy for the
        owner to ask for.
      - **A booking the game has the code of and not the number** cannot
        be cancelled by the app (the cancel goes by the number); the app
        says so before the delete and tells the organiser to call the
        club. Are there such games, and should the server find the booking
        by its code?
      - **An organiser who does not play in their own game** is not told
        when an admin edits or deletes it, in V1 or in V2: the notice goes
        to those in the game. Should the organiser always get it?
      - **The question before a delete** has a navy «Устгах» as its main
        button, like the app's other questions; the button that opens it
        is the red one. Should the confirming button be red too?
      - On a real phone, still to try: all of it — no real game has been
        edited or deleted from the app, and the club has not been asked to
        cancel anything.
- [ ] V2, the tournaments list — for the owner to decide (2026-12-07; see
      `apps/mobile/README.md`, «The tournaments list»). Built: the
      «Тэмцээн» half of «Тоглох» is the app's own list, read live — the
      tournaments being played, the ones to come, and the ones that are
      over by year. Nothing on it writes; a row opens the tournament's
      page — the app's own for every kind of tournament since 2026-12-08
      (the entries below).
      - **A lighter place to read the list from.** The database keeps a
        tournament whole in one place, its cards and its pictures with
        it, so the first time the list is opened the phone is sent every
        tournament there has been (as V1's home screen is). A short list
        kept beside it — a name, the days, the course, the state, who
        leads — or the pictures kept outside the record would make that
        first read small. Either is a change on the server or in how a
        tournament is saved: for the owner to ask for.
      - **Registering.** «БҮРТГЭЛ НЭЭЛТТЭЙ» is only a mark, on a record
        that carries `registerOpen`. The design's registration screens
        (06c to 06g) need a way for a member to enter a tournament, which
        V1 does not have: new work on the server and in the database
        rules. When is it wanted?
      - **«+ Тэмцээн»**, the design's button for an admin in the header,
        is not built: a tournament is made in V1's admin pages. In the
        app, or in the admin console when that is built?
      - **A tournament that is over** shows who won, as drawn. Should its
        row also say where the member finished, as the row of one being
        played does («ТА T5 …»)?
      - **Two lines** for a tournament's name and for the line under it,
        where the design cuts each at one; and a result that does not fit
        beside «Тэргүүлж байна» goes under it. Right, or cut as drawn?
      - **No year beside a day** («5-р сарын 8–9»), as in V1, so a
        tournament to come next year reads like one this year. Add the
        year when it is not this one?
      - **«ШУУД»** marks a tournament being played; V1's list says
        «Явагдаж байна» there (the plan's question about the word
        stands).
      - On a real phone, still to try: all of it — the club's real
        tournaments have not been read from the app, and how long the
        first read takes on a phone's connection is not known.
- [ ] V2, a tournament's page — for the owner to decide (2026-12-08; see
      `apps/mobile/README.md`, «The tournament's page»). Built: the page
      of a tournament ranked on a board is the app's own, read live — the
      head, «Тэргүүлэгчид», «Хуваарь» and «Мэдээлэл», the member's place
      and the way to their card, the cut, the partners, «Мэдэгдэл авах».
      The switch is the one thing on it that writes (the member's own
      wish, where V1's bell writes it); the rest reads. («Флайтууд»,
      match play, a player's card and the results came after it: the
      entries «V2, a tournament's flights», «V2, the Match Center», «V2, a
      player's card» and «V2, a tournament's results» below.)
      - **How a line of the board reads.** A line that is out has «–»
        for its place and «CUT», «WD» or «DQ» where its holes would be,
        as the design draws it (V1 writes the status in the place). The
        handicap stands under a name only in a net reading and on a
        Stableford board (V1: whenever the player has one). There is no
        round column while the first round is played (V1's «R1» says
        the total again), and two rounds go under the name on a phone
        narrower than 360 points. Right?
      - **Where a withdrawn player stands.** One who keeps a total is
        sorted among those who missed the cut, by the total — V1's
        order, kept — so the line can stand above «CUT-ЭЭС ХАСАГДСАН».
        Should the withdrawn and the disqualified always come last?
        (The entry «V1 tournament page» below has the code's side.)
      - **A net total while a round is played** has the whole handicap
        taken off from the first hole, as on V1's board (its code calls
        it the club's flat reading). Keep it?
      - **«Сүүлд шинэчилсэн: 13:24»** gives the time of day, and the day
        for an older change; V1 and the design say how long ago («2m»).
        Which?
      - **What stays in place.** The head, the tabs, «Таны байр» and the
        filter row do not scroll away; the board moves under them, and
        «Таны байр» gives its room to what is found while a name is
        typed. On a short phone that leaves the board few lines. Best
        decided after a try on a real phone.
      - **«Оноо оруулах».** It is there after the member's round is in
        too, as on V1's page; until the flight's tee time it waits and
        reads «Оноо оруулах · 14:10-д нээгдэнэ» (V1: «Оноо оруулах —
        14:10»); on a narrow phone, and while it waits, it goes under
        the member's numbers at full width. Right?
      - **A name is looked for in the whole field**, whichever division
        is shown (V1: in the one shown). And where there is nothing
        else to choose — no NET, no divisions — the filter row is the
        search field itself.
      - **The head.** A name takes up to three lines and is set smaller
        when it is long; one of more than 26 letters is also given
        whole on «Мэдээлэл». A team event says «2 хүний баг» beside its
        format. As it should be?
      - **Words.** «Флайт», «Tee», «Пар» and the number first («1-р
        флайт», «10-р нүхнээс»), where V1's page says «Групп», «Тий»,
        «PAR»; the results line reads «2-р тойргийн байдлаар» (the
        design: «R2-ийн дараах байдал»); «Хуваарь» names no round in a
        tournament of one; a tournament that is not found has «Буцах».
      - **The partners and the switch.** The partners are plaques that
        take turns, V1's way, where the design draws one banner; they
        keep still under a screen reader as well as under Reduce
        Motion, and the dots under them are not buttons. «Мэдэгдэл
        авах» is the phone's own switch in the brand's colours, where
        the design draws one of its own.
      - **Back from a page a notice opened** leads to the «Тоглох»
        tab's list — its «Тоглолт» half — as it does from a game a
        notice opened. To the notices instead? To the «Тэмцээн» half?
      - **The «Удирдамж» picture** is shown at its own shape and cannot
        be made larger yet.
      - On a real phone, still to try: all of it — no real tournament
        has been read from the app and no real wish written. What to
        look at first is listed at the end of the README's section.
- [ ] V2, a tournament's flights — for the owner to decide (2026-12-08;
      see `apps/mobile/README.md`, «The tournament's flights»). Built: the
      «Флайтууд» tab of a tournament's page — the flights on the course,
      those still to tee off and those that are in, with how each player
      stands — and behind each card the flight's own page, its card hole
      by hole. Both only read. The design draws the tab's name and
      nothing under it, so what it does is V1's tab and how it looks is
      the app's.
      - **A flight does not wait for a player who has left.** One who
        withdrew or was disqualified is not waited for: the flight is
        «Дууссан» once every card still being played is in, and the hole
        it is on is the first one such a card has empty. V1's tab waits
        for every card, so there such a flight stays «LIVE» for ever.
        Right? (Whether V1 follows: the entry «V1 flights tab» below.)
      - **Three flights still to tee off, then «Хуваарь».** Of a round's
        flights that have not teed off the tab shows three, the
        member's own first, and a row for the rest («Бусад 3 флайт ·
        Хуваарь») that opens the «Хуваарь» tab at that round. V1 lists
        every one. Three, more, or all?
      - **A round that is in is folded** behind one row, V1's way — but
        stands open where it is all the tab has (a tournament that is
        over, one round). And a round's line is written once, at the
        end of the shelf's head, where the shelf is one round's. Right?
      - **«Оноо оруулах» on a flight's card does not wait for the tee
        time**, as V1's link on this tab does not — though the button
        on «Тэргүүлэгчид» and «Хуваарь» waits. So the member's flight of
        tomorrow's round has it as soon as that round is drawn. Should
        it wait as the button does?
      - **How a row reads.** On the course: the score against par and
        how far that card has got («−1», «11 нүх»); once the flight is
        in, the score alone; before it tees off, the names alone. The
        flight has no line of its own for how far it is (V1: «Thru
        13»). One who left says «WD» or «DQ» after their score, in
        grey. On a course with no par for each hole a row shows its
        strokes. Right?
      - **A flight's page.** The totals stand over the holes, a line
        for each card that leads to that player's card; the two nines
        stand one under the other, as on the Scorecard (V1: side by
        side, swiped between); the hole the flight is on is underlined
        while it is on the course. As it should be?
      - **A card on «Хуваарь»** does not open the flight's page: it
        keeps its «Scorecard» row for whoever may enter. Should a
        card there open the flight's page too?
      - **Four tabs on a narrow phone.** Their names do not fit a
        phone 320 points wide, so the row slides sideways and no name
        is cut. Shorter names instead? Best decided after a try on a
        real phone.
      - On a real phone, still to try: all of it — no real tournament
        has been read from the app. What to look at first is listed at
        the end of the README's section.
- [ ] V2, the Match Center — for the owner to decide (2026-12-08; see
      `apps/mobile/README.md`, «The Match Center»). Built: the page of a
      match-play tournament — the club's M CUP, a draw of singles — is the
      app's own, read live: the two teams' score in the head; «Match Center»
      with the member's own record, the matches by what they are doing, each
      session's score, the players' records and the cups that are over;
      «Хуваарь» with the draw, session by session; «Мэдээлэл»; and behind
      each match its own page, hole by hole. Nothing on it writes but
      «Мэдэгдэл авах»; a match's holes are still entered on V1's scorer.
      - **Two matches still to tee off, then «Хуваарь».** Of a session's
        matches that have not teed off the tab shows two, the member's own
        first, and a row for the rest («Бусад 10 матч · Хуваарь»), as the
        design draws it. V1 lists every one, and the flights' tab shows
        three. Two, three, or all?
      - **«Оноо оруулах» stands once**, over the matches, for the member's
        own next match; whoever else may enter a match's holes — an
        official, a scorer — finds it on that match's page. V1 has it under
        every card. Should a row have it for an official and a scorer too?
      - **A player waits for the tee time** before the way to their match's
        holes opens, also when the match already has holes in, and the
        button says the hour alone («08:30-д нээгдэнэ»), for a match that is
        tomorrow's too. V1's rule, kept. Should it name the day, and stop
        waiting once a hole is in?
      - **The players' records unfold where they stand** («Тоглогчийн
        статистик»), as V1's do; the design draws the row with an arrow, as
        though to a page of its own. A page?
      - **«Үр дүн» and sharing.** The row leads to the results' own page
        now (08: the entry «V2, a tournament's results» below), and a cup
        has it as soon as it is being played, as on V1's page. Sharing a
        player's result as a picture — the design's button on the member's
        line, V1's beside every player — is not built: the results are
        shared whole, in words. A player's own result too, and as a
        picture?
      - **Each format's rules** were on V1's page alone, and «Мэдээлэл»
        said so on «Вебээр нээх». They are in the app since 2026-12-17:
        the entry «V2, the format's rulebook» below.
      - **«Өмнөх тэмцээнүүд»** stands under a cup only — a draw of singles
        has none — and where the app does not hold the list of every
        tournament yet it is asked for first («Өмнөх тэмцээнүүдийг харах»):
        the list is every tournament there has been, with its pictures. V1
        has the cups on a tab of their own. Right? (The lighter place to
        read the list from, asked under «V2, the tournaments list», would
        settle it.)
      - **Colours.** The design draws ALTAI green and WELLCOM red. The app
        wears the colours the record holds and, where it holds none, V1's
        own two (blue and burnt orange). A hole's mark is on the two tones
        screen 11 draws, not on the teams' colours, which an organiser is
        free to choose and white letters may not be read on. Which colours
        for the club's two teams, and should the holes wear them?
      - **Words.** The shelf of the matches on the course is «ШУУД», as on
        the app's other pages (the design: «LIVE»); the switch says «Матч
        дуусах бүрд мэдэгдэл очно» (the design: «Match дуусах бүрд»); the
        records' heads are «МАТЧ» and «ХОС» (V1: «P», «Pts»). Right?
      - **A draw of singles** has its standings under the matches (V1: over
        them) and no scoreboard; the side that is up is pointed at, and a
        hole is A's or B's. As it should be?
      - **The head.** A cup's score is in the head on every tab (V1: on its
        Match Center alone), and its type comes down by steps where a half
        has no room for a long name beside the points. While the next
        session is not drawn the head names the last one, as V1's does.
        Right?
      - **Kept as V1 has them, though one might expect otherwise**: the
        playoff counts in a player's won, lost and halved, and pays no
        point; a pair is named in the order of its players' keys; a player
        the roster gives no team stands in neither table of the records; a
        match whose session was deleted stands in no block of «Хуваарь» and
        in no session's line (on the Match Center it stands under
        «Session-гүй»). Which of these should change — here and in V1
        together, since the scoring is one file for both?
      - **A typed-in board beside the matches.** A match-play tournament
        whose record also holds a typed-in board has «Тэргүүлэгчид» beside
        «Match Center», as V1's tabs do. Is that a case the club has?
      - **On a narrow phone** a line breaks between whole parts — «ТА» under
        a name, a session's line under a shelf's count — and what is still
        cut at 320 points is listed in the README. Best decided after a try
        on a real phone.
      - On a real phone, still to try: all of it — no real tournament has
        been read from the app. What to look at first is listed at the end
        of the README's section.
- [ ] V2, a player's card — for the owner to decide (2026-12-08; see
      `apps/mobile/README.md`, «The player's card»). Built: the card
      behind a line of the board and a line of a flight's totals — whose
      it is and where it stands, the round as two nines with the score
      running under them, the rounds to choose between, a team's members,
      the statistics, sharing — as the design draws 07. It only reads.
      - **«Флайт», where the design says «групп».** The design's head
        reads «4-р групп»; the app says «4-р флайт» there, as on every
        other screen. Keep «флайт»?
      - **«Оноо оруулах» under the card.** The design has no such button
        on the card, and V1 has it over the holes. Here it stands under
        the card, for whoever may enter that card's strokes, and opens
        V1's page until screen 10. Under the card, over it, or not on the
        card at all — the flight's page has one for the whole flight?
      - **What «Миний үр дүн» shares.** A few lines — the name and the
        tournament, the place and the total, the hashtags — and a link
        that opens the card on V1's site. V1 shares a picture it draws of
        the result. A picture in the app too? The results (08) are shared
        as a picture the app makes since 2026-12-16 (the entry on the
        results, below); a player's own result is still words.
      - **Whose button says «Миний үр дүн».** The member's own card and
        their team's; anybody else's says «Хуваалцах». V1 says «Миний үр
        дүн» on every card. Right?
      - **A Four-Ball pair has a card**: its better ball hole by hole,
        with the two members under it and the way to each one's own card;
        a pair's player has a row to the pair's. V1 has no card for a pair
        (the pair's line of the board opens an empty one). And a member of
        a team that plays one ball has no card of their own: the card is
        the team's. Right?
      - **The strip.** Where the tournament is one round read gross, the
        strip has no cell for the round: it would say the total again. In
        a Stableford tournament the round's cell is the round against par,
        beside the points. On a course with no par for each hole it is the
        round's strokes. Right?
      - **One who is out** has their status where the place would be
        («БАЙР DQ»), V1's way. This app's board, after its design, writes
        a dash in the place and the status where the holes would be.
        Should the card follow the board?
      - **The statistics tab** is not drawn in the design, so it is V1's
        tab block for block: the rounds played, how the holes read, the
        par threes, fours and fives, the two nines, the best hole and the
        worst, the averages. As it should be? (Its net is said only where
        every round counted is finished: the entry «V1 player card»
        below.)
      - **The legend** under the card has the Scorecard's five marks; the
        design lists three. Five?
      - **«Вебээр нээх» on a tournament's «Мэдээлэл»** named the players'
        cards and the format's rules. The cards are the app's since this
        step and the rules since 2026-12-17, so the row names nothing on
        any tournament, and leads to V1's page as before. Whether to
        drop it is asked in the entry «V2, the format's rulebook» below.
      - **Nine rounds on a phone.** The rounds do not fit beside the share
        button from five or so, and on a phone 320 points wide the three
        choices of the statistics tab already do not: the row slides
        sideways. Best decided after a try on a real phone.
      - On a real phone, still to try: all of it — no real tournament has
        been read from the app. What to look at first is listed at the end
        of the README's section.
- [ ] V2, a tournament's results — for the owner to decide (2026-12-08;
      see `apps/mobile/README.md`, «The results»). Built: the page behind
      «Үр дүн» on a tournament's page — who won or who leads, a board's
      tables, the field's statistics, a cup's teams and its sessions, a
      draw of singles' standings, the partners, sharing — as the design
      draws 08. It only reads.
      - **A cup's results and a draw of singles' have no design.** 08
        draws a board's. A cup's are laid out the same way here: the two
        teams and their points where the champions stand, then every
        session with its score and its matches, which are the Match
        Center's rows and open a match's page. A draw's: who heads it,
        then the standings. As they should be?
      - **When a cup is over.** Here: when the tournament is closed, or
        when every point is in — every match decided on the cup's last
        day with no session waiting for its draw, or a playoff drawn.
        From then the side with more points is «Ялагч» and the page's
        header reads «Үр дүн · Дууссан», though nobody has closed the
        tournament yet; until then the side ahead is «Тэргүүлж байна».
        Right? And should the Match Center's head (06b) say «Дууссан» the
        same way? It goes by the tournament's days.
      - **A cup closed with a match unfinished** names the side with more
        points its winner, and **a draw of singles** names its champion
        once the tournament is over, not when its last match is decided.
        Both are V1's ways, kept. Right?
      - **No net reading.** The design's table has the place, the name,
        the rounds, the total and the strokes. V1's sheet also has the
        handicap beside every name and a net column. Here the handicap
        stands under a name only on a Stableford board, whose points were
        worked out with it. Should the results be read GROSS / NET, as the
        board (06) is?
      - **A round still being played.** How far round a line is stands
        under its name («12 нүх»); V1's sheet has a column for it. The
        strokes beside the total are those of the rounds finished, as on
        V1's sheet, and the strokes under a leader's total are left out
        until that leader is home, for they are not what the total stands
        on. Right?
      - **The statistics** are the design's: four figures and a line for
        each round finished. V1's tiles also say how many rounds an
        average counts; that is left out. An eagle or a birdie counts
        once its round is finished, and a Four-Ball has no statistics —
        both V1's ways, kept. Right?
      - **The results are shared as a picture** since 2026-12-16
        (`react-native-view-shot`; `apps/mobile/README.md`, «The results
        as a picture»): «Хуваалцах» opens a panel with the picture — one,
        1080 pixels by 1350 — and under it «Зураг хуваалцах» and «Холбоос
        хуваалцах», the words and the link the button shared before. For
        the owner:
        - `npm install` in `apps/mobile` again after pulling: the step
          brought a package.
        - On a real phone, still to try, on an iPhone and on Android: the
          picture as the panel shows it and as it arrives where it is
          shared (Facebook, Instagram, Viber, the photo library) — its
          letters, the marks, the QR code read by another phone's camera
          — and the panel on a small phone. Should an iPhone give a blank
          picture or a cut one, there is another way of drawing to try
          (the README says which).
        - **One picture, of one shape.** V1 also draws a story (9:16) and
          a carousel, over the tournament's cover photo: still V1's page,
          behind «Вебээр нээх». Wanted in the app too? And a player's own
          result as a picture (07, «Миний үр дүн»)?
        - **The picture goes with no caption** — the share sheet is
          handed the file alone — and leads to the results by its QR
          code. V1's goes with a caption. Enough?
        - **The look** is V1's poster in the app's own colours and
          letters. What to change on it is best said from a picture on a
          real phone.
      - **Twenty lines at a time**, and «Цааш үзэх (n)» for twenty more;
        V1's sheet prints every line. Right for a field of a hundred?
      - **Names** stand as the record holds them, on a second line where
        they are long; the design writes an initial («Б. Ганбат»). And
        the head leaves the city out, as the design does. Right?
      - **A board in points is headed «Stableford»** on the results; the
        tournament's own page names the format the record holds («Stroke
        play»). Which word, on both?
      - **Match play with nothing drawn** has whatever board its record
        holds for results — the choice the tournaments list makes for
        such a row. V1's sheet sets two teams out with no point. Right?
      - **Special prizes** (nearest to pin, longest drive), which the plan
        asks about: no record holds them, in V1 or here. They need a place
        in the organiser's tools before the results can name them.
      - **In English** a column is as wide as its heading («STROKES»),
        wider than the design's.
      - On a real phone, still to try: all of it — no real tournament has
        been read from the app. What to look at first is listed at the end
        of the README's section.
- [ ] V2, a tournament's score entry — for the owner to decide
      (2026-12-09; see `apps/mobile/README.md`, «A tournament's score
      entry»). Built: the screen behind «Оноо оруулах» on a stroke-play
      tournament's pages — a flight's strokes a hole at a time, or one
      card's in a round that is not drawn — as the design draws 10. **It
      writes real strokes**, and it puts the phone on the club's list of
      devices.
      - **To try it**, an admin makes a tournament for the trial on V1's
        site, with a field of test players, and deletes it afterwards:
        the app makes no tournament. It must not be tried on a tournament
        that is being played.
      - **A round entered here does not move V1's index.** V1's scorer
        turns a finished card into a round for its own index, for a
        member with a GHIN® number on a tee with a rating and a slope;
        the app writes the strokes and nothing else of the round, as with
        a game's (decided 2026-12-07). A tournament's rounds are the ones
        a club most wants counted: is it right for them too?
      - **A card is never locked**, in V1 or here: whoever may mark it
        can change a hole after the round is in. A step to hand the card
        in, and a marker's confirmation of it? (The plan's question for
        this screen.)
      - **«Тойргийн дүн»** stands where V1 has «✓ Дуусгах», once every
        card of the flight is in. Both only bring up the round's summary,
        and nothing is written. Enough, or should the end of a round do
        something?
      - **A place that moved** says so for four seconds — the design's
        arrow and number. Right, and long enough?
      - **A Four-Ball's pairs** stand under the players' rows, «БАГИЙН
        САЙН БӨМБӨГ», each with its better ball and its place; **two
        teams in a flight** are read as a match under the rows. The
        design draws neither. As they should be?
      - **The figure at a row's end** is the round so far, headed «R2» in
        a tournament of several rounds and «НИЙТ» in one; points in a
        Stableford tournament («ОНОО»), strokes on a course with no par
        for each hole («GROSS»). The place under the name carries the
        board's total. Right?
      - **The name's side of a row brings up the board**, as the line
        along the bottom edge does. Nothing on the row says so. Keep?
      - **The whole board** comes up a hundred lines of a table at a
        time, with «Цааш үзэх» for the rest of a longer field, and does
        not move to the flight's own lines by itself, as V1's sheet
        does. Enough?
      - **A cup on the place that heads the board**; the first three are
        not set apart, as V1 sets them. Right?
      - **A flight's link on «Хуваарь» reads «Оноо оруулах»** now and
        leads to score entry; it read «Scorecard» and led to V1's page of
        the flight.
      - **A member of a team that plays one ball has no «Оноо оруулах»
        before the round is drawn**: the ball's card is the team's, and
        until the draw only an official marks it. V1 opens such a member
        a card of their own. Right?
      - **The steppers go to 15**, on a card on its own as well; V1's
        page of one card takes a typed figure up to 19. Enough?
      - **The phone and the club's list of devices.** The app lists the
        phone when a tournament's page is opened by a member who plays in
        it or by an official, and when score entry opens; the steppers
        wait until the phone is known to be listed. A phone that was
        never listed cannot enter with no connection; one that was can.
        Right?
      - **On a narrow phone** a long name takes a second line, «ТА» and a
        status go under the name where they have no room beside it, the
        leaders along the edge take a second or a third line, and for the
        seconds a place's move shows, how far round the card is gives way
        to it. Best decided after a try on a real phone.
      - **The hole's map** is on this screen since 2026-12-14 (2D / 3D,
        as a game's score entry has), and in a frame inside the app since
        2026-12-16. What a competition round allows on the map is the
        admin's switches (`docs/course-map.md`, «The admin's switches»):
        still to decide whether the app is to do anything of its own in
        a tournament's round.
      - On a real phone, still to try: all of it — no real stroke has
        been written from the app, and no real tournament read. What to
        look at first is listed at the end of the README's section.
- [ ] V2, a match's score entry — for the owner to decide (2026-12-09;
      see `apps/mobile/README.md`, «A match's score entry»). Built: the
      screen behind «Оноо оруулах» on a match-play tournament's pages — a
      match's holes, entered by its players — as the design draws 11. **It
      writes real results, and the hole that decides a match has its
      result sent to the members who follow the tournament.** It puts the
      phone on the club's list of devices as well.
      - **To try it**, an admin makes a cup for the trial on V1's site,
        with players made for it, and deletes it afterwards: the app
        makes no tournament. It must not be tried on a tournament that is
        being played.
      - **The two sides wear the screen's two tones**, dark and pale, as
        the design draws them, and no crest. The teams' own colours and
        logos here?
      - **A decided match has no way in**, here or in V1: «Оноо оруулах»
        stands until the match is decided. Whoever has the screen open
        then can still take the last hole back or correct one. A way in
        for an admin and a marshal, to correct a result afterwards?
      - **«Буцааж авах»**: whoever asked for a change can take the
        request back. V1 has no way to. Keep?
      - **One step at a time, and a rest.** The keys take no step until
        the database has answered the one before — with no connection as
        well, where a second hole waits until the first is sent — and
        they rest for eight tenths of a second after what they act on
        has changed, the member's own tap included. Right, and the right
        length?
      - **A request is approved only where its change could be entered
        now.** Where the match has moved on it can only be refused
        («Матч өөрчлөгдсөн тул одоо зөвшөөрөх боломжгүй.»). V1 approves
        any. Right?
      - **A request made on a hole that has another member's waiting
        takes its place**, as in V1. Should the second be told that one
        waits already?
      - **A match that is stopped still takes holes**, as in V1. Should
        its keys close until it is taken up again?
      - **«САМБАР» along the bottom edge**, with the cup's score and how
        many matches are out, where the design writes «M CUP»; behind it
        the other matches, to read. As it should be?
      - **Two phones on one hole.** A press is taken only for what its
        screen showed, and a hole goes in together with who entered it.
        Two members who tap the same hole in the same instant are still
        both taken, the later over the earlier, as in V1. Taking only
        the first needs the write made as a transaction, which neither
        app does. Worth it?
      - **In singles played off handicap** the two handicaps stand under
        the names with the strokes the one receives, a dot marks the
        holes a stroke falls on, and the key of the side it falls to
        says «+1 цох.». And «ТҮР ЗОГССОН» stands beside the keys' title.
        As they should be?
      - **A hole with a change waiting keeps its result**, with a clock
        beside it; the design draws the clock alone. Keep?
      - **«ТА» at the member's own name** between the two sides, and
        «7-Р МАТЧ» for the design's «MATCH №7». Right?
      - **«Маркер: матчийн тоглогчид»** stands for a scorer the match
        was given to, and for an official, as well. Say who marks, for
        each?
      - **In a playoff past its own holes** the head has no count («5 /
        3» would be none): the hole is «2-р нэмэлт нүх» among the facts.
        Right?
      - **A side's name of more than nine letters** is set a size down on
        its key, and the other side's with it. Best decided after a try
        on a real phone.
      - **A phone that cannot list itself** is told so, with «Дахин
        бүртгэх». V1's scorer also has «Эрх хүсэх», which asks an admin.
        Wanted in the app?
      - **The hole's map** is on this screen since 2026-12-14, and in a
        frame inside the app since 2026-12-16. What a competition round
        allows on the map is the admin's switches (`docs/course-map.md`):
        still to decide whether the app is to do anything of its own in
        a match.
      - **A match's own page** (06b) draws its holes its own way — a
        wider gap, rounded cells — and with no mark for a change that
        waits or for a stroke that falls: the two were drawn at different
        steps. One strip for both?
      - On a real phone, still to try: all of it — no real hole has been
        written from the app. What to look at first is listed at the end
        of the README's section.
- [ ] V2, the food menu and the checkout — for the owner to decide
      (2026-12-09; see `apps/mobile/README.md`, «The food menu and the
      checkout»). Built: the restaurant's menu behind «Хоолны цэс» on the
      club hub and «Хоол захиалах» on a game's page, and the step that
      sends the order, as the design draws 14 and 14b. **«Захиалах» writes
      a real order, and the kitchen has it at once.**
      - **To try it**, the restaurant is told first: there is no test
        kitchen. An order sounds on the kitchen's screen, stands among
        those to cook until the kitchen closes it, and counts in the
        day's orders and money.
      - **When the kitchen is open.** A time is asked for today or
        tomorrow, from 06 to 23, on the ten minutes: the app has no
        record of the restaurant's hours. What are they — and is food
        for a later day wanted at all? V1 takes any day and any minute.
      - **A dish for working days** is held by the day the order is made
        on, as in V1, also when the food is wanted tomorrow: a Friday's
        order for Saturday morning may hold one, a Sunday's for Monday
        may not. Should the day the food is wanted for decide?
      - **With no table on record «Ресторанд ширээ» is not offered.** V1
        offers it and then refuses the order. Right?
      - **«QPay» is drawn and cannot be chosen** («Удахгүй»), as in V1.
        When paying an order by QPay is switched on, the step needs the
        payment itself — V1's is a step of its own, with a code to scan —
        and before that: whose account the money goes to, and the
        receipt (и-баримт).
      - **A slow order.** After eight seconds the member may leave the
        step, and is told that leaving takes nothing back: the order is
        made when the network is back, for as long as the app stays
        open. Closed before that, it is lost, and nobody is told; nor is
        the member told if the database refuses the order after they
        have left the step. The phone itself would keep it with the
        native database client, which comes with the developer accounts.
        Enough until then?
      - **No connection, no order**: the step says so and sends nothing,
        where V1 waits and sends the order whenever the connection is
        back. Right?
      - **After the order** the step reads it back, and «Хаах» leads to
        where the menu was opened from; «Миний захиалга» there opens
        the member's orders in the app (15, since 2026-12-09), with the
        order just made on top. V1 goes to the game's page, or home, at
        once. As it should be?
      - **The game the food is for** is a field on the menu, also when
        the menu is opened from a game's page — that game is chosen, and
        the member may choose another of theirs, or none. The game is
        only kept on the order. And two of the member's games at the
        same time on the same course read the same in the list. Enough?
      - **«ширхэг» or «зүйл».** The menu and the checkout count «2
        ширхэг», the design's word; the hub's line of an order says «2
        зүйл», V1's. One word for both?
      - **Which restaurant.** The hub names «Mt. Bogd restaurant», V1's
        word for it; the dishes the repository's seed script holds are
        another restaurant's. Which name belongs on the hub?
      - **Two dishes under one name.** A menu may hold the same name
        twice, in two categories: a search then shows two rows that read
        alike. Told apart by their category on the row?
      - **The clock is the phone's own**, as in V1: the times that can be
        asked for, the weekend, and the time an order carries. A phone
        that keeps another country's time offers, and sends, that
        country's hours. Ulaanbaatar's clock whatever the phone says?
      - **The Korean names** of the dishes are searched and never shown:
        the app has no Korean (asked under «V2, the club hub and
        Account»).
      - **A price is a whole number of tögrög.** A dish whose price
        has a fraction is not on the app's menu; V1 shows it, fraction
        and all, and adds the fraction into the total. Right — or shown
        rounded?
      - **Sixty categories at most** have a tab, the first in the menu's
        order; the dishes of one past them are under «Бүгд» and found by
        a search. The restaurant's menu has sixteen. Enough?
      - **A dish that has left the menu** is named on its line of the
        cart as the cart holds it — in Mongolian, also for a member who
        reads English. Enough?
      - **Where words do not fit.** A dish's name takes up to three
        lines, where the design cuts it at one, and its picture is
        smaller on a narrow phone; a choice's words and the sum on
        «Захиалах» take a second line; the cart's sum is never cut — the
        button moves under it; a category's name is cut short where it
        is longer than a narrow phone shows whole. Best decided after a
        try on a real phone.
      - On a real phone, still to try: all of it — no real order has
        been sent from the app. What to look at first is listed at the
        end of the README's section.
- [ ] V2, the member's orders — for the owner to decide (2026-12-09; see
      `apps/mobile/README.md`, «The member's orders»). Two screens under
      the «Клуб» tab, read only: nothing is written by either.
      - **How far back the list reads.** The newest five hundred orders
        of the club are read and the member's own kept; where that is
        not every order there is, the list says from which day it shows
        and «Өмнөх захиалгууд» reads twice as many, up to eight
        thousand. How many orders does the restaurant take in a day? At
        fifty a day five hundred is ten days: a member who orders once a
        month would see «Энэ хугацаанд таны захиалга алга.» and the
        button first.
      - **One member's orders alone** need an index on `orders` by
        `createdBy` — a change to `database.rules.json`, the same one
        the hub's row waits for. With it the list reads the member's own
        orders, all of them, and the period and the button go. Prepare
        it?
      - **Twelve hours on its way.** An order the kitchen has, or one
        waiting to be paid for, is on yellow for twelve hours after it
        was made — or after the time the food was asked for, where that
        is later — and is history after that, under the word its record
        still says («Төлөгдсөн»). V1 has one list and no such rule. Does
        the kitchen close every order on its screen? If some are left
        open, is twelve hours the right length?
      - **The second step reads «Төлөгдсөн» with a tick** as soon as the
        kitchen has the order, also when it is to be paid for at the
        clubhouse: V1's record says `paid` for both, and V1's page shows
        the same. Leave it, or another word for an order still to be
        paid for at the clubhouse?
      - **An order asked for a later time** stands at «Бэлдэж байна»
        from the moment it is made, as in V1, though the kitchen holds
        it until its time. A word of its own for that («Товлосон»)?
      - **Cancelling an order, and ordering the same again**: neither is
        in V1, and neither is in the app. Wanted? Cancelling needs the
        kitchen's side too: its screen would have to take the order off.
      - **A state the app does not know** reads «Хүлээгдэж байна», as
        V1's chip does, and such an order is not on its way. If the
        kitchen ever writes another state («cancelled»), its word has to
        come with it.
      - **«Дэлгэрэнгүй»** opens the order's own page: the card again,
        and under it who the order is for, the phone number, how it is
        paid for and the note. Enough — or should the page hold more
        (the game the food was for, a way to call the restaurant)?
      - **The game an order was made for** is kept on the order and
        shown nowhere, in V1 or in the app. Show it?
      - **The dishes' names** are shown as they were saved, which is in
        Mongolian, also for a member who reads English. Enough?
      - **The hub's row and the checkout's «Миний захиалга» open the
        list**, where the order on its way is the card on top; before,
        they opened that one order's page in V1. As it should be?
      - **The hub looks sixty hours back** for its row, as far back as
        an order made in the app can still be on its way. An order made
        in V1 for a day further off stays on yellow in the list and
        leaves the hub's row after those hours. Enough?
      - **A wider read that fails** says so, and the list stays as it
        was last read until «Өмнөх захиалгууд» is pressed again. Enough?
      - **Where words do not fit.** A long answer on a card takes a
        second line and is cut after it; a dish's name gives way to its
        count and its sum; on a narrow phone «Бэлдэж байна» stands on
        two lines. Best decided after a try on a real phone.
      - On a real phone, still to try: all of it — no real order has
        been read by the app's list. What to look at first is listed at
        the end of the README's section.
- [ ] V2, coaching's first page — for the owner to decide (2026-12-10; see
      `apps/mobile/README.md`, «Coaching»). One screen under the «Клуб»
      tab. **Three things on it are real**: a lesson cancelled, a request
      to move one taken back, a lesson taken off the list.
      - **Three steps.** This is the first: the page that opens from the
        hub. A coach's own page with the times to book and «Цаг солих»
        are the second (16b, built 2026-12-10: the next entry), a
        program's page with joining and leaving the third (16c, built
        2026-12-10: the entry after it). A coach's «Миний хуваарь» is the
        app's own since 2026-12-16 (16d: the entry after those), and
        the form behind «Сургалт нэмэх» and «Засах» since 2026-12-17
        (16d too: the entry after the desk's). Nothing of coaching
        opens V1's page from the app any more.
      - **The form a coach makes and edits a program on is in the
        app**, as the desk is: the owner's decision of 2026-12-16 (in
        the app, not on the web console), built 2026-12-17.
      - **A cancel has been made against no real lesson.** The first
        real one sends a real coach a notice: tell that coach first.
      - **The notice says the day whole** («Тэмүүлэн Бат · 5-р сарын 18 ·
        Даваа 10:00»). V1's says «Маргааш · Бямба 10:00», which reads
        wrongly on any other day. Leave the app's so — and V1's (the
        entry below)?
      - **The notice a coach is sent opens coaching's first page** — the
        link is V1's. In the app that is this screen, with «Миний
        хуваарь» on top; the coach's desk is one press further. Name the
        desk in the notice instead? That changes what V1's bell opens
        too.
      - **The coach's number** is shown under a lesson only once it is
        too late to cancel, as in V1, as «Залгах: 88110001»; pressing it
        opens the phone's dialler. Show it under every lesson?
      - **The price line is always there**: «Үнийг дасгалжуулагчаас
        асууна» also for a coach who names a place and no price. V1
        says it only where neither is set. As it should be?
      - **A coach is named as the app's lists name a member** («Н.
        Баярсайхан», «НБ» in the square), where V1 shows the nickname
        and the member's picture. The app draws no member's picture
        anywhere yet. With the members' screen (17)?
      - **Twelve hours, on the database's clock.** «Цуцлах» can still
        stand for up to a minute after the twelve hours have come — the
        page looks at the clock every minute — and a press in that
        minute is told that it is too late. Enough?
      - **So many are listed**: sixty coaches, a hundred lessons, sixty
        programs in each list, and of one coach's times the soonest two
        thousand. How many coaches and programs does the club expect?
      - **A coach's times are read from an hour back**, not whole. The
        ones that are over stay in the database, as in V1; nothing
        clears them.
      - **The programs come with their small pictures, all at once**, as
        V1's list reads them: each picture is up to some 45 kB, so sixty
        programs can be a few megabytes on the first read. Reading the
        pictures apart needs them kept apart — a change to where V1
        saves a program's picture. Wanted?
      - **A day more than half a year off takes its year** («2027 · Да
        1/4»). Enough?
      - **A change still unanswered when the member leaves the page**:
        on a new visit the database's client shows it as made until the
        database answers, and a refusal that comes then is told to
        nobody — the lesson is simply there again. Enough for now?
      - **Coaching opened from a notice leads back to the club hub**,
        not to the notices: it lives under «Клуб», as a game opened from
        a notice lives under «Тоглох». As it should be?
      - **A number the phone has nothing to call with** (a tablet) stays
        on the line to be read; pressing it does nothing.
      - **Where words do not fit**, on a narrow phone: a line of facts
        goes on to a next line between two of them, and the next open
        time goes under its first words with its «+5» — no fact is cut
        short. A name, a program's title and a coach's place take two
        lines, and what is longer ends in «…» (a place can be 120
        letters, a title 80). V1's rows show every line whole. Two
        lines enough?
      - On a real phone, still to try: all of it — no real lesson has
        been read or cancelled by the app. What to look at first is
        listed at the end of the README's section.
- [ ] V2, a coach's page, booking a lesson and moving one — for the owner
      to decide (2026-12-10; see `apps/mobile/README.md`, «A coach's
      page, booking a lesson and moving one»). A coach's own page under
      the «Клуб» tab, and two steps over the tabs. **Three presses are
      real**: «Захиалах» books a coach's time, «Солих» moves a lesson,
      «Хүсэлт илгээх» leaves the coach a request — and each sends the
      coach a notice.
      - **The design draws none of the three.** They are put together
        from the app's own pieces, in the first page's language, and
        hold what V1's page holds. Go on from what is built, or draw
        them first?
      - **None of the three has been pressed against a real coach's
        times.** The first real one sends a real coach a notice: tell
        that coach first.
      - **What was booked is read back on the step** — «Хичээл
        захиалагдлаа», every week that was booked and every week that
        was not — and «Хаах» leads to coaching's first page, drawn from
        its top, where the lesson stands. V1 says it in a line that goes
        by itself. The read-back does not repeat the member's note to
        the coach. Should it?
      - **A series is listed before it is booked**: every week with
        «сул» or «боломжгүй», and a week's own price where it is another
        («сул · 90,000₮»). Only the weeks with a time are booked, each
        with a write of its own, as in V1: a week another member takes
        meanwhile is read back as not booked, and so are the weeks not
        yet sent when the connection is lost. As it should be, or all
        the weeks or none?
      - **A request's time is picked** on the app's calendar and clock:
        the hours from 06 to 23, the minutes in tens. V1 takes any
        minute typed. Enough?
      - **A request may name a moment at which the coach has another
        lesson**, and a day and an hour that happen to be those of an
        open time are still a request, not a move (both as V1). Leave
        them so?
      - **Nearer than twelve hours**, an open time chosen is a request
        too (V1), and the step says so before the press. The line
        «Хичээлээс 12 цагийн өмнө хүртэл өөрөө цуцалж болно.» stands
        under a booking of a time nearer than that as well (V1). Say
        something else there?
      - **A move that became too late while the step was open** is not
        made and not turned into a request by itself: the step says
        «Өөрөө солих хугацаа өнгөрсөн. Дасгалжуулагчид хүсэлт илгээж
        болно.», and then offers the request. As it should be?
      - **A coach who was switched off since** takes no new booking,
        but a lesson a member has with them can still be moved onto
        their open times (V1). As it should be?
      - **All the taken times say «Захиалагдсан»**, the member's own
        among them (V1). Mark the member's own?
      - **A coach looking at their own page** sees it as a member does,
        with no time to press, and «Миний хуваарь», which opens their
        desk in the app (16d).
      - **The notices are V1's**, with the day said whole: «Шинэ
        хичээлийн захиалга» opens coaching's first page, «Хичээлийн цаг
        солигдлоо» and «Цаг солих хүсэлт» the coach's desk — the app's
        own since 16d.
      - **A change that is slow can be left after eight seconds.** It
        is then made — or refused — with nobody told on the step, as
        with a food order (14b); the first page shows the lesson as it
        then is. Enough for now?
      - **A request that the database refuses** says «Сольж чадсангүй.
        Дахин оролдоно уу», V1's words for a move. A line of its own?
      - **In English, how many were booked** reads "Booked: 3. Not
        available: 9.", so that it is right for one lesson too; V1's
        English says "1 lessons booked." The Mongolian is V1's.
      - **Where words do not fit**, on a narrow phone: under 350 points
        a row holds two times, not three, and a step's two buttons
        stand one over the other; a moment too long for its line goes
        on between its day and its hour. Nothing that is a fact is cut
        short.
      - On a real phone, still to try: all of it — the keyboard over
        the note's field and the buttons held at the bottom edge, the
        phone's back button and the swipe on a step, a coach's page of
        many times under a finger, and each of the three presses with
        the coach told first. What to look at first is listed at the
        end of the README's section.
- [ ] V2, a program's page, joining and leaving — for the owner to decide
      (2026-12-10; see `apps/mobile/README.md`, «A program's page,
      joining and leaving»). A program's own page under the «Клуб» tab,
      and a step over the tabs. **Two presses are real**: «Бүртгүүлэх»
      on the step leaves the coach a request to join at the price
      chosen, «Бүртгэлээ цуцлах» on the page takes it back — and each
      sends the coach a notice.
      - **The design draws neither of the two.** They are put together
        from the app's own pieces, in the first page's language, and
        hold what V1's page and its dialog hold. Go on from what is
        built, or draw them first?
      - **Neither has been pressed against a real coach's program.**
        The first real one sends a real coach a notice: tell that coach
        first.
      - **The price is chosen on the step.** V1's page has the choice
        and its dialog names it; the app's page lists the prices, and
        the step asks for one, the first there is to ask for chosen to
        begin with. As it should be?
      - **What was asked is read back on the step** — «Бүртгүүллээ»,
        the program, the price and the coach — and «Хаах» leads back to
        the program's page, drawn from its top, where the request
        stands. V1 says it in a line that goes by itself. The read-back
        does not repeat the member's note to the coach. Should it?
      - **A member who has asked is told so first on the page**, over
        the poster: what they asked for, «Дасгалжуулагч тантай
        холбогдоно.», the coach's number to call and «Бүртгэлээ
        цуцлах». V1 says it under the prices. As it should be?
      - **Taking a request back is asked about** with the program and
        what was asked under the question, and that the coach is told;
        afterwards the page says «Бүртгэл цуцлагдлаа» until it is left.
        Enough?
      - **The poster** stands in a box of its own shape, no taller than
        one and a quarter times its width, and a press shows it over
        the whole phone, as large as the phone shows it whole. It
        cannot be pinched wider there, as V1's page can be in a
        phone's browser. Wanted, for a poster with small print?
      - **Only a price a request can name can be chosen**: one of the
        six places, a name of at most forty letters, a whole amount.
        Any other is listed on grey, and a program with none says
        «Үнийг дасгалжуулагчаас асууна» with no way to ask. V1's own
        form makes no such price. As it should be?
      - **A program hidden while the step is open** says «Энэ сургалтын
        бүртгэл хаагдсан байна.», and a price changed while it was
        chosen «Сонгосон үнэ өөрчлөгдсөн байна. Дахин сонгоно уу.»,
        with nothing sent. As it should be?
      - **Words that are the app's own**, to be read once: «Сургалт»
        (the page's title), «Зурагт хуудас» and «Томруулж харах» (what a
        screen reader is told of the poster), «Бүртгүүлж байна…»,
        «Цуцалж байна…» (a lesson's word, on the button that takes a
        request back), «Өөрийнхөө сургалтад бүртгүүлэх боломжгүй.», «Та
        энэ сургалтад бүртгүүлсэн байна.», «Энэ сургалтын бүртгэл
        хаагдсан байна.», «Сонгосон үнэ өөрчлөгдсөн байна. Дахин сонгоно
        уу.», «… Дасгалжуулагчид мэдэгдэл очно.», «Бүртгэлээ цуцалж
        чадсангүй. Дахин оролдоно уу.» and, under «Засах», «Нэр,
        тайлбар, үнэ, зурагт хуудас». The others are V1's.
      - **A coach looking at their own program** is shown «Засах»,
        which opens the program's form in the app (16d; V1's form in
        the in-app browser until 2026-12-17), and «Миний хуваарь»,
        their desk in the app (16d).
      - **«Миний бүртгүүлсэн сургалт» on coaching's first page does not
        say what was asked for**; the program's page does. In the row
        too?
      - **The notices are V1's** — «Сургалтад бүртгүүллээ» and
        «Сургалтын бүртгэлээ цуцаллаа» — and both open the coach's
        desk, the app's own since 16d.
      - **A request that is slow can be left after eight seconds.** It
        is then made — or refused — with nobody told on the step; the
        program's page shows it as it then is. Enough for now?
      - **Where words do not fit**, on a narrow phone: a price's name
        goes on to as many lines as it needs beside its amount, and
        under 350 points the step's two buttons stand one over the
        other. Nothing that is a fact is cut short.
      - On a real phone, still to try: all of it — the poster in its
        box and over the whole phone, the keyboard over the note's
        field and the buttons held at the bottom edge, the phone's back
        button and the swipe on the step, and each of the two presses
        with the coach told first. What to look at first is listed at
        the end of the README's section.
- [ ] V2, a coach's own desk — for the owner to decide (2026-12-16; see
      `apps/mobile/README.md`, «A coach's own desk»). Three screens: the
      desk («Миний хуваарь») and the form for a coach's own words («Миний
      танилцуулга») under the «Бусад» tab, and the step that opens times
      («Цаг нээх») over the tabs. **Nine changes are real**: times
      opened, a time taken back, a lesson cancelled, a request to move
      one granted or turned down, a program shown, hidden or removed, a
      request to join one taken off, and the coach's words saved — and
      the member whose lesson, request or program it was is sent a
      notice.
      - **The design draws none of the three.** They are put together
        from the app's own pieces, in the first page's language, and
        hold what V1's desk holds. Go on from what is built, or draw
        them first?
      - **None has been pressed against a real coach's times, lessons or
        programs.** Opening a time and taking it back tell nobody; the
        first real cancel, answer to a request, removal or request taken
        off sends a real member a notice: tell that member first.
      - **«Цаг нээх» is one page**, with what a press would open read
        back at its foot before the press — not a wizard of several
        steps, as making a game is. One page, or steps (the day, the
        hours, the repeat, the reading back)?
      - **An hour is picked in tens of minutes**, from six in the
        morning to eleven at night, as everywhere in the app. V1's field
        takes any minute. Enough?
      - **A phone keeps the hours of the day it opened last**, one for
        the phone whoever is signed in, as V1 keeps one for the browser.
        Enough, or one for each coach?
      - **A time nobody has booked is taken back without a question**,
        and a program is shown or hidden without one (V1). A cancel, a
        removal and a request taken off ask first, and name what they
        are about. As it should be?
      - **A request to move a lesson is answered with no question.**
        «Зөвшөөрөх» moves the lesson at once, and withdraws the open
        times it would lie across (V1). Ask first?
      - **The notices are V1's**, with the moment said whole: «Хичээл
        цуцлагдлаа», «Хичээлийн цаг солигдлоо», «Цаг солих хүсэлт
        татгалзагдлаа», «Сургалт хаагдлаа», «Сургалтын бүртгэл
        хасагдлаа». A lesson's opens coaching's first page in the
        member's app.
      - **Words that are new**, for a look: «Энэ захиалгыг цуцлах уу?»,
        «Тоглогчид мэдэгдэл очно, цаг дахин сул болно.», «Цаг дахин сул
        болно.», «Захиалгыг цуцлах», «Энэ захиалга өөрчлөгдсөн байна.
        Жагсаалтаа дахин харна уу.», «Энэ цаг аль хэдийн хаагдсан эсвэл
        эхэлсэн байна.», «Энэ хичээл аль хэдийн цуцлагдсан эсвэл эхэлсэн
        байна.», «Энэ хүсэлт хүчингүй болсон байна.», «Хүссэн цаг нь
        хичээлийн одоогийн цагтай ижил байна», «… сургалтыг устгах уу?»,
        «Бүртгүүлсэн 3 хүний хүсэлт хамт устана.», «Энэ бүртгэлийг
        сургалтаас хасах уу?», «Гишүүнд мэдэгдэл очно.», «Энэ сургалт
        аль хэдийн устгагдсан байна.», «Энэ бүртгэл аль хэдийн
        цуцлагдсан байна.», «Нийтэлж байна…», «Нууж байна…», «Устгаж
        байна…», «Зөвшөөрч байна…», «Татгалзаж байна…», «Өдөр, цаг,
        завсарлага, давталтаа сонгоно», «Танилцуулга, заадаг газар,
        хичээлийн үнэ», «Танилцуулга бичээгүй байна.», «Хичээлийн үнэ
        оруулаагүй байна.», «Нээгдэх цаг», «12 цаг нээгдэнэ.», «3 нь
        өнгөрсөн эсвэл давхцсан тул орхигдоно.», «ба өөр 9 өдөр», «Нээж
        байна…», «Хаасан ч цаг нээгдэнэ.», «Хоолны цагийг арилгах»,
        «Гаригууд», «Сургалт нэмэх» and «Гарвал хадгалагдсан эсэхийг
        дараа нь «Миний хуваарь»-аас шалгана уу.» The others are V1's.
      - **A change that is slow can be left after eight seconds.** It
        is then made — or refused — with nobody told on the step or the
        form; the desk shows it as it then is. Enough for now?
      - **Where words do not fit**, on a narrow phone: a lesson's
        «Цуцлах» goes under its number, under 375 points the seven
        weekdays stand in two rows, and under 350 the step's two buttons
        stand one over the other. Nothing that is a fact is cut short.
      - On a real phone, still to try: all of it — the desk under the
        bar with many days of times, the questions with the phone's back
        button, the calendar and the clocks on the step and its buttons
        held at the bottom edge, the keyboard over the form's fields,
        the question about leaving it unsaved, the phone keeping a day's
        hours, and each of the nine changes with the member told first.
        («Сургалт нэмэх» and «Засах» open the app's own form since
        2026-12-17: the next entry.) What to look at first is listed at
        the end of the README's section.
- [ ] V2, a coach's program form — for the owner to decide (2026-12-17;
      see `apps/mobile/README.md`, «A coach's program form»). One form
      over the tabs, in V1's four steps — «Зурагт хуудас», «Тухай»,
      «Үнэ», «Нийтлэх» — which «Сургалт нэмэх» and «Засах» open. **Its
      two buttons are real**: «Нийтлэх» and «Нууцалж хадгалах» write the
      program whole, with its poster, where the members read it. Nobody
      is told.
      - **The design does not draw the form.** It stands in the frame
        of the wizard a game is made with, and holds what V1's four
        steps hold, under V1's words. Go on from what is built, or draw
        it first?
      - **Neither button has been pressed against a real coach's
        programs.** A save tells nobody, but a program that is shown is
        what every member reads from that moment: make the first one
        for the trial, and save it hidden.
      - **Two packages are new** — one opens the phone's own list of
        pictures, the other makes the poster from the picture chosen.
        Both are in Expo Go. `npm install` in `apps/mobile` after
        pulling.
      - **The picture comes from the phone's pictures; the camera is
        not offered.** V1's box for a file offers the camera too on a
        phone. The camera as a second way?
      - **A build of the app's own would carry two sentences for an
        iPhone**: «Сургалтын зурагт хуудсанд зураг сонгоход ашиглана.»
        for the pictures and «Сургалтын зурагт хуудсанд зураг авахад
        ашиглана.» for the camera, each with its English. As the form
        is built it asks neither: the phone's own list hands over the
        one picture that was chosen. No leave for the microphone is
        named, and on Android the camera's is kept out of the app. As
        it should be?
      - **An amount is whole tögrög.** Pasted with its möngö
        («50,000.00₮») it is 50000, as V1 keeps it. Two things are not
        V1's: a part of a tögrög is left out where V1 counts it to the
        nearest whole one («1200.50» is 1200 here, 1201 there), and
        «1.200.000» is 1200000 where V1 keeps no price. The same holds
        from this step for a coach's own two prices on «Миний
        танилцуулга», where «80,000.00₮» was kept as eight million. As
        it should be?
      - **A price with an amount and no name is not kept**, as in V1:
        the last step does not list it. Say so on the third step too?
      - **There is no «Болих», and a form that was left is gone.** The
        header's arrow goes a step back and, from the first step, out;
        leaving with something changed is asked about first. V1 keeps
        what was typed until «Болих», a save, or its form opened for
        another program. Enough?
      - **Once a program is saved the form closes**, and the page it
        was opened from — the desk, or the program's own page — says
        «Нийтлэгдлээ» or «Хадгалагдлаа — гишүүдэд харагдахгүй» at its
        top. V1 opens the program's page after every save. Which?
      - **The first step waits while a poster is made.** V1 lets the
        step be left meanwhile, and a save pressed before the picture
        is ready is made without it. As it should be?
      - **A poster another phone removed stays drawn in a form that
        was open**; left alone, the program is saved with none, as it
        stood by then. Rare. Enough for now?
      - **«Засах» can be pressed while another change of the desk is
        on its way.** The form opens, and a save made before that
        change has ended is told to wait. Enough?
      - **Words that are new**, for a look: «Зургийг бэлтгэж байна…»
        and «Зурагт хуудсыг харуулж чадсангүй». The others are V1's,
        and the app's own for a form («Өөрчлөлт хадгалагдаагүй байна»,
        «Сүлжээ удаан байна. Түр хүлээнэ үү…»).
      - **A save that is slow can be left after eight seconds**, as on
        the desk: it is then made, or not, with nobody told on the
        form; the desk shows the program as it then is.
      - **Where words do not fit**: on a phone narrower than 350 points
        «Буцах» is drawn narrower, so that «Нийтэлж байна…» beside it
        is whole. Nothing that is a fact is cut short.
      - On a real phone, still to try: all of it — the phone's list of
        pictures and what it hands over (a picture an iPhone keeps as
        HEIC, a very large one, one taken on its side), how long a
        poster takes to make and which kind it is written as, the
        keyboard over the fields and the number keys on an amount, the
        buttons held at the bottom edge, the list for how many learn
        on one fee, the question about leaving with the phone's back
        button and the swipe, the poster over the whole phone, a save
        with the connection off, and each of the two saves on a
        program made for the trial. What to look at first is listed at
        the end of the README's section.
- [ ] V2, the format's rulebook — for the owner to decide (2026-12-17;
      see `apps/mobile/README.md`, «The format's rulebook»). «Форматын
      дүрэм» is in the app: a tile on a tournament's «Мэдээлэл» — a
      cup's own document, a plain draw's primer of match play, a
      Scramble's, a Four-Ball's and a Foursome's part — and one row on
      the page of a game played two a side. The words are V1's own,
      read from the file V1 shows; nothing is read from or written to
      the database for it.
      - **«Вебээр нээх» on «Мэдээлэл» names nothing now.** V1's page of
        a tournament holds nothing on its «Мэдээлэл» that the app's
        does not. Keep the row as a way to the web page, or drop it?
      - **The rulebook is Mongolian in English too**, as in V1: it is
        the club's text. An English one would be new text to write.
      - **A team tournament has the rulebook once**, on «Мэдээлэл»; V1
        repeats it folded under the board. Under the board too?
      - **A game's rulebook folds once**: the row opens the line on how
        a group plays the format and the format's part together. V1
        folds the part a second time inside. Enough?
      - **A cup's Match Center has no «Форматын дүрэм» button**; V1's
        leads to «Мэдээлэл». Wanted there too?
      - **After a change of the rulebook's text** (in
        `packages/core/src/mcup-rules.js`), `npm run test:mp` says
        whether the app can still show it: a tag the reading does not
        know fails the test instead of reaching a phone.
      - On a real phone, still to try: a part opened and folded under a
        finger, a cup's document with every part open, the long titles
        on the smallest phone, and what VoiceOver and TalkBack say of a
        row. What to look at first is listed at the end of the README's
        section.
- [ ] V2, the home's banners — for the owner to decide (2026-12-17;
      see `apps/mobile/README.md`, «The home's banners»). By the
      owner's word of 2026-12-17 the home has a large banner at its
      top, a thin sponsor's banner and the news: the club's news in a
      banner under the greeting, and the sponsor's strip under it —
      what the console's «Мэдээ» page keeps. Nothing is written. The
      choices below are the builder's, for a yes or a no:
      - **The news is the banner.** The newest six pieces with a
        title, each over the whole width, 16 to 9 (219 points tall on
        a phone 390 wide); several take it in turn every five
        seconds, as on V1's home. Six, or every piece as in V1? Five
        seconds?
      - **The home has no list of news**; every piece is on the hub's
        «Мэдээ». The design draws a list on the home, with «Бүгд».
        Wanted on the home too?
      - **A title on three lines at most**, then «…»; the hub shows
        two. Enough?
      - **The sponsor's strip is as tall as its picture makes it**, to
        the design's 358 by 100 at most (109 points on a phone 390
        wide): a banner of 4 to 1 is 98 points tall, one of 8 to 1 is
        49. A fixed height instead?
      - **The strip is on the home only.** V1 shows the sponsor's
        banner under the header of every page. On other pages of the
        app too?
      - **The banner first, the strip under it.** The other way
        round — the strip right under the greeting — is a line to
        change.
      - **No «Presented by» line** and no box round the sponsor's
        banner, which the design draws: the strip is the admin's own
        picture. Wanted?
      - **An uploaded picture is drawn on the hub's «Мэдээ» now** — a
        row showed the club's mark in its place — and a title is
        taken to its 200th letter (the console stores none longer).
      - **A tournament's sponsors turn every 3.5 seconds on an iPhone
        now**; they missed every second turn (read in the phone's own
        code, not yet seen on a phone).
      - **The home read every piece of news the club keeps**, as
        V1's home and the hub do, with the pictures stored in them,
        and showed six. Since the step after it the home asks for the
        newest eight by their keys (the entry below).
      - **What else the home should hold** — the weather, quick
        buttons («Тоглолт үүсгэх», «Хоолны цэс», «Дасгалжуулагч»), the
        last game with its score — was asked on 2026-12-17, with a
        picture of each, and the owner chose all three the same day:
        built in the step after (the entry below).
      - On a real phone, still to try: the banner turning by itself
        and under a finger, on an iPhone above all; a picture uploaded
        on the console, and one dragged off its middle there; the
        sponsor's strip coming under the banner; «Reduce Motion» on;
        and what VoiceOver and TalkBack say of a piece and of the
        strip. What to look at first is listed at the end of the
        README's section.
- [ ] V2, the home's weather, ways out and last game — for the owner
      to decide (2026-12-17; see `apps/mobile/README.md`, «The home's
      weather, ways out and last game»). By the owner's choice of
      2026-12-17 — all three of what was offered — the home has the
      weather beside the greeting, three ways out under the sponsor's
      strip, and the last played game before the handicap. Nothing is
      written. The choices below are the builder's, for a yes or a no:
      - **The weather is folded**: the sky, the temperature and the
        wind at the end of the date's line; the place, what it feels
        like, the day's range, the chance of rain and the source open
        under the greeting at a press. Open from the start instead?
      - **Whose weather**: the next game's course — the club's own
        with no game ahead, and for a course typed by hand (V1 shows
        the weather of Ulaanbaatar's centre for one). Right?
      - **«18°», with no plus sign**, as on a game's page; the picture
        the choice was made from had «+18°». A plus wanted?
      - **The forecast's source is named in the fold**, with a link,
        as its licence asks. The home's weather also means more calls
        to the free service: up to one an hour from a phone that has
        the home open, where there was one for a game's page looked
        at. The free service is for non-commercial use, under 10,000
        calls a day (the entry «Weather source (Open-Meteo)» above):
        a paid plan is the owner's decision before the store release.
      - **Three ways out**: «Тоглолт үүсгэх», «Хоолны цэс»,
        «Дасгалжуулагч», as chosen. «Тоглолт үүсгэх» does what the
        bottom bar's «+» does. Others in their place, or a fourth?
      - **«Сүүлийн тоглолт» stays for as long as it is the last
        game**; V1 shows it for seven days. It shows the strokes and
        the strokes to par — no net, no place among the players: V2
        works out no handicap. Seven days instead? More on it?
      - **The last game stands after the games to come**, before the
        handicap; V1 has it right under the next game. Higher?
      - **The home asks for the newest eight pieces of news**, by the
        keys the admin pages give them, and no longer every piece
        with its picture. A piece stands by the moment it was made: a
        date written over by hand does not move it into the banner.
      - On a real phone, still to try: the weather's row under a
        finger, the fold opening and the greeting standing where it
        stood; the letters made larger in the phone's settings — the
        date then gives way to the weather beside it, on its one line
        in smaller letters, and so does a one-word name of a way out
        on a narrow phone (a browser cannot draw letters smaller to
        fit: there the date's end and the word's sides are cut, on a
        screen under some 300 points wide only); the three ways out
        and the last game opening their screens, and «back» from
        each; and what VoiceOver and TalkBack say of the weather, open
        and shut.
- [ ] V2, the score card's nines under a finger — for the owner to
      decide (2026-12-17; see `apps/mobile/README.md`, «The flight's
      card under the rows»). By the owner's word from the phone
      (2026-12-17: the eighteen holes still looked as they had, and the
      two nines ought to slide sideways), the flight's card under the
      rows of score entry has its two nines side by side: a finger
      slides it from one to the other, the arrows under it step it as
      before, and the dots follow. Nothing new is read or written. The
      choices below are the builder's, for a yes or a no:
      - **The arrows are kept** beside the finger, as V1's scorer has
        both. Arrows no longer wanted?
      - **A nine put in sight by hand stays** while strokes are entered
        and holes of the same nine are stepped through; the card goes
        back to the hole's nine when the hole on the screen crosses to
        the other nine. V1's card goes back at the next stroke, from
        any phone. As V1 instead?
      - **Pressing the card opens the holes** to step to, as it did
        before the step. V1 steps to the hole whose number is pressed
        at the card's head. That instead?
      - **On a phone asked to keep the screen still** (Reduce Motion)
        the arrows and the hole put the card on a nine at once; a
        finger slides it all the same.
      - **The other cards are as they were**: a tournament's score
        entry shows its strip of holes, and the Scorecard its two nines
        one under the other. The same sliding card wanted there?
      - On a real phone, still to try — it was tried in a browser,
        whose sliding is not a phone's: the card opening on the back
        nine with the hole on it (hole 10 and on), without being seen
        to slide there; a swipe sideways on the card, and a swipe up
        and down begun on it, which is to move the screen and not the
        card; a tap on it; the card going with «Дараагийн нүх» from
        the 9th to the 10th; «Reduce Motion» on; and what VoiceOver
        and TalkBack say of the card and of its arrows.
- [ ] V2, the first-run setup and the country — for the owner to decide
      (2026-12-20, step 68; see `apps/mobile/README.md`, «The first-run
      setup, a member's country, the phone's country code (step 68)»).
      - **The list of 44 countries** was chosen by the builder. All the
        world's, or add as asked?
      - **The setup's steps**: language and country only. A profile
        picture, the GHIN® number and notices could follow; the GHIN®
        check asks the real GHIN service, so it stays in «Тохиргоо».
      - **A phone of another country** signs in with the password until a
        sign-in by a code sent to the phone is built (Firebase Phone Auth,
        a development build; plan step 69 and the sign-in methods).
- [ ] V2, «Заавар» (how the app is used) — for the owner to read
      (2026-12-20, step 67; see `apps/mobile/README.md`, ««Заавар», how
      the app is used (22)»). Nine topics written by the builder from the
      screens as they are: the owner reads the words, adds or drops topics.
      Pictures in the steps were left out (each would go stale with any
      change of a screen).
- [ ] V2, «ТА» off a game's page and the map from the game's tee — for the owner to decide
      (2026-12-20, steps 63 and 65; see `apps/mobile/README.md`, «The
      game's page without «ТА», the map from the game's tee (04, 09)»).
      - **Only «ТА» on a game's page went.** The flight's «ТАНЫХ» and «ТА»
        on the tournaments' pages stay. Those too?
      - ~~**Gold**: is the course list's Gold the map's yellow tee box?~~
        Answered 2026-12-20 by the owner: yes; a game on Gold asks the map
        for `yellow`.
      - **The map from the tee** waits on the owner publishing map v33
        (golfup-course-map PR #24) from the PC.
- [ ] V2, the home's order and a tee time from the home — for the owner to decide
      (2026-12-20, step 62; see `apps/mobile/README.md`, «The home's order
      and a tee time from the home (01)»; the plan of the day's feedback,
      steps 62–66, is the owner's plan document). The builder's choices,
      for a yes or a no:
      - **A time pressed opens the wizard** at its second step, not a
        booking at once: players, format and payment are still asked.
      - **Seven days**, the club's course only, 18 or 9 (9 = the front
        nine). Further days by the wizard's calendar.
      - **The sheet is asked whenever the home is in front** (once a
        minute at most): more requests to the club than before. Only
        once the row is in sight instead?
      - **The Handicap Index at the name's side** for the members who see
        GHIN® today (the trial switch); «—» while GHIN® has none. A
        member with no GHIN® number sees no handicap (the app works out
        none).
      - **«Миний тоглолтууд»**: the next game and three more, «+N
        тоглолт» for the rest; the invitations under it. The tile is
        titled «Явагдаж байна» while a game is being played.
      - **The name opens the member's own page** (19).
- [ ] V2, a picture shared as a story — for the owner to decide
      (2026-12-18; see `apps/mobile/README.md`, «A picture as a story (08,
      12, 07)»). The share panel of the results, of a game's Scorecard and
      of a card of a tournament has two chips over the picture, «Пост 4:5»
      and "Story 9:16" (V1's words); the story is shared 1080 by 1920.
      Named to the owner on 2026-12-17 among the results' other pictures.
      Nothing new is read or written. The builder's choices, for a yes or a
      no:
      - **The story is the same picture**, every line of it, between two
        bands of navy (285 pixels each, where a story's app lays its
        buttons). V1 draws its story anew, larger, with six lines of a
        board and the cover photo behind. Larger letters and fewer lines
        instead?
      - **The bands are plain navy.** The club's mark, the tournament's
        cover photo or the hashtags in them?
      - **The shape chosen last is kept** while the app runs, and a new
        start begins with «Пост 4:5». Kept for good on the phone instead?
      - **"Story 9:16"** is V1's word, in Latin letters in the Mongolian
        app too. «Стори 9:16»?
      - **On a phone**: «Хуваалцах» on finished results, "Story 9:16",
        «Зураг хуваалцах» into Instagram's story — the picture clear of
        its buttons at the top and the foot?
- [ ] V2, a player's tournament card as a picture — for the owner to
      decide (2026-12-18; see `apps/mobile/README.md`, «A card of a
      tournament as a picture (07)»). «Миний үр дүн» on a card of a
      tournament («Хуваалцах» on anybody else's) opens, on a phone, the
      panel the results have, with the card as a picture. Named to the
      owner on 2026-12-17 among the results' other pictures. Nothing new
      is read or written. The builder's choices, for a yes or a no:
      - **The place and the total are the board's, read gross** (or in
        points) with nobody looking, whatever the card was opened in —
        as the words the button shares. A net picture where the card was
        opened net?
      - **The round drawn hole by hole is the one the card is open on**;
        V1 draws the latest. As it should be?
      - **The pars' rows and the line of what stood out** (the best
        round, and how much of the field stands below) stand only where
        the tournament has no sponsors on the picture: there is not the
        room for both. Sponsors first — or the card first, and the
        sponsors' strip left out of a card's picture?
      - **The share of the field** («оролцогчдын 85%-иас дээр») is of
        those with a place on the card's board; never said of the one
        who leads alone (V1 says 100%), at most 99. V1 says «талбайн»:
        «оролцогчдын» was chosen since «талбай» is the course. As it
        should be?
      - **No picture** — the words at once, as before — for a card with
        no hole in, and for a Four-Ball pair's player (their pair's card
        has one). V1 draws a card with nothing on it, and fails for a
        pair's player. A line that says why?
      - **A line of nine rounds** is cut short, as on the results' own
        picture. A smaller letter, or the last rounds only?
      - **Not drawn**: the player's photograph (the app holds none),
        badges. Wanted? (A story of 9:16 is the same picture since
        2026-12-18: the entry above.)
      - On a real phone, still to try: a finished card, a card mid-round
        («12 нүх» under the total), a team's card, a tournament with
        sponsors, sharing it into a chat as an image.
- [ ] V2, a game's result as a picture — for the owner to decide
      (2026-12-18; see `apps/mobile/README.md`, «A game's result as a
      picture»). «Хуваалцах» on a game's Scorecard opens, on a phone,
      the panel a tournament's results have: the game's result as a
      picture, 1080 pixels by 1350, to share as an image — or the link,
      as before. It was named to the owner on 2026-12-17 among the
      results' other pictures. Nothing new is read or written. The
      choices below are the builder's, for a yes or a no:
      - **The whole game is on it, every flight**, as on V1's picture —
        not the flight the card has on the screen. The flight alone
        instead, or a choice of the two?
      - **Names are the card's**: the given name («Тэмүүлэн»), with
        the father's initial where two share it. V1's board writes the
        nickname. As it should be?
      - **Stroke play stands by net** only when everyone on the board
        has a handicap entered for the game (V2 works out none), and
        the whole handicap is then taken off from the first hole, as
        on V1's board and on score entry's own line: a card one hole
        in, a bogey off 22, stands at −21 on a picture shared mid-round.
        As V1 — or should a card still out stand by its strokes so far?
      - **The nines of the 9/9** are named under the leader only where
        everyone has a handicap, and only once somebody has finished
        the nine; V1 names whoever stands best part of the way round.
        As it should be?
      - **Two level on a nine** are both named while the line has room
        («F9: Ганзориг, Билгүүн −3 · B9: Ганзориг −2»), and counted
        where it has not («F9: 2 тоглогч тэнцсэн −3 · …»), so that the
        back nine's figure is never the part cut off. More than two
        are always counted. Two names of great length with nobody
        level still end in an ellipsis. Counted — or a smaller letter,
        or a second line, instead?
      - **Skins**: a board for each flight where a skin has been
        taken, two side by side at the most; a third flight and on are
        counted («+1 флайт»). On one of two side by side a name of
        seventeen letters is cut short. A picture a flight instead?
      - **Matches**: four with a frame each fit; more stand closer
        (seven, or six of teams); past that the rest are counted («+3
        матч»). A team's two players stand one under the other. A name
        of up to seventeen letters stands whole in a match's row; a
        longer one is cut short.
      - **One picture, four to five.** V1 also offers a story (9:16)
        and the result as text for a chat. Wanted in the app?
      - **Until something counts** — a hole, a skin, a match begun —
        the button shares the link alone, as before, and says nothing
        of why there is no picture. A line that says so?
      - On a real phone, still to try — it was tried in a browser:
        the picture of a game in each format the club plays, as an
        image in the share sheet (its letters, its frames, the QR
        code); a 9/9 game's line of the nines, that it ends with the
        back nine's figure; the panel on the Scorecard opened from
        score entry; a game of matches with long names.
- [ ] V2, the members' list — for the owner to decide (2026-12-10; see
      `apps/mobile/README.md`, «The members' list»). One screen under
      the «Клуб» tab, which the hub's «Гишүүд» row opens, with a panel
      for one member. **One press is real**: the star follows a member,
      or stops following them, in the database V1 uses.
      - **The name of the page**: «Гишүүд», as the hub's row and V1 say
        it, with «Бүх тоглогч» for everyone, V1's words too. Or
        «Тоглогчид»? (The plan asks the same.)
      - **Who is shown a member's bank details**: every member, as in
        V1 — the row's card opens them. With sign-up open, is that
        still right, or only for members one has played with, or
        follows? (The plan asks the same.)
      - **No phone number is shown.** V1's panel has a line for it. The
        app's does not, until the owner says who may see one.
      - **Under a name stands the nickname** — or the whole name, for a
        member with no nickname — and not the bank's name, which the
        design's sample has there: the list is drawn from the public
        half of the records, and a member's bank details are read when
        their panel is opened, one member's at a time. For the same
        reason the card stands on every row, with «Данс бүртгээгүй
        байна.» in the panel of a member who has none. As it should be?
      - **«H.I.™» is shown to admins alone**, while GHIN® is on trial —
        V1's own switch. Everyone else has no such column, and the
        design draws it for all. The app works out no index of its own:
        once GHIN® is granted the column opens for every member. As it
        should be?
      - **An index the Handicap Committee has set is shown with its
        letter**, «12.3M», as GHIN® writes it — on the home screen and
        on Account too since this step, which showed «—» for one until
        now. One that is withdrawn («WD») is shown as none, «–»: the
        guide has no way of writing one. Should «WD» be said?
        (The two letters, read on 2026-12-10:
        https://scga.org/scga-blog2/view/the-handicap-alphabet-soup)
      - **A word that is no index is none**: until this step the home
        screen and Account read a blank word as «0.0». They show «—»
        now, as for a member GHIN® gave nothing.
      - **The list runs by given name**, as the wizard's picker does,
        with the family name's first letter before it («Б. Тэмүүлэн»);
        V1's runs by nickname. As it should be?
      - **A member on hold is listed**, as in V1, with nothing to say
        so. Should such a member be left out, or marked?
      - **An account number or an IBAN is shown whole or not at all**,
        and not at all where it holds a sign that is not seen, a letter
        of a script written from the right or an emoji: «–» stands
        there. V1's forms save an account number as its digits alone,
        so none of theirs is such a one; an IBAN is saved as typed.
      - **«Данс + IBAN хуулах» copies the IBAN first**, without its
        «MN», and the account number after it, and then says «IBAN +
        Данс хуулагдлаа»: V1's own order and words. Is that the order
        the banks' apps want pasted?
      - **Following is one write now**, to both places or neither — on
        a game's page too, whose star uses the same function. V1 writes
        the two side by side.
      - **A new module, `expo-clipboard`** (~58.0.4, the version Expo
        SDK 58 names for it): without it nothing can be copied on a
        phone. It was added with npm, since `npx expo install` cannot
        run where this was built; run `npx expo install --check` on
        your own machine. With it the scorecard's «Линк хуулах» can be
        made as the design draws it. Wanted?
      - **The list is kept ten minutes**: a member who signs up, or
        changes their name, shows in it up to ten minutes later. A pull
        to read it again is not built. Wanted?
      - **Five thousand members are listed at most**, the first by
        key. The club is far from it; past it the list needs to be
        read in parts, which needs an index in the database's rules.
      - **V1's panel leads on to a member's GHIN® scores**, for an
        admin. The app's does not yet: with the profile (19)?
      - **Words that are the app's own**, to be read once: «Гишүүн
        хайх» (what a screen reader calls the field), «Гишүүн · А–Я»,
        «Данс» and «Дагах» over the columns, «Дагагч», «Данс харах»,
        «Миний данс харах», «Гишүүн байхгүй», «Олдсонгүй», «Хадгалж
        чадсангүй. Дахин оролдоно уу.», «Тойрог», «Банк», «Хуулах»,
        «Хуулагдлаа», «Хуулж чадсангүй», «Дансны мэдээллийг уншиж
        чадсангүй.», «Данс бүртгээгүй байна.», «Та дансаа бүртгээгүй
        байна. Тохиргоо хэсэгт нэмнэ үү.» and «Handicap Index®
        уншигдсангүй». In English the columns are «BANK» and «FOLLOW».
      - On a real phone, still to try: all of it — the list under the
        bar with a hundred and more members, the keyboard over it, the
        tabs sliding, the panel, a copy pasted into a bank's app, and
        the star with the other member told first. What to look at
        first is listed at the end of the README's section.
- [ ] V2, the ranking — for the owner to decide (2026-12-10; see
      `apps/mobile/README.md`, «The ranking»). One screen under the
      «Клуб» tab, which the hub's «Чансаа ба статистик» row opens. It
      only reads: a ranking is still uploaded on V1's admin page.
      - **Two steps.** This one is the screen's frame and its «Чансаа»
        tab. «Eagle · Birdie» and «Статистик» opened V1's statistics
        page over the app until the next step (18b) built them: the
        entry after this one.
      - **Which row is the member's** is told by name, since an upload
        is a sheet of names: both names whole; or with one letter
        amiss, where the row writes its names out; or shortened as a
        list shortens one («Б.Тэмүүлэн»). Two members whose names the
        list writes alike are both shown that row as their own, and a
        member the list spells another way is shown none. The sure way
        is an upload that names the member: the admin's page matching
        each row to a member when the sheet is uploaded, and asking
        the admin where it cannot tell. Wanted? (The plan asks the
        same.)
      - **«ШИНЭ» only against a ranking before.** In the first ranking
        ever uploaded no row says «ШИНЭ»; V1 marks every row of it with
        its dot. As it should be?
      - **Points written with a comma**: «65,7» is read as 65.7, as V1
        reads it. «1,234» is shown as it stands, since a sheet that
        shows its thousands so hands that over; V1's page shows «1.2»
        for it. And where a sheet has no column of places, V1's upload
        orders the rows by their points and reads «1,234» as 1.234
        there too. Do the club's sheets ever write a thousand with a
        comma? If so V1's upload needs a fix of its own (not made
        here).
      - **A word where points should stand** — «DQ», «–» — is shown as
        it stands where it has twelve letters at most, and not at all
        where it is longer. V1 shows any word whole, and reads a number
        off the front of one that begins with a number.
      - **A thousand rows at most** are read and listed, the first of
        the list. The club's ranking is far from it.
      - **Twenty rows a page**, with «Цааш үзэх (130)» for the next
        twenty, as a tournament's board has it. The design draws twelve
        and V1 all of them at once. As it should be?
      - **The day of the upload is the phone's own**, with its weekday
        («5-р сарын 10 · Ням»). V1 writes the day it was in London at
        that moment: for an upload before eight in the morning here,
        the day before.
      - **The ranking is read each time the page is opened** and
        nothing of it is kept on the phone, so a member with no
        connection sees none. A pull to read it again is not built:
        leaving the page and coming back reads it. Wanted otherwise?
      - **The moment and the rows are two reads**, sent together. An
        upload that lands between the two answers would show the new
        rows under the old day, or the other way round, until the page
        is opened again. One read of the whole place would end that,
        and would bring the ranking before along each time, as V1's
        does.
      - **A letter amiss in a short word**: the ranking does not take
        «Ат.Тэмүүлэн» for «Бат Тэмүүлэн». The rule a tournament's board
        goes by for a line that carries no member — V1's, and the
        app's — still does. Should that one be held to the same?
      - **V1's home page shows the first ten of the ranking.** The
        app's home screen has no such block, and the design draws none.
        Wanted there?
      - **Words that are the app's own**, to be read once: «Чансааг
        уншиж чадсангүй.», «НЭР» over the names, «ШИНЭ», and what a
        screen reader is told of a row and of the band («Таны байр 12,
        2 байр ахисан, оноо 254.0»). The others are V1's or the
        tournament page's.
      - On a real phone, still to try: all of it — the list under a
        finger with the band standing over it, «Цааш үзэх» down a long
        list, and the page on a narrow phone and with the phone's type
        set larger. What to look at first is listed at the end of the
        README's section.
- [ ] V2, a season's eagles and birdies and its figures — for the owner
      to decide (2026-12-10; see `apps/mobile/README.md`, «A season's
      eagles and birdies, and its figures»). The two other tabs of the
      ranking's screen, «Eagle · Birdie» and «Статистик», which opened
      V1's statistics page until this step. They only read: the
      tournaments, and nothing else.
      - **A tournament with no day is in no season.** A season is the
        year of a tournament's first day, read as the tournaments' list
        reads a day, and the list holds a tournament with no day to be
        still to come. V1 takes the first four letters of whatever
        stands there. As it should be?
      - **A tournament that begins on 31 December and ends in January**
        is the old year's here, by its first day, as V1 has it. The
        tournaments' list files it under the year of its last day once
        it is over. Should the two go by one day?
      - **The tabs open on this year as soon as a tournament of it is
        entered**, played or not: «ТЭМЦЭЭН 1», «ТОЙРОГ 0», nobody to
        name. V1's page does the same. Or should the season before stay
        in front until something of the new one has been played?
      - **The champions are one season's**, twenty at a time under
        «Цааш үзэх». V1 lists every year's on one page. As it should
        be?
      - **Which round can be «Шилдэг тойрог»**, as V1 has it: the
        lowest by strokes, whatever the course's par. A Scramble's and
        a Foursome's round is the team's and stands beside a single
        player's; a Stableford tournament's rounds count, by their
        strokes; a Four-Ball's do not, its pairs having no card of
        their own, though its members' cards count for eagles and
        birdies. As it should be — or a team's round apart from a
        player's?
      - **Of rounds level on the lowest, the earliest is named**, and
        «өөр 2 тойрог тэнцсэн» says how many others there are. V1 names
        the first it meets, with «(+2)» after the name. Should all
        those level be named?
      - **The member's own lowest round is not marked**: a finished
        round carries a name there and no member. Their own name among
        the champions carries «ТА». Wanted on the round too?
      - **«Статистик» does not say the eagles and birdies again.** V1's
        page has them among the season's tiles and again over the
        holes, and its two counts part wherever a round is unfinished
        or a Four-Ball's members hold the cards. Here they are counted
        once, on their own tab. As it should be?
      - **Of a tournament still to come, itself, its format and the
        people entered are counted, and nothing else**, whatever cards
        were left on its record — a trial of the score entry before the
        day, say. V1 counts those rounds and birdies. As it should be?
      - **Who is one person**, as V1 has it: a member by their id, a
        guest by their name. So two guests of one name are one person,
        and a member written by name alone on a sheet from before
        scores were kept in the app is counted apart from themselves.
        A member of a team is counted once here; V1 counts some of them
        twice.
      - **A draw of singles has nobody who won it**: its row says
        «Байрлал» and whoever stands first in its standings — one or
        two by name, more as a count — as V1's page says it. Should a
        draw that was played to its end name a winner? Nothing on a
        draw's record says it has one.
      - **A season of records from before scores were kept in the app**
        says «ТОЙРОГ 0», and has no «Шилдэг тойрог» and no eagle or
        birdie: such a record holds totals alone. Its champions are
        named. Should such a season say «–» where it cannot know, in
        place of 0?
      - **A year written wrongly is a season of its own**: a first day
        in the year 26 makes a season «26», and «2026-02-30» is read as
        a day of 2026 — both as the tournaments' list reads them. V1's
        page leaves out a year under 1900.
      - **A champion's row opens the tournament's page, and «Шилдэг
        тойрог» its results**, both under the «Тоглох» tab, where those
        pages live. Back from either leads to that tab's list, as it
        does from a notice and from the home screen, and the statistics
        are still open under «Клуб», as they were left. Should back
        lead to the statistics instead?
      - **V1's home page shows the season's eagles and birdies** — the
        two counts, the best hole and the first course's holes — where
        there are any. The app's home screen has no such block, and the
        design draws none. Wanted there?
      - **The look of the two tabs is nobody's design**: the canvas
        draws the «Чансаа» tab alone. They are made of what the app's
        other screens are made of — figures under their captions, who
        won as the tournaments' list says it, a table as a card has
        one, the seasons as a strip of filters. To be looked at once,
        and drawn otherwise where wanted.
      - **Words that are the app's own**, to be read once: «Энэ улиралд
        аварга тодроогүй байна», «5 дууссан», «1 явагдаж байна», «9
        карт», «өөр 2 тойрог тэнцсэн», «Багийн тэмцээн», and what a
        screen reader is told of a figure, a champion's row and a cell
        of a table. The others are V1's or the other screens'.
      - On a real phone, still to try: all of it — the strip of years
        under a finger where the years do not fit, the two tables on a
        narrow phone and with the phone's type set larger, a long list
        of champions under «Цааш үзэх», a tab found as it was left, a
        press on a champion's row and on the lowest round and the way
        back, and the figures moving while a tournament is being
        played. What to look at first is listed at the end of the
        README's section.
- [ ] V2, the member's own page — for the owner to decide (2026-12-11; see
      `apps/mobile/README.md`, «The member's own page (19)»).
      «Профайл ба гандикап», under the Account tab, which opened V1's
      profile until this step. It writes nothing; where what the server
      keeps of the member at GHIN® is a day old it asks the server to
      read GHIN® again, as V1's page does.
      - **A member who is not shown GHIN® sees no handicap at all** —
        the card and the six figures, and that is the page. Today that
        is every member who is not an admin: GHIN® is on trial behind
        one switch for V1 and the app (`packages/core/src/ghin.js`:
        `GHIN_STAGE`). V1's page shows such a member the index V1 works
        out itself; the app works out none (decided 2026-12-07). The
        page fills when the switch is opened to members. As it should
        be until then?
      - **Followers, following and circles are on the page**, among the
        six figures of «Статистик», as the design draws them. Asked in
        the plan before the screen was built: do they stay?
      - **V1's list of the member's games is not on the page**: the
        design has none, and the games are the «Тоглох» tab's. The
        figure «Тоглолт» says how many there are, and leads nowhere.
        Should it open that tab?
      - **Eight scores stand before «Бүгдийг харах (20)»** (V1: five).
        As it should be?
      - **A member whose record says neither a man nor a woman is shown
        both sets of tees**, each under whose ratings they are. V1
        shows one list, the women's tees marked «(L)». Or should the
        page ask them to say which, on the form?
      - **A tee is named by its colour alone** («Blue», «White»), and a
        Course Rating™ is written to one decimal place («67.0/121»), as
        the guide to the handicap terms asks. The design draws «67/121».
      - **A day is written «2026.05.10»** in the scores and under the
        chart's list, the same in both languages, where the rest of the
        app writes «5-р сарын 10». There are twenty of them on the page
        and little room. As it should be?
      - **Under the chart a year is named where one begins** («2026»),
        as V1 has it; the design draws «1 сар». As it should be?
      - **The index card is always there** for a member who is shown
        GHIN®: it says that GHIN® is being read, that it knows no golfer
        under the number, or why the reading was refused, with «Дахин
        оролдох». V1 hides its tile until there is an index. As it
        should be?
      - **An index GHIN® has withdrawn** is written «—», as on the
        members' list: the app writes an index only where it is a
        number, a number with a letter, or «NH». Should «WD» be shown
        as GHIN® writes it?
      - **An admin is shown the scores of a record GHIN® keeps for the
        golfer's club alone**, as in V1: the server answers an admin in
        full. When the switch is opened to members, a member whose
        number is not proven theirs will be told that the scores are
        open to their club alone. Nothing to decide now; it comes with
        the switch.
      - **Home's Handicap Index® block does not lead here.** Should a
        press on it open this page?
      - **The pencil opens the form for the member's own details**,
        the app's own since 20 (the next entry); until then it opened
        V1's form over the app. What was changed there shows on the
        page when the member is back on it.
      - **The app's own words, to read through**: what the index card
        says while GHIN® is read and when it could not be («GHIN® ·
        уншиж байна…», the four refusals), the line over the scores
        («Сүүлийн 20 онооны шилдэг 8 нь тооцогдсон.», and its forms for
        scores still waiting for a revision), «Шинэ», «Тооцогдсон»,
        «Тохируулсан −1.0, анх 17.4», «Жагсаалтаар харах · 9», the six
        captions of «Статистик», and what a screen reader is told of
        the chart and of a score's row.
      - **On a real phone, still to see: everything.** First: a finger
        on the chart; the form opened from the pencil and left, and
        the page read again after it, on both kinds of phone; the page
        on a narrow phone and with large type; the page for a member
        who is not an admin.
- [ ] V2, the member's own details — for the owner to decide (2026-12-11;
      see `apps/mobile/README.md`, «The member's own details (20)»).
      «Тохиргоо», under the Account tab: the form a member sets their own
      details on, which was V1's form opened over the app until this
      step. «Хадгалах» writes the member's real record, and with a new
      password the server sets the one they sign in with; it was built
      with the data layer replaced, never against the club's database or
      the server.
      - **«Бүртгэл устгах» is not built.** The server has nothing that
        deletes a member, and what a deletion takes with it — the
        member's games, scores and bookings — is to be decided first.
        Apple asks an app in which an account can be made to offer its
        deletion in the app as well (App Review Guidelines, 5.1.1(v):
        https://developer.apple.com/app-store/review/guidelines/#5.1.1v,
        as read in December 2026). Here a member's record is made by an
        admin and not in the app, so whether that holds for this app is
        a question for the store submission. Is it to be built, and
        what should it delete?
      - **«Зураг оруулах» is not built.** The app shows no picture of a
        member anywhere yet — a member is the letters of their name —
        and V1 keeps its small picture inside the member's record,
        which is no place for one the size a phone takes. Is a picture
        wanted for the first release, and where would it be kept? V1's
        sixteen emoji are left out as well: for good?
      - **«Харагдац» — light or dark — is not built**: the app has one
        set of colours. Is a dark one wanted?
      - **The first switch is called «Push мэдэгдэл»**, as the design
        has it, and sets what V1 calls «Веб мэдэгдэл»: the notices a
        browser shows. The app itself is sent no notice yet, and the
        page says so under the switch. Keep the design's title until
        the app is sent its own, or use V1's?
      - **The «SMS мэдэгдэл» switch stays**, as in V1, and says under it
        that no SMS notice is sent yet: nothing on the server reads the
        choice today. Keep it, or leave it out until there is one?
      - **The page stays after a save** and says «Хадгалагдлаа»; V1's
        goes back to the profile. As it should be?
      - **A form with something unsaved asks before it is left**:
        «Үргэлжлүүлэн засах» or «Хадгалахгүй гарах». V1's does not ask.
      - **A save writes the places the member changed, and no others**,
        so that what an admin changed meanwhile stays as they left it.
        V1 writes the whole public half back at every save. As it
        should be?
      - **What an admin changes in a member's record reaches the phone
        at the next sign-in or start of the app**, as before this step:
        the app reads the member when the phone's identity changes and
        after a save of this form, and not while it runs. Should it
        read the member again each time the app comes back in front?
      - **A username is somebody else's where it reads the same,
        capitals aside** — «Bat» and «bat» are one — and it is held
        against the others' only where the member changed it. V1 holds
        what was typed against what is kept letter for letter, and at
        every save. As it should be?
      - **A bank V1's list has not got stays the member's bank** until
        they choose another; V1's form clears it at the next save of
        anything. As it should be?
      - **A member who is not shown GHIN® can set their number**, as in
        V1, and is told only what a number looks like («7–8 оронтой
        тоо.»); they have no button to look it up. Or should the field
        wait until the switch is opened to members?
      - **Where the database refuses a save, the page advises signing
        out and in again by SMS**, in V1's words. Still the advice to
        give?
      - **A switch that is off is a light grey** (the grey of a field's
        edge); the design draws a darker one. Which?
      - **The app's own words, to read through**: «заавал бөглөнө»,
        «4–128 тэмдэгт», «{ghin} дугаар шалгах», «Шалгаж байна…», the
        lines under the GHIN® field and under the two switches, what
        the band says where a save did not go ahead («Хэрэглэгчийн нэр
        (2-оос доошгүй тэмдэгт), нэр, овгоо бүрэн оруулна уу.», «Энэ
        хэрэглэгчийн нэрийг өөр гишүүн ашиглаж байна. Өөр нэр сонгоно
        уу.», «Хэрэглэгчийн нэр давхцаж буй эсэхийг шалгаж чадсангүй.
        Дахин оролдоно уу.», «Сервер хариу өгсөнгүй: нууц үг солигдсон
        эсэх тодорхойгүй, бусад зүйл хадгалагдаагүй. Дахин оролдоно
        уу.», and the rest), and the question on leaving
        («Өөрчлөлт хадгалагдаагүй байна», «Гарвал энд хийсэн өөрчлөлт
        хадгалагдахгүй.»).
      - **On a real phone, still to see: everything.** First: the
        keyboard over the lower fields; the phone's back and the swipe
        from the edge with something unsaved; what a password manager
        offers at the password field; the two switches; the page on a
        narrow phone and with large type.
- [ ] V2, the welcome — for the owner to decide (2026-12-11; see
      `apps/mobile/README.md`, «The welcome (21b)»). «Танилцуулга»: the
      screen a phone shows once, between the sign-in and the tabs —
      «Тавтай морил!», three lines on what the app is for, and «Эхлэх».
      It reads nothing of the club's and writes nothing to it; the one
      thing it keeps is a mark in the phone's own store.
      - **A member with no username or no name is not made to fill their
        details in.** V1 opens its form over everything for such a
        member at each sign-in, and the form cannot be closed until it
        is saved; V1's card of welcome waits behind it. The app shows
        the welcome and then the tabs, and asks such a member for
        nothing until they open «Тохиргоо» themselves. Should the app
        make them fill it in at the sign-in, as V1 does — or remind them
        with a band on the home screen?
      - **The welcome is the phone's, not the member's**, as V1's is the
        browser's: a second member who signs in on the same phone is
        not shown it, and one member is shown it on each phone they sign
        in on. Or should it be kept with the member, shown once to each
        whatever the phone? That would be a place in the member's
        record, written at «Эхлэх».
      - **The words are V1's, letter for letter.** The first line says a
        game is joined «нэг товшилтоор» from the home page («Нүүр
        хуудаснаас идэвхтэй тоглолтуудыг хараад нэг товшилтоор
        нэгдэнэ.»); in the app the home screen lists the member's own
        next games and their invitations, and a game is found under
        «Тоглох» and joined on its own page. And the three lines say
        nothing of tournaments, coaching, the ranking or the handicap.
        To be written anew for the app? (The plan's row 21b asks the
        same.)
      - **One screen or three.** The design draws one screen with three
        numbered lines, and the app follows it; V1 has three steps, a
        picture on each. The plan's row 21b asks which.
      - **No «Алгасах».** With one screen there is nothing to pass over:
        the one button is «Эхлэх». As it should be?
      - **The band carries the app's name in letters**, as the sign-in
        screen does; the design draws the club's logo. The logo's file
        — white, for a navy ground — is wanted for both screens.
      - **An address of the app opened on a phone that has not shown the
        welcome leads to the welcome, and from there to the home
        screen**, not on to the address. Nothing sends the app a link
        yet; when a notice does, should the member land where it said?
      - **A phone that cannot say whether it has shown the welcome is
        taken as one that has** — its store cannot be read, or does not
        answer in two seconds: the app opens rather than wait, and a
        phone that keeps nothing is not shown the welcome at every
        start. The other way round such a phone would be shown it each
        time. As it should be?
      - **On a real phone, still to see: everything.** First: the band
        under the phone's status bar and the button over its home bar;
        the phone's back on the welcome; the mark kept by the phone's
        real store over a restart of the app; a short phone and large
        type.
- [ ] V2, the home's tournaments — for the owner to decide (2026-12-11;
      see `apps/mobile/README.md`, «The home's tournaments (01)»). Under
      the invitations, a navy band for each tournament being played,
      beginning within two weeks or ended in the last three days, three at
      most: V1's rule. Nothing in it writes.
      - **Who leads, and the member's own place, as the list has them.**
        V1's strip lays out the first five of a board as chips with their
        pictures; the app names who leads, with the score, and puts the
        member's place on a yellow line, as its tournaments list does. Or
        the first five, as V1?
      - **Up to three bands**, as V1's strip has up to three cards; the
        design draws one. Fewer on the home, and the rest in the list?
      - **The name and the line on two lines.** The design puts the name
        and the day on one («M CUP 2026 · 1-р өдөр») and «5 матч
        явагдаж байна» at its right; the app has the list's line under
        the name. As it should be?
      - **The home reads every tournament** while it is in front, as the
        list does (the club keeps them in one place, with their
        pictures), to show three. A short list kept for the home by the
        server would be lighter. Wanted?
      - **A band opens the tournament's page in the «Тоглох» tab**, over
        that tab's list, as a game on the home opens its page. As it
        should be?
      - **Keeping a tournament off the home** (V1's `homeHidden`) is set
        only on V1's admin page. As before.
- [ ] V2, scramble and foursome score entry — for the owner to decide
      (2026-12-11; see `apps/mobile/README.md`, «Scramble and foursome
      score entry (09c)»). A team plays one ball: a row a team, its ball
      written where V1's scorer writes it. Every format is now entered in
      the app.
      - **A team's two handicaps are in a sheet** under the team's name,
        not two chips as in V1: a chip is too small for a finger. As it
        should be?
      - **The figure beside a team** is V1's: net once its match gives it
        strokes, else gross, so the team on the lower average reads gross.
        As it should be, or net for both?
      - **A team's name on two lines** where it needs them. There is no
        design for a team's row.
      - **On a real phone, still to see**: a team's row and its stepper,
        the sheet of its two players.
- [ ] V2, other formats' score entry — for the owner to decide (2026-12-11;
      see `apps/mobile/README.md`, «Other formats' score entry (09b)»).
      Match play, Skins, Stableford and Four-Ball are entered in the app,
      their reading of the strokes in a tile under the rows. A hole set by
      hand and «⇄ Хос солих» write real games, where V1's scorer does.
      - **There is no design for the tile**: it is drawn from 09's pieces
        and 11's holes. Is it what the formats should look like, or is a
        design wanted first?
      - **The flight's whole card and the report** (V1 draws both under
        the panel) are one press away, on the card, drawn in the app
        since 12b.
      - **The handicap is only the game's own** (as in 09): a player with
        none plays gross, and a match or skins with one such player is
        gross for all, by V1's own rule. V1 falls back to the member's
        index. As it should be?
      - **Scramble and foursome** (one ball a team, `teamScores`): built
        in 09c, below. The cards of every format: 12b, below.
      - **On a real phone, still to see**: a hole pressed on a match's
        strip, the sheet over the screen, the swap.
      - **On a real phone, still to see: everything.** First: the bands
        on a short phone, a long name, a cup's two cells with long team
        names, the tap.
- [ ] V2, other formats' cards — for the owner to decide (2026-12-11;
      see `apps/mobile/README.md`, «Other formats' cards (12b)»). The
      Scorecard draws every format now: the card (a row a team in
      scramble and foursome), and in place of stroke play's reports the
      format's own reading of the flight, read-only. Nothing writes.
      - **No design for it**: the reading is score entry's tile. As it
        should be, or a design first?
      - **One flight's reading at a time**, as the card; V1 prints every
        group's. Enough?
      - **Stableford's holes are the leader's**, as in score entry; V1
        prints every player's points hole by hole. Wanted here?
      - **The member's own figures**: gross and to par, then skins and
        place, points and place, or in the match formats the net once the
        round is finished (no match status there; the match is in the
        reading below). As it should be?
      - **On a real phone, still to see**: a team's two names in the
        card's narrow column, the reading under the card.
- [ ] V2, how the notices are read — for the owner to decide (2026-12-11;
      see `apps/mobile/README.md`, «How the notices are read»). The
      notices are read soundly now, as tournaments and games are. One
      choice of mine:
      - **A word that is no word is not shown**: a notice whose sender is
        written as a number (42), not a name, shows no sender. V1 takes it
        as the record has it. Keep?
      Whether V1's pages get the same reading is the owner's to decide.
- [ ] V2, how a game is read — for the owner to decide (2026-12-11; see
      `apps/mobile/README.md`, «How a game is read»). Two choices of mine:
      - **A stroke in figures** («5») is read as the number 5, where V1
        takes it as the record has it. Keep?
      - **A change works on the game read soundly**: joining, leaving, an
        edit write back the flights as read, so a seat with no id in it
        drops out of the record at the next change to the flights.
        Keep?
- [ ] V2, the bottom bar — for the owner to look at (2026-12-08; see
      `apps/mobile/README.md`, «The bottom bar»). Built: the design's bar
      — a cup in its top edge under the place the member is in, a golf
      ball in the cup, and the ball rolling to the place that is chosen —
      with the prototype's own numbers. The plain navy bar is gone.
      - **The «+» is white in a navy ring now**, as the design draws it;
        the plain bar had it red. Keep the design's?
      - **A page runs 24 points under the bar** and shows through the
        cup; the ball stands over the foot of the page, and a page's
        last line stops just clear of it. A row behind the ball can be
        pressed through it. As it should be?
      - **With a screen reader on, the bar keeps still**, as it does
        with «Reduce Motion»; the prototype asks only about the latter.
      - **Pressing the place the member is in** leads back to its first
        screen — from a game's page to the list — as the plain bar did.
      - On a real phone, still to try: all of it — the move was seen
        only in a browser, beside the prototype's. What to look at
        first is listed at the end of the README's section.
- [ ] V2 in a browser: a control's state is not told to a screen reader
      (2026-12-08; found while the player's card was checked). The screens
      say that a tab is the chosen one, a row open or a choice ticked
      through `accessibilityState`. A phone reads that; the web build
      (`react-native-web`) does not carry it into the page, so there a
      screen reader is told the role and the words and not the state.
      `aria-selected`, `aria-expanded`, `aria-checked` and `aria-busy` are
      read by both. The card's two tabs say it with `aria-selected`; the
      rest of the app is as it was — the two halves of «Тоглох», a
      tournament's tabs, the Scorecard's rounds, the chips, the rows that
      fold, the choices of the wizard. It matters only if the web build is
      ever given to members: the app is built for phones. Owed then: a
      pass over the screens, and a listen to each with a phone's screen
      reader on.
- [ ] V2 console, where it is served — for the owner to do once
      (2026-12-15; see `apps/admin/README.md`, «Where it is served»). The
      owner chose `admin.ubgolf.club`. The repository's side is done: the
      console has its own Hosting config and goes out with every
      `[deploy]`, after the member site. Still to do by hand, before the
      first such deploy:
      - **Make the site**: Firebase console → Hosting → «Add another
        site», named `ubgolf-admin`. Another name, if that one is taken,
        goes into `apps/admin/.firebaserc`.
      - **Connect the address**: on that site, «Add custom domain»,
        `admin.ubgolf.club`, and the DNS records it shows, as was done
        for `course.ubgolf.club`.
- [ ] V1 add, remove and invite, found while V2's were built (2026-12-07;
      V1 left as it is). Decide whether V1 follows V2:
      - «+ Нэмэх» seats a member who plays another game within two
        hours; joining refuses that in both apps. V2's add refuses it
        too.
      - The whole game is written back as the page last saw it
        (`store.saveGame`) after an add, a removal and an invitation, so
        a member who joined a moment before can be lost. V2 changes the
        database's own copy.
      - «+ Нэмэх» adds to whatever flight stands at that number when the
        list is answered; a flight emptied meanwhile moves the numbers.
        V2 finds the flight again by who sits in it.
      - The «✕» on a member's own row takes them out without the others
        being told; «Гарах» tells them. V2 has no «⋯» on a member's own
        row.
      - The club is sent the players after a member is taken off the
        waiting list, where no seat changed. V2 sends nothing then.
- [ ] V1 edit and delete, found while V2's were built (2026-12-07; V1 left
      as it is). Decide whether V1 follows V2:
      - The whole game is written back as the edit page read it
        (`store.saveGame`), so a member who joined while the form was open
        is written out of the game again. V2 writes only what the
        organiser changed, on the database's own copy.
      - The flights are dealt again on every save (`reflowGroupsBySize`),
        which closes every gap the organiser left between them. V2 deals
        them again only when the flight size changes.
      - When a save seats a waiting member on a booked tee time, the club
        is not sent the players. V2 sends them.
      - The players are told of changes that were not made: a game that
        never had notes, a stored flight size or an `isPrivate` key has
        «changed» them on every save. V2 compares with what the game
        means, not with what the record happens to hold.
      - A game moved to another course keeps the tee and the rating the
        form still shows. V2 drops them unless new ones are chosen.
      - A game that carries the older single circle (`targetCommunity`) is
        shown as public by the form, and keeps its circle when saved so.
        V2 shows the circle, and clears it when another audience is
        chosen.
      - The edit page, opened by its address, lets an admin edit a game of
        any age; the Edit link itself goes an hour after the tee time. V2
        closes the edit to an admin then as well.
      - The question about the club's booking is asked for a booking the
        club has already cancelled. V2 asks only while the club holds it.
      - Deleting asks the club to cancel a booking that is cancelled
        already (`if (game.bookingId)`), and writes the deleted mark
        whatever the record is by then. V2 reads the game again first.
      - For a game that has the booking's code and not its number, the
        question says the booking will be cancelled, and nothing is
        cancelled. V2 says the app cannot cancel it.
      - A cancel that failed is said once, in a toast; after that there is
        only the club's phone. V2 offers «Дахин оролдох».
      - The game's page goes on showing the code of a booking cancelled at
        the club as though it stood. V2 says it is cancelled.
- [ ] V1 tournaments, found while V2's list was built (2026-12-07; V1
      left as it is). Decide whether V1 follows V2:
      - A member is shown another member's line as their own when the two
        names are made of the same words: `tnIsMe`, which the list, the
        home strip and the boards mark a member's line by, goes on to the
        name whenever the ids did not match. V2 goes by the id, and by the
        name only on an entry that carries none.
      - A cup that ended level and was settled by a playoff reads as level
        on the list's row, with «Ялагч» over two equal scores. V2 names
        the playoff's winner.
      - A cup with nobody ahead still says «Тэргүүлж байна» or «Ялагч».
        V2 says «Тэнцүү».
      - A team event's field counts the teams with their members
        (`tnRosterCount`): ten teams of four read as fifty players. V2
        counts people.
      - A Stableford total is a bare number beside a name, and more than
        two teams level read «3 тоглогч тэнцсэн». V2 writes «39 оноо» and
        «3 баг тэнцсэн».
      - `registerOpen` is read (`tnStateLabel`) and set by no page, so
        «Бүртгэл нээлттэй» can only come from a record edited by hand.
- [ ] V1 tournament page, found while V2's was built (2026-12-08; V1
      left as it is). Decide whether V1 follows V2:
      - The comment over `rankEntries`
        (`packages/core/src/tournament-sheet.js`, which V1 and V2 both
        rank by) promises three tiers — a standing, missed the cut,
        then withdrawn and disqualified — and the sort has two: a
        withdrawn or disqualified line that keeps a total is sorted
        among those who missed the cut, by the total. Either the order
        or the comment is to change.
      - `tnSponsors` stands twice in each dictionary of `src/i18n.js`,
        and the later one is the one read: «Ивээн тэтгэгчид»,
        "Sponsors". The first — «Хамтрагч байгууллагууд», "Partners" —
        is never shown, on the page or over the admin's form.
      - A partner's address typed as «mailto:a@b.mn» is taken for a
        site called b.mn (`safeLink` in `src/media.js` hands the text
        to the browser's parser). V2 reads an address by its letters
        and refuses that one.
      - A name is looked for in the division shown; under «БҮГД» in
        all. V2 looks in the whole field whichever is shown.
      - A number of rounds that is no number reads «NaN нүх» under a
        tournament's name, and a handicap kept as an empty text puts
        empty brackets beside a player in the draw. V2 leaves both out.
      - A cut size below zero stops the board from being drawn while
        the cut is ahead (`renderTnList` reads a line that is not
        there). The admin's form asks for 1 or more but saves the
        number as it was typed. V2 draws no cut line for such a
        number.
      - Whose line is the member's goes by `tnIsMe` on the page too
        (the entry «V1 tournaments» above).
      - A board saved from a sheet is not worked out when the only
        score of one of its lines stands in the third round or later:
        the database hands such a line's rounds back as a map of their
        places, not as a list, and `activeRound` and `totalThrough`
        (`packages/core/src/tournament-sheet.js`) read a list. V2 reads
        either (`packages/core/src/tournament-record.js`).
- [ ] V1 flights tab, found while V2's was built (2026-12-08; V1 left as
      it is). Decide whether V1 follows V2:
      - A flight with a player who withdrew or was disqualified during
        the round never finishes on the «Флайтууд» tab: it stays «LIVE»,
        its round is never folded, and its grid goes on marking the hole
        where that player stopped. `spFlightGrid` and `spFlightCards`
        (`packages/core/src/strokeplay.js`) wait for every card in the
        flight, while `spFieldComplete` in the same file leaves the
        withdrawn and the disqualified out and lets the tournament be
        final. V2 reads a flight without them
        (`packages/core/src/tournament-flights.js`). The two functions
        are also under V1's flight scorer — the hole it follows — so a
        change there is V1's to try, not only the tab's.
      - On a course the app holds no par for each hole of, a row of the
        tab reads «–» for as long as the round lasts, and «0 оноо» in a
        Stableford tournament (`cardHTML` in `src/strokeplay-flights.js`
        writes the score against par, or the points, and nothing else).
        V2 shows the strokes.
      - One who has left the tournament is not marked on a flight's
        card: the row shows the score they left with, like anybody's.
        V2 writes «WD» or «DQ» after it.
- [ ] V1 Match Center, found while V2's was built (2026-12-08; V1 left as it
      is). Decide whether V1 follows V2:
      - A card is opened by the `id` written inside its match (`cardHTML`,
        `data-match`, in `src/matchplay-view.js`), and the scorer is reached
        by it, while a match is kept — and looked up by the scorer — under
        its key. They are the same word in every record V1's admin has made;
        in one mended by hand they can differ, and then the card opens
        nothing. V2 goes by the key.
      - «Өмнөх тэмцээнүүд» (`historyHTML`) compares the two teams' points to
        say who took a cup, so a cup settled by its playoff — level on
        points — names nobody. V2 asks `mpOutcome`, as V1's own scoreboard
        does.
      - Over a draw of singles with nothing drawn yet the page puts a
        scoreboard, «Team A — Team B» (`renderMatchCenter` draws it for any
        kind while there are no matches). V2 has no scoreboard there.
      - The «Хуваарь» tab prints the key of a player the roster has no name
        for (`mpScheduleTabHTML` in `src/app.js`: `roster[pid]?.name ||
        pid`); the Match Center's own cards leave such a player out. V2
        leaves them out on both.
      - A match's open card marks a hole «A» or «W» whatever the two teams
        are called (`detailHTML`: the letters are written in), and its
        legend says «A = …, W = …» with the teams' names. V2 writes each
        team's own first letter.
      - The playoff's open card is headed «Match №1» like any match. V2
        heads it «Playoff».
- [ ] V1 player card, found while V2's was built (2026-12-08; V1 left as
      it is). Decide whether V1 follows V2:
      - The «Статистик» tab's «Net» mixes finished and unfinished rounds:
        `spPlayerStats` (`packages/core/src/strokeplay.js`) takes the
        handicap off once for every finished round, from strokes that
        count the unfinished round's holes as well. With a 73 in and
        twelve holes of the next round played for 47, a 14 handicap reads
        «Net 106». V2 says the net only where every round counted is
        finished.
      - A Four-Ball pair's line of the board opens a card with no strokes
        on it, under the pair's place and total: nothing is kept under a
        pair. So does the address of a member of a team that plays one
        ball. V2 gives a pair its better ball, and a team's member no
        card (`packages/core/src/tournament-card.js`).
      - A card opened from the board read net keeps the caption «Нийт»
        over a net total. V2 says «NET».
      - On a course the app holds no par for each hole of, the round's
        figure in the card's head is «–» for as long as the round lasts.
        V2 shows the strokes.
      - A nine with no hole yet sums «0» points in a Stableford
        tournament and a dash against par. V2 leaves both empty.
      - The card leads on to a flight by the pointer kept on the player,
        whether that round's draw still has the flight or not. V2 names a
        flight the draw has.
      - «Миний үр дүн» on a card with no line on the board answers with
        the failure toast. V2 shares the name, the hashtags and the link.
- [ ] V1 results page, found while V2's was built (2026-12-08; V1 left as
      it is). Decide whether V1 follows V2:
      - The sheet prints «Ялагч» and the cup over the side of a cup that
        is ahead from its first point, while the cup is still being
        played (`src/tournament-results.js`: the winner is whoever has
        more points). V2 says «Тэргүүлж байна» until the cup is over.
      - A cup reads as complete whenever every match drawn so far is
        decided (`mpOutcome`, `tournamentComplete`). Between two sessions
        drawn one after the other that is not the end: level after the
        first, the sheet already says «тэнцсэн» and that a playoff is
        owed. V2 waits for the cup's last day, every ordinary match
        decided and no session waiting for its draw — or a playoff drawn.
      - A tournament still to come: the sheet ranks whatever cards are on
        the record and names who leads. V2 shows nothing of one.
      - Two level in first place: the champion's card prints the first
        one's rounds under both names. V2 prints the rounds of one alone.
      - The words a cup's result is shared with put «Аварга» — «Тэргүүлж
        байна» while it is played — before the two teams' score and name
        neither side, level or not. V2 writes the score, and under it who
        took the cup, who is ahead, or what is still to settle it.
      - The statistics say «тоглогч» of a team tournament's teams («3
        тоглогч тэнцсэн» of three teams level on a round's lowest score).
        V2 says «баг».
      - Match play with nothing drawn: the sheet sets two teams out with
        no point and no match. V2 shows the board the record holds, as
        the tournaments list reads such a row.
- [ ] V1 tournament score entry, found while V2's was built (2026-12-09;
      V1 left as it is). Decide whether V1 follows V2:
      - The flight's scorer follows the flight until its first tap
        (`src/strokeplay-score.js`): until then a stroke entered on
        another phone can move the hole under a finger about to tap, and
        the tap lands on the wrong hole. V2 opens on the hole the flight
        is on and never steps on by itself.
      - The scorer steps from hole 1 to hole 18 whatever hole the flight
        starts on, and stops at both ends. V2 steps through the holes in
        the order the flight plays them.
      - The page of one card takes a typed figure up to 19; the flight's
        page steps, and stops at 15. V2 steps on both, to 15.
      - A flight waits for a player who has left the tournament: the hole
        it is on and «✓ Дуусгах» wait for a card that will not be
        finished. V2 reads them from the cards still being played (the
        rule of «Флайтууд», above).
      - A member of a team that plays one ball is opened a card of their
        own before the round is drawn; strokes entered there are kept,
        and no board reads them. V2 enters strokes on the team's card
        alone.
      - A team's member the roster has lost is named by their key, and a
        flight whose every player the roster has lost draws its head over
        no rows. V2 names the members the roster holds, and has nothing
        to enter in such a flight.
      - Before a match's first hole the flight's match line reads «THRU
        0». V2 says only what the match is played off.
      - Every saved stroke also asks the database to write when the
        tournament was last changed, from every browser; where the
        database does not take it the refusal is only logged. V2 asks
        from an admin's phone alone.
      - A device's entry in the club's list whose role is none of the
        three the list has is never written again: the role is looked up
        among everything an object answers to. V2 ranks such a role under
        every role the list has, and writes the entry anew.
- [ ] V1 match scorer, found while V2's was built (2026-12-09; V1 left
      as it is). Decide whether V1 follows V2 — each has a test in
      `scripts/test-match-score.mjs` that shows what V1 does:
      - The hole a tap marks is worked out when the tap lands
        (`src/matchplay-score.js`), from the match as it then stands: a
        tap that lands as another phone's entry arrives marks the hole
        after the one the scorer was looking at. V2's tap names its hole.
      - «Undo», an approval and «Түр зогсоох» are read off the match in
        the same way: an «undo» that lands after another phone's takes a
        second hole away, an approval meant for one request passes the
        one that has just taken its place, and a stop pressed as another
        phone stops the match takes it up again. In V2 each names what
        it was made on.
      - A tap on the result a hole already holds writes it again, and on
        a hole somebody else entered files a request that changes no
        result. V2 writes nothing.
      - The hole a scorer stepped back to is kept whatever becomes of the
        match meanwhile, and the hole after a decided match's last can
        be opened and entered. V2 opens a hole only as far as the match
        goes.
      - Any request can be approved: one that takes a hole out of the
        middle of a match leaves every hole after it uncounted. V2
        approves only what could be entered now; the rest is refused.
      - A request cannot be taken back by whoever made it. V2 has
        «Буцааж авах».
      - A hole, and who entered it, are written one after the other, and
        a failure of the second is passed over: the hole is then
        nobody's. So are an approval and the request it answers. V2
        writes the places of a step together.
      - The page's head says when the session starts, and the wait is
        for the match's own tee time: the two can differ. V2 says the
        tee time.
      - A hole with a change waiting shows «⏳» where its result was. V2
        keeps the result beside the mark.
      - The comment over the page's write says a write made with no
        connection is answered at once; it is answered when the database
        has taken it, so the page takes no second tap until the
        connection is back. V2 says so on the screen.
- [ ] V1 food ordering, found while V2's was built (2026-12-09; V1 left
      as it is). Decide whether V1 follows V2 — each has a test in
      `scripts/test-food-order.mjs` that shows what V1 does:
      - A dish that has left the menu between the menu's page and the
        checkout's is sent to the kitchen under its id, at a price of
        nought, and is missing from what the member reads back; one that
        is not served today is sent as it is. V2 sends neither, and says
        so on the dish's line.
      - The kitchen's card names a table by the key it is kept under
        («Ширээ tbl_…»), not by its label (`src/app.js`,
        `renderKitchenDisplay`). An order from either app reads so.
      - With no table on record «Ресторанд ширээ» is still offered, and
        the order is then refused for want of a table.
      - A time is taken from the browser's own field: any day and any
        minute, one that has gone by as well.
      - A dish can be put in the cart any number of times, and the name,
        the phone number and the note have no length. V2: 99 of a dish;
        40, 20 and 200 letters.
      - Two names that are the same are both written («Chicken Fajita»
        under «Chicken Fajita»).
      - A search of spaces alone looks for a dish with a space in its
        name.
      - A category an admin calls «all» shows every dish, and one named
        as every object answers (`toString`) gets no tab.
      - The member's coming games are sorted on a time that is not
        padded: with a tee time written «7:30» among them, the order of
        the list is whatever the browser makes of a date that is none.
      - The menu and the tables are read once, when the page opens: a
        dish switched off a minute later can still be ordered from an
        open page. V2 reads both for as long as its screens are open.
      - The admin's form saves a price as it is typed, a fraction
        included («22900.5»): the menu shows the fraction and the total
        adds it up. V2 reads only a whole number of tögrög as a price,
        so such a dish is not on its menu.
      - A menu cut into any number of categories has a tab for each. V2
        has sixty at most.
- [ ] V1 coaching, found while V2's first page was built (2026-12-10; V1
      left as it is). Decide whether V1 follows V2
      (`scripts/test-member-coaching.mjs` keeps V1's own lines):
      - `#/coaching` reads every member's record and every time every
        coach has ever opened, each time it is opened and again after
        each change made on it. It grows with the club's history. V2
        reads the records of the coaches its rows name, and each
        coach's times from an hour back.
      - A read of coaching that is refused, or fails, is taken for
        nothing: with the coaches unread the page says «Одоогоор
        дасгалжуулагч бүртгэгдээгүй байна», and with the lessons unread
        the member's lessons are not there. V2 says that coaching could
        not be read, and offers to try again.
      - «Хүсэлтээ буцаах» and «Жагсаалтаас хасах» that fail say nothing:
        the page is drawn again as it was. V2 says so under the lesson.
      - «Цуцлах» goes by the phone's clock as the page stood when it was
        drawn: a page left open past the twelve hours still offers it,
        and the press is refused with «Цуцалж чадсангүй.
        Дасгалжуулагчтайгаа холбогдоно уу». V2 counts on the database's
        clock, at the press too, and says that it is too late.
      - The notice a coach is sent says the day as the page words it
        («Маргааш · Бямба 10:00»), whichever day the coach reads it on;
        and for a member whose record has no name it carries the
        member's id. V2 writes the date («5-р сарын 18 · Даваа 10:00»),
        and «—» for no name.
      - A coach who names a place and no price has no price line; «Үнийг
        дасгалжуулагчаас асууна» is said only where neither is set.
      - A program whose level is none of the four reads «Бүх түвшин»,
        while «all» itself is not said.
      - Two lessons at one moment, two programs made at one moment, and
        two coaches with the same next time and the same nickname come
        in whatever order the database hands them over; and a program
        the member's list names twice is listed twice. V2 sets each
        order, and lists the program once.
      - Found with a coach's page, booking and moving (16b;
        `scripts/test-lesson-booking.mjs` keeps V1's own lines). The
        booking dialog and the move dialog show the coach's times as
        they were when the page was drawn: a time taken meanwhile is
        told only after the press, and «Энэ цагийг дөнгөж сая өөр хүн
        авчихлаа» is said for every booking that was not made, whatever
        the reason. V2 reads the times live, and says a time is taken
        or gone only where the database says so.
      - The first week of a series is looked up by the minute, so a
        time that does not begin on a whole minute is told as taken in
        its own series. A note is cut at three hundred wherever that
        falls, also inside a letter written in two halves.
      - Whether a lesson moves at once is decided when the dialog
        opens, by the phone's clock: a dialog left open past the twelve
        hours still says «Солих», and the press is refused with «Сольж
        чадсангүй. Дахин оролдоно уу». V2 counts on the database's
        clock at the press, says that it is too late, and offers the
        request.
      - The English of the line after a series says "1 lessons booked."
        where one week of it was booked. V2's English reads "Booked:
        1."
      - The question before a cancel is the browser's own box, and says
        neither which lesson nor what cancelling does.
      - Found with a program's page, joining and leaving (16c;
        `scripts/test-program-joining.mjs` keeps V1's own lines). The
        page of a program is drawn once, and again after a press: a
        program hidden or a price changed meanwhile is told only by the
        press, with «Бүртгүүлж чадсангүй. Дахин оролдоно уу» whatever
        the reason. V2 reads the program live, and says why nothing was
        asked.
      - A price is named by its number among those the page lists. V2
        names the place it is kept at.
      - Taking a request back that fails says a lesson's line («Цуцалж
        чадсангүй. Дасгалжуулагчтайгаа холбогдоно уу»), and the question
        before it says neither which program nor what was asked for.
      - The row of a coach who takes no bookings is a link all the
        same, to «Ийм дасгалжуулагч олдсонгүй». V2 writes the name
        alone.
      - How many learn on one fee is shown as whatever figure is
        written. V2 reads a whole number from two to ten, and anything
        else as one.
      - Back from a program's page leads to coaching's first page,
        wherever the page was opened from.
- [ ] V1 members page, found while V2's was built (2026-12-10; V1 left as
      it is). Decide whether V1 follows V2
      (`scripts/test-member-list.mjs` keeps V1's own lines):
      - A follow is two writes side by side (`followUser`,
        `unfollowUser`): one can go through and the other not, and then
        a member follows someone who does not have them among their
        followers, or the other way about. V2 writes both places in one
        write.
      - A follow that fails says nothing, and the star stays as it was.
        A copy the browser does not take says nothing either. V2 says
        each.
      - A record with no name at all is listed as «-». V2 leaves it
        out.
      - Under a nickname the row says the bank's name — or «Банк
        тодорхойгүй» — for a member whose whole name is the nickname,
        and the whole name for everyone else.
      - «Данс + IBAN хуулах» copies the IBAN first and the account
        number after it, as its own toast says («IBAN + Данс
        хуулагдлаа»). One of the two orders is meant.
      - «Данс + IBAN хуулах», the bank dialog's «Хуулах» and the toasts
        «Хуулагдлаа» and «IBAN + Данс хуулагдлаа» are written into the
        page: a member who reads English or Korean gets them in
        Mongolian.
      - «all» among a member's own circles is written «Бүх тойрог» in
        the member's dialog. V2 takes it for no circle, as it is none
        on a game.
- [ ] V1 food orders, found while V2's were built (2026-12-09; V1 left as
      it is). Decide whether V1 follows V2
      (`scripts/test-member-orders.mjs` keeps V1's own lines):
      - «Миний захиалга» reads every order the club has ever had when it
        opens, and sorts and draws them all again whenever any order
        changes while it is open. It grows with the restaurant's
        history. V2 reads the newest so many.
      - An order's page shows the time the food was asked for as it is
        kept («2026-05-16T07:30»), does not say when the order was made
        or how it is paid for, and names «Ресторанд ширээ» without the
        table. V2 says each.
      - «Захиалга олдсонгүй.» is written into the page: a member who
        reads English or Korean gets it in Mongolian.
      - An order with no total reads «0₮» in the list and on its page.
        V2 shows «–».
- [ ] V1 booking money, found while V2's was built (2026-12-07; V1 left
      as it is). Decide whether V1 follows V2:
      - V1 asks the club again two and a half seconds after the number
        of players changed, list delivered or not. If one player left
        and another joined in that time, the club still holds the old
        list with as many seats, and V1's pairing of what is left over
        gives the newcomer the seat — the price, and «Төлсөн» — of the
        one who left, until the next answer. V2 asks when the booking
        log says the list arrived. (The pairing itself — a seat left
        over given to the player left over, `seatsByPlayer` — is shared,
        and a question on the half minute can still meet a club that is
        behind, in both apps.)
      - V1 decides what to write on the game as its page saw it when it
        asked, and writes the paid flag and the quote in two writes. V2
        reads the game again when the answer is in, writes once, and
        writes nothing for a game deleted, or a booking cancelled,
        meanwhile.
      - When the club cannot be read, V1's line for the organiser goes
        on saying «Үнэ шалгаж байна…». V2 says the price could not be
        read.
- [ ] V1 join and leave, found while V2's were built (2026-12-07). V1's
      page now seats and unseats by the shared rule
      (`packages/core/src/game-roster.js`), which also reads a roster
      the database hands back with a gap in it; the rest is left as it
      was. Decide whether V1 follows V2:
      - V1 saves the whole roster as its page last saw it
        (`store.saveGame`), so of two members who join at nearly the same
        moment one can be lost. V2 changes the database's own copy in a
        transaction.
      - V1 sends the club the names its page happens to hold; a player
        whose record it has not read goes without a phone number, which
        the club reads as a guest at the guest's price. V2 reads the
        records first and sends nothing if one cannot be read.
      - V1 sends the players for a booking the club has cancelled, and
        again after a member leaves a waiting list, where no seat
        changed. V2 sends neither.
      - A sending that failed is said once, in a toast, to whoever made
        the change. V2 keeps it on the game's page for the organiser, an
        admin and that member until a list arrives.
- [ ] V1 bell: a notice whose game's date or time cannot be read is listed
      under the bell but not counted on it (`activeNoticeCount` against
      `noticeExpired`, `packages/core/src/notices.js`, which keeps both as
      V1 had them). Decide whether such a notice counts (found 2026-12-07;
      V1 left as it is).
- [ ] V1 scorer and board, found while V2's score entry was built
      (2026-12-07; V1 left as it is). Decide whether V1 follows V2:
      - Until its first tap the scorer follows the round, so a stroke
        entered on another phone can move the hole just as a finger comes
        down, and the tap lands on the next hole. V2 opens on the first
        open hole and then never moves by itself.
      - The game's board orders gross scores by the strokes entered, so a
        card nine holes in stands above every card eighteen in
        (`strokeBoardRows`). V2's one-line standing orders gross by how
        each card stands to par.
      - «Тоглолт дуусгах» ends the round at one tap, with no question; V2
        asks first.
      - The HCP prompt reads «12abc» as 12 (`parseInt`); V2 takes digits
        only.
- [ ] V1 printed score card: a card that is still being played gets a
      place number after the finished ones, by the strokes entered so far
      (`reportTableHTML` in `src/scorecard.js`). V2 lists such a card in
      the same order with no number. Decide whether V1 follows (found
      2026-12-07; V1 left as it is).
- [ ] V1 create page: when the club's booking system fails or does not
      answer at the confirmation, V1 shows the error and lets the member
      press again — which books the tee time twice if the first
      confirmation did go through. V2 takes the tee time off the form and
      says to ask the club first (`troubleOf` in
      `apps/mobile/src/create/wizard-model.ts`). Decide whether V1 gets
      the same (found 2026-12-07; V1 left as it is).
- [ ] V1 prints the name a game carries escaped twice in places
      (`esc(g.creatorName)`, and `creatorName` is saved already escaped):
      a username with «'» or «&» in it reads «&#39;». V2 reads such a name
      back as text (found 2026-12-07; V1 left as it is).
- [ ] Course map, now open to every member who is scoring
      (`COURSE_MAP_STAGE = 'all'`, 2026-11-30) — still to do on the map's
      side: an imagery licence for the map's surroundings (Esri key), and
      GPS inside the frame seen working on an iPhone. Then the tournament
      scorers. See `docs/course-map.md` («Open to everyone — what is still
      open»).
- [ ] Coaching phase 2: payment through the club's own QPay and the club
      paying the coaches their share; then counting lessons used against a
      package, a class with a fixed timetable, lesson notes. See
      `docs/coaching.md` («Not in this version»).

## In Progress

- [ ] None

## Done

- [x] Course map on the game scorer — «Нүхний зураг» 2D / 3D under the hole
      title opens that hole of Mt. Bogd's map full-screen; the map itself is
      its own site, `course.ubgolf.club`. Admins only at first; every
      member who is scoring since 2026-11-30. `docs/course-map.md`.
- [x] Coaching, flexible times — a coach opens weeks at once, a player
      books a weekly series, and a lesson's time is changed at once or by a
      request the coach grants. `docs/coaching.md`.
- [x] Coach programs — a coach posts a course or package with a poster and
      prices in four steps; members ask to join and the coach sees who.
      `docs/coaching.md` («Programs»).
- [x] Coaching, first version — Services → «Дасгалжуулагч»: admin-made
      coaches open their own times, members book and cancel, both are
      reminded. Payment stays outside the app. `docs/coaching.md`.
- [x] Gender on the member profile — chips on the member's own form, a
      required select when an admin creates a profile, and a one-off backfill
      from the women's circle and the club's ladies events.
- [x] Printable tournament score cards at #/spsheet — one flight in the
      casual game's card layout, own and team first, with a whole-flight or
      only-mine toggle. The grid is shared, so the two cannot drift apart.
- [x] Tournament scoring screens no longer rebuild themselves on every score
      entered anywhere in the tournament — scorers reported the card jumping
      and taps being eaten mid-round.
- [x] A member's own team is marked on team-event leaderboards — the ticker
      badge, the home strip, the board row and the ТАНЫ БАЙР banner — without
      giving a team a userId.
- [x] Leaderboard ticker on the tournament scoring screens — the live board
      flows past above the card, so a player entering a hole sees where the
      tournament stands without leaving it.
- [x] A live game ends only when 🏁 Finish is pressed — the four-hour clock
      no longer pushes a round still being played into history, and a game
      nobody finishes drops out a day after its tee time.
- [x] Rename app from GolfUp to UB Golf.
- [x] Add player circles and interest circles.
- [x] Limit game circle choices to the creator's assigned circles.
- [x] Add admin user search.
- [x] Collapse admin create-user form.
- [x] Fix duplicate notification creation.
- [x] Filter history by the selected home tab.
- [x] Upgrade Firebase Functions runtime to Node.js 22.
- [x] Fourball and Foursome tournaments on the scramble rails — fourball's
      pair derived best-ball-by-hole off full per-player HCPs, its members'
      cards posting to WHS; foursome as a scramble for pairs.
- [x] Scramble tournaments — teams as sp.players entries, organiser-typed team
      HCP, team size 2 or 4, board or flight-match reading. See
      `docs/tournament-scramble.md`.
- [x] Casual game formats phase 2: scramble / fourball / foursome — 2 v 2
      inside a tee group, one-ball team scores under `games/{id}/teamScores`,
      no WHS posting for scramble/foursome.
- [x] M Cup live match tracking (team match play) — phase 1 of the spec.
- [x] Stableford scoring for casual games and stroke play tournaments.
