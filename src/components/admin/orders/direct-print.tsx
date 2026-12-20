'use client';
import { useEffect, useState } from 'react';
const KEY = 'benza-direct-print-v1';
const URL = 'http://127.0.0.1:17841';
type Config = { token: string; printer: string; enabled: boolean };
const empty: Config = { token: '', printer: '', enabled: false };
function read(): Config { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || empty; } catch { return empty; } }
async function call(config: Config, path: string, body?: object) {
  const res = await fetch(URL + path, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + config.token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, cache: 'no-store', signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error('Servico de impressao: HTTP ' + res.status);
  return res.json();
}
export async function sendDirectPrint(ticket: HTMLElement, width: string, layout: {font_size_pt?: number; margin_top_mm?: number; margin_bottom_mm?: number; margin_left_mm?: number; margin_right_mm?: number}): Promise<boolean> {
  const config = read(); if (!config.enabled) return false;
  await call(config, '/print', { printer: config.printer, text: ticket.innerText, width: parseInt(width, 10), layout, id: crypto.randomUUID() });
  return true;
}
export function DirectPrintSettings() {
  const [config, setConfig] = useState<Config>(empty);
  const [printers, setPrinters] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  useEffect(() => setConfig(read()), []);
  async function connect() { try { const data = await call(config, '/printers'); setPrinters(data.printers); setStatus('Conectado'); } catch { setStatus('Sem conexao: confira servico, token e permissao de rede local.'); } }
  return <details className="border rounded-lg p-3 space-y-2"><summary className="font-semibold text-sm">Impressora direta neste computador</summary>
    <label className="block text-xs">Token local<input type="password" className="border rounded w-full p-1" value={config.token} onChange={e => setConfig({...config, token:e.target.value})}/></label>
    <button type="button" className="border rounded p-1 text-xs" onClick={() => void connect()}>Detectar impressoras</button>
    <select className="border rounded w-full p-1" value={config.printer} onChange={e => setConfig({...config,printer:e.target.value})}><option value="">Selecione</option>{Array.from(new Set([config.printer,...printers].filter(Boolean))).map(name => <option key={name}>{name}</option>)}</select>
    <label className="block text-xs"><input type="checkbox" checked={config.enabled} onChange={e => setConfig({...config,enabled:e.target.checked})}/> Impressao silenciosa</label>
    <button type="button" className="border rounded p-1 text-xs" onClick={() => { if(config.enabled && (!config.token || !config.printer)) {setStatus('Informe token e impressora');return;} localStorage.setItem(KEY,JSON.stringify(config));setStatus('Salvo neste navegador'); }}>Salvar neste computador</button>
    <button type="button" className="border rounded p-1 text-xs" onClick={async () => {try {await call(config,'/print',{printer:config.printer,text:'BENZA - TESTE DE IMPRESSAO',width:80,layout:{},id:crypto.randomUUID()});setStatus('Enviado ao spooler');}catch {setStatus('Falha ou resultado incerto. Confira a fila antes de repetir.');}}}>Imprimir teste</button><p className="text-xs">{status}</p></details>;
}
