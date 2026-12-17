import { getTodayISO } from "./seed-data";
import { UploadedRadiograph } from "./types";

/**
 * Uploads an X-Ray / MRI image or PDF report to the Next.js server storage endpoint (`/api/upload`)
 * which persists files under `public/uploads/radiographs/{YYYY-MM-DD}/` and returns the served URL.
 */
export async function uploadRadiographFile(
  file: File,
  stage: UploadedRadiograph["stage"] = "مرفق الحجز"
): Promise<UploadedRadiograph> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("stage", stage);

  const res = await fetch("/api/upload", {
    method: "POST",
    body: formData,
  });

  if (res.ok) {
    const json = (await res.json()) as {
      ok: boolean;
      uploaded?: UploadedRadiograph;
    };
    if (json.ok && json.uploaded) {
      return json.uploaded;
    }
  }

  // Fallback DataURL if offline
  const today = getTodayISO();
  const id = `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

  return {
    id,
    name: file.name,
    mimeType: file.type || "application/octet-stream",
    url: dataUrl,
    stage,
    uploadedAt: today,
  };
}
