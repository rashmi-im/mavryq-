"""
Text input sanitizer for XSS protection in user-submitted descriptions,
comments, and notes.
"""
import html
import re

# Remove script tags, style tags, and dangerous JS protocols
SCRIPT_PATTERN = re.compile(r"<\s*(script|style|iframe|object|embed)[^>]*>.*?<\s*/\s*\1\s*>", re.IGNORECASE | re.DOTALL)
EVENT_HANDLER_PATTERN = re.compile(r"on\w+\s*=\s*([\"'][^\"']*[\"']|[^\s>]+)", re.IGNORECASE)
JAVASCRIPT_PROTOCOL_PATTERN = re.compile(r"javascript\s*:", re.IGNORECASE)


def sanitize_input(text: str | None) -> str | None:
    """
    Sanitizes user input text by stripping dangerous HTML tags, inline event handlers,
    and javascript: protocol injection.
    """
    if text is None:
        return None
    cleaned = SCRIPT_PATTERN.sub("", text)
    cleaned = EVENT_HANDLER_PATTERN.sub("", cleaned)
    cleaned = JAVASCRIPT_PROTOCOL_PATTERN.sub("", cleaned)
    return cleaned.strip()
