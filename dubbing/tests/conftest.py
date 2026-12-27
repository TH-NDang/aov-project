import subprocess
import sys
import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from dub import claude
from dub.app import create_app

FAKE = [sys.executable, str(Path(__file__).parent / "fake_worker.py")]


@pytest.fixture(scope="session")
def video(tmp_path_factory) -> Path:
    path = tmp_path_factory.mktemp("video") / "Trận đấu.mp4"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc=s=320x180:d=6", "-f", "lavfi", "-i", "sine=300:d=6",
         "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", str(path)],
        check=True,
    )  # fmt: skip
    return path


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("DUB_HOME", str(tmp_path / "home"))
    monkeypatch.delenv("DUB_PASSWORD", raising=False)
    monkeypatch.setattr(claude, "ready", lambda: True)
    with TestClient(create_app(worker=FAKE), headers={"X-Dub": "test"}, base_url="http://127.0.0.1") as client:
        yield client


def sent(client: TestClient, video: Path) -> str:
    """A video that was chosen on the screen, before anything is said about it."""
    answer = client.post("/api/videos", params={"name": video.name}, content=video.read_bytes())
    assert answer.status_code == 200, answer.text
    return answer.json()["id"]


def added(client: TestClient, video: Path, **said: object) -> str:
    """One the person said everything about, so that the work on it starts."""
    asked = {"video": sent(client, video), "name": video.stem, "spoken": "vi", "engine": "light", **said}
    made = client.post("/api/projects", json=asked)
    assert made.status_code == 200, made.text
    return made.json()["id"]


def settle(client: TestClient, project: str, seconds: float = 30) -> dict:
    """Waits until nothing is under way any more, and returns the project."""
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        jobs = client.get(f"/api/projects/{project}/pulse").json()["jobs"]
        if not any(job["state"] in ("waiting", "running") for job in jobs):
            return client.get(f"/api/projects/{project}").json()
        time.sleep(0.05)
    raise AssertionError(f"still at work: {jobs}")


@pytest.fixture
def dubbed(client, video) -> dict:
    """A project taken all the way through, into English and Thai."""
    return settle(client, added(client, video, targets=["en", "th"], engine="clone", consent=True))
