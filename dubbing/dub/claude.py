"""Asking Claude for an answer of a fixed shape, with its failures as codes the screen explains."""

from collections.abc import Callable
from typing import Literal, TypeVar

from pydantic import BaseModel

from . import costs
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
    spent: Callable[[list[dict]], None] | None = None,
) -> Shape:
    """`written` is told the answer as far as it has come, `spent` what it cost, also when it is of no use."""
    import anthropic

    model, coming = translate_model(), None
    try:
        with anthropic.Anthropic().beta.messages.stream(
            model=model,
            max_tokens=48_000,
            # Read here and not by the library, which gives up on an answer that was cut off before telling its cost.
            output_config={
                "effort": effort,
                "format": {"type": "json_schema", "schema": anthropic.transform_schema(shape)},
            },
            # The rules carry every name of the game; a video asks them several times, and pays for them once.
            system=[{"type": "text", "text": rules, "cache_control": {"type": "ephemeral"}}],
            messages=[{"role": "user", "content": question}],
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
    finally:
        if coming and spent:
            spent(_uses(coming, model))
    if reply.stop_reason != "end_turn":
        raise DubError("TRANSLATE_FAILED", f"no usable answer: {reply.stop_reason}")
    said = ""
    for block in reply.content:  # what a model wrote before it declined is left out
        said = "" if block.type == "fallback" else said + (block.text if block.type == "text" else "")
    try:
        return shape.model_validate_json(said)
    except ValueError as error:
        raise DubError("TRANSLATE_FAILED", "the answer is not in the shape asked for") from error


def _uses(coming, model: str) -> list[dict]:
    """What was asked and answered so far. Where one model declined and another went on, each has its own price."""
    try:
        reply = coming.current_message_snapshot
    except AssertionError:  # nothing has come yet
        return []
    attempts = [one for one in reply.usage.iterations or [] if one.type in ("message", "fallback_message")]
    if attempts:
        return [costs.used(getattr(one, "model", None) or model, one) for one in attempts]
    return [costs.used(reply.model, reply.usage)]
