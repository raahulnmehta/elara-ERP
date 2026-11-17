"""Google Cloud Firestore & Firebase Storage service for the Blender Cycles worker."""

from __future__ import annotations

import os
import json
from typing import Any, Dict, Optional
from urllib.parse import quote

from google.cloud import firestore
from google.cloud import storage

def _load_applet_config() -> Dict[str, Any]:
    for candidate in (
        os.path.join(os.path.dirname(os.path.abspath(__file__)), "firebase-applet-config.json"),
        os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "firebase-applet-config.json"),
    ):
        if os.path.exists(candidate):
            try:
                with open(candidate, "r", encoding="utf-8") as fh:
                    return json.load(fh)
            except Exception:
                pass
    return {}


_APPLET_CFG = _load_applet_config()
DEFAULT_PROJECT_ID = os.environ.get("FIREBASE_PROJECT_ID") or _APPLET_CFG.get("projectId") or "civic-period-58kj5"
DEFAULT_DATABASE_ID = (
    os.environ.get("FIRESTORE_DATABASE_ID")
    or _APPLET_CFG.get("firestoreDatabaseId")
    or "ai-studio-elaralivingerp-433b0c09-94ae-46bf-bf85-a3c86ecc69d9"
)
DEFAULT_BUCKET = (
    os.environ.get("FIREBASE_STORAGE_BUCKET")
    or os.environ.get("STORAGE_BUCKET")
    or _APPLET_CFG.get("storageBucket")
    or ""
).strip().removeprefix("gs://")


class RenderStorageService:
    """Encapsulates Firestore renderJobs state updates and private GCS object transfers."""

    def __init__(
        self,
        project_id: str = DEFAULT_PROJECT_ID,
        database_id: str = DEFAULT_DATABASE_ID,
        bucket_name: str = DEFAULT_BUCKET,
    ) -> None:
        self.project_id = project_id
        self.database_id = database_id
        self.bucket_name = (bucket_name or "").strip().removeprefix("gs://")
        self.db = firestore.Client(project=project_id, database=database_id)
        self.gcs = storage.Client(project=project_id)
        self.bucket = self.gcs.bucket(self.bucket_name) if self.bucket_name else None

    def set_bucket(self, bucket_name: str) -> None:
        cleaned = (bucket_name or "").strip().removeprefix("gs://")
        if not cleaned:
            raise RuntimeError(
                "FIREBASE_STORAGE_BUCKET is empty. Set FIREBASE_STORAGE_BUCKET or provide storageBucket in renderJobs / firebase-applet-config.json."
            )
        if cleaned != self.bucket_name or self.bucket is None:
            self.bucket_name = cleaned
            self.bucket = self.gcs.bucket(cleaned)

    def ensure_bucket_exists(self) -> None:
        if not self.bucket_name or self.bucket is None:
            raise RuntimeError(
                "No Firebase Storage bucket configured. Set FIREBASE_STORAGE_BUCKET or firebase-applet-config.json storageBucket."
            )
        if not self.bucket.exists():
            raise FileNotFoundError(
                f"Firebase Storage bucket '{self.bucket_name}' does not exist in project '{self.project_id}'. "
                "Create the bucket in Firebase Console -> Storage and grant roles/storage.objectAdmin to the worker service account."
            )

    def get_render_job(self, job_id: str) -> Dict[str, Any]:
        doc_ref = self.db.collection("renderJobs").document(job_id)
        snap = doc_ref.get()
        if not snap.exists:
            raise ValueError(f"Render job '{job_id}' not found in Firestore.")
        data = snap.to_dict() or {}
        data["id"] = snap.id
        if data.get("storageBucket"):
            self.set_bucket(str(data["storageBucket"]))
        return data

    def update_job_status(
        self,
        job_id: str,
        status: str,
        progress_pct: Optional[float] = None,
        message: Optional[str] = None,
        extra_fields: Optional[Dict[str, Any]] = None,
    ) -> None:
        doc_ref = self.db.collection("renderJobs").document(job_id)
        payload: Dict[str, Any] = {
            "status": status,
            "updatedAt": firestore.SERVER_TIMESTAMP,
        }
        if progress_pct is not None:
            payload["progressPct"] = int(max(0, min(100, round(progress_pct))))
        if message is not None:
            payload["statusMessage"] = str(message)[:1000]
        if extra_fields:
            payload.update(extra_fields)
        doc_ref.update(payload)

    def increment_attempts(self, job_id: str) -> None:
        doc_ref = self.db.collection("renderJobs").document(job_id)
        doc_ref.update(
            {
                "attempts": firestore.Increment(1),
                "updatedAt": firestore.SERVER_TIMESTAMP,
            }
        )

    def mark_failed(self, job_id: str, error_message: str) -> None:
        self.update_job_status(
            job_id=job_id,
            status="failed",
            message=f"Cycles worker failed: {error_message[:300]}",
            extra_fields={"errorDetails": str(error_message)[:2000]},
        )

    def download_scene_inputs(
        self,
        glb_storage_path: str,
        manifest_storage_path: str,
        work_dir: str,
    ) -> tuple[str, Dict[str, Any]]:
        self.ensure_bucket_exists()
        assert self.bucket is not None
        local_glb = os.path.join(work_dir, "kitchen-scene.glb")
        local_manifest = os.path.join(work_dir, "scene-manifest.json")

        glb_blob = self.bucket.blob(glb_storage_path)
        if not glb_blob.exists():
            raise FileNotFoundError(f"GLB asset missing in Storage bucket '{self.bucket_name}': {glb_storage_path}")
        glb_blob.download_to_filename(local_glb)

        manifest_blob = self.bucket.blob(manifest_storage_path)
        if not manifest_blob.exists():
            raise FileNotFoundError(
                f"Manifest missing in Storage bucket '{self.bucket_name}': {manifest_storage_path}"
            )
        manifest_blob.download_to_filename(local_manifest)

        with open(local_manifest, "r", encoding="utf-8") as fh:
            manifest = json.load(fh)

        return local_glb, manifest

    def upload_rendered_png(
        self,
        local_png_path: str,
        project_id: str,
        design_version: int,
        job_id: str,
    ) -> tuple[str, str]:
        self.ensure_bucket_exists()
        assert self.bucket is not None
        if not os.path.exists(local_png_path):
            raise FileNotFoundError(f"Rendered PNG not found at {local_png_path}")

        storage_path = f"render-outputs/{project_id}/v{design_version}/{job_id}.png"
        blob = self.bucket.blob(storage_path)

        # Keep bucket private (never make_public); set Firebase Storage download token metadata
        # so authenticated Firebase Storage SDK getDownloadURL() resolves cleanly.
        import uuid

        download_token = str(uuid.uuid4())
        blob.metadata = {"firebaseStorageDownloadTokens": download_token}
        blob.upload_from_filename(local_png_path, content_type="image/png")

        encoded_path = quote(storage_path, safe="")
        download_url = (
            f"https://firebasestorage.googleapis.com/v0/b/{self.bucket_name}/o/"
            f"{encoded_path}?alt=media&token={download_token}"
        )
        return storage_path, download_url
