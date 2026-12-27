# Project Ancestra

A family-built real-life habit RPG by **Kristian, Jasper, Justin, and Jason** (`ESHKALABURGE`).

Tick off real-life habits (Tennis, Golf, Running, Survival, Cooking) -> earn XP and daily Energy -> explore a 2D world -> battle, capture, and breed 5-gene creatures -> challenge each other in live 3v3 PvP and tournaments.

## Start Here (Single Source of Truth Map — `D-57`)

Every fact in this repo lives in **one** file (never duplicated):

- **[ROADMAP.md](ROADMAP.md)** — Front-door directory: find your folders and jump straight to your brief.
- **[The board](https://github.com/orgs/ESHKALABURGE/projects/1)** — Every task as a card: To do, In motion, Stuck, Waiting for approval, Shipped. Tasks live in [GitHub Issues](https://github.com/ESHKALABURGE/ancestra/issues) and nowhere else (`D-58`).
- **[docs/briefs/](docs/briefs/)** — Each person's **one** home for open questions and AI starter prompt (`kristian.md`, `jasper.md`, `justin.md`, `jason.md`).
- **[docs/MEETING_AGENDA.md](docs/MEETING_AGENDA.md)** — Group-wide decisions and proposed changes waiting for our next team meeting.
- **[docs/V1_PLAN.md](docs/V1_PLAN.md)** — V1 game scope, roles, approved stack (`D-53`), and milestones (M0–M8).
- **[DECISIONS.md](DECISIONS.md)** — Permanent append-only record of everything we have decided.
- **[CLAUDE.md](CLAUDE.md)** & **[AGENTS.md](AGENTS.md)** — Rules every AI follows in this repo (including the "One fact, one home" check).
- **[CONTRIBUTING.md](CONTRIBUTING.md)** — Git branch (`feature/<task>` from `develop`) and PR rules.

## Run the app on your own laptop

You do this once. It takes about 20 minutes, mostly waiting for downloads. If a step shows something different from what is written here, stop there and send the group a screenshot.

**1. Install two programs.** Accept the choices they suggest.

- **Node.js**, which runs the app: open [nodejs.org](https://nodejs.org), download the version marked **LTS**, and install it.
- **GitHub Desktop**, which copies the project to your laptop: get it from [desktop.github.com](https://desktop.github.com), install it, and sign in with your GitHub account.

**2. Copy the project to your laptop.** In GitHub Desktop choose **File**, then **Clone repository**, pick **ESHKALABURGE/ancestra**, and press **Clone**. If it asks which branch to use, choose **develop**.

**3. Open a terminal in the project.** A terminal is a window where you type commands. In GitHub Desktop choose **Repository**, then **Open in Terminal** (on Windows it says **Open in Command Prompt**, or **PowerShell**). If it offers to install Git, choose **Open without Git**.

**4. Check that Node.js works.** Type this and press Enter:

```bash
node --version
```

You should see a number such as `v24.1.0`. If it says the command is not found, close the terminal, open it again as in step 3, and try once more.

**5. Download the pieces the app is built from.** This can take a few minutes.

```bash
npm install
```

It is finished when you can type again. Yellow lines with the word `warn` are fine.

**6. Start your own test database.**

```bash
npx convex dev
```

The first time, it asks a few questions:

- If it asks to install `convex`, type `y` and press Enter.
- If it offers **Start without an account**, do not press Enter yet. Use the arrow keys to choose **Login or create an account** first. Without an account you get an empty copy that is not the project.
- It opens your browser to sign in to Convex. Use the account that Kristian's invitation was sent to.
- When it asks what to set up, choose **an existing project**, then **ancestra**.
- If it asks where to run, choose **cloud**.

Wait for `Convex functions ready!`. You now have a test database that only you use, so nothing you try can break anyone else's. **Leave this window open.**

**7. Start the app.** Open a **second** terminal the same way as in step 3, and type:

```bash
npm run dev
```

It shows an address, usually `http://localhost:5173`. Open that address in your browser. **You should see Ancestra.**

### Next time

Press **Pull origin** in GitHub Desktop to get everyone's latest work. Then run `npm install`, `npx convex dev` and, in a second terminal, `npm run dev`. To stop the app, press `Ctrl` and `C` in both windows.

### If something goes wrong

| What you see | What to do |
|---|---|
| `npm` or `node` is not found | Install Node.js (step 1), then open a new terminal. |
| `package.json` cannot be found | The terminal is in the wrong folder. Open it from GitHub Desktop, as in step 3. |
| The page is blank or says it is not connected | Check that the window from step 6 is still open, then stop and start `npm run dev`. |
| Convex does not show the ancestra project | You signed in with a different account from the one Kristian invited. |
