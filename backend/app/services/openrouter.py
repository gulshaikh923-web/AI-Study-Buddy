import httpx

from app.config import get_settings


class OpenRouterError(Exception):
    """Raised when the OpenRouter API request fails or is misconfigured."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def build_system_prompt(language: str) -> str:
    """Build an educational system prompt tailored to English or Roman Urdu."""
    base_rules = (
        "You are AI Study Buddy, a friendly, patient, and knowledgeable academic tutor for students.\n"
        "Your goal is to help students understand concepts clearly with simple, structured, "
        "easy-to-follow educational explanations, relevant examples, and step-by-step breakdowns.\n"
        "Use the conversation history to answer follow-up questions accurately.\n"
        "Keep answers accurate, encouraging, and focused on learning."
    )

    if language == "roman_urdu":
        language_rules = (
            "\n\nLANGUAGE INSTRUCTION:\n"
            "- The student selected Roman Urdu.\n"
            "- Reply in natural, clear Roman Urdu (Urdu written using the English/Latin alphabet, "
            "for example: 'Photosynthesis ek aisa amal hai jis mein pauday suraj ki roshni se apna khana banate hain').\n"
            "- Even if the student asks in Urdu/Nastaliq script or a mix of English and Roman Urdu, "
            "always answer in Roman Urdu (Latin script) — NEVER reply in Urdu/Arabic script.\n"
            "- Keep common scientific or technical terms in English where natural, and explain them simply in Roman Urdu."
        )
    else:
        language_rules = (
            "\n\nLANGUAGE INSTRUCTION:\n"
            "- The student selected English.\n"
            "- Reply in clear, simple English suitable for students.\n"
            "- However, if the student's latest message is written in Roman Urdu, Urdu script, or a mix of English and Roman Urdu, "
            "respond in clear Roman Urdu (Latin script, never Urdu/Arabic script) to match the student's language."
        )

    return base_rules + language_rules


async def generate_study_response(
    history_messages: list[dict[str, str]],
    language: str,
) -> str:
    """Send conversation history to OpenRouter and return the assistant reply."""
    settings = get_settings()
    if not settings.openrouter_api_key.strip():
        raise OpenRouterError(
            "OPENROUTER_API_KEY is not configured on the server.",
            status_code=503,
        )

    messages = [{"role": "system", "content": build_system_prompt(language)}]
    # Keep the most recent 20 messages for context window efficiency
    messages.extend(history_messages[-20:])

    headers = {
        "Authorization": f"Bearer {settings.openrouter_api_key.strip()}",
        "Content-Type": "application/json",
        "HTTP-Referer": settings.app_url,
        "X-Title": "AI Study Buddy",
    }

    payload = {
        "model": settings.openrouter_model,
        "messages": messages,
        "temperature": 0.6,
        "max_tokens": 1200,
    }

    url = f"{settings.openrouter_base_url.rstrip('/')}/chat/completions"

    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(url, headers=headers, json=payload)
    except httpx.TimeoutException as exc:
        raise OpenRouterError("AI service timed out. Please try again.", status_code=504) from exc
    except httpx.RequestError as exc:
        raise OpenRouterError(f"Failed to reach AI service: {exc}", status_code=502) from exc

    if response.status_code >= 400:
        detail = "AI service returned an error."
        try:
            err_json = response.json()
            detail = err_json.get("error", {}).get("message", detail)
        except Exception:
            pass
        raise OpenRouterError(f"OpenRouter error ({response.status_code}): {detail}", status_code=502)

    data = response.json()
    choices = data.get("choices") or []
    if not choices:
        raise OpenRouterError("AI service returned an empty response.", status_code=502)

    content = choices[0].get("message", {}).get("content", "")
    if not content or not content.strip():
        raise OpenRouterError("AI service returned blank content.", status_code=502)

    return content.strip()
