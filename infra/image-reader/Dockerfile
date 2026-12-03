# syntax=docker/dockerfile:1
# Image reader of the match recorder (ADR-045): finds the catalogue's icons anywhere in a picture with OpenCV and ONNX
# Runtime, and reads arcana names with Indra OCR. Build context is infra/image-reader. Only the server runs it.
FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    HF_HUB_DISABLE_TELEMETRY=1 \
    INDRA_OCR_MODEL_DIR=/opt/indra-ocr
WORKDIR /app
COPY requirements.txt ./
RUN pip install --requirement requirements.txt
# The models of the pinned Indra release, without the math readers, are part of the image: nothing is downloaded while
# the service runs. Their licence (a modified OpenRAIL-M) stays next to them, and the package keeps its MODEL_LICENSE.
RUN python - <<'PY'
from huggingface_hub import snapshot_download
from indra_ocr.models import HF_REPO, HF_REVISION, download_patterns

allow, ignore = download_patterns(math=False)
snapshot_download(HF_REPO, revision=HF_REVISION, allow_patterns=[*allow, "LICENSE*", "README.md"],
                  ignore_patterns=ignore, local_dir="/opt/indra-ocr")
PY
RUN rm -rf /opt/indra-ocr/.cache
COPY reader ./reader
COPY server.py ./
USER nobody
EXPOSE 8096
CMD ["python", "server.py"]
