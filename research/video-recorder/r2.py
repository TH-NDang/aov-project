"""A Cloudflare R2 bucket through its S3 API, with the standard library only (Signature Version 4).

The machines that run the recorder do not share a network: the server holds the games, GitHub Actions reads the videos.
They hand files over through one private bucket (exchange.py). Only whole objects are put and got; nothing is listed.

The bucket and its key come from the environment, never from the command line, and are never printed:
  RECORDER_R2_ACCOUNT_ID         Cloudflare account id (the endpoint is https://<id>.r2.cloudflarestorage.com)
  RECORDER_R2_ENDPOINT           another S3 endpoint instead, such as a local one for a check
  RECORDER_R2_BUCKET             bucket name (default aov-recorder-exchange)
  RECORDER_R2_ACCESS_KEY_ID      key id of an R2 token limited to that bucket
  RECORDER_R2_SECRET_ACCESS_KEY  its secret
"""

from __future__ import annotations

import datetime
import hashlib
import hmac
import os
import shutil
import urllib.error
import urllib.parse
import urllib.request

DEFAULT_BUCKET = "aov-recorder-exchange"
EMPTY_HASH = hashlib.sha256(b"").hexdigest()
# Unreserved characters of RFC 3986, kept as they are in a canonical path; "/" separates the key's segments.
SAFE = "-_.~/"
CHUNK = 1 << 20


class Missing(SystemExit):
    """The environment lacks a setting of the bucket."""


def _hmac(key: bytes, text: str) -> bytes:
    return hmac.new(key, text.encode("utf-8"), hashlib.sha256).digest()


def signing_key(secret: str, day: str, region: str, service: str) -> bytes:
    """The key of one day, region and service, derived from the secret as Signature Version 4 says."""
    key = _hmac(("AWS4" + secret).encode("utf-8"), day)
    key = _hmac(key, region)
    key = _hmac(key, service)
    return _hmac(key, "aws4_request")


def authorization(method: str, url: str, headers: dict[str, str], payload_hash: str, key_id: str, secret: str,
                  region: str, moment: datetime.datetime, service: str = "s3") -> str:
    """The Authorization header of a request. `headers` must hold every header to sign, x-amz-date included."""
    parts = urllib.parse.urlsplit(url)
    path = urllib.parse.quote(urllib.parse.unquote(parts.path) or "/", safe=SAFE)
    query = "&".join(f"{urllib.parse.quote(k, safe='-_.~')}={urllib.parse.quote(v, safe='-_.~')}"
                     for k, v in sorted(urllib.parse.parse_qsl(parts.query, keep_blank_values=True)))
    names = sorted(name.lower() for name in headers)
    lowered = {name.lower(): " ".join(str(value).split()) for name, value in headers.items()}
    canonical = "\n".join([method, path, query, "".join(f"{n}:{lowered[n]}\n" for n in names), ";".join(names),
                           payload_hash])
    day = moment.strftime("%Y%m%d")
    scope = f"{day}/{region}/{service}/aws4_request"
    to_sign = "\n".join(["AWS4-HMAC-SHA256", moment.strftime("%Y%m%dT%H%M%SZ"), scope,
                         hashlib.sha256(canonical.encode("utf-8")).hexdigest()])
    signature = hmac.new(signing_key(secret, day, region, service), to_sign.encode("utf-8"),
                         hashlib.sha256).hexdigest()
    return f"AWS4-HMAC-SHA256 Credential={key_id}/{scope}, SignedHeaders={';'.join(names)}, Signature={signature}"


def file_hash(path: str) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(CHUNK), b""):
            digest.update(chunk)
    return digest.hexdigest()


class Bucket:
    def __init__(self, endpoint: str, bucket: str, key_id: str, secret: str, region: str = "auto"):
        self.endpoint = endpoint.rstrip("/")
        self.bucket = bucket
        self._key_id = key_id
        self._secret = secret
        self.region = region

    @classmethod
    def from_env(cls) -> "Bucket":
        env = os.environ
        endpoint = env.get("RECORDER_R2_ENDPOINT") or (
            f"https://{env['RECORDER_R2_ACCOUNT_ID']}.r2.cloudflarestorage.com"
            if env.get("RECORDER_R2_ACCOUNT_ID") else "")
        missing = [name for name, value in (("RECORDER_R2_ACCOUNT_ID", endpoint),
                                            ("RECORDER_R2_ACCESS_KEY_ID", env.get("RECORDER_R2_ACCESS_KEY_ID")),
                                            ("RECORDER_R2_SECRET_ACCESS_KEY",
                                             env.get("RECORDER_R2_SECRET_ACCESS_KEY"))) if not value]
        if missing:
            raise Missing("The exchange bucket is not set: " + ", ".join(missing) + " missing.")
        return cls(endpoint, env.get("RECORDER_R2_BUCKET") or DEFAULT_BUCKET, env["RECORDER_R2_ACCESS_KEY_ID"],
                   env["RECORDER_R2_SECRET_ACCESS_KEY"])

    def url(self, key: str) -> str:
        return f"{self.endpoint}/{urllib.parse.quote(self.bucket)}/{urllib.parse.quote(key, safe=SAFE)}"

    def _request(self, method: str, key: str, payload_hash: str, extra: dict[str, str] | None = None,
                 body=None) -> urllib.request.Request:
        url = self.url(key)
        moment = datetime.datetime.now(datetime.timezone.utc)
        headers = {"Host": urllib.parse.urlsplit(url).netloc, "x-amz-content-sha256": payload_hash,
                   "x-amz-date": moment.strftime("%Y%m%dT%H%M%SZ"), **(extra or {})}
        headers["Authorization"] = authorization(method, url, headers, payload_hash, self._key_id, self._secret,
                                                 self.region, moment)
        return urllib.request.Request(url, data=body, method=method, headers=headers)

    def put(self, key: str, path: str, content_type: str = "application/gzip") -> None:
        size = os.path.getsize(path)
        with open(path, "rb") as handle:
            request = self._request("PUT", key, file_hash(path),
                                    {"Content-Length": str(size), "Content-Type": content_type}, handle)
            try:
                with urllib.request.urlopen(request, timeout=600) as answer:
                    answer.read()
            except urllib.error.HTTPError as error:
                raise RuntimeError(f"PUT {key} answered {error.code}") from None

    def get(self, key: str, path: str) -> bool:
        """Writes the object to the path; False when the bucket has no such object."""
        request = self._request("GET", key, EMPTY_HASH)
        try:
            with urllib.request.urlopen(request, timeout=600) as answer, open(path + ".part", "wb") as handle:
                shutil.copyfileobj(answer, handle, CHUNK)
        except urllib.error.HTTPError as error:
            if os.path.exists(path + ".part"):
                os.remove(path + ".part")
            if error.code == 404:
                return False
            raise RuntimeError(f"GET {key} answered {error.code}") from None
        os.replace(path + ".part", path)
        return True
