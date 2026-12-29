import { cars, Driver } from "./shared";
const empty = () => ({
  races: 0,
  wins: 0,
  hits: 0,
  drift: 0,
  online: 0,
  points: 0,
});
const initial = {
  xp: 0,
  coins: 0,
  login: -1,
  week: -1,
  season: "",
  daily: empty(),
  weekly: empty(),
  monthly: empty(),
  total: empty(),
  mastery: {} as Record<number, number>,
  unlocked: [] as number[],
  friends: [] as string[],
  paint: false,
};
export const profile: typeof initial =
  JSON.parse(localStorage.getItem("riotCareer") || "null") || initial;
const p = profile;
export const saveCareer = () =>
  localStorage.setItem("riotCareer", JSON.stringify(p));
const missions = [
  ["daily", "races", 2, 300, "Finish races"],
  ["daily", "drift", 500, 500, "Drift metres"],
  ["daily", "hits", 3, 400, "Ability hits"],
  ["weekly", "wins", 3, 900, "Race wins"],
  ["weekly", "online", 3, 750, "Online finishes"],
  ["monthly", "points", 100, 2000, "Championship points"],
] as const;
export function refresh(now = new Date()) {
  const day = Math.floor(+now / 86400000),
    week = Math.floor((day + 3) / 7),
    month = now.toISOString().slice(0, 7);
  if (day !== p.login) {
    p.daily = empty();
    p.login = day;
    p.coins += 100;
  }
  if (week !== p.week) {
    p.week = week;
    p.weekly = empty();
  }
  if (month !== p.season) {
    p.season = month;
    p.monthly = empty();
  }
  saveCareer();
  return [0, 6].includes(now.getUTCDay());
}
export function award(
  d: Driver,
  place: number,
  field: number,
  online: boolean,
) {
  const weekend = refresh(),
    win = +(place === 1 && field > 1);
  const points = field > 1 ? [25, 18, 15, 12, 10, 8, 6, 4][place - 1] || 0 : 0;
  const xp = (100 + points * 4) * (weekend ? 2 : 1);
  const before = p.coins;
  p.xp += xp;
  p.coins += 100 + win * 150;
  p.mastery[d.car] = (p.mastery[d.car] || 0) + xp;
  for (const stats of [p.daily, p.weekly, p.monthly, p.total]) {
    stats.races++;
    stats.hits += d.hits;
    stats.wins += win;
    stats.drift += Math.floor(d.driftMetres);
    stats.online += +online;
    stats.points += points;
  }
  for (const [period, key, target, value] of missions) {
    const stat = p[period];
    if (
      stat[key] >= target &&
      stat[key] -
        {
          races: 1,
          wins: win,
          online: +online,
          drift: Math.floor(d.driftMetres),
          hits: d.hits,
          points,
        }[key] <
        target
    )
      p.coins += value;
  }
  saveCareer();
  return (
    "+" +
    xp +
    " XP · +" +
    (p.coins - before) +
    " coins · +" +
    points +
    " cup points"
  );
}
export const locked = (i: number) =>
  [8, 9].includes(i) && !p.unlocked.includes(i);
export function career() {
  const weekend = refresh();
  return `<div class="career"><strong>LEVEL ${1 + Math.floor(p.xp / 500)} · ${p.xp} XP · ${p.coins} coins</strong>
 <progress max="500" value="${p.xp % 500}"></progress>
 Daily login +100 collected · UTC ${weekend ? " · Weekend double XP" : " · Double XP on weekends"}
 <p>${p.total.races} finishes · ${p.total.wins} wins · ${p.total.hits} hits · ${p.total.drift} m drift</p>
 <b>Badges</b> · ${[p.total.races && "Finisher", p.total.wins && "Champion", p.total.hits >= 10 && "Sharpshooter", p.total.drift >= 1000 && "Drift pro"].filter(Boolean).join(" / ") || "Finish a race to earn your first badge"}
 <h4>${p.season} Cup · ${p.monthly.points >= 100 ? "Champion" : "Top 8 score 25–4 points against rivals"}</h4>
 ${missions.map(([period, key, t, v, title]) => `<div>${period} · ${title} ${p[period][key]} / ${t} · ${p[period][key] >= t ? "✓" : "+" + v}<progress value="${p[period][key]}" max="${t}"></progress></div>`).join("")}
 <h4>Vehicle mastery · 500 XP per level</h4>
 ${
   Object.entries(p.mastery)
     .map(([i, x]) => cars[+i].name + " · Lv " + (1 + Math.floor(x / 500)))
     .join("<br>") || "Race to earn mastery"
 }
 <button data-a="paint" ${p.xp < 500 ? "disabled" : ""}>Ice blue HUD · ${p.xp < 500 ? "Unlock at level 2" : p.paint ? "On" : "Off"}</button>
 <h4>Online championship · current server session</h4>
 <small>Tap a driver to follow or unfollow by name</small><div id="standings">Connecting…</div></div>`;
}
export async function standings(url: string) {
  const el = document.getElementById("standings")!;
  try {
    const list: [string, number][] = await (
      await fetch(url + "/standings", { signal: AbortSignal.timeout(6000) })
    ).json();
    const render = () => {
      el.replaceChildren();
      for (const friends of [false, true]) {
        const h = document.createElement("h4");
        h.textContent = friends ? "Friends" : "Global";
        el.append(h);
        const rows = list
          .filter(([n]) => !friends || p.friends.includes(n))
          .slice(0, 20);
        if (!rows.length) h.append(" · No results");
        for (const [n, points] of rows) {
          const b = document.createElement("button");
          b.textContent =
            (p.friends.includes(n) ? "★ " : "") + n + " · " + points;
          b.onclick = () => {
            p.friends = p.friends.includes(n)
              ? p.friends.filter((x) => x !== n)
              : [...p.friends, n];
            saveCareer();
            render();
          };
          el.append(b);
        }
      }
    };
    render();
  } catch {
    el.textContent = "Online standings unavailable";
  }
}
