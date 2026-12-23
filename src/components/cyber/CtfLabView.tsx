import { useState } from 'react';
import { Check, Flag, KeyRound, Lightbulb } from 'lucide-react';
import { ModuleModeNote } from './ModuleBadge';

type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced';
type Category = 'Web Security' | 'Cryptography' | 'Digital Forensics';

interface CtfChallenge {
  id: string;
  title: string;
  difficulty: Difficulty;
  category: Category;
  points: number;
  prompt: string;
  artifact: string;
  hint: string;
  flag: string;
  takeaway: string;
}

const CHALLENGES: CtfChallenge[] = [
  {
    id: 'ctf-crypto-1',
    title: 'Encoded Beacon',
    difficulty: 'Beginner',
    category: 'Cryptography',
    points: 100,
    prompt: 'Decode this Base64 string found in an authorized lab config file.',
    artifact: 'U0h7YjRzMzY0X2lzX24wdF8zbjB1Z2h9',
    hint: 'Use the Base64 Decode tool in the Utility Belt below.',
    flag: 'SH{b4s364_is_n0t_3n0ugh}',
    takeaway: 'Base64 is encoding, not encryption — never hide secrets with Base64 alone.',
  },
  {
    id: 'ctf-crypto-2',
    title: 'Shifted Dispatch',
    difficulty: 'Beginner',
    category: 'Cryptography',
    points: 100,
    prompt: 'This Caesar/ROT13 message protects a training flag.',
    artifact: 'FU{ebg13_pvcure_fbyirq}',
    hint: 'Shift letters by 13 places using the ROT13 helper.',
    flag: 'SH{rot13_cipher_solved}',
    takeaway: 'Simple substitution ciphers provide no confidentiality against automated analysis.',
  },
  {
    id: 'ctf-web-1',
    title: 'Hidden Header Clue',
    difficulty: 'Beginner',
    category: 'Web Security',
    points: 150,
    prompt: 'Inspect the captured staging HTTP response below and find the leaked debug flag.',
    artifact:
      'HTTP/1.1 200 OK\nServer: Apache/2.4.1\nX-Debug-Token: SH{strip_debug_h34d3rs}\nContent-Type: text/html',
    hint: 'Look closely at non-standard X-Debug-* response headers.',
    flag: 'SH{strip_debug_h34d3rs}',
    takeaway: 'Always strip debug headers and server version banners in production responses.',
  },
  {
    id: 'ctf-forensics-1',
    title: 'Hex Log Artifact',
    difficulty: 'Intermediate',
    category: 'Digital Forensics',
    points: 200,
    prompt: 'Convert this hex dump recovered from a simulated incident log to ASCII.',
    artifact: '53487b6833785f6c30675f643363306433647d',
    hint: 'Paste into Hex Decode in the Utility Belt.',
    flag: 'SH{h3x_l0g_d3c0d3d}',
    takeaway: 'Hex inspection reveals ASCII payloads embedded inside network captures and binary logs.',
  },
  {
    id: 'ctf-web-2',
    title: 'Query Parameter Escape',
    difficulty: 'Intermediate',
    category: 'Web Security',
    points: 250,
    prompt: 'A user-submitted URL contains an encoded flag. Decode the URL parameter.',
    artifact: 'https://lab.local/search?q=%53%48%7B%75%72%6C%5F%65%6E%63%30%64%33%7D',
    hint: 'Use URL Decode on the query string.',
    flag: 'SH{url_enc0d3}',
    takeaway: 'Always validate and normalize URL-encoded input on the server before security checks.',
  },
  {
    id: 'ctf-forensics-2',
    title: 'Double-Layer Note',
    difficulty: 'Advanced',
    category: 'Digital Forensics',
    points: 350,
    prompt: 'An analyst recovered a Base64-wrapped hex string from a sandbox memory dump.',
    artifact: 'NTM0ODdiNmM2MTc5MzM3MjVmNjYzMDcyMzM2ZTczNjk2MzczN2Q=',
    hint: 'Decode Base64 first, then decode the resulting hex string.',
    flag: 'SH{lay3r_f0r3nsics}',
    takeaway: 'Defenders frequently unwrap multiple encoding layers (Base64 → Hex) during static triage.',
  },
];

function rot13(text: string): string {
  return text.replace(/[a-zA-Z]/g, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });
}

function hexToAscii(hex: string): string {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  let out = '';
  for (let i = 0; i + 1 < clean.length; i += 2) {
    out += String.fromCharCode(parseInt(clean.slice(i, i + 2), 16));
  }
  return out;
}

export function CtfLabView({
  solvedIds,
  onSolve,
  onNotify,
}: {
  solvedIds: string[];
  onSolve: (id: string) => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}) {
  const [filterDiff, setFilterDiff] = useState<'All' | Difficulty>('All');
  const [activeId, setActiveId] = useState<string>(CHALLENGES[0].id);
  const [flagInput, setFlagInput] = useState('');
  const [showHint, setShowHint] = useState(false);

  // Cyber Utility Belt
  const [utilInput, setUtilInput] = useState('');
  const [utilOutput, setUtilOutput] = useState('');

  const visible =
    filterDiff === 'All' ? CHALLENGES : CHALLENGES.filter((c) => c.difficulty === filterDiff);
  const active = CHALLENGES.find((c) => c.id === activeId) || CHALLENGES[0];
  const score = CHALLENGES.filter((c) => solvedIds.includes(c.id)).reduce(
    (sum, c) => sum + c.points,
    0
  );

  const handleSubmitFlag = (e: React.FormEvent) => {
    e.preventDefault();
    if (flagInput.trim() === active.flag) {
      if (!solvedIds.includes(active.id)) {
        onSolve(active.id);
      }
      onNotify(`Correct flag! +${active.points} points`, 'success');
      setFlagInput('');
    } else {
      onNotify('Flag did not match. Double-check decoding and SH{...} formatting.', 'error');
    }
  };

  const runUtil = (mode: 'b64d' | 'b64e' | 'rot13' | 'hexd' | 'urld') => {
    try {
      if (mode === 'b64d') setUtilOutput(atob(utilInput.trim()));
      else if (mode === 'b64e') setUtilOutput(btoa(utilInput));
      else if (mode === 'rot13') setUtilOutput(rot13(utilInput));
      else if (mode === 'hexd') setUtilOutput(hexToAscii(utilInput));
      else if (mode === 'urld') setUtilOutput(decodeURIComponent(utilInput));
    } catch {
      setUtilOutput('Input could not be decoded with this format.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">CTF Training Lab</h2>
          <p className="mt-1 text-sm text-slate-400">
            Isolated educational challenges in Web Security, Cryptography, and Digital Forensics.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <span className="font-mono text-xs font-semibold tabular-nums text-emerald-300">
            Score: {score} pts · {solvedIds.length}/{CHALLENGES.length} solved
          </span>
          <ModuleModeNote mode="local" />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#030d14] p-1 w-fit">
        {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((diff) => (
          <button
            key={diff}
            type="button"
            onClick={() => setFilterDiff(diff)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              filterDiff === diff ? 'bg-cyan-500/25 text-cyan-100' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {diff}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-2.5 lg:col-span-5">
          {visible.map((c) => {
            const solved = solvedIds.includes(c.id);
            const selected = active.id === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setActiveId(c.id);
                  setShowHint(false);
                  setFlagInput('');
                }}
                className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                  selected
                    ? 'border-cyan-400/70 bg-[#082536]'
                    : 'border-cyan-500/20 bg-[#051520]/85 hover:border-cyan-400/45'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-semibold text-white">
                    {solved ? (
                      <Check className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Flag className="h-3.5 w-3.5 text-cyan-400" />
                    )}
                    {c.title}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-emerald-300">
                    {c.points}
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  {c.category} · {c.difficulty}
                </div>
              </button>
            );
          })}
        </div>

        <div className="space-y-4 lg:col-span-7">
          <section className="archer-panel space-y-4 rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-white">{active.title}</h3>
              <span className="font-mono text-xs text-cyan-300">
                {active.category} · {active.difficulty} · {active.points} pts
              </span>
            </div>
            <p className="text-sm text-slate-300">{active.prompt}</p>
            <pre className="overflow-x-auto rounded-xl border border-cyan-500/20 bg-[#020a10] p-4 font-mono text-xs text-emerald-200">
              {active.artifact}
            </pre>

            <form onSubmit={handleSubmitFlag} className="flex flex-col gap-2.5 sm:flex-row">
              <input
                type="text"
                value={flagInput}
                onChange={(e) => setFlagInput(e.target.value)}
                placeholder="SH{your_flag_here}"
                className="flex-1 rounded-xl border border-cyan-500/25 bg-[#030e15] px-4 py-2.5 font-mono text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-300 whitespace-nowrap"
              >
                Submit Flag
              </button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="inline-flex items-center gap-1.5 text-amber-300 hover:text-amber-200"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                {showHint ? 'Hide Hint' : 'Show Hint'}
              </button>
              <button
                type="button"
                onClick={() => setUtilInput(active.artifact)}
                className="text-cyan-300 hover:underline"
              >
                Send artifact to Utility Belt
              </button>
            </div>

            {showHint && (
              <p className="rounded-xl border border-amber-400/25 bg-amber-950/25 px-3.5 py-2.5 text-xs text-amber-100">
                Hint: {active.hint}
              </p>
            )}

            {solvedIds.includes(active.id) && (
              <p className="rounded-xl border border-emerald-400/30 bg-emerald-950/30 px-3.5 py-2.5 text-xs text-emerald-200">
                Defensive takeaway: {active.takeaway}
              </p>
            )}
          </section>

          <section className="archer-panel space-y-3 rounded-2xl p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <KeyRound className="h-4 w-4 text-cyan-300" />
              Decoder Utility Belt
            </h3>
            <textarea
              rows={2}
              value={utilInput}
              onChange={(e) => setUtilInput(e.target.value)}
              placeholder="Paste Base64, Hex, ROT13, or URL-encoded text…"
              className="w-full rounded-xl border border-cyan-500/20 bg-[#030e15] p-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => runUtil('b64d')} className="rounded-lg border border-cyan-500/30 px-2.5 py-1.5 text-xs text-cyan-200 hover:bg-cyan-500/15">Base64 Decode</button>
              <button type="button" onClick={() => runUtil('b64e')} className="rounded-lg border border-cyan-500/30 px-2.5 py-1.5 text-xs text-cyan-200 hover:bg-cyan-500/15">Base64 Encode</button>
              <button type="button" onClick={() => runUtil('rot13')} className="rounded-lg border border-cyan-500/30 px-2.5 py-1.5 text-xs text-cyan-200 hover:bg-cyan-500/15">ROT13</button>
              <button type="button" onClick={() => runUtil('hexd')} className="rounded-lg border border-cyan-500/30 px-2.5 py-1.5 text-xs text-cyan-200 hover:bg-cyan-500/15">Hex Decode</button>
              <button type="button" onClick={() => runUtil('urld')} className="rounded-lg border border-cyan-500/30 px-2.5 py-1.5 text-xs text-cyan-200 hover:bg-cyan-500/15">URL Decode</button>
            </div>
            {utilOutput && (
              <pre className="overflow-x-auto rounded-xl border border-emerald-500/25 bg-[#041614] p-3 font-mono text-xs text-emerald-200">
                {utilOutput}
              </pre>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
