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
    <div>
      <div className="no-print mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display-title m-0 text-4xl font-semibold">Guest QR code</h1>
          <p className="mt-2 text-sm text-slate-600">Download the code or print it on its own.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            className={`demo-button demo-button-secondary${qrDataUrl ? '' : ' pointer-events-none opacity-50'}`}
            href={qrDataUrl ?? undefined}
            download="guest-registration-qr.png"
            aria-disabled={!qrDataUrl}
          >
            <Download size={16} /> Download QR
          </a>
          <button type="button" className="demo-button demo-button-secondary" onClick={() => window.print()} disabled={!qrDataUrl}>
            <Printer size={16} /> Print QR
          </button>
        </div>
      </div>

      {settings === undefined ? (
        <section className="dashboard-qr-poster mx-auto max-w-md rounded-[2rem] border-4 border-[#1e3a6e] bg-white text-center" aria-busy="true">
          <span className="sr-only">Loading guest registration QR code</span>
          <Skeleton className="qr-placeholder mx-auto aspect-square w-64 max-w-full rounded-xl" />
        </section>
      ) : settings === null ? (
        <section className="demo-panel mx-auto max-w-md">
          <EmptyState>Wedding details are not set up yet. Add them in Settings before creating a QR poster.</EmptyState>
        </section>
      ) : (
        <section className="dashboard-qr-poster mx-auto max-w-md rounded-[2rem] border-4 border-[#1e3a6e] bg-white text-center text-[#16294d] shadow-xl" aria-label="Guest registration QR code">
          {qrDataUrl ? (
            <img src={qrDataUrl} alt="QR code for guest registration" draggable={false} className="qr-print-image print-sheet mx-auto w-64 max-w-full select-none" />
          ) : (
            <Skeleton className="mx-auto aspect-square w-64 max-w-full rounded-xl" />
          )}
        </section>
      )}
    </div>
  )
}
