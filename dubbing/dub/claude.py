"""Asking Claude for an answer of a fixed shape, with its failures as codes the screen explains."""

from typing import TypeVar

from pydantic import BaseModel

from .config import DubError, translate_model

Shape = TypeVar("Shape", bound=BaseModel)


def ready() -> bool:
    """Whether this machine is signed in to the Claude API, by key or by `ant auth login`."""
    import anthropic

    try:
        client = anthropic.Anthropic()
    except anthropic.AnthropicError:
        return False
    return bool(client.api_key or client.auth_token or client.credentials)


def ask(rules: str, question: str, shape: type[Shape]) -> Shape:
    import anthropic

    try:
        reply = anthropic.Anthropic().beta.messages.parse(
            model=translate_model(),
            max_tokens=16_000,
            system=rules,
            messages=[{"role": "user", "content": question}],
            output_format=shape,
            # A request the model declines is answered by another one instead of stopping the work.
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        )
    except anthropic.AuthenticationError as error:
        raise DubError("NO_KEY", str(error)) from error
    except anthropic.RateLimitError as error:
        raise DubError("TRANSLATE_BUSY", str(error)) from error
    except anthropic.APIStatusError as error:
        raise DubError("TRANSLATE_FAILED", f"{error.status_code}: {error.message}") from error
    except anthropic.APIConnectionError as error:
        raise DubError("TRANSLATE_OFFLINE", str(error)) from error
    except ValueError as error:
        raise DubError("TRANSLATE_FAILED", "the answer was cut off") from error
    if reply.stop_reason != "end_turn" or not reply.parsed_output:
        raise DubError("TRANSLATE_FAILED", f"no usable answer: {reply.stop_reason}")
    return reply.parsed_output
