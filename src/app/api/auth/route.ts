import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  authenticateUserInDb,
  signSessionToken,
  verifySessionToken,
} from "@/lib/sqlite-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COOKIE_NAME = "ortho_staff_token";

export async function GET() {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  const staffSession = verifySessionToken(token);
  return NextResponse.json({ staffSession });
}

export async function POST(req: Request) {
  const body = (await req.json()) as {
    action?: string;
    username?: string;
    password?: string;
    pin?: string;
    mode?: "password" | "pin";
  };
  const jar = await cookies();

  if (body?.action === "logout") {
    jar.delete(COOKIE_NAME);
    return NextResponse.json({ ok: true, staffSession: null });
  }

  const mode = body?.mode === "pin" ? "pin" : "password";
  const username = String(body?.username ?? "").trim();
  const secret =
    mode === "pin" ? String(body?.pin ?? "") : String(body?.password ?? "");

  if (!username || !secret.trim()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          mode === "pin"
            ? "يرجى إدخال اسم المستخدم ورمز PIN."
            : "يرجى إدخال اسم المستخدم وكلمة المرور.",
      },
      { status: 400 }
    );
  }

  const session = await authenticateUserInDb(username, secret, mode);
  if (!session) {
    return NextResponse.json(
      {
        ok: false,
        error:
          mode === "pin"
            ? "بيانات الدخول غير صحيحة. يرجى التأكد من اسم المستخدم ورمز PIN."
            : "بيانات الدخول غير صحيحة. يرجى التأكد من اسم المستخدم وكلمة المرور.",
      },
      { status: 401 }
    );
  }

  const isHttps =
    req.url.startsWith("https://") ||
    req.headers.get("x-forwarded-proto") === "https";

  jar.set(COOKIE_NAME, signSessionToken(session), {
    httpOnly: true,
    secure: isHttps,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return NextResponse.json({ ok: true, staffSession: session });
}
