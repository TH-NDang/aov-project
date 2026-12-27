"""The process that does the slow work: jobs come in as JSON lines, news goes out as JSON lines."""

import json
import os
import sys
import traceback

from .config import DubError
from .work import Work

APP_CONTROL = 4551
"""What Windows answers when its Application Control does not let a file run."""


def main() -> None:
    # The speech libraries print on the standard output. Keep the real one for the news and send theirs to the log.
    news = os.fdopen(os.dup(1), "w", encoding="utf-8")
    os.dup2(2, 1)

    def emit(event: str, **content: object) -> None:
        news.write(json.dumps({"event": event, **content}, ensure_ascii=False) + "\n")
        news.flush()

    work = Work(emit)
    for line in sys.stdin.buffer:
        try:
            work.do(json.loads(line))
            emit("done")
        except DubError as error:
            emit("failed", code=error.code, detail=error.detail)
        except OSError as error:
            # Windows, where it lets only signed programs and libraries run.
            code = "BLOCKED" if getattr(error, "winerror", None) == APP_CONTROL else "FAILED"
            emit("failed", code=code, detail=f"{type(error).__name__}: {error}", trace=traceback.format_exc())
        except MemoryError:
            emit("failed", code="NO_MEMORY", detail="out of memory")
        except Exception as error:
            emit("failed", code="FAILED", detail=f"{type(error).__name__}: {error}", trace=traceback.format_exc())


if __name__ == "__main__":
    main()
