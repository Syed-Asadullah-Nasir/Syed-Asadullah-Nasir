// Reads public profile data from the GitHub GraphQL API and derives streaks and languages.

const QUERY = `query ($login: String!) {
  user(login: $login) {
    contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { date contributionCount contributionLevel } } } }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      nodes { languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } } }
    }
  }
}`;

const LEVELS = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

/** Fetches and summarises a user's public activity. Throws on any API problem. */
export async function fetchProfile(login, token, { timeoutMs = 8000 } = {}) {
  if (!token) throw new Error('GITHUB_TOKEN is not set');
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-svg-service' },
    body: JSON.stringify({ query: QUERY, variables: { login } }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`GitHub GraphQL responded ${res.status}`);
  const json = await res.json();
  if (json.errors?.length) throw new Error(`GitHub GraphQL: ${json.errors.map((e) => e.message).join('; ')}`);
  if (!json.data?.user) throw new Error(`GitHub user ${login} not found`);
  return summarize(json.data.user);
}

/** Converts the GraphQL user object into the numbers the activity card shows. */
export function summarize(user) {
  const calendar = user.contributionsCollection.contributionCalendar;
  const weeks = calendar.weeks.map((week) =>
    week.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount, level: LEVELS[d.contributionLevel] ?? 0 })),
  );
  return { total: calendar.totalContributions, weeks, ...streaks(weeks.flat()), languages: topLanguages(user.repositories.nodes) };
}

/**
 * Streaks over the calendar's UTC days (oldest first). The last day is today; if today has no
 * contributions yet, a streak that ran through yesterday still counts as current.
 */
export function streaks(days) {
  let longestStreak = 0;
  let run = 0;
  for (const day of days) {
    run = day.count > 0 ? run + 1 : 0;
    longestStreak = Math.max(longestStreak, run);
  }
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--;
  let currentStreak = 0;
  for (; i >= 0 && days[i].count > 0; i--) currentStreak++;
  return { currentStreak, longestStreak };
}

/** Sums language bytes across repositories and returns the largest few as percentages of the total. */
export function topLanguages(repos, max = 4) {
  const totals = new Map();
  for (const repo of repos) {
    for (const { size, node } of repo.languages.edges) {
      const entry = totals.get(node.name) ?? { name: node.name, color: node.color, size: 0 };
      entry.size += size;
      totals.set(node.name, entry);
    }
  }
  const sorted = [...totals.values()].sort((a, b) => b.size - a.size);
  const sum = sorted.reduce((acc, lang) => acc + lang.size, 0);
  if (!sum) return [];
  return sorted.slice(0, max).map(({ name, color, size }) => ({ name, color: color ?? '#8b949e', percent: (size / sum) * 100 }));
}
