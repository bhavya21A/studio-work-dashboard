# Fieldnotes — Production workspace

A redesign of the production studio work tracker. **Overview** is the default landing page; **All Work** keeps the complete job list. The goal is to make the three most important 10 AM questions answerable in seconds without losing the detail behind 50 jobs across five clients.

## The three core questions

1. **What needs attention right now?** Urgent, overdue and blocked work is surfaced immediately. The attention total de-duplicates jobs that appear in more than one group.
2. **What should I or my team do next?** A ranked action queue combines priority, deadline proximity, overdue status and blockers. Suggested actions are Start, Finish, Follow up and Unblock.
3. **How is work progressing across clients and work types?** Client completion, remaining work, overdue and blocked counts sit alongside work-type breakdowns. The full list can be filtered by client, type, status, priority and search.

## What changed from the starter

The starter opened directly on a flat **All Work** table. Every job had the same visual weight, and the JavaScript only loaded and rendered the work-item data. The redesign changes the information hierarchy while retaining the original job data.

### Moved
- **Moved the landing experience from All Work to Overview.** The dashboard now answers the three core questions first; the complete job list remains available as its own page.
- **Moved the full job table into All Work.** It remains the detailed source view rather than being replaced by summary cards.
- **Moved deadline context next to the action queue.** Upcoming active jobs are ordered by due date to make the next few deadlines visible.

### Grouped
- **Grouped urgent, overdue and blocked signals into an attention summary.** The count is de-duplicated so one job is not counted multiple times.
- **Grouped the highest-priority active jobs into a ranked action queue.** Each row keeps the job's client, owner, status and due-date context, with a suggested next action.
- **Grouped client progress into a comparable overview.** Each client shows completed/total jobs, completion percentage, remaining work and overdue work.
- **Grouped job identity in the All Work table.** ID, title and brand are presented together in the primary cell to make the table easier to scan; the underlying fields remain in the supplied data.

### Removed or deliberately left out
- **Removed the starter's placeholder navigation links** for Shoots, Post, Deliveries, Admin and Hiring. The supplied assignment data does not provide screens or records for those areas, so the redesign keeps navigation focused on working views.
- **Removed the “Since your last check-in” and handoff-note panels from the final Overview.** The supplied JSON has no activity history or shared-note persistence, so those panels would suggest information or collaboration behaviour the data cannot support.
- **Did not remove the original job information.** Client, brand, type, status, priority, owners and due date remain available in the All Work view.

### Added
- A working Overview with attention metrics, ranked next actions, client progress and work-type distribution.
- Dedicated Clients, Work Types and Weekly Pulse views, with client and work-type selections opening the corresponding filtered jobs.
- Working search and client/type/status/priority filters over the supplied dataset.
- Pagination for All Work: 50 rows by default, with 10- and 25-row options. Filtering happens before pagination, and changing filters returns to page one.
- Light and dark themes, responsive navigation/layouts, a mobile sidebar close control and a minimal mechanical loading indicator.
- Empty and overloaded previews using URL parameters: `?state=empty` and `?state=overloaded` (five copies of the normal 50-job dataset).

## Visual direction

The interface uses a restrained **Paper / Ink / Signal** system: warm paper and charcoal surfaces, a brick-red accent, Newsreader display typography, DM Sans interface text and IBM Plex Mono metadata. The loader uses a simple brand mark and indeterminate mechanical progress bar rather than a fabricated percentage.

## Data and calculations

- Source of truth: `data/work-items.json` and `data/people-and-clients.json`. Both supplied JSON files are retained unchanged.
- The dataset's `today` value (`2026-11-20`) is the fixed reference date for overdue and upcoming calculations. The top bar displays **FRI, NOV 20**.
- A job is overdue when it is not done and its due date is earlier than `today`.
- Client and work-type completion is `done jobs / total jobs`.
- The priority queue considers priority, overdue status, blocked status and deadline proximity.
- Preview states: no query parameter = normal (50 jobs); `?state=empty` = no jobs; `?state=overloaded` = 250 jobs.

## Run locally

No build step or package installation is required. Serve the repository over HTTP so the browser can fetch the JSON files:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Do not open `index.html` directly via `file://`.

## Tools and AI disclosure

Built with HTML, CSS and vanilla JavaScript. Google Fonts provide the typography; no UI framework or chart dependency is required. AI assistance was used for brainstorming, implementation support and code review. The supplied data and assignment requirements remain the source of truth, and summary values are calculated from the JSON at runtime.

The profile/login panel is a visual preview only; it does not create accounts or authenticate users. Authentication is not part of the Part 1 brief.
