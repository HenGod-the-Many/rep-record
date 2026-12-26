# Progress page: what is wrong and the ways drawn (W-34)

Drawn for Taylor to pick from. Every number in the pictures is made up.

**Picked, 2026-12-26: 1 (overview) and a (one graph).** Built as W-34; what it looks
like now is in `docs/evidence/w34/`. How the numbers are worked out:
[decision 0012](../../decisions/0012-progress-against-your-own-usual.md). Taylor has
no ring, watch or smart scale, so health data stays for later.

**Taylor, 2026-12-26:** random exercises are shown as records; too far to scroll
to body weight; lifting could be denser, "maybe a graph could show multiple
exercises"; navigation is clunky; all about weights, nothing for cardio; compare
other systems and measures; think ahead to iPhone Health, Oura and Eight Sleep;
show pictures of different ways.

## What is wrong today

Measured on an iPhone-size screen (390 × 844), 12 weeks of made-up data, a Monday.

- Body weight starts about 2,170 px down, over two and a half screens.
- "Latest records" goes by newest date, so the exercises look random.
- Most numbers are "this week", so on a Monday 12 rows and more say 0.
- One lift per graph, 12 weeks only, no choice of time.
- Cardio is one grey part of a bar.
- The bodyweight page opens on the form; the graph is below it.
- Recorded but never shown here: sleep, energy and soreness ratings, effort,
  average heart rate, distance, pace, calories, skill steps, warm-ups.

## The pictures

| File | Shows |
|---|---|
| `1-three-ways.png` | **1. Overview** with a page behind each tile (Claude's pick), **2. One timeline**, **3. Plain answers** |
| `2-pages-of-overview.png` | The pages behind 1: Strength, Cardio, Body, Recovery |
| `3-lifts-together.png` | **a.** One graph in percent (Claude's pick), **b.** a small graph each, **c.** then and now |
| `4-more.png` | Strength scrolled down, one Add button on every screen, health data later |

True of all of them: the last 7 days instead of "this week"; one choice of time
for the whole page; your own lifts, always in the same order; each measure
against your own usual.

New recording needed: stretching done on its own leaves no trace today, so
"Stretching, 64 min" can only count warm-ups and cool-downs in workouts.

## Measures worth having

| Measure | From | Note |
|---|---|---|
| Lifts in percent since the start of the period | have it | puts big and small lifts on one axis |
| Sets by muscle in 7 days against your usual | have it | [more helps, with less gained each time](https://sportrxiv.org/index.php/server/preprint/view/460) |
| Cardio minutes against 150 a week | have it | [WHO: 150 to 300 moderate, or 75 to 150 hard](https://www.who.int/europe/news-room/fact-sheets/item/physical-activity) |
| Easy pace and heart rate at that pace | have it | needs heart rate typed in, or a watch later |
| Weight trend, not each weigh-in | have it | [as MacroFactor does](https://help.macrofactorapp.com/en/articles/278-weight-trend) |
| Waist to height | have it, if both are entered | [under 0.5 is the healthy range](https://www.nice.org.uk/guidance/NG246/chapter/Identifying-and-assessing-overweight-obesity-and-central-adiposity) |
| Lift ÷ body weight | have it | your own trend only; published standards disagree |
| Sleep, energy, soreness | have it | [own ratings follow training load better than common tests](https://pmc.ncbi.nlm.nih.gov/articles/PMC4789708) |
| Training load: minutes × effort | have it | [one number across cardio and lifting](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5673663/); less proof for lifting |
| Sleep hours, resting heart rate, steps | health data, later | |
| Cardio fitness (VO2max) | a watch, later | not worth guessing without one |

## Other apps

- [Hevy](https://help.hevyapp.com/hc/en-us/articles/35702030346903-Hevy-Statistics-Explained-Track-Your-Training-Progress-and-Muscle-Growth):
  sets by muscle, 7 days, a monthly report. No app was found that puts several
  lifts on one graph.
- [Oura](https://ouraring.com/blog/new-oura-app-experience/): went from five tabs
  to three, and shows each measure against your own usual.
- [WHOOP users](https://www.community.whoop.com/t/strength-trainer-better-history-and-features/13043)
  say their lifting history is hard to find.

## How the others show sleep and heart data

Looked up for later. Only written descriptions: the pages with pictures can't be
opened from a cloud session.

- [Oura](https://ouraring.com/blog/new-oura-app-experience/): Today, Vitals, My
  Health. Each measure against your own baseline; swipe between measures.
- [Apple's Vitals](https://support.apple.com/120142): a typical range after about 7
  nights, and a notice when two or more measures are outside it.
- [Eight Sleep](https://apps.apple.com/us/app/eight-sleep/id1086913845): sleep
  stages, heart rate and heart rate variability; it
  [says to look at weeks, not single nights](https://eightsleep.com/blog/hrv-accuracy).
- So sleep hours and resting heart rate can later be two more rows on Recovery, with
  the same band for your usual.

## Health data later

- A web app on the home screen can't read iPhone Health. Two ways in:
  1. **A shortcut** in Apple's Shortcuts app reads Health and hands the app a
     file. Free, no server. Not tried yet; needs Taylor's phone.
  2. **A real iPhone app** around this one, with a Health plugin.
     [$99 a year](https://developer.apple.com/support/compare-memberships).
- Oura saves sleep and heart rate to iPhone Health, not its readiness score or
  heart rate variability. [Its own service](https://support.ouraring.com/hc/en-us/articles/4415266939155-The-Oura-API)
  needs a sign-in that means running a small server.
- Eight Sleep has no public service. It saves to iPhone Health; what exactly
  isn't published.
- So: design for iPhone Health as the one place everything comes from.
