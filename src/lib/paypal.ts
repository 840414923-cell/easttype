const CLIENT_ID = process.env.PAYPAL_CLIENT_ID ?? ""
const CLIENT_SECRET = process.env.PAYPAL_CLIENT_SECRET ?? ""

const API_BASE =
  process.env.PAYPAL_ENV === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com"

export const PLAN_PRICES: Record<string, string> = {
  basic: "9.99",
  pro: "24.99",
}

export const PLAN_LABELS: Record<string, string> = {
  basic: "Body Profile Report",
  pro: "Full Kit Report",
}

async function getAccessToken(): Promise<string> {
  const auth = Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64")
  const res = await fetch(`${API_BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  })
  if (!res.ok) throw new Error("PayPal auth failed")
  const data = await res.json()
  return data.access_token
}

export async function createPaypalOrder(
  plan: string,
  type: string,
  sex: string
): Promise<string> {
  const accessToken = await getAccessToken()
  const value = PLAN_PRICES[plan] ?? PLAN_PRICES.basic
  const res = await fetch(`${API_BASE}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          amount: { currency_code: "USD", value },
          custom_id: `${plan}|${type}|${sex}`,
          description: `EastType ${PLAN_LABELS[plan] ?? PLAN_LABELS.basic}`,
        },
      ],
      application_context: {
        brand_name: "EastType",
        user_action: "PAY_NOW",
      },
    }),
  })
  if (!res.ok) throw new Error("PayPal create order failed")
  const data = await res.json()
  return data.id
}

export async function capturePaypalOrder(orderId: string) {
  const accessToken = await getAccessToken()
  const res = await fetch(`${API_BASE}/v2/checkout/orders/${orderId}/capture`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
  })
  if (!res.ok) throw new Error("PayPal capture failed")
  return res.json()
}

export async function verifyWebhookSignature(
  headers: Headers,
  event: unknown
): Promise<boolean> {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID
  if (!webhookId) return false
  const accessToken = await getAccessToken()
  const res = await fetch(`${API_BASE}/v1/notifications/verify-webhook-signature`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      auth_algo: headers.get("paypal-auth-algo"),
      cert_url: headers.get("paypal-cert-url"),
      transmission_id: headers.get("paypal-transmission-id"),
      transmission_sig: headers.get("paypal-transmission-sig"),
      transmission_time: headers.get("paypal-transmission-time"),
      webhook_id: webhookId,
      webhook_event: event,
    }),
  })
  if (!res.ok) return false
  const data = await res.json()
  return data.verification_status === "SUCCESS"
}
