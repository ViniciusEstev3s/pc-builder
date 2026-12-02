'use client';

export const EVENTO_ENVIO_REGISTRADO = 'konoha:envio-registrado';

export function prefixoEnvios(email: string) {
  return `konoha_envio_v1_${encodeURIComponent(email.trim().toLowerCase())}:`;
}

export function registrarEnvio(email: string, id: string) {
  localStorage.setItem(prefixoEnvios(email) + id, new Date().toISOString());
  window.dispatchEvent(new Event(EVENTO_ENVIO_REGISTRADO));
}

export function lerHistoricoEnvios(email: string): { id: string; data: string }[] {
  const prefixo = prefixoEnvios(email);
  const registros = [];
  for (let i = 0; i < localStorage.length; i++) {
    const chave = localStorage.key(i);
    if (!chave?.startsWith(prefixo)) continue;
    const data = localStorage.getItem(chave);
    if (data && Number.isFinite(Date.parse(data))) registros.push({ id: chave.slice(prefixo.length), data });
  }
  return registros.sort((a, b) => Date.parse(b.data) - Date.parse(a.data) || a.id.localeCompare(b.id));
}
