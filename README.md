# Fieldnotes — Production workspace

A redesign of the production studio workspace, with **Overview** as the default landing dashboard and All work as the detailed task view. The goal is to make the team's most important 10 AM questions answerable in seconds, without losing the detail behind 50 jobs across five clients.

## The three core questions

1. **What needs attention right now?** A compact overview separates urgent priority, overdue deadlines and blocked work. The attention count is a de-duplicated count of jobs across those groups.
2. **What should the team do next?** A ranked queue combines priority, due-date proximity, overdue status and blockers. Each status has a suggested next action: Start, Finish, Follow up or Unblock.
3. **How is work progressing across clients and work types?** Client completion percentages and discipline breakdowns sit alongside working filters for client, type, status, priority and search.

The Overview is the default landing dashboard and is organised around the three core questions. All work, Clients, Work types and Weekly pulse remain separate supporting views.

## What changed and why

- **Moved attention signals to the top.** Urgent, overdue, blocked and completed work are visible before the full job list.
- **Grouped work into a ranked action queue.** The original flat table gave every job equal weight. The queue makes the next useful action easier to spot while retaining owner, client, status and due-date context.
- **Added client progress.** Each client has a completed/total count, completion percentage, remaining jobs and overdue count. Selecting a client filters the full work list.
- **Added work-type breakdowns.** The categories come directly from the supplied JSON; they are not invented or hard-coded.
- **Kept the complete All work table.** Search and filters operate on the real dataset, so the summary never becomes a disconnected mockup.
- **Added pagination to All work.** The table shows 50 jobs per page by default, with 10- and 25-row options. Search and filters apply to the full dataset before pagination, and the page resets when the filter set changes.
- **Kept a compact deadline outlook beside the action queue.** Upcoming active deadlines are ordered by due date using the dataset's authoritative date.
- **Added light/dark themes and responsive layouts.** Theme preference is stored locally in the browser; both themes share the same layout geometry.
- **Added login/signup presentation.** This is a UI preview only; no user accounts, password storage or authentication backend is connected.

## Visual direction

The interface uses a restrained Paper / Ink / Signal palette: warm paper and charcoal surfaces, a brick-red signal accent, editorial Newsreader display typography, DM Sans interface text and IBM Plex Mono metadata. The loading screen pairs editorial typography with an indeterminate mechanical progress bar; it does not display a fabricated percentage.

## Data and calculations

- Source of truth: `data/work-items.json` and `data/people-and-clients.json`.
- The dataset's `today` value (`2026-11-20`) remains the fixed reference date for overdue and upcoming calculations. The top-bar date also displays this fixed reference date (FRI, NOV 20).
- A job is overdue when it is not done and its due date is earlier than `today`.
- Completion percentage is `done jobs / total jobs` for each client or work type.
- The priority queue treats priority, deadline proximity, overdue status and blocked status as separate signals.
- The overloaded and empty states can be previewed with URL parameters:
  - `?state=empty`
  - `?state=overloaded` (five copies of the supplied dataset)
  - No parameter = normal state

## Run locally

No build step or package installation is required. Serve the repository over HTTP so the browser can fetch the JSON files:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Do not open `index.html` directly via `file://`.

## Tools and AI disclosure

Built with HTML, CSS and vanilla JavaScript. Google Fonts are used for typography. No UI framework or chart dependency is required. AI assistance was used for brainstorming, implementation support and code review; the supplied data and assignment requirements remain the source of truth. All summary values are calculated from the JSON at runtime.
