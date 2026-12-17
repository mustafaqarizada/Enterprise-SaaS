import React, { useState } from 'react';
import {
  Webhook,
  Play,
  Pause,
  Send,
  KeyRound,
  History,
  Plus,
  X,
  CheckCircle2,
  Copy,
  RefreshCw,
} from 'lucide-react';
import { PageId, ToastType } from '../types';
import { DeveloperSubNav, ModalShell } from '../components/ui/SharedPrimitives';

interface WebhookEvent {
  id: string;
  topic: string;
  endpoint: string;
  status: string;
  latency: string;
  time: string;
  hmac: string;
  payload: string;
  response: string;
}

const INITIAL_EVENTS: WebhookEvent[] = [
  {
    id: 'evt_wh_90184b2a',
    topic: 'invoice.payment_succeeded',
    endpoint: 'https://api.stripe-sync.acme.com/v1/webhook',
    status: '200 OK',
    latency: '124ms',
    time: '14:32:08.412',
    hmac: 'whsec_9941a...',
    payload: `{
  "event_id": "evt_wh_90184b2a",
  "tenant_id": "acme_global_prod",
  "topic": "invoice.payment_succeeded",
  "created_at": 1700490890,
  "data": {
    "invoice_id": "inv_2024_11894",
    "amount_paid_cents": 19400000,
    "currency": "USD",
    "payment_method": "ach_credit_transfer",
    "reconciled": true
  }
}`,
    response: `{
  "status": "received",
  "job_id": "job_sync_4412",
  "ack_timestamp": 1700490728410
}`,
  },
  {
    id: 'evt_wh_90184b2b',
    topic: 'crm.account_updated',
    endpoint: 'https://sf-bridge.acme.com/hooks/ingest',
    status: '200 OK',
    latency: '89ms',
    time: '14:32:06.110',
    hmac: 'whsec_77e02...',
    payload: `{
  "event_id": "evt_wh_90184b2b",
  "topic": "crm.account_updated",
  "account_id": "acc_omniretail_01",
  "arr_delta_usd": 48000
}`,
    response: `{"ack": true, "synced_salesforce": true}`,
  },
  {
    id: 'evt_wh_90184b2c',
    topic: 'iam.scim_user_provisioned',
    endpoint: 'https://okta-webhook.acme.com/scim/events',
    status: '200 OK',
    latency: '112ms',
    time: '14:31:58.940',
    hmac: 'whsec_77e02...',
    payload: `{
  "event_id": "evt_wh_90184b2c",
  "topic": "iam.scim_user_provisioned",
  "emp_id": "EMP-5120",
  "mfa_policy": "fido2_required"
}`,
    response: `{"status": "ok", "provisioned": true}`,
  },
  {
    id: 'evt_wh_90184add',
    topic: 'billing.subscription_cancelled',
    endpoint: 'https://netsuite-connector.acme.com/v2/erp',
    status: '200 OK (Replayed)',
    latency: '68ms',
    time: '14:31:40.002',
    hmac: 'whsec_77e02...',
    payload: `{
  "event_id": "evt_wh_90184add",
  "topic": "billing.subscription_cancelled",
  "replay_batch": "rply_ns_8820491x",
  "ack_id": "NS-ACK-90214"
}`,
    response: `{"success": true, "ack_id": "NS-ACK-90214", "processed_at": "2024-11-20T14:48:22Z"}`,
  },
];

const REPLAY_ROWS = [
  {
    id: 'evt_wh_90184add',
    topic: 'billing.subscription_cancelled',
    ack: 'NS-ACK-90214',
    ms: '68ms',
  },
  { id: 'evt_wh_90184adc', topic: 'billing.invoice_settled', ack: 'NS-ACK-90215', ms: '64ms' },
  { id: 'evt_wh_90184adb', topic: 'crm.account_provisioned', ack: 'NS-ACK-90216', ms: '72ms' },
  { id: 'evt_wh_90184ada', topic: 'billing.contract_amended', ack: 'NS-ACK-90217', ms: '75ms' },
  { id: 'evt_wh_90184ad9', topic: 'erp.journal_entry_sync', ack: 'NS-ACK-90218', ms: '81ms' },
  { id: 'evt_wh_90184ad8', topic: 'billing.payment_refunded', ack: 'NS-ACK-90219', ms: '69ms' },
];

export function WebhooksPage({
  activePage,
  onNavigate,
  onShowToast,
}: {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onShowToast: (msg: string, type?: ToastType) => void;
}) {
  const [events, setEvents] = useState<WebhookEvent[]>(INITIAL_EVENTS);
  const [selectedId, setSelectedId] = useState('evt_wh_90184b2a');
  const [liveTail, setLiveTail] = useState(true);
  const [dlqBanner, setDlqBanner] = useState(true);
  const [inspectorTab, setInspectorTab] = useState<'payload' | 'response' | 'timeline'>('payload');
  const [replayModalOpen, setReplayModalOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [newEndpoint, setNewEndpoint] = useState('');

  const selected = events.find((e) => e.id === selectedId) ?? events[0];

  const handleSendPing = () => {
    const id = `evt_wh_${Math.random().toString(16).slice(2, 10)}`;
    const pingEvt: WebhookEvent = {
      id,
      topic: 'system.webhook_ping_test',
      endpoint: selected.endpoint,
      status: '200 OK',
      latency: '46ms',
      time: new Date().toISOString().slice(11, 23),
      hmac: 'whsec_77e02...',
      payload: `{\n  "event_id": "${id}",\n  "topic": "system.webhook_ping_test",\n  "ping": true\n}`,
      response: `{"pong": true, "hmac_verified": true}`,
    };
    setEvents((prev) => [pingEvt, ...prev]);
    setSelectedId(id);
    onShowToast(`Dispatched signed test ping ${id} (200 OK · 46ms)`, 'success');
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEndpoint.trim()) return;
    onShowToast(`Registered mTLS webhook endpoint ${newEndpoint.trim()}`, 'success');
    setNewEndpoint('');
    setRegisterOpen(false);
  };

  return (
    <div className="space-y-space-lg">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
        <div>
          <h1 className="text-headline-lg text-on-surface font-semibold">
            Webhooks &amp; Event Streams Gateway
          </h1>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Signed HMAC-SHA256 outbound delivery broker, circuit breakers, and Dead Letter Queue
            replay engine.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLiveTail((v) => !v)}
            className={`h-9 px-3 rounded-xl border text-label-sm font-medium flex items-center gap-2 cursor-pointer ${
              liveTail
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-surface-container-high border-surface-container text-on-surface-variant'
            }`}
          >
            {liveTail ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <Pause className="w-3.5 h-3.5" /> Live Tail (42/s SSE)
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" /> Stream Paused
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleSendPing}
            className="h-9 px-3 rounded-xl bg-surface-container-lowest border border-surface-container text-label-sm font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5 text-primary" /> Send Test Ping
          </button>
          <button
            type="button"
            onClick={() =>
              onShowToast('Rotated primary HMAC signing secret (48h fallback grace active)', 'info')
            }
            className="h-9 px-3 rounded-xl bg-surface-container-lowest border border-surface-container text-label-sm font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" /> Rotate Secrets
          </button>
          <button
            type="button"
            onClick={() => setReplayModalOpen(true)}
            className="h-9 px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-label-sm font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <History className="w-3.5 h-3.5" /> DLQ Replayed (14)
          </button>
          <button
            type="button"
            onClick={() => setRegisterOpen(true)}
            className="h-9 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Register Endpoint
          </button>
        </div>
      </div>

      <DeveloperSubNav activePage={activePage} onNavigate={onNavigate} onShowToast={onShowToast} />

      {/* Dismissible DLQ Banner */}
      {dlqBanner && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            <div className="text-body-sm">
              <strong className="font-semibold">Dead Letter Queue Cleared:</strong> 14 failed
              NetSuite ERP webhooks were re-signed with{' '}
              <code className="font-mono-data">whsec_77e02...</code> and replayed with 100% 200 OK.
              <button
                type="button"
                onClick={() => setReplayModalOpen(true)}
                className="ml-2 text-primary font-semibold hover:underline cursor-pointer"
              >
                Inspect Batch Audit Ledger →
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDlqBanner(false)}
            className="p-1 rounded text-emerald-800 hover:bg-emerald-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 4 KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md">
        {[
          {
            label: 'Dispatched Events (30d)',
            val: '3,428,910',
            sub: '62 / 62 Circuit Breakers Closed',
          },
          { label: 'Delivery Success Rate', val: '99.94%', sub: 'Avg TLS 1.3 mTLS handshake 18ms' },
          { label: 'Failed / Retrying', val: '0 Active', sub: '14 NetSuite events replayed OK' },
          {
            label: 'HMAC Verification',
            val: '100% Enforced',
            sub: 'SHA-256 dual-key rolling rotation',
          },
        ].map((k) => (
          <div
            key={k.label}
            className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70"
          >
            <span className="text-label-sm text-on-surface-variant font-medium">{k.label}</span>
            <div className="text-headline-md font-bold text-on-surface mt-1 tabular-nums">
              {k.val}
            </div>
            <div className="text-body-sm text-on-surface-variant mt-0.5">{k.sub}</div>
          </div>
        ))}
      </section>

      {/* 7/5 Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md items-start">
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 overflow-hidden">
          <div className="px-4 py-3 bg-surface-container-low/60 border-b border-surface-container flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Webhook className="w-4 h-4 text-primary" />
              <span className="text-headline-sm font-semibold text-on-surface">
                Live Event Stream
              </span>
            </div>
            <span className="font-mono-data text-[11px] text-on-surface-variant">
              {events.length} buffered deliveries
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-surface-container-low/40 text-label-sm text-on-surface-variant border-b border-surface-container">
                  <th className="py-2.5 px-4">Event ID &amp; Topic</th>
                  <th className="py-2.5 px-3">Target Endpoint</th>
                  <th className="py-2.5 px-3">Latency</th>
                  <th className="py-2.5 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {events.map((evt) => {
                  const isSel = evt.id === selected.id;
                  return (
                    <tr
                      key={evt.id}
                      onClick={() => setSelectedId(evt.id)}
                      className={`cursor-pointer transition-colors ${
                        isSel ? 'bg-primary-fixed/35' : 'hover:bg-surface-container-low/60'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-mono-data font-semibold text-primary">{evt.id}</div>
                        <div className="text-label-sm text-on-surface font-medium">{evt.topic}</div>
                      </td>
                      <td className="py-3 px-3 font-mono-data text-[11px] text-on-surface-variant truncate max-w-[180px]">
                        {evt.endpoint}
                      </td>
                      <td className="py-3 px-3 font-mono-data text-[11px]">{evt.latency}</td>
                      <td className="py-3 px-4 text-right">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-micro-badge font-semibold">
                          {evt.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right 5 Cols: Event Inspector */}
        <div className="lg:col-span-5 bg-surface-container-lowest rounded-xl p-5 shadow-xs border border-surface-container/70 space-y-4 sticky top-20">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-mono-data font-bold text-primary">{selected.id}</span>
              <h2 className="text-headline-sm font-semibold text-on-surface">{selected.topic}</h2>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-mono-data text-[11px] font-semibold">
              {selected.status}
            </span>
          </div>

          {/* Tabs */}
          <div className="flex items-center gap-4 border-b border-surface-container">
            {[
              { id: 'payload', label: 'Request Payload & Headers' },
              { id: 'response', label: 'Response & Timings' },
              { id: 'timeline', label: 'Delivery Timeline' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setInspectorTab(t.id as typeof inspectorTab)}
                className={`pb-2 text-label-sm border-b-2 transition-colors cursor-pointer ${
                  inspectorTab === t.id
                    ? 'border-primary text-primary font-semibold'
                    : 'border-transparent text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {inspectorTab === 'payload' && (
            <div className="space-y-3">
              <div className="p-2.5 rounded-lg bg-surface-container-low font-mono-data text-[11px] break-all">
                <span className="text-emerald-700 font-bold mr-1.5">POST</span>
                {selected.endpoint}
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-body-sm">
                <div className="font-semibold">HMAC-SHA256 Signature Validated</div>
                <div className="text-[11px] text-emerald-700">
                  Signed with active primary key {selected.hmac} · TLS 1.3 mTLS
                </div>
              </div>
              <pre className="p-3 rounded-lg bg-inverse-surface text-emerald-300 font-mono-data text-[11px] overflow-x-auto leading-relaxed">
                {selected.payload}
              </pre>
            </div>
          )}

          {inspectorTab === 'response' && (
            <div className="space-y-3">
              <div className="p-2.5 rounded-lg bg-surface-container-low flex justify-between font-mono-data text-[11px]">
                <span className="text-emerald-700 font-semibold">HTTP {selected.status}</span>
                <span>Latency: {selected.latency}</span>
              </div>
              <pre className="p-3 rounded-lg bg-inverse-surface text-emerald-300 font-mono-data text-[11px] overflow-x-auto leading-relaxed">
                {selected.response}
              </pre>
            </div>
          )}

          {inspectorTab === 'timeline' && (
            <div className="space-y-2.5 pl-4 border-l-2 border-surface-container text-body-sm">
              <div>
                <div className="font-mono-data text-[11px] text-on-surface-variant">
                  {selected.time} UTC
                </div>
                <div className="font-semibold text-on-surface">
                  Event Triggered &amp; HMAC Signed
                </div>
                <div className="text-on-surface-variant">Key: {selected.hmac} in 3.4ms</div>
              </div>
              <div>
                <div className="font-mono-data text-[11px] text-on-surface-variant">+88ms</div>
                <div className="font-semibold text-on-surface">HTTP 200 OK Received</div>
                <div className="text-on-surface-variant">
                  Delivered via Egress Proxy #2 without retry.
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-2 border-t border-surface-container">
            <button
              type="button"
              onClick={() => onShowToast(`Replayed webhook ${selected.id} (200 OK)`, 'success')}
              className="flex-1 py-2 px-3 rounded-lg bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Replay Event
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard
                  ?.writeText(
                    `curl -X POST ${selected.endpoint} -H "Content-Type: application/json" -d '${selected.payload}'`,
                  )
                  .catch(() => {});
                onShowToast('Copied signed cURL command to clipboard', 'info');
              }}
              className="py-2 px-3 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface text-label-sm font-medium flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> Copy cURL
            </button>
          </div>
        </div>
      </div>

      {/* Batch Replay Audit Modal */}
      <ModalShell
        open={replayModalOpen}
        onClose={() => setReplayModalOpen(false)}
        title="Batch Replay Audit Ledger: NetSuite ERP"
        subtitle="Batch ID: rply_ns_8820491x · 14 / 14 Replayed (100% 200 OK)"
        maxWidth="max-w-4xl"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-2.5 rounded-lg bg-surface-container-low">
              <span className="text-[10px] uppercase text-on-surface-variant block">
                Total Replayed
              </span>
              <span className="text-headline-sm font-bold">14 Events</span>
            </div>
            <div className="p-2.5 rounded-lg bg-surface-container-low">
              <span className="text-[10px] uppercase text-on-surface-variant block">
                HMAC Key Applied
              </span>
              <span className="font-mono-data font-semibold text-emerald-800">
                whsec_77e02b89...
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-surface-container-low">
              <span className="text-[10px] uppercase text-on-surface-variant block">
                Avg Latency
              </span>
              <span className="text-headline-sm font-bold">71ms</span>
            </div>
            <div className="p-2.5 rounded-lg bg-surface-container-low">
              <span className="text-[10px] uppercase text-on-surface-variant block">
                Circuit Breaker
              </span>
              <span className="text-label-md font-bold text-emerald-700">CLOSED (Healthy)</span>
            </div>
          </div>

          <div className="overflow-x-auto border border-surface-container rounded-xl">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-surface-container-low text-label-sm text-on-surface-variant border-b border-surface-container">
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Event ID &amp; Topic</th>
                  <th className="py-2 px-3">Orig. Failure</th>
                  <th className="py-2 px-3">Replay Ack ID</th>
                  <th className="py-2 px-3 text-right">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low text-body-sm">
                {REPLAY_ROWS.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 px-3">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[11px] font-semibold">
                        200 OK
                      </span>
                    </td>
                    <td className="py-2 px-3">
                      <div className="font-mono-data font-semibold text-emerald-800">{r.id}</div>
                      <div className="text-[11px] text-on-surface">{r.topic}</div>
                    </td>
                    <td className="py-2 px-3 font-mono-data text-[11px] text-on-surface-variant">
                      401 Unauthorized (Stale HMAC)
                    </td>
                    <td className="py-2 px-3 font-mono-data font-semibold text-emerald-700">
                      {r.ack}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-data font-semibold">{r.ms}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </ModalShell>

      <ModalShell
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        title="Register Webhook Endpoint"
        subtitle="Adds an HMAC-SHA256 signed destination with automated circuit breaker protection."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label className="text-label-sm font-semibold text-on-surface block mb-1">
              HTTPS Endpoint URL
            </label>
            <input
              required
              type="url"
              value={newEndpoint}
              onChange={(e) => setNewEndpoint(e.target.value)}
              placeholder="https://events.enterprise.io/v1/nexus-hook"
              className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container font-mono-data text-body-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRegisterOpen(false)}
              className="px-4 py-2 rounded-lg bg-surface-container text-on-surface text-label-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-sm font-semibold cursor-pointer"
            >
              Register &amp; Sign Secret
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
