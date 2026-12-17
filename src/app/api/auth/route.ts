import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  authenticateStaffInDb,
  getStaffByRoleInDb,
  signSessionToken,
  verifySessionToken,
} from "@/lib/sqlite-db";
import { StaffRole } from "@/lib/types";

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
  const body = await req.json();
  const action = body?.action as string | undefined;
  const jar = await cookies();

  if (action === "logout") {
    jar.delete(COOKIE_NAME);
    return NextResponse.json({ ok: true, staffSession: null });
  }

  if (action === "switchRole") {
    const role = body?.role as StaffRole;
    const session = getStaffByRoleInDb(
      role === "secretary" ? "secretary" : "doctor"
    );
    if (!session) {
      return NextResponse.json(
        { ok: false, error: "تعذر العثور على الحساب." },
        { status: 404 }
      );
    }
    jar.set(COOKIE_NAME, signSessionToken(session), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return NextResponse.json({ ok: true, staffSession: session });
  }

  const email = String(body?.email || "");
  const password = String(body?.password || "");
  const session = authenticateStaffInDb(email, password);

  if (!session) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "بيانات الدخول غير صحيحة. يرجى التحقق من البريد الإلكتروني وكلمة المرور.",
      },
      { status: 401 }
    );
  }

  jar.set(COOKIE_NAME, signSessionToken(session), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return NextResponse.json({ ok: true, staffSession: session });
}
