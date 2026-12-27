import { verifyWebhookSignature } from "@/lib/paypal"
import { trackPurchaseServer } from "@/lib/analytics"

async function recordPurchase(
  orderId: string,
  plan: string,
  type: string,
  sex: string,
  email: string,
  product: string
) {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return

  const { Redis } = await import("@upstash/redis")
  const redis = new Redis({ url, token })

  const record = {
    plan: plan || "basic",
    type: type || "unknown",
    sex: sex || "unknown",
    email: email || "unknown",
    status: "active" as const,
    product,
    createdAt: new Date().toISOString(),
  }

  await redis.set(`purchase:${orderId}`, JSON.stringify(record))
  await redis.sadd("purchase:all", orderId)
  if (record.email !== "unknown") {
    await redis.set(`purchase:email:${record.email}`, orderId)
  }
}

async function markRefunded(orderId: string) {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return

  const { Redis } = await import("@upstash/redis")
  const redis = new Redis({ url, token })

  const existing = await redis.get(`purchase:${orderId}`)
  if (existing) {
    const parsed = typeof existing === "string" ? JSON.parse(existing) : existing
    parsed.status = "refunded"
    parsed.refundedAt = new Date().toISOString()
    await redis.set(`purchase:${orderId}`, JSON.stringify(parsed))
  }
}

export async function POST(req: Request) {
  const bodyText = await req.text()

  let event: {
    event_type?: string
    resource?: {
      id?: string
      custom_id?: string
      description?: string
      payer?: { email_address?: string }
      supplementary_data?: { related_ids?: { order_id?: string } }
    }
  }
  try {
    event = JSON.parse(bodyText)
  } catch {
    return new Response("Bad request", { status: 400 })
  }

  const verified = await verifyWebhookSignature(req.headers, event)
  if (!verified) {
    return new Response("Invalid signature", { status: 401 })
  }

  try {
    if (event.event_type === "PAYMENT.CAPTURE.COMPLETED") {
      const cap = event.resource ?? {}
      const orderId = cap.supplementary_data?.related_ids?.order_id ?? cap.id ?? "unknown"
      const [plan, type, sex] = (cap.custom_id ?? "").split("|")
      const email = cap.payer?.email_address ?? "unknown"

      await recordPurchase(orderId, plan, type, sex, email, cap.description ?? "unknown")

      await trackPurchaseServer({
        transactionId: cap.id ?? orderId,
        value: (plan || "basic") === "pro" ? 24.99 : 9.99,
        currency: "USD",
        plan: plan || "basic",
      })
    }

    if (event.event_type === "PAYMENT.CAPTURE.REFUNDED") {
      const cap = event.resource ?? {}
      const orderId = cap.supplementary_data?.related_ids?.order_id
      if (orderId) {
        await markRefunded(orderId)
      }
    }
  } catch {
    // Redis errors are non-fatal - webhook still returns 200
  }

  return new Response("ok", { status: 200 })
}
