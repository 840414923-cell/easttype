import { NextResponse } from "next/server"
import { verifyCheckout, signReportAccess } from "@/lib/checkout-auth"
import { capturePaypalOrder } from "@/lib/paypal"

export async function POST(req: Request) {
  let body: { token?: string; orderID?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 })
  }

  const payload = verifyCheckout(body.token ?? "")
  if (!payload) {
    return NextResponse.json({ error: "Invalid checkout token" }, { status: 400 })
  }

  try {
    const result = await capturePaypalOrder(body.orderID ?? "")
    if (result.status !== "COMPLETED") {
      return NextResponse.json({ error: "Payment not completed" }, { status: 400 })
    }
    const response = NextResponse.json({ ok: true })
    response.cookies.set("et_plan", signReportAccess(payload.plan, payload.type, payload.sex), {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    })
    return response
  } catch {
    return NextResponse.json({ error: "Capture failed" }, { status: 500 })
  }
}
