import json
from datetime import datetime, timedelta, timezone
from urllib.parse import quote
from .client import fetch


def _by_difficulty(items, difficulty):
    for item in items or []:
        if item.get("difficulty") == difficulty:
            return item
    return {}


def _acceptance_rate(solved_data):
    accepted = _by_difficulty(solved_data.get("acSubmissionNum"), "All").get("submissions", 0)
    total = _by_difficulty(solved_data.get("totalSubmissionNum"), "All").get("submissions", 0)
    if not total:
        return None
    return round(accepted / total * 100, 1)


def _contest(contest_data):
    ranking = contest_data.get("userContestRanking")
    if not ranking:
        return None
    return {
        "rating": round(ranking["rating"]),
        "globalRanking": ranking.get("globalRanking"),
        "topPercentage": ranking.get("topPercentage"),
        "attendedCount": ranking.get("attendedContestsCount"),
        "badge": (ranking.get("badge") or {}).get("name"),
    }


def _contest_history(contest_data, limit=6):
    history = contest_data.get("userContestRankingHistory") or []
    attended = [h for h in history if h.get("attended")]
    return [
        {
            "title": h["contest"]["title"],
            "startTime": h["contest"]["startTime"],
            "rating": round(h["rating"]),
            "ranking": h.get("ranking"),
        }
        for h in attended[-limit:]
    ]


def _weekly_activity(calendar_data, weeks=12):
    raw = calendar_data.get("submissionCalendar") or "{}"
    try:
        days = json.loads(raw)
    except ValueError:
        days = {}

    today = datetime.now(timezone.utc).date()
    this_monday = today - timedelta(days=today.weekday())
    first_monday = this_monday - timedelta(weeks=weeks - 1)

    buckets = {first_monday + timedelta(weeks=i): 0 for i in range(weeks)}

    for timestamp, count in days.items():
        day = datetime.fromtimestamp(int(timestamp), tz=timezone.utc).date()
        monday = day - timedelta(days=day.weekday())
        if monday in buckets:
            buckets[monday] += count

    return [
        {"weekStart": monday.isoformat(), "submissions": total}
        for monday, total in buckets.items()
    ]


def get_profile(username):
    name = quote(username, safe="")

    profile = fetch(f"/{name}")
    solved = fetch(f"/{name}/solved")
    contest = fetch(f"/userContestRankingInfo/{name}")
    calendar = fetch(f"/{name}/calendar")

    return {
        "username": profile.get("username"),
        "name": profile.get("name"),
        "avatar": profile.get("avatar"),
        "country": profile.get("country"),
        "problemRanking": profile.get("ranking"),
        "solved": {
            "total": solved.get("solvedProblem"),
            "easy": solved.get("easySolved"),
            "medium": solved.get("mediumSolved"),
            "hard": solved.get("hardSolved"),
        },
        "acceptanceRate": _acceptance_rate(solved),
        "streak": calendar.get("streak"),
        "contest": _contest(contest),
        "contestHistory": _contest_history(contest),
        "weeklyActivity": _weekly_activity(calendar),
    }

INSIGHTS_DAYS = 84


def _calendar_counts(name, year):
    data = fetch(f"/{name}/calendar?year={year}")
    try:
        raw = json.loads(data.get("submissionCalendar") or "{}")
    except ValueError:
        raw = {}

    counts = {}
    for timestamp, count in raw.items():
        try:
            day = datetime.fromtimestamp(int(timestamp), tz=timezone.utc).date()
            counts[day] = counts.get(day, 0) + int(count)
        except (ValueError, TypeError, OverflowError, OSError):
            continue
    return counts


def get_insights(username):
    name = quote(username, safe="")
    today = datetime.now(timezone.utc).date()
    start = today - timedelta(days=INSIGHTS_DAYS - 1)
    previous_start = start - timedelta(days=INSIGHTS_DAYS)

    counts = {}
    for year in range(previous_start.year, today.year + 1):
        for day, count in _calendar_counts(name, year).items():
            counts[day] = max(counts.get(day, 0), count)

    days = []
    for i in range(INSIGHTS_DAYS):
        day = start + timedelta(days=i)
        days.append({"date": day.isoformat(), "count": counts.get(day, 0)})

    previous_total = sum(
        counts.get(previous_start + timedelta(days=i), 0)
        for i in range(INSIGHTS_DAYS)
    )

    return {
        "periodDays": INSIGHTS_DAYS,
        "start": start.isoformat(),
        "end": today.isoformat(),
        "days": days,
        "previousTotal": previous_total,
    }

def get_topics(username):
    name = quote(username, safe="")
    data = fetch(f"/{name}/skill")

    topics = []
    seen = set()
    for level in ("fundamental", "intermediate", "advanced"):
        for item in data.get(level) or []:
            slug = item.get("tagSlug")
            tag_name = item.get("tagName")
            solved = item.get("problemsSolved") or 0
            if not slug or not tag_name or solved <= 0 or slug in seen:
                continue
            seen.add(slug)
            topics.append(
                {"name": tag_name, "slug": slug, "level": level, "solved": solved}
            )

    topics.sort(key=lambda topic: (-topic["solved"], topic["name"]))
    return {"topics": topics}
