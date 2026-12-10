
from urllib.parse import urlparse


OFFICIAL_DOMAINS = {
    "python.org",
    "docs.python.org",
    "mozilla.org",
    "w3.org",
    "who.int",
    "un.org",
    "nasa.gov",
    "nih.gov",
    "usa.gov",
    "gov.uk",
    "gov.pk",
    "europa.eu",
}

REPUTABLE_DOMAINS = {
    "reuters.com",
    "apnews.com",
    "bbc.com",
    "bbc.co.uk",
    "nature.com",
    "science.org",
    "nytimes.com",
    "theguardian.com",
}


def classify_source(url: str) -> str:
    """
    Preliminary exact-domain classification.

    A domain classification does not verify the truth,
    accuracy, or freshness of an individual page.
    """

    if not isinstance(url, str) or not url.strip():
        return "unknown"

    try:
        parsed_url = urlparse(url.strip())

        if parsed_url.scheme.lower() not in {"http", "https"}:
            return "unknown"

        if parsed_url.username or parsed_url.password:
            return "unknown"

        hostname = (parsed_url.hostname or "").lower().rstrip(".")

        if not hostname:
            return "unknown"

        if hostname == "localhost" or hostname.endswith(".localhost"):
            return "unknown"

        if not hostname.isascii():
            return "unknown"

        if hostname in OFFICIAL_DOMAINS:
            return "official_domain"

        if hostname in REPUTABLE_DOMAINS:
            return "reputable_domain"

        return "unverified"

    except (TypeError, ValueError):
        return "unknown"
