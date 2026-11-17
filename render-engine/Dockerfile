# Elara Living ERP — Headless Blender Cycles Worker for Google Cloud Run Jobs
# Supports both CPU (OpenImageDenoise) and NVIDIA L4/T4 GPU (CUDA / OptiX)

FROM ubuntu:22.04

ENV DEBIAN_FRONTEND=noninteractive
ENV BLENDER_VERSION=4.2.3
ENV BLENDER_MAJOR=4.2
ENV PATH="/opt/blender:${PATH}"
ENV PYTHONUNBUFFERED=1

# 1. Install headless X/OpenGL/runtime libraries required by Blender GLTF/Cycles
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    xz-utils \
    libx11-6 \
    libxi6 \
    libxxf86vm1 \
    libxfixes3 \
    libxrender1 \
    libgl1 \
    libglu1-mesa \
    libsm6 \
    libxkbcommon0 \
    libfontconfig1 \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# 2. Download & install official Blender 4.2 LTS Linux binary
RUN curl -fsSL "https://download.blender.org/release/Blender${BLENDER_MAJOR}/blender-${BLENDER_VERSION}-linux-x64.tar.xz" -o /tmp/blender.tar.xz \
    && mkdir -p /opt/blender \
    && tar -xf /tmp/blender.tar.xz -C /opt/blender --strip-components=1 \
    && rm -f /tmp/blender.tar.xz

# 3. Install Google Cloud Firestore & Storage SDKs into Blender's bundled Python
WORKDIR /app
COPY requirements.txt /app/requirements.txt
RUN /opt/blender/${BLENDER_MAJOR}/python/bin/python3.11 -m ensurepip --upgrade || true
RUN /opt/blender/${BLENDER_MAJOR}/python/bin/python3.11 -m pip install --no-cache-dir -r /app/requirements.txt

# 4. Copy Elara Living Cycles worker modules
COPY storage_service.py /app/storage_service.py
COPY scene_builder.py /app/scene_builder.py
COPY material_mapper.py /app/material_mapper.py
COPY camera_setup.py /app/camera_setup.py
COPY lighting_setup.py /app/lighting_setup.py
COPY render.py /app/render.py

# Environment defaults for Elara Living project (set FIREBASE_STORAGE_BUCKET via Cloud Run --set-env-vars)
ENV FIREBASE_PROJECT_ID="civic-period-58kj5"
ENV FIRESTORE_DATABASE_ID="ai-studio-elaralivingerp-433b0c09-94ae-46bf-bf85-a3c86ecc69d9"
ENV FIREBASE_STORAGE_BUCKET=""
ENV RENDER_DEVICE="CPU"

ENTRYPOINT ["blender", "--background", "--python-exit-code", "1", "--python", "/app/render.py", "--"]
