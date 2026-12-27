import type { Metadata } from "next"
import { redirect } from "next/navigation"
import CheckoutClient from "./checkout-client"
import { verifyCheckout } from "@/lib/checkout-auth"
import { PLAN_PRICES, PLAN_LABELS } from "@/lib/paypal"

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const params = await searchParams
  const token = params.token ?? ""
  const payload = verifyCheckout(token)

  if (!payload) {
    redirect("/")
  }

  return (
    <CheckoutClient
      token={token}
      plan={payload.plan}
      price={PLAN_PRICES[payload.plan] ?? PLAN_PRICES.basic}
      label={PLAN_LABELS[payload.plan] ?? PLAN_LABELS.basic}
      clientId={process.env.PAYPAL_CLIENT_ID ?? ""}
    />
  )
}
