import datetime
import logging
import time
from urllib.parse import parse_qs, unquote, urlsplit

import requests
from django.core.cache import cache

from .client import UpstreamError

logger = logging.getLogger(__name__)

URL = "https://leetcode.com/graphql"
HEADERS = {"Content-Type": "application/json", "Referer": "https://leetcode.com"}
TIMEOUT_SECONDS = 20
PROFILE_CACHE_SECONDS = 120  # profile and solved come from the same query

PROFILE_QUERY = """
query getUserProfile($username: String!) {
  matchedUser(username: $username) {
    username
    profile { realName userAvatar ranking reputation countryName }
    submitStats {
      totalSubmissionNum { difficulty count submissions }
      acSubmissionNum { difficulty count submissions }
    }
  }
}"""

CONTEST_QUERY = """
query userContestRankingInfo($username: String!) {
  userContestRanking(username: $username) {
    attendedContestsCount rating globalRanking totalParticipants topPercentage
    badge { name }
  }
  userContestRankingHistory(username: $username) {
    attended trendDirection problemsSolved totalProblems finishTimeInSeconds rating ranking
    contest { title startTime }
  }
}"""

CALENDAR_QUERY = """
query UserProfileCalendar($username: String!, $year: Int!) {
  matchedUser(username: $username) {
    userCalendar(year: $year) {
      activeYears streak totalActiveDays submissionCalendar
    }
  }
}"""

SKILLS_QUERY = """
query skillStats($username: String!) {
  matchedUser(username: $username) {
    tagProblemCounts {
      advanced { tagName tagSlug problemsSolved }
      intermediate { tagName tagSlug problemsSolved }
      fundamental { tagName tagSlug problemsSolved }
    }
  }
}"""


def _post(query, variables):
    last_error = None
    for attempt in range(2):
        if attempt:
            time.sleep(1)
        try:
            response = requests.post(
                URL,
                json={"query": query, "variables": variables},
                headers=HEADERS,
                timeout=TIMEOUT_SECONDS,
            )
        except requests.Timeout:
            logger.warning("graphql timeout")
            last_error = UpstreamError("LeetCode data source timed out.", 504)
            continue
        except requests.RequestException as exc:
            logger.warning("graphql request failed err=%s", exc)
            last_error = UpstreamError("Could not reach the LeetCode data source.", 502)
            continue
        if response.status_code >= 500:
            logger.warning("graphql status=%s", response.status_code)
            last_error = UpstreamError("LeetCode data source returned an error.", 502)
            continue
        break
    else:
        raise last_error

    if response.status_code == 429 or response.headers.get("cf-mitigated"):
        logger.warning(
            "graphql blocked status=%s cf-mitigated=%s body=%s",
            response.status_code,
            response.headers.get("cf-mitigated"),
            response.text[:80],
        )
        raise UpstreamError("Rate limit reached. Please try again later.", 429)

    if response.status_code != 200:
        logger.warning(
            "graphql status=%s body=%s", response.status_code, response.text[:80]
        )
        raise UpstreamError("LeetCode data source returned an error.", 502)

    try:
        return response.json()
    except ValueError:
        raise UpstreamError("Invalid response from LeetCode data source.", 502)


def _matched_user(body, key):
    user = (body.get("data") or {}).get("matchedUser")
    if user:
        return user

    errors = body.get("errors") or []
    message = " ".join(e.get("message", "") for e in errors).lower()
    if not errors or "does not exist" in message:
        raise UpstreamError("User not found.", 404)

    logger.warning("graphql errors key=%s message=%s", key, message[:120])
    raise UpstreamError("LeetCode data source returned an error.", 502)


def _profile_user(username):
    key = f"lcgql:profile:{username.lower()}"
    user = cache.get(key)
    if user is None:
        user = _matched_user(_post(PROFILE_QUERY, {"username": username}), "profile")
        cache.set(key, user, PROFILE_CACHE_SECONDS)
    return user


def _count(items, difficulty):
    for item in items or []:
        if item.get("difficulty") == difficulty:
            return item.get("count", 0)
    return 0


def _profile(username):
    user = _profile_user(username)
    profile = user.get("profile") or {}
    return {
        "username": user.get("username"),
        "name": profile.get("realName"),
        "avatar": profile.get("userAvatar"),
        "ranking": profile.get("ranking"),
        "reputation": profile.get("reputation"),
        "country": profile.get("countryName"),
    }


def _solved(username):
    stats = _profile_user(username).get("submitStats") or {}
    accepted = stats.get("acSubmissionNum")
    return {
        "solvedProblem": _count(accepted, "All"),
        "easySolved": _count(accepted, "Easy"),
        "mediumSolved": _count(accepted, "Medium"),
        "hardSolved": _count(accepted, "Hard"),
        "totalSubmissionNum": stats.get("totalSubmissionNum"),
        "acSubmissionNum": accepted,
    }


def _contest(username):
    data = _post(CONTEST_QUERY, {"username": username}).get("data") or {}
    return {
        "userContestRanking": data.get("userContestRanking"),
        "userContestRankingHistory": data.get("userContestRankingHistory") or [],
    }


def _calendar(username, year=None):
    year = year or datetime.date.today().year
    body = _post(CALENDAR_QUERY, {"username": username, "year": year})
    user = _matched_user(body, "calendar")
    calendar = user.get("userCalendar") or {}
    return {
        "activeYears": calendar.get("activeYears") or [],
        "streak": calendar.get("streak") or 0,
        "totalActiveDays": calendar.get("totalActiveDays") or 0,
        "submissionCalendar": calendar.get("submissionCalendar") or "{}",
    }


def _year_from(query):
    try:
        year = int(query.get("year", [""])[0])
    except ValueError:
        return None
    this_year = datetime.date.today().year
    return year if 2000 <= year <= this_year else None


def _skills(username):
    body = _post(SKILLS_QUERY, {"username": username})
    user = _matched_user(body, "skills")
    counts = user.get("tagProblemCounts") or {}
    return {
        "fundamental": counts.get("fundamental") or [],
        "intermediate": counts.get("intermediate") or [],
        "advanced": counts.get("advanced") or [],
    }


def fetch_graphql(path):
    # `path` has the same shape the Alfa client used, so services.py stays unchanged.
    split = urlsplit(path)
    query = parse_qs(split.query)
    parts = [unquote(p) for p in split.path.strip("/").split("/")]

    if len(parts) == 2 and parts[0] == "userContestRankingInfo":
        return _contest(parts[1])
    if len(parts) == 2 and parts[1] == "solved":
        return _solved(parts[0])
    if len(parts) == 2 and parts[1] == "calendar":
        return _calendar(parts[0], _year_from(query))
    if len(parts) == 2 and parts[1] == "skill":
        return _skills(parts[0])
    if len(parts) == 1:
        return _profile(parts[0])

    raise UpstreamError("Unsupported data source path.", 502)
