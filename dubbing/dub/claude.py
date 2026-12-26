"""Asking Claude for an answer of a fixed shape, with its failures as codes the screen explains."""

from collections.abc import Callable
from typing import Literal, TypeVar

from pydantic import BaseModel

from .config import DubError, read_env_files, translate_model

Shape = TypeVar("Shape", bound=BaseModel)


def ready() -> bool:
    """Whether this machine is signed in to the Claude API, by key or by `ant auth login`."""
    import anthropic

    read_env_files()  # a key may have been written down since the program started
    try:
        client = anthropic.Anthropic()
        if client.api_key or client.auth_token:
            return True
        # A profile can be set up with nobody signed in to it, which only shows when its token is read.
        return bool(client.credentials and client.credentials().token)
    except anthropic.APIConnectionError:
        return True
    except anthropic.AnthropicError:
        return False


def check_key(key: str) -> None:
    """Asks for the list of models, which costs nothing."""
    import anthropic

    try:
        anthropic.Anthropic(api_key=key).models.list(limit=1)
    except (anthropic.AuthenticationError, anthropic.PermissionDeniedError) as error:
        raise DubError("WRONG_KEY", str(error)) from error
    except anthropic.APIConnectionError as error:
        raise DubError("TRANSLATE_OFFLINE", str(error)) from error
    except anthropic.APIError as error:
        raise DubError("TRANSLATE_FAILED", str(error)) from error


def ask(
    rules: str,
    question: str,
    shape: type[Shape],
    effort: Literal["medium", "high"] = "medium",
    written: Callable[[str], None] | None = None,
) -> Shape:
    """`written` is told the answer as far as it has come."""
    import anthropic

    try:
        with anthropic.Anthropic().beta.messages.stream(
            model=translate_model(),
            max_tokens=48_000,
            output_config={"effort": effort},
            # The rules carry every name of the game; a video asks them several times, and pays for them once.
            system=[{"type": "text", "text": rules, "cache_control": {"type": "ephemeral"}}],
            messages=[{"role": "user", "content": question}],
            output_format=shape,
            # A request the model declines is answered by another one instead of stopping the work.
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        ) as coming:
            for event in coming:
                if event.type == "text" and written:
                    written(event.snapshot)
            reply = coming.get_final_message()
    except anthropic.AuthenticationError as error:
        raise DubError("NO_KEY", str(error)) from error
    except anthropic.RateLimitError as error:
        raise DubError("TRANSLATE_BUSY", str(error)) from error
    except anthropic.APIStatusError as error:
        raise DubError("TRANSLATE_FAILED", f"{error.status_code}: {error.message}") from error
    except anthropic.APIConnectionError as error:
        raise DubError("TRANSLATE_OFFLINE", str(error)) from error
    except anthropic.APIError as error:
        raise DubError("TRANSLATE_FAILED", str(error)) from error
    except anthropic.AnthropicError as error:  # a sign-in that ran out or cannot be read
        raise DubError("NO_KEY", str(error)) from error
    except ValueError as error:
        raise DubError("TRANSLATE_FAILED", "the answer was cut off") from error
    if reply.stop_reason != "end_turn" or not reply.parsed_output:
        raise DubError("TRANSLATE_FAILED", f"no usable answer: {reply.stop_reason}")
    return reply.parsed_output
