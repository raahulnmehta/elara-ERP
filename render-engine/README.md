# Elara Living ERP — Blender Cycles Cloud Run Worker

Independent Python + Blender 4.2 LTS container executed by **Google Cloud Run Jobs** via Cloud Tasks / Cloud Functions.

## Architecture

1. Reads `renderJobs/{jobId}` from Cloud Firestore database `ai-studio-elaralivingerp-433b0c09-94ae-46bf-bf85-a3c86ecc69d9`.
2. Downloads `render-inputs/{projectId}/v{designVersion}/kitchen-scene.glb` and `scene-manifest.json` from `civic-period-58kj5.firebasestorage.app`.
3. Imports the binary GLB into an empty metric Blender Cycles scene (`1 unit = 1 metre`).
4. Replaces/enhances GLTF materials with Cycles `Principled BSDF` PBR node trees (acrylic clearcoat, matte roughness, quartz/marble veining, veneer/woodgrain, fluted glass transmission, brushed steel/aluminium/chrome/brass anisotropy).
5. Sets up architectural camera (`24mm–65mm`), physically calibrated lights (Nishita sky, softboxes, 3000K under-cabinet LEDs, 4000K recessed ceiling spots), and OpenImageDenoise.
6. Renders genuine full-resolution PNG (`1280×720`, `2560×1440`, or `3840×2160` at 100% scale) and uploads to `render-outputs/{projectId}/v{designVersion}/{jobId}.png`.

## Deployment Commands (CPU first, then GPU)

```bash
export PROJECT_ID="civic-period-58kj5"
export REGION="asia-south1"
export REPO="elara-render-repo"
export IMAGE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO}/blender-cycles-worker:v1"

# 1. Enable APIs & create Artifact Registry repo
gcloud services enable \
  run.googleapis.com \
  cloudtasks.googleapis.com \
  cloudfunctions.googleapis.com \
  artifactregistry.googleapis.com \
  cloudbuild.googleapis.com \
  --project="${PROJECT_ID}"

gcloud artifacts repositories create "${REPO}" \
  --repository-format=docker \
  --location="${REGION}" \
  --project="${PROJECT_ID}"

# 2. Build & push Blender 4.2 Cycles container
gcloud builds submit ./render-engine --tag "${IMAGE}" --project="${PROJECT_ID}"

# 3. Create service account for Cloud Run worker (IAM least privilege)
gcloud iam service-accounts create elara-cycles-worker \
  --display-name="Elara Cycles Render Worker" \
  --project="${PROJECT_ID}"

gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
  --member="serviceAccount:elara-cycles-worker@${PROJECT_ID}.iam.gserviceaccount.com" \
  --role="roles/datastore.user"

gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
  --member="serviceAccount:elara-cycles-worker@${PROJECT_ID}.iam.gserviceaccount.com" \
  --role="roles/storage.objectAdmin"

# 4. Deploy CPU Cloud Run Job (Draft / 720p tests)
gcloud run jobs create elara-cycles-render-cpu \
  --image="${IMAGE}" \
  --region="${REGION}" \
  --service-account="elara-cycles-worker@${PROJECT_ID}.iam.gserviceaccount.com" \
  --cpu=4 \
  --memory=16Gi \
  --task-timeout=3600 \
  --max-retries=2 \
  --set-env-vars="FIREBASE_PROJECT_ID=${PROJECT_ID},FIRESTORE_DATABASE_ID=ai-studio-elaralivingerp-433b0c09-94ae-46bf-bf85-a3c86ecc69d9,FIREBASE_STORAGE_BUCKET=${PROJECT_ID}.firebasestorage.app,RENDER_DEVICE=CPU" \
  --project="${PROJECT_ID}"

# 5. Deploy NVIDIA L4 GPU Cloud Run Job (Professional 1440p & Ultra 4K renders)
gcloud run jobs create elara-cycles-render-gpu \
  --image="${IMAGE}" \
  --region="${REGION}" \
  --service-account="elara-cycles-worker@${PROJECT_ID}.iam.gserviceaccount.com" \
  --cpu=8 \
  --memory=32Gi \
  --gpu=1 \
  --gpu-type=nvidia-l4 \
  --task-timeout=3600 \
  --max-retries=2 \
  --set-env-vars="FIREBASE_PROJECT_ID=${PROJECT_ID},FIRESTORE_DATABASE_ID=ai-studio-elaralivingerp-433b0c09-94ae-46bf-bf85-a3c86ecc69d9,FIREBASE_STORAGE_BUCKET=${PROJECT_ID}.firebasestorage.app,RENDER_DEVICE=OPTIX" \
  --project="${PROJECT_ID}"
```
