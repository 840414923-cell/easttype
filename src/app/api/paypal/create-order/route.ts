import { NextResponse } from "next/server"
import { verifyCheckout } from "@/lib/checkout-auth"
import { createPaypalOrder } from "@/lib/paypal"

export async function POST(req: Request) {
  let body: { token?: string }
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
    const orderID = await createPaypalOrder(payload.plan, payload.type, payload.sex)
    return NextResponse.json({ orderID })
  } catch {
    return NextResponse.json({ error: "Failed to create order" }, { status: 500 })
  }
}
