import { localizeTaxText } from '../../../utils/localization/storeProfile';
import React from 'react';
import { Printer, Receipt, FileText, CheckCircle2 } from 'lucide-react';
import clsx from 'clsx';
import type { SettingsForm } from '../settingsFormTypes';
import { DOT_MATRIX_PRESETS } from '../../../utils/print/dotMatrix/dotMatrixConfig';

export interface PrintingSettingsTabProps {
  printFormat: SettingsForm['printFormat'];
  setPrintFormat: SettingsForm['setPrintFormat'];
  dotMatrixConfig: SettingsForm['dotMatrixConfig'];
  setDotMatrixConfig: SettingsForm['setDotMatrixConfig'];
  a5Orientation: SettingsForm['a5Orientation'];
  setA5Orientation: SettingsForm['setA5Orientation'];
  timeFormat: SettingsForm['timeFormat'];
  setTimeFormat: SettingsForm['setTimeFormat'];
  a4Style: SettingsForm['a4Style'];
  setA4Style: SettingsForm['setA4Style'];
  thermalStyle: SettingsForm['thermalStyle'];
  setThermalStyle: SettingsForm['setThermalStyle'];
  setPreviewStyle: SettingsForm['setPreviewStyle'];
  setPreviewFormat: SettingsForm['setPreviewFormat'];
  printWidth: number;
  setActiveSection: (v: string) => void;
}

export const PrintingSettingsTab: React.FC<PrintingSettingsTabProps> = ({
  printFormat,
  setPrintFormat,
  dotMatrixConfig,
  setDotMatrixConfig,
  a5Orientation,
  setA5Orientation,
  timeFormat,
  setTimeFormat,
  a4Style,
  setA4Style,
  thermalStyle,
  setThermalStyle,
  setPreviewStyle,
  setPreviewFormat,
  printWidth,
  setActiveSection,
}) => {
  return (
          <div className="space-y-6 animate-in fade-in duration-300">
            {/* Card 1: Normal Print Paper Format (Bill of Supply & Estimate) */}
            <div className="bg-card border border-border rounded-[28px] p-6 md:p-8 shadow-sm hover:shadow-md hover:border-primary/20 transition-all duration-300">
              <div className="flex items-center gap-3 mb-6 pb-4 border-b border-border">
                <div className="p-2.5 rounded-2xl bg-primary/10 text-primary shadow-[0_4px_12px_rgba(79,70,229,0.1)] shrink-0">
                  <Printer className="w-4.5 h-4.5" />
                </div>
                <div>
                  <span className="text-xs font-black text-primary uppercase tracking-widest block">Normal Print Paper Format</span>
                  <p className="text-[11px] text-muted-foreground/75 mt-0.5">Format used for non-{localizeTaxText("GST")} bills ({localizeTaxText("Bill of Supply")} &amp; Estimate)</p>
                </div>
              </div>

              <div className="space-y-6">

                {/* Normal Print Format Toggle: Thermal vs A5 (Half A4) vs A4 vs Dot Matrix */}
                <div>
                  <label className="text-[10px] font-bold text-muted-foreground/80 uppercase tracking-wider mb-3 block">Select Format for Bills / Invoices</label>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <button
                      type="button"
                      onClick={() => setPrintFormat('thermal')}
                      className={clsx(
                        "relative flex items-center gap-3.5 p-4 rounded-2xl border-2 transition-all duration-300 cursor-pointer text-left h-full",
                        printFormat === 'thermal'
                          ? "border-primary bg-primary/5 shadow-md ring-1 ring-primary/10"
                          : "border-border/80 hover:border-primary/35 hover:bg-muted/20"
                      )}
                    >
                      <div className={clsx("p-2.5 rounded-xl shrink-0", printFormat === 'thermal' ? "bg-blue-500/20 text-blue-600 dark:text-blue-400" : "bg-muted text-muted-foreground")}>
                        <Receipt className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-foreground truncate">Thermal Receipt</p>
                        <p className="text-xs text-muted-foreground/75 mt-0.5 truncate">58mm / 80mm roll paper</p>
                      </div>
                      {printFormat === 'thermal' && (
                        <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center shrink-0 shadow-sm shadow-primary/20">
                          <CheckCircle2 className="w-3.5 h-3.5 text-primary-foreground" />
                        </div>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setPrintFormat('half-a4')}
                      className={clsx(
                        "relative flex items-center gap-3.5 p-4 rounded-2xl border-2 transition-all duration-300 cursor-pointer text-left h-full",
                        printFormat === 'half-a4'
                          ? "border-primary bg-primary/5 shadow-md ring-1 ring-primary/10"
                          : "border-border/80 hover:border-primary/35 hover:bg-muted/20"
                      )}
                    >
                      <div className={clsx("p-2.5 rounded-xl shrink-0", printFormat === 'half-a4' ? "bg-amber-500/20 text-amber-600 dark:text-amber-400" : "bg-muted text-muted-foreground")}>
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-foreground truncate">A5 Paper (Half-A4)</p>
                        <p className="text-xs text-muted-foreground/75 mt-0.5 truncate">Estimate &amp; BOS cut-sheet</p>
                      </div>
                      {printFormat === 'half-a4' && (
                        <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center shrink-0 shadow-sm shadow-primary/20">
                          <CheckCircle2 className="w-3.5 h-3.5 text-primary-foreground" />
                        </div>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setPrintFormat('a4')}
                      className={clsx(
                        "relative flex items-center gap-3.5 p-4 rounded-2xl border-2 transition-all duration-300 cursor-pointer text-left h-full",
                        printFormat === 'a4'
                          ? "border-primary bg-primary/5 shadow-md ring-1 ring-primary/10"
                          : "border-border/80 hover:border-primary/35 hover:bg-muted/20"
                      )}
                    >
                      <div className={clsx("p-2.5 rounded-xl shrink-0", printFormat === 'a4' ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400" : "bg-muted text-muted-foreground")}>
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-foreground truncate">A4 Paper</p>
                        <p className="text-xs text-muted-foreground/75 mt-0.5 truncate">Full-page A4 document</p>
                      </div>
                      {printFormat === 'a4' && (
                        <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center shrink-0 shadow-sm shadow-primary/20">
                          <CheckCircle2 className="w-3.5 h-3.5 text-primary-foreground" />
                        </div>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setPrintFormat('dot-matrix')}
                      className={clsx(
                        "relative flex items-center gap-3.5 p-4 rounded-2xl border-2 transition-all duration-300 cursor-pointer text-left h-full",
                        printFormat === 'dot-matrix'
                          ? "border-primary bg-primary/5 shadow-md ring-1 ring-primary/10"
                          : "border-border/80 hover:border-primary/35 hover:bg-muted/20"
                      )}
                    >
                      <div className={clsx("p-2.5 rounded-xl shrink-0", printFormat === 'dot-matrix' ? "bg-violet-500/20 text-violet-600 dark:text-violet-400" : "bg-muted text-muted-foreground")}>
                        <Printer className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-foreground truncate">Dot Matrix (ESC/P)</p>
                        <p className="text-xs text-muted-foreground/75 mt-0.5 truncate">80/132-col raw fast draft</p>
                      </div>
                      {printFormat === 'dot-matrix' && (
                        <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center shrink-0 shadow-sm shadow-primary/20">
                          <CheckCircle2 className="w-3.5 h-3.5 text-primary-foreground" />
                        </div>
                      )}
                    </button>
                  </div>
                </div>

                {printFormat === 'dot-matrix' && (
                  <div className="p-5 rounded-2xl border border-primary/25 bg-primary/[0.03] space-y-4 animate-in fade-in duration-200">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-extrabold text-foreground uppercase tracking-wider block">Dot Matrix (ESC/P Raw) Configuration</span>
                        <p className="text-[11px] text-muted-foreground/75 mt-0.5">Sends raw ESC/P text directly to the printer spooler for fast draft printing on continuous forms or 76mm rolls.</p>
                      </div>
                      <button type="button" onClick={() => setActiveSection('hardware')} className="text-primary hover:underline text-[11px] font-bold cursor-pointer shrink-0">
                        Select Printer &rarr;
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {DOT_MATRIX_PRESETS.map((preset) => {
                        const active = dotMatrixConfig.paperPreset === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => setDotMatrixConfig({
                              ...dotMatrixConfig,
                              paperPreset: preset.id,
                              linesPerPage: preset.defaultLinesPerPage,
                              formFeed: preset.defaultFormFeed,
                              condensed: preset.supportsCondensed ? dotMatrixConfig.condensed : false,
                            })}
                            className={clsx(
                              "flex items-start justify-between gap-3 p-3.5 rounded-xl border text-left transition-all cursor-pointer",
                              active ? "border-primary bg-primary/10 shadow-sm" : "border-border/70 hover:border-primary/40 bg-background/60"
                            )}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-foreground">{preset.label}</p>
                              <p className="text-[11px] text-muted-foreground/75 mt-0.5">{preset.description}</p>
                            </div>
                            {active && <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-border/40">
                      <div className="p-3 rounded-xl border border-border/60 bg-background/60">
                        <label htmlFor="dot-matrix-mode-position" className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">Payment Mode Position</label>
                        <select
                          id="dot-matrix-mode-position"
                          name="modePosition"
                          value={dotMatrixConfig.modePosition || 'bottom'}
                          onChange={(e) => setDotMatrixConfig({ ...dotMatrixConfig, modePosition: e.target.value === 'top' ? 'top' : 'bottom' })}
                          className="w-full bg-background border border-border rounded-lg px-2.5 py-1 text-xs font-bold text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:border-primary"
                        >
                          <option value="bottom">Bottom (below Grand Total)</option>
                          <option value="top">Top (below heading)</option>
                        </select>
                      </div>

                      <label className="flex items-center justify-between gap-2 p-3 rounded-xl border border-border/60 bg-background/60 cursor-pointer">
                        <div>
                          <span className="text-xs font-bold text-foreground block">Fast Draft Mode</span>
                          <span className="text-[10px] text-muted-foreground">High-speed ESC x 0</span>
                        </div>
                        <input
                          type="checkbox"
                          checked={dotMatrixConfig.draftMode}
                          onChange={(e) => setDotMatrixConfig({ ...dotMatrixConfig, draftMode: e.target.checked })}
                          className="accent-primary w-4 h-4 cursor-pointer"
                        />
                      </label>

                      {(dotMatrixConfig.paperPreset === '80col-half' || dotMatrixConfig.paperPreset === '80col-full') && (
                        <label className="flex items-center justify-between gap-2 p-3 rounded-xl border border-border/60 bg-background/60 cursor-pointer">
                          <div>
                            <span className="text-xs font-bold text-foreground block">Condensed (120 Col)</span>
                            <span className="text-[10px] text-muted-foreground">Fits HSN &amp; GST cols</span>
                          </div>
                          <input
                            type="checkbox"
                            checked={dotMatrixConfig.condensed}
                            onChange={(e) => setDotMatrixConfig({ ...dotMatrixConfig, condensed: e.target.checked })}
                            className="accent-primary w-4 h-4 cursor-pointer"
                          />
                        </label>
                      )}

                      {dotMatrixConfig.paperPreset !== '76mm-roll' ? (
                        <>
                          <label className="flex items-center justify-between gap-2 p-3 rounded-xl border border-border/60 bg-background/60 cursor-pointer">
                            <div>
                              <span className="text-xs font-bold text-foreground block">Form Feed (FF)</span>
                              <span className="text-[10px] text-muted-foreground">Advance to next sheet</span>
                            </div>
                            <input
                              type="checkbox"
                              checked={dotMatrixConfig.formFeed}
                              onChange={(e) => setDotMatrixConfig({ ...dotMatrixConfig, formFeed: e.target.checked })}
                              className="accent-primary w-4 h-4 cursor-pointer"
                            />
                          </label>
                          <div className="p-3 rounded-xl border border-border/60 bg-background/60">
                            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">Lines Per Page</label>
                            <input
                              type="number"
                              min={12}
                              max={127}
                              value={dotMatrixConfig.linesPerPage}
                              onChange={(e) => {
                                const v = Number(e.target.value);
                                setDotMatrixConfig({ ...dotMatrixConfig, linesPerPage: Number.isFinite(v) ? Math.max(12, Math.min(127, v)) : 36 });
                              }}
                              className="w-full bg-background border border-border rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-foreground"
                            />
                          </div>
                        </>
                      ) : (
                        <div className="p-3 rounded-xl border border-border/60 bg-background/60">
                          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">Tear-Off Feed Lines</label>
                          <input
                            type="number"
                            min={0}
                            max={20}
                            value={dotMatrixConfig.feedLinesAfter}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              setDotMatrixConfig({ ...dotMatrixConfig, feedLinesAfter: Number.isFinite(v) ? Math.max(0, Math.min(20, v)) : 5 });
                            }}
                            className="w-full bg-background border border-border rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-foreground"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Time Format Toggle */}
                <div className="pt-4 border-t border-border/40">
                  <label className="text-[10px] font-bold text-muted-foreground/80 uppercase tracking-wider mb-3 block">Time Format</label>
                  <div className="grid grid-cols-2 gap-4">
                    <button
                      type="button"
                      onClick={() => setTimeFormat('12h')}
                      className={clsx(
                        "relative flex items-center gap-3.5 p-4 rounded-2xl border-2 transition-all duration-300 cursor-pointer text-left",
                        timeFormat === '12h'
                          ? "border-primary bg-primary/5 shadow-md ring-1 ring-primary/10"
                          : "border-border/80 hover:border-primary/35 hover:bg-muted/20"
                      )}
                    >
                      <div className={clsx("p-2.5 rounded-xl", timeFormat === '12h' ? "bg-blue-500/20 text-blue-600 dark:text-blue-400" : "bg-muted text-muted-foreground")}>
                        <Printer className="w-5 h-5 shrink-0" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-bold text-foreground">12-hour Format</p>
                        <p className="text-xs text-muted-foreground/75 mt-0.5">e.g., 09:12 PM</p>
                      </div>
                      {timeFormat === '12h' && (
                        <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center shrink-0 shadow-sm shadow-primary/20">
                          <CheckCircle2 className="w-3.5 h-3.5 text-primary-foreground" />
                        </div>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimeFormat('24h')}
                      className={clsx(
                        "relative flex items-center gap-3.5 p-4 rounded-2xl border-2 transition-all duration-300 cursor-pointer text-left",
                        timeFormat === '24h'
                          ? "border-primary bg-primary/5 shadow-md ring-1 ring-primary/10"
                          : "border-border/80 hover:border-primary/35 hover:bg-muted/20"
                      )}
                    >
                      <div className={clsx("p-2.5 rounded-xl", timeFormat === '24h' ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400" : "bg-muted text-muted-foreground")}>
                        <Printer className="w-5 h-5 shrink-0" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-bold text-foreground">24-hour Format</p>
                        <p className="text-xs text-muted-foreground/75 mt-0.5">e.g., 21:12</p>
                      </div>
                      {timeFormat === '24h' && (
                        <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center shrink-0 shadow-sm shadow-primary/20">
                          <CheckCircle2 className="w-3.5 h-3.5 text-primary-foreground" />
                        </div>
                      )}
                    </button>
                  </div>
                </div>

                {/* 1. A4 & A5 Invoice Style Selector */}
                <div className="space-y-4 pt-6 border-t border-border/40 animate-in fade-in duration-300">
                  <div>
                    <span className="text-xs font-extrabold text-foreground uppercase tracking-wider block">A4 &amp; A5 Invoice Style</span>
                    <p className="text-[11px] text-muted-foreground/75 mt-0.5">Applied automatically when printing A4, A5, {localizeTaxText("GST")}, or B2B tax invoices</p>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    {[
                      { id: 'standard', name: 'Standard', color: 'from-blue-500/10 to-blue-500/5' },
                      { id: 'boxed', name: 'GST Boxed', color: 'from-emerald-500/10 to-emerald-500/5' },
                      { id: 'modern', name: 'Modern', color: 'from-amber-500/10 to-amber-500/5' },
                      { id: 'classic', name: 'Classic', color: 'from-rose-500/10 to-rose-500/5' }
                    ].map((style) => {
                      const isActive = a4Style === style.id;
                      return (
                        <div key={style.id} className={clsx("relative rounded-2xl border-2 transition-all duration-300 overflow-hidden hover:shadow-md hover:border-primary/45", isActive ? "border-primary shadow-md ring-2 ring-primary/5 bg-card" : "border-border/80")}>
                          {isActive && <div className="absolute top-2.5 right-2.5 z-10 w-5 h-5 rounded-full bg-primary flex items-center justify-center shadow-sm shadow-primary/20"><CheckCircle2 className="w-3.5 h-3.5 text-primary-foreground" /></div>}
                          <button type="button" onClick={() => { setA4Style(style.id as Parameters<typeof setA4Style>[0]); }} className="w-full cursor-pointer text-left">
                            <div className={clsx("p-3 border-b border-border bg-gradient-to-r", style.color)}>
                              <span className="text-xs font-extrabold text-foreground">{style.name}</span>
                            </div>
                          </button>
                          <div className="bg-muted/20 dark:bg-muted/5 flex justify-center py-4">
                            <div className="relative group flex justify-center">
                              <button type="button" onClick={() => { setPreviewStyle(style.id); setPreviewFormat('a4'); }} className="bg-card shadow-inner font-mono overflow-hidden border border-border w-36 rounded-md cursor-pointer hover:border-primary/50 transition-colors">
                                <div className="text-[8px] text-center p-2.5 text-muted-foreground/60 font-semibold select-none">{style.name} Preview</div>
                              </button>
                              <button type="button" onClick={(e) => { e.stopPropagation(); setPreviewStyle(style.id); setPreviewFormat('a4'); }} className="absolute bottom-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity p-1.5 bg-primary text-primary-foreground rounded-lg shadow-lg hover:bg-primary/95 cursor-pointer" title="Full Preview"><FileText className="w-3.5 h-3.5 text-primary-foreground" /></button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Thermal Receipt Typography & Style */}
                <div className="space-y-4 pt-6 border-t border-border/40 animate-in fade-in duration-300">
                  <div className="flex items-center justify-between px-3.5 py-2.5 bg-muted/40 rounded-xl border border-border/60 text-xs">
                    <span className="text-muted-foreground text-[11px] font-medium flex items-center gap-1.5">
                      Thermal Roll Width: <strong className="text-foreground font-bold">{printWidth}mm</strong>
                    </span>
                    <button type="button" onClick={() => setActiveSection('hardware')} className="text-primary hover:underline text-[11px] font-bold cursor-pointer">
                      Configure in Printers &amp; Devices &rarr;
                    </button>
                  </div>

                  <div>
                    <span className="text-xs font-extrabold text-foreground uppercase tracking-wider block mb-1">Thermal Receipt Style</span>
                    <p className="text-[11px] text-muted-foreground/75 mb-3">Layout format used for thermal roll printer receipts</p>
                    <div className="grid grid-cols-2 gap-4">
                      {[
                        { id: 'standard', name: 'Standard', color: 'from-blue-500/10 to-blue-500/5' },
                        { id: 'compact', name: 'Compact', color: 'from-violet-500/10 to-violet-500/5' },
                        { id: 'modern', name: 'Modern', color: 'from-amber-500/10 to-amber-500/5' },
                        { id: 'classic', name: 'Classic', color: 'from-rose-500/10 to-rose-500/5' },
                        { id: 'clean', name: 'Clean', color: 'from-emerald-500/10 to-emerald-500/5' },
                        { id: 'dot', name: 'Dot', color: 'from-cyan-500/10 to-cyan-500/5' },
                        { id: 'slim', name: 'Slim', color: 'from-gray-500/10 to-gray-500/5' },
                        { id: 'luxe', name: 'Luxe', color: 'from-yellow-500/10 to-yellow-500/5' },
                        { id: 'boxed', name: 'Boxed', color: 'from-teal-500/10 to-teal-500/5' }
                      ].map((style) => {
                        const isActive = thermalStyle === style.id;
                        return (
                          <div key={style.id} className={clsx("relative rounded-2xl border-2 transition-all duration-300 overflow-hidden hover:shadow-md hover:border-primary/45", isActive ? "border-primary shadow-md ring-2 ring-primary/5 bg-card" : "border-border/80")}>
                            {isActive && <div className="absolute top-2.5 right-2.5 z-10 w-5 h-5 rounded-full bg-primary flex items-center justify-center shadow-sm shadow-primary/20"><CheckCircle2 className="w-3 h-3 text-primary-foreground" /></div>}
                            <button type="button" onClick={() => { setThermalStyle(style.id as Parameters<typeof setThermalStyle>[0]); }} className="w-full cursor-pointer text-left">
                              <div className={clsx("p-3 border-b border-border bg-gradient-to-r", style.color)}>
                                <span className="text-xs font-extrabold text-foreground">{style.name}</span>
                              </div>
                            </button>
                            <div className="bg-muted/20 dark:bg-muted/5 flex justify-center py-4">
                              <div className="relative group flex justify-center">
                                <button type="button" onClick={() => { setPreviewStyle(style.id); setPreviewFormat('thermal'); }} className="bg-card shadow-inner font-mono overflow-hidden border border-border w-36 rounded-md cursor-pointer hover:border-primary/50 transition-colors">
                                  <div className="text-[8px] text-center p-2.5 text-muted-foreground/60 font-semibold select-none">{style.name} Preview</div>
                                </button>
                                <button type="button" onClick={(e) => { e.stopPropagation(); setPreviewStyle(style.id); setPreviewFormat('thermal'); }} className="absolute bottom-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity p-1.5 bg-primary text-primary-foreground rounded-lg shadow-lg hover:bg-primary/95 cursor-pointer" title="Full Preview"><FileText className="w-3.5 h-3.5 text-primary-foreground" /></button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* 3. A5 Page Orientation */}
                <div className="space-y-4 pt-6 border-t border-border/40 animate-in fade-in duration-300">
                  <span className="text-xs font-extrabold text-foreground uppercase tracking-wider block mb-1">A5 Page Orientation</span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <button
                      type="button"
                      onClick={() => setA5Orientation('horizontal')}
                      className={clsx(
                        "relative flex items-center gap-3.5 p-4 rounded-2xl border-2 transition-all duration-300 cursor-pointer text-left",
                        a5Orientation === 'horizontal'
                          ? "border-primary bg-primary/5 shadow-md ring-1 ring-primary/10"
                          : "border-border/80 hover:border-primary/35 hover:bg-muted/20"
                      )}
                    >
                      <div className={clsx("p-2.5 rounded-xl shrink-0", a5Orientation === 'horizontal' ? "bg-amber-500/20 text-amber-600 dark:text-amber-400" : "bg-muted text-muted-foreground")}>
                        <FileText className="w-5 h-5 rotate-90" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-foreground truncate">Half-A4 Cut Sheet (210mm Wide)</p>
                        <p className="text-xs text-muted-foreground/75 mt-0.5 truncate">Cut Half-A4 sheet (210mm wide feed - Recommended)</p>
                      </div>
                      {a5Orientation === 'horizontal' && (
                        <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center shrink-0 shadow-sm shadow-primary/20">
                          <CheckCircle2 className="w-3.5 h-3.5 text-primary-foreground" />
                        </div>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setA5Orientation('vertical')}
                      className={clsx(
                        "relative flex items-center gap-3.5 p-4 rounded-2xl border-2 transition-all duration-300 cursor-pointer text-left",
                        a5Orientation === 'vertical'
                          ? "border-primary bg-primary/5 shadow-md ring-1 ring-primary/10"
                          : "border-border/80 hover:border-primary/35 hover:bg-muted/20"
                      )}
                    >
                      <div className={clsx("p-2.5 rounded-xl shrink-0", a5Orientation === 'vertical' ? "bg-amber-500/20 text-amber-600 dark:text-amber-400" : "bg-muted text-muted-foreground")}>
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-foreground truncate">A5 Vertical (148.5mm Wide)</p>
                        <p className="text-xs text-muted-foreground/75 mt-0.5 truncate">Standard A5 portrait paper (148mm feed)</p>
                      </div>
                      {a5Orientation === 'vertical' && (
                        <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center shrink-0 shadow-sm shadow-primary/20">
                          <CheckCircle2 className="w-3.5 h-3.5 text-primary-foreground" />
                        </div>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
  );
};
