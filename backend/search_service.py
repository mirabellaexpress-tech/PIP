
import os
from datetime import datetime, timezone

from dotenv import load_dotenv
from tavily import TavilyClient


load_dotenv()


def assess_source_freshness(published_date):
    """
    Assess freshness using an available publication date.

    Missing or invalid dates are never guessed.
    This does not verify when a page was last updated.
    """

    if not isinstance(published_date, str) or not published_date.strip():
        return {
            "published_date": None,
            "freshness_status": "unknown",
        }

    try:
        normalized_date = published_date.strip().replace("Z", "+00:00")
        parsed_date = datetime.fromisoformat(normalized_date)

        if parsed_date.tzinfo is None:
            parsed_date = parsed_date.replace(tzinfo=timezone.utc)

        age_days = (
            datetime.now(timezone.utc) - parsed_date.astimezone(timezone.utc)
        ).days

        if age_days < 0:
            status = "unknown"
        elif age_days <= 30:
            status = "recent"
        elif age_days <= 365:
            status = "older"
        else:
            status = "outdated"

        return {
            "published_date": published_date,
            "freshness_status": status,
        }

    except (ValueError, OverflowError):
        return {
            "published_date": None,
            "freshness_status": "unknown",
        }


def search_public_web(query: str, max_results: int = 10) -> list[dict]:
    cleaned_query = query.strip()

    if len(cleaned_query) < 2:
        raise ValueError("Search query must contain at least 2 characters.")

    if len(cleaned_query) > 200:
        raise ValueError("Search query must not exceed 200 characters.")

    if not 1 <= max_results <= 20:
        raise ValueError("Maximum results must be between 1 and 20.")

    api_key = os.getenv("TAVILY_API_KEY")

    if not api_key:
        raise RuntimeError("Tavily API key is not configured.")

    try:
        client = TavilyClient(api_key=api_key)

        response = client.search(
            query=cleaned_query,
            max_results=max_results,
            search_depth="basic",
        )

        results = []

        for item in response.get("results", []):
            title = item.get("title")
            url = item.get("url")
            snippet = item.get("content")

            if not isinstance(title, str) or not isinstance(url, str):
                continue

            if not url.startswith(("https://", "http://")):
                continue

            published_date = item.get("published_date")

            freshness = assess_source_freshness(published_date)

            results.append({
                "title": title[:500],
                "url": url[:2000],
                "snippet": snippet[:2000] if isinstance(snippet, str) else "",
                "verification_status": "unverified",
                "published_date": freshness["published_date"],
                "freshness_status": freshness["freshness_status"],
            })

        return results

    except ValueError:
        raise
    except Exception as exc:
        raise RuntimeError(
            f"Public web search failed: {type(exc).__name__}"
        ) from exc
