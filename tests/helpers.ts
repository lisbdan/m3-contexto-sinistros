// Fixtures compartilhadas pelos testes (equivalente ao conftest.py do protótipo).
import { mkdtempSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { EmailBruto, WhatsappPoliBruto } from "../src/sinistros/ingestao.ts"
import { Plataforma, RAIZ } from "../src/sinistros/orquestrador.ts"

function carregar<T extends { id: string }>(nome: string): Record<string, T> {
  const lista = JSON.parse(readFileSync(join(RAIZ, "data", nome), "utf-8")) as T[]
  return Object.fromEntries(lista.map(x => [x.id, x]))
}

export const emails = () => carregar<EmailBruto>("emails.json")
export const wpps = () => carregar<WhatsappPoliBruto>("whatsapp_poli.json")

/** Pasta temporária nova para cada teste (isolamento da memória). */
export const tmp = () => mkdtempSync(join(tmpdir(), "sinistros-"))

export const plataforma = () => new Plataforma(tmp())

/** Plataforma com os 3 e-mails de demanda já processados. */
export async function comDemandas(): Promise<Plataforma> {
  const p = plataforma()
  for (const e of Object.values(emails())) await p.processarEmail(e)
  return p
}

export function linhasAuditoria(p: Plataforma): Record<string, unknown>[] {
  return readFileSync(p.auditoria, "utf-8").trim().split("\n").map(l => JSON.parse(l))
}
