import React, { useState } from 'react';
import { Copy, Download, Check, X } from 'lucide-react';
import { PageId, ToastType } from '../types';
import { DeveloperSubNav } from '../components/ui/SharedPrimitives';

const SWATCHES = [
  {
    name: 'Primary Indigo',
    token: '--color-primary',
    hex: '#3525cd',
    cls: 'bg-primary text-on-primary',
  },
  {
    name: 'Primary Container',
    token: '--color-primary-container',
    hex: '#4f46e5',
    cls: 'bg-primary-container text-on-primary',
  },
  {
    name: 'Primary Fixed',
    token: '--color-primary-fixed',
    hex: '#e2dfff',
    cls: 'bg-primary-fixed text-on-primary-fixed',
  },
  {
    name: 'Canvas Surface',
    token: '--color-surface',
    hex: '#faf8ff',
    cls: 'bg-surface text-on-surface border border-surface-container',
  },
  {
    name: 'Container Low',
    token: '--color-surface-container-low',
    hex: '#f2f3ff',
    cls: 'bg-surface-container-low text-on-surface',
  },
  {
    name: 'Inverse Surface',
    token: '--color-inverse-surface',
    hex: '#283044',
    cls: 'bg-inverse-surface text-inverse-on-surface',
  },
  {
    name: 'Emerald Nominal',
    token: 'semantic.emerald',
    hex: '#10b981',
    cls: 'bg-emerald-500 text-white',
  },
  { name: 'Error / Alert', token: '--color-error', hex: '#ba1a1a', cls: 'bg-error text-on-error' },
];

export function DesignSystemPage({
  activePage,
  onNavigate,
  onShowToast,
}: {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onShowToast: (msg: string, type?: ToastType) => void;
}) {
  const [segment, setSegment] = useState('All Tenants (124)');
  const [mfaSwitch, setMfaSwitch] = useState(true);
  const [chips, setChips] = useState(['Tier: Enterprise', 'Region: us-east', 'SLA: 99.99%']);

  const copyTailwindConfig = () => {
    const snippet = `// Apex Enterprise Design Tokens v1.4.0\n// Primary: #3525cd · Container: #4f46e5 · Canvas: #faf8ff · Ink: #131b2e`;
    navigator.clipboard?.writeText(snippet).catch(() => {});
    onShowToast('Tailwind Config tokens copied to clipboard', 'success');
  };

  const downloadTokens = () => {
    const payload = {
      name: 'Apex Enterprise Design System',
      version: '1.4.0',
      tokens: {
        primary: '#3525cd',
        primaryContainer: '#4f46e5',
        surface: '#faf8ff',
        onSurface: '#131b2e',
        status: { success: '#10b981', warning: '#f59e0b', error: '#ba1a1a', info: '#0284c7' },
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'apex-design-tokens-v1.4.0.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onShowToast('Exported apex-design-tokens-v1.4.0.json', 'success');
  };

  return (
    <div className="space-y-space-xl">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-headline-lg text-on-surface font-semibold">
              Design System &amp; Component Specs
            </h1>
            <span className="px-2 py-0.5 rounded bg-primary-fixed text-on-primary-fixed font-mono-data text-[11px]">
              APEX-DS-2025 · v1.4.0
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-micro-badge">
              Production Ready
            </span>
          </div>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Live interactive token matrix, typographic hierarchy, form validation states, and
            enterprise data patterns.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={copyTailwindConfig}
            className="h-9 px-3.5 rounded-xl bg-surface-container-lowest border border-surface-container text-label-sm font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5 text-primary" /> Copy Tailwind Config
          </button>
          <button
            type="button"
            onClick={downloadTokens}
            className="h-9 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Download Tokens (JSON)
          </button>
        </div>
      </div>

      <DeveloperSubNav activePage={activePage} onNavigate={onNavigate} onShowToast={onShowToast} />

      {/* 01 Color Palette */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-headline-md font-semibold text-on-surface">
            <span className="font-mono-data text-primary mr-2">01</span> Color Palette (Click to
            Copy Hex)
          </h2>
          <span className="font-mono-data text-[11px] text-on-surface-variant">
            Lavender-Slate Elevation
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {SWATCHES.map((sw) => (
            <button
              key={sw.name}
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(sw.hex).catch(() => {});
                onShowToast(`Copied ${sw.hex} (${sw.name})`, 'success');
              }}
              className="text-left rounded-xl overflow-hidden bg-surface-container-lowest border border-surface-container shadow-xs hover:shadow-md transition-all cursor-pointer"
            >
              <div className={`h-16 p-3 flex items-end justify-between ${sw.cls}`}>
                <span className="font-mono-data text-xs font-bold">{sw.hex}</span>
                <Copy className="w-3.5 h-3.5 opacity-75" />
              </div>
              <div className="p-2.5">
                <div className="text-label-md font-semibold text-on-surface">{sw.name}</div>
                <div className="font-mono-data text-[10px] text-on-surface-variant">{sw.token}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 02 Typography Scale */}
      <section className="bg-surface-container-lowest rounded-2xl p-space-lg border border-surface-container shadow-xs space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-headline-md font-semibold text-on-surface">
            <span className="font-mono-data text-primary mr-2">02</span> Typography Scale
          </h2>
          <span className="font-mono-data text-[11px] text-on-surface-variant">
            Plus Jakarta Sans + JetBrains Mono (tabular-nums)
          </span>
        </div>
        <div className="divide-y divide-surface-container-low">
          {[
            {
              name: 'Display Hero',
              spec: '36px / 44px · SemiBold',
              sample: 'Enterprise Control Plane',
              cls: 'text-display-hero',
            },
            {
              name: 'Headline Large',
              spec: '24px / 32px · SemiBold',
              sample: 'Executive Multi-Tenant Overview',
              cls: 'text-headline-lg',
            },
            {
              name: 'Headline Medium',
              spec: '20px / 28px · SemiBold',
              sample: '$14,892,400 Monthly ARR',
              cls: 'text-headline-md tabular-nums',
            },
            {
              name: 'Mono Data',
              spec: '12px / 16px · JetBrains Mono',
              sample: 'sha256:4a8f90bd1928374e · 99.994% SLA',
              cls: 'text-mono-data text-primary',
            },
          ].map((row) => (
            <div
              key={row.name}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="w-48 shrink-0">
                <div className="text-label-md font-semibold text-on-surface">{row.name}</div>
                <div className="font-mono-data text-[11px] text-on-surface-variant">{row.spec}</div>
              </div>
              <div className={`text-on-surface ${row.cls}`}>{row.sample}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 03 Buttons & 04 Form Controls */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-space-md">
        <div className="bg-surface-container-lowest rounded-2xl p-space-lg border border-surface-container shadow-xs space-y-4">
          <h2 className="text-headline-md font-semibold text-on-surface">
            <span className="font-mono-data text-primary mr-2">03</span> Button Primitives
          </h2>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onShowToast('Primary CTA clicked', 'info')}
              className="h-9 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-md font-semibold shadow-xs cursor-pointer"
            >
              Primary Action
            </button>
            <button
              type="button"
              onClick={() => onShowToast('Secondary button clicked', 'info')}
              className="h-9 px-4 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface text-label-md font-medium cursor-pointer"
            >
              Secondary
            </button>
            <button
              type="button"
              onClick={() => onShowToast('Outline button clicked', 'info')}
              className="h-9 px-4 rounded-xl bg-white border border-surface-container hover:bg-surface-container-low text-on-surface text-label-md font-medium cursor-pointer"
            >
              Outline
            </button>
            <button
              type="button"
              onClick={() => onShowToast('Destructive action triggered', 'warning')}
              className="h-9 px-4 rounded-xl bg-error-container text-on-error-container hover:bg-error hover:text-on-error text-label-md font-semibold cursor-pointer"
            >
              Revoke Key
            </button>
          </div>
          <div className="pt-2 border-t border-surface-container space-y-2">
            <div className="text-label-sm font-semibold text-on-surface">Segmented Switcher</div>
            <div className="inline-flex p-1 rounded-xl bg-surface-container-low border border-surface-container">
              {['All Tenants (124)', 'Active', 'Pending', 'Archived'].map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setSegment(item)}
                  className={`px-3 py-1 rounded-lg text-label-sm cursor-pointer ${
                    segment === item
                      ? 'bg-white text-primary font-semibold shadow-2xs'
                      : 'text-on-surface-variant'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-space-lg border border-surface-container shadow-xs space-y-4">
          <h2 className="text-headline-md font-semibold text-on-surface">
            <span className="font-mono-data text-primary mr-2">04</span> Controls, Badges &amp;
            Chips
          </h2>
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <button
                type="button"
                onClick={() => setMfaSwitch((v) => !v)}
                className={`w-9 h-5 rounded-full p-0.5 flex items-center transition-colors cursor-pointer ${
                  mfaSwitch ? 'bg-primary' : 'bg-outline-variant'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                    mfaSwitch ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
              <span className="text-body-sm font-medium">
                Enforce FIDO2 MFA ({mfaSwitch ? 'ON' : 'OFF'})
              </span>
            </label>

            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-micro-badge">
              <Check className="w-3 h-3" /> Paid / Reconciled
            </span>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {chips.map((c) => (
              <span
                key={c}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface-container text-on-surface text-label-sm border border-outline-variant/40"
              >
                <span>{c}</span>
                <button
                  type="button"
                  onClick={() => setChips((prev) => prev.filter((x) => x !== c))}
                  className="hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
            {chips.length < 3 && (
              <button
                type="button"
                onClick={() => setChips(['Tier: Enterprise', 'Region: us-east', 'SLA: 99.99%'])}
                className="text-label-sm text-primary hover:underline cursor-pointer"
              >
                Reset chips
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
