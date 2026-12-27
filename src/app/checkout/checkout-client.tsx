"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Nav } from "@/components/nav"
import { Footer } from "@/components/footer"

declare global {
  interface Window {
    paypal?: {
      Buttons: (options: Record<string, unknown>) => { render: (selector: string) => void }
    }
  }
}

export default function CheckoutClient({
  token,
  plan,
  price,
  label,
  clientId,
}: {
  token: string
  plan: string
  price: string
  label: string
  clientId: string
}) {
  const router = useRouter()
  const [status, setStatus] = useState<"idle" | "processing" | "error">("idle")

  useEffect(() => {
    const script = document.createElement("script")
    script.src = `https://www.paypal.com/sdk/js?client-id=${clientId}&currency=USD`
    script.async = true
    script.onload = () => {
      if (!window.paypal) return
      window.paypal
        .Buttons({
          style: { layout: "vertical", color: "gold", shape: "pill", label: "paypal" },
          createOrder: async () => {
            const res = await fetch("/api/paypal/create-order", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ token }),
            })
            const data = await res.json()
            if (!res.ok) throw new Error(data.error ?? "failed")
            return data.orderID
          },
          onApprove: async (data: { orderID: string }) => {
            setStatus("processing")
            const res = await fetch("/api/paypal/capture-order", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ token, orderID: data.orderID }),
            })
            if (res.ok) {
              router.push(`/success?token=${token}`)
            } else {
              setStatus("error")
            }
          },
          onCancel: () => setStatus("idle"),
          onError: () => setStatus("error"),
        })
        .render("#paypal-buttons-container")
    }
    document.body.appendChild(script)
    return () => {
      script.remove()
    }
  }, [clientId, token, router])

  return (
    <>
      <Nav />
      <main className="flex-1 bg-[var(--color-bg2)]">
        <div className="max-w-md mx-auto px-5 py-14">
          <div className="bg-[var(--color-card-bg)] rounded-2xl border border-border/50 p-7 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-accent mb-2">
              {plan === "pro" ? "Recommended" : "Starter"}
            </p>
            <h1 className="font-[family-name:var(--font-display)] text-2xl text-text font-bold mb-1">
              {label}
            </h1>
            <p className="text-3xl text-text font-bold mb-6">${price}</p>

            <div id="paypal-buttons-container" />

            {status === "processing" && (
              <p className="text-text2 text-sm mt-4">Processing your payment...</p>
            )}
            {status === "error" && (
              <p className="text-red-600 text-sm mt-4">
                Something went wrong. Please try again.
              </p>
            )}

            <p className="text-text2/60 text-xs mt-5">
              Secure payment via PayPal. Cards accepted.
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </>
  )
}
