import type { Metadata } from "next"
import { redirect } from "next/navigation"
import SuccessClient from "./success-client"
import { verifyCheckout } from "@/lib/checkout-auth"

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default async function SuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; type?: string; sex?: string; token?: string }>
}) {
  const params = await searchParams

  if (!params.token) {
    redirect("/")
  }

  const payload = verifyCheckout(params.token)

  if (!payload) {
    redirect("/")
  }

  return <SuccessClient />
}
