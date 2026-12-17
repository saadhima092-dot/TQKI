import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { UploadedRadiograph } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const stageRaw = String(formData.get("stage") || "مرفق الحجز");
    const stage: UploadedRadiograph["stage"] =
      stageRaw === "قبل العلاج" || stageRaw === "بعد العلاج"
        ? stageRaw
        : "مرفق الحجز";

    if (!file) {
      return NextResponse.json(
        { ok: false, error: "لم يتم إرفاق أي ملف." },
        { status: 400 }
      );
    }

    if (file.size > 15 * 1024 * 1024) {
      return NextResponse.json(
        { ok: false, error: "حجم الملف يتجاوز 15 ميغابايت." },
        { status: 400 }
      );
    }

    const isAllowedMime =
      file.type.startsWith("image/") || file.type === "application/pdf";
    if (!isAllowedMime) {
      return NextResponse.json(
        { ok: false, error: "يُسمح فقط بملفات الصور أو PDF." },
        { status: 400 }
      );
    }

    const now = new Date();
    const dateFolder = `${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storedFileName = `${Date.now()}_${safeName}`;

    const buffer = Buffer.from(await file.arrayBuffer());
    let fileUrl = "";

    if (process.env.VERCEL) {
      if (buffer.byteLength > 4 * 1024 * 1024) {
        return NextResponse.json(
          { ok: false, error: "على خادم Vercel السحابي يجب ألا يتجاوز الملف 4 ميغابايت." },
          { status: 400 }
        );
      }
      fileUrl = `data:${file.type};base64,${buffer.toString("base64")}`;
    } else {
      const uploadDir = path.join(
        process.cwd(),
        "public",
        "uploads",
        "radiographs",
        dateFolder
      );
      fs.mkdirSync(uploadDir, { recursive: true });
      fs.writeFileSync(path.join(uploadDir, storedFileName), buffer);
      fileUrl = `/uploads/radiographs/${dateFolder}/${storedFileName}`;
    }

    const uploaded: UploadedRadiograph = {
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: file.name,
      mimeType: file.type,
      url: fileUrl,
      stage,
      uploadedAt: dateFolder,
    };

    return NextResponse.json({ ok: true, uploaded });
  } catch {
    return NextResponse.json(
      { ok: false, error: "تعذر حفظ ملف الأشعة في وحدة التخزين." },
      { status: 500 }
    );
  }
}
