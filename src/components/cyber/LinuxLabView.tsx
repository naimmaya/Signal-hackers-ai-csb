import { useEffect, useRef, useState } from 'react';
import { Check, Terminal } from 'lucide-react';
import { ModuleModeNote } from './ModuleBadge';

interface VirtualNode {
  type: 'dir' | 'file';
  content?: string;
  mode?: string;
}

const INITIAL_FS: Record<string, VirtualNode> = {
  '/home/analyst': { type: 'dir' },
  '/home/analyst/readme.txt': {
    type: 'file',
    mode: '-rw-r--r--',
    content: 'Welcome to Signal Hackers AI Linux Lab!\nType "help" to list safe practice commands.\nExplore logs/ and notes/ to finish the exercises.',
  },
  '/home/analyst/.secret_note': {
    type: 'file',
    mode: '-rw-------',
    content: 'Great find! Hidden files start with a dot (.). Use ls -la to audit them.',
  },
  '/home/analyst/logs': { type: 'dir' },
  '/home/analyst/logs/auth.log': {
    type: 'file',
    mode: '-rw-r-----',
    content:
      'Dec 23 09:01:12 sshd: Accepted publickey for analyst from 192.168.1.24\nDec 23 09:04:50 sshd: Failed password for admin from 203.0.113.45\nDec 23 09:05:02 sshd: Failed password for root from 203.0.113.45\nDec 23 09:07:19 sshd: Accepted publickey for analyst from 192.168.1.24',
  },
  '/home/analyst/notes': { type: 'dir' },
  '/home/analyst/notes/hardening.txt': {
    type: 'file',
    mode: '-rw-r--r--',
    content: '1. Disable root SSH login\n2. Use SSH key authentication\n3. Restrict log permissions with chmod 640',
  },
};

const EXERCISES = [
  { id: 'ex-pwd', title: 'Print your current directory', hint: 'Try: pwd' },
  { id: 'ex-hidden', title: 'List hidden files including dotfiles', hint: 'Try: ls -la' },
  { id: 'ex-grep', title: 'Search auth.log for failed logins', hint: 'Try: grep Failed logs/auth.log' },
  { id: 'ex-cat', title: 'Read the hidden note', hint: 'Try: cat .secret_note' },
  { id: 'ex-mkdir', title: 'Create a folder named backup', hint: 'Try: mkdir backup' },
  { id: 'ex-chmod', title: 'Harden permissions on a file', hint: 'Try: chmod 600 notes/hardening.txt' },
];

const COMMAND_REF = [
  { cmd: 'pwd', desc: 'Print current working directory path.' },
  { cmd: 'ls -la', desc: 'List all files including hidden dotfiles and permissions.' },
  { cmd: 'cd <dir>', desc: 'Move into a directory (cd .. moves up).' },
  { cmd: 'cat <file>', desc: 'Display file contents safely.' },
  { cmd: 'grep <word> <file>', desc: 'Search lines matching a keyword in logs or configs.' },
  { cmd: 'mkdir <dir>', desc: 'Create a new directory.' },
  { cmd: 'chmod <mode> <file>', desc: 'Change file permissions (e.g., 600 or 640).' },
  { cmd: 'whoami / id', desc: 'Show active user and group identity.' },
];

function resolvePath(cwd: string, target: string): string {
  if (!target || target === '~') return '/home/analyst';
  const base = target.startsWith('/') ? [] : cwd.split('/').filter(Boolean);
  for (const part of target.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') base.pop();
    else base.push(part);
  }
  return '/' + base.join('/');
}

export function LinuxLabView({
  completedExercises,
  onCompleteExercise,
}: {
  completedExercises: string[];
  onCompleteExercise: (id: string) => void;
}) {
  const [fs, setFs] = useState<Record<string, VirtualNode>>(INITIAL_FS);
  const [cwd, setCwd] = useState('/home/analyst');
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<Array<{ type: 'cmd' | 'out'; text: string }>>([
    {
      type: 'out',
      text: 'Signal Hackers AI Safe Linux Sandbox — isolated in-memory simulator.\nType "help" for available commands.',
    },
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history.length]);

  const executeCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const parts = trimmed.split(/\s+/);
    const cmd = parts[0];
    const args = parts.slice(1);

    let output = '';

    if (cmd === 'clear') {
      setHistory([]);
      return;
    } else if (cmd === 'help') {
      output =
        'Available commands: help, clear, pwd, ls, ls -la, cd, cat, grep, mkdir, touch, chmod, whoami, id, uname, date, ps';
    } else if (cmd === 'pwd') {
      output = cwd;
      onCompleteExercise('ex-pwd');
    } else if (cmd === 'whoami') {
      output = 'analyst';
    } else if (cmd === 'id') {
      output = 'uid=1000(analyst) gid=1000(secops) groups=1000(secops)';
    } else if (cmd === 'uname') {
      output = 'Linux sh-lab 6.8.0-sandbox #1 SMP x86_64 GNU/Linux';
    } else if (cmd === 'date') {
      output = new Date().toString();
    } else if (cmd === 'ps') {
      output = 'PID  CMD\n101  /bin/bash\n214  /usr/sbin/sshd -D\n308  nginx: worker process';
    } else if (cmd === 'ls') {
      const showAll = args.some((a) => a.includes('a'));
      const showLong = args.some((a) => a.includes('l'));
      const pathArg = args.find((a) => !a.startsWith('-'));
      const targetDir = pathArg ? resolvePath(cwd, pathArg) : cwd;
      if (!fs[targetDir] || fs[targetDir].type !== 'dir') {
        output = `ls: cannot access '${pathArg || targetDir}': No such directory`;
      } else {
        const prefix = targetDir === '/' ? '/' : `${targetDir}/`;
        const entries = Object.keys(fs)
          .filter((p) => p.startsWith(prefix) && p !== targetDir)
          .map((p) => p.slice(prefix.length))
          .filter((rel) => !rel.includes('/'))
          .filter((name) => showAll || !name.startsWith('.'))
          .sort();
        if (showAll) onCompleteExercise('ex-hidden');
        output = showLong
          ? entries
              .map((name) => {
                const node = fs[`${prefix}${name}`];
                const mode = node?.mode || (node?.type === 'dir' ? 'drwxr-xr-x' : '-rw-r--r--');
                return `${mode}  analyst secops  ${name}`;
              })
              .join('\n')
          : entries.join('  ');
      }
    } else if (cmd === 'cd') {
      const next = resolvePath(cwd, args[0] || '~');
      if (fs[next]?.type === 'dir') {
        setCwd(next);
      } else {
        output = `cd: ${args[0] || ''}: No such directory`;
      }
    } else if (cmd === 'cat') {
      if (!args[0]) {
        output = 'Usage: cat <file>';
      } else {
        const target = resolvePath(cwd, args[0]);
        if (fs[target]?.type === 'file') {
          output = fs[target].content || '';
          if (target.endsWith('.secret_note')) onCompleteExercise('ex-cat');
        } else {
          output = `cat: ${args[0]}: No such file`;
        }
      }
    } else if (cmd === 'grep') {
      const term = args[0];
      const fileArg = args[1];
      if (!term || !fileArg) {
        output = 'Usage: grep <keyword> <file>';
      } else {
        const target = resolvePath(cwd, fileArg);
        const node = fs[target];
        if (!node || node.type !== 'file') {
          output = `grep: ${fileArg}: No such file`;
        } else {
          const matches = (node.content || '')
            .split('\n')
            .filter((line) => line.toLowerCase().includes(term.toLowerCase()));
          output = matches.length ? matches.join('\n') : '(no matching lines)';
          if (target.endsWith('auth.log') && term.toLowerCase().includes('fail')) {
            onCompleteExercise('ex-grep');
          }
        }
      }
    } else if (cmd === 'mkdir') {
      if (!args[0]) {
        output = 'Usage: mkdir <directory>';
      } else {
        const target = resolvePath(cwd, args[0]);
        if (fs[target]) {
          output = `mkdir: cannot create '${args[0]}': Already exists`;
        } else {
          setFs((prev) => ({ ...prev, [target]: { type: 'dir', mode: 'drwxr-xr-x' } }));
          output = `Created directory ${target}`;
          if (args[0] === 'backup') onCompleteExercise('ex-mkdir');
        }
      }
    } else if (cmd === 'touch') {
      if (!args[0]) {
        output = 'Usage: touch <filename>';
      } else {
        const target = resolvePath(cwd, args[0]);
        setFs((prev) => ({
          ...prev,
          [target]: prev[target] || { type: 'file', content: '', mode: '-rw-r--r--' },
        }));
        output = `Updated ${args[0]}`;
      }
    } else if (cmd === 'chmod') {
      const mode = args[0];
      const fileArg = args[1];
      if (!mode || !fileArg) {
        output = 'Usage: chmod <octal-mode> <file>';
      } else {
        const target = resolvePath(cwd, fileArg);
        if (!fs[target]) {
          output = `chmod: cannot access '${fileArg}': No such file`;
        } else {
          setFs((prev) => ({
            ...prev,
            [target]: { ...prev[target], mode: `mode:${mode}` },
          }));
          output = `Permissions updated to ${mode} on ${fileArg}`;
          onCompleteExercise('ex-chmod');
        }
      }
    } else {
      output = `Command not available in safe sandbox: ${cmd}. Type "help" for supported commands.`;
    }

    setHistory((prev) => [
      ...prev,
      { type: 'cmd', text: `analyst@sh-lab:${cwd.replace('/home/analyst', '~')}$ ${trimmed}` },
      ...(output ? [{ type: 'out' as const, text: output }] : []),
    ]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeCommand(input);
    setInput('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">Linux Learning Lab</h2>
          <p className="mt-1 text-sm text-slate-400">
            Practice defensive Linux commands inside an isolated in-browser simulator.
          </p>
        </div>
        <ModuleModeNote mode="local" label="Simulated sandbox · Zero host shell access" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <section className="archer-panel flex h-[380px] flex-col overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between border-b border-cyan-500/20 px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2 font-mono text-cyan-200">
                <Terminal className="h-4 w-4 text-emerald-300" />
                analyst@sh-lab:{cwd.replace('/home/analyst', '~')}
              </div>
              <button
                type="button"
                onClick={() => executeCommand('clear')}
                className="text-slate-400 hover:text-white"
              >
                Clear
              </button>
            </div>
            <div className="archer-scroll flex-1 space-y-2 overflow-y-auto bg-[#02080d] p-4 font-mono text-xs leading-relaxed">
              {history.map((item, idx) => (
                <pre
                  key={idx}
                  className={`whitespace-pre-wrap break-words ${
                    item.type === 'cmd' ? 'text-emerald-300' : 'text-slate-200'
                  }`}
                >
                  {item.text}
                </pre>
              ))}
              <div ref={endRef} />
            </div>
            <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-cyan-500/20 bg-[#04111a] px-4 py-2.5">
              <span className="font-mono text-xs text-emerald-400">$</span>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type a command (e.g., ls -la, grep Failed logs/auth.log)"
                className="flex-1 bg-transparent font-mono text-xs text-white placeholder:text-slate-500 focus:outline-none"
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="submit"
                className="rounded-lg bg-cyan-500/20 px-3 py-1.5 font-mono text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30"
              >
                Run
              </button>
            </form>
          </section>

          <section className="archer-panel rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-white">Command Reference</h3>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
              {COMMAND_REF.map((item) => (
                <button
                  key={item.cmd}
                  type="button"
                  onClick={() => executeCommand(item.cmd.split(' ')[0] === 'cd' ? 'ls' : item.cmd.split('<')[0].trim())}
                  className="rounded-xl border border-cyan-500/15 bg-[#030e15] px-3 py-2.5 text-left hover:border-cyan-400/45 transition-colors"
                >
                  <div className="font-mono font-semibold text-cyan-300">{item.cmd}</div>
                  <div className="mt-0.5 text-slate-400">{item.desc}</div>
                </button>
              ))}
            </div>
          </section>
        </div>

        <aside className="archer-panel h-fit rounded-2xl p-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Practice Exercises</h3>
            <span className="font-mono text-xs tabular-nums text-emerald-300">
              {completedExercises.length}/{EXERCISES.length}
            </span>
          </div>
          <ul className="mt-3 space-y-2.5">
            {EXERCISES.map((ex) => {
              const done = completedExercises.includes(ex.id);
              return (
                <li key={ex.id} className="rounded-xl border border-cyan-500/15 bg-[#030e15] p-3 text-xs">
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        done ? 'border-emerald-400 bg-emerald-400 text-slate-950' : 'border-cyan-500/40'
                      }`}
                    >
                      {done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                    </span>
                    <div>
                      <div className={done ? 'text-emerald-200 line-through' : 'font-medium text-slate-100'}>
                        {ex.title}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-400">{ex.hint}</div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>
    </div>
  );
}
