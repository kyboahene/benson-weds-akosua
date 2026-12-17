import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from 'convex/react'
import QRCode from 'qrcode'
import { api } from '../../../convex/_generated/api'
import { EmptyState, Skeleton } from '../../components/dashboard-ui'
import { Download, Printer } from '../../components/icons'

export const Route = createFileRoute('/dashboard/qr')({ component: QrPage })

function QrPage() {
  const settings = useQuery(api.settings.getSettings)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)

  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const checkinUrl = settings?.qrToken ? `${origin}/checkin?e=${settings.qrToken}` : null

  useEffect(() => {
    if (!checkinUrl) return
    void QRCode.toDataURL(checkinUrl, { width: 900, margin: 2 }).then(setQrDataUrl)
  }, [checkinUrl])

  return (
    <main>
      <div className="no-print mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display-title m-0 text-4xl font-semibold">QR Poster</h1>
        </div>
        <div className="flex gap-2">
          {qrDataUrl ? (
            <a href={qrDataUrl} download="wedding-qr.png" className="demo-button no-underline hover:no-underline">
              <Download size={16} /> Download PNG
            </a>
          ) : null}
          <button type="button" className="demo-button demo-button-secondary" onClick={() => window.print()}>
            <Printer size={16} /> Print poster
          </button>
        </div>
      </div>

      {settings === undefined ? (
        <section className="mx-auto max-w-md rounded-[2rem] border-4 border-[#1e3a6e] bg-white px-8 py-10 text-center" aria-busy="true">
          <span className="sr-only">Loading QR poster</span>
          <Skeleton className="mx-auto h-3 w-24" />
          <Skeleton className="mx-auto mt-6 h-24 w-64" />
          <Skeleton className="mx-auto mt-4 h-4 w-40" />
          <Skeleton className="mx-auto mt-2 h-4 w-32" />
          <Skeleton className="mx-auto my-6 h-64 w-64 rounded-xl" />
          <Skeleton className="mx-auto h-4 w-48" />
          <Skeleton className="mx-auto mt-3 h-3 w-full" />
        </section>
      ) : settings === null ? (
        <section className="demo-panel mx-auto max-w-md">
          <EmptyState>Wedding details are not set up yet. Add them in Settings before creating a QR poster.</EmptyState>
        </section>
      ) : (
        <section className="mx-auto max-w-md rounded-[2rem] border-4 border-[#1e3a6e] bg-white px-8 py-10 text-center text-[#16294d] shadow-xl">
          <p className="island-kicker">Welcome</p>
          <h2 className="display-title mt-2 text-3xl font-semibold leading-tight">
            {settings.groomName}
            <span className="block text-[#a8861a]">&amp;</span>
            {settings.brideName}
          </h2>
          <p className="mt-2 text-sm">{settings.weddingDate}</p>
          <p className="text-sm">{settings.venue}</p>

          {qrDataUrl ? (
            <img src={qrDataUrl} alt="QR code for guest registration" className="mx-auto my-6 w-64 max-w-full" />
          ) : (
            <Skeleton className="mx-auto my-6 h-64 w-64 max-w-full rounded-xl" />
          )}

          <p className="font-bold">1. Scan this code</p>
          <p className="text-sm">2. Fill the short form — tell us who you are here for</p>
          <p className="mt-1 text-sm font-bold text-[#a8861a]">3. Your programme downloads instantly</p>

          <p className="mt-6 break-all text-xs text-slate-500">{checkinUrl}</p>
          <p className="mt-3 text-xs italic">“…I have found the one whom my soul loves.” — Song of Solomon 3:4</p>
        </section>
      )}
    </main>
  )
}
