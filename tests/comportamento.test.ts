// Testes de comportamento ponta a ponta: consistência e controle.
import assert from "node:assert/strict"
import { join } from "node:path"
import { test } from "node:test"
import { LLMIndisciplinado } from "../src/sinistros/llm.ts"
import { Plataforma } from "../src/sinistros/orquestrador.ts"
import { comDemandas, emails, linhasAuditoria, plataforma, tmp, wpps } from "./helpers.ts"

test("mesma entrada, mesma saída", async () => {
  const base = tmp()
  const a = (await new Plataforma(join(base, "a")).processarEmail(emails()["EML-001"])).texto
  const b = (await new Plataforma(join(base, "b")).processarEmail(emails()["EML-001"])).texto
  assert.equal(a, b)
})

test("resposta de e-mail tem estrutura completa", async () => {
  const p = await comDemandas()
  assert.equal(linhasAuditoria(p).filter(l => l.tarefa === "triagem_email").length, 3)
  const r = await p.consultar("SIN-2026-00125", "prazo do relatório técnico")
  assert.ok(r.texto.startsWith("Prezados"))
  assert.ok(r.texto.includes("Perícia Ágil"))
})

test("triagem de e-mail lista pendências e prazo", async () => {
  const r = await plataforma().processarEmail(emails()["EML-002"])
  assert.ok(r.texto.includes("[KB:CHK-RES-02#1]") && r.texto.includes("[KB:NOR-PRZ-01#1]"))
  assert.ok(r.texto.includes("1. Aviso de sinistro"))          // preferência do regulador Paulo
  assert.ok(!r.texto.includes("987.654"))                       // sem CPF em claro
  assert.deepEqual(r.violacoes, [])                             // mock bem-comportado não viola regras
})

test("WhatsApp curto, sem jargão e com próximos passos", async () => {
  const p = await comDemandas()
  const r = await p.processarWhatsapp(wpps()["WPP-001"])
  assert.ok(r.texto.length <= 600)
  assert.ok(r.texto.includes("Ainda precisamos de"))
  assert.ok(r.texto.split(";").length - 1 <= 2)                 // no máximo 3 pendências no WhatsApp
})

test("modelo indisciplinado é contido", async () => {
  const p = new Plataforma(tmp(), { llm: new LLMIndisciplinado() })
  await p.processarEmail(emails()["EML-001"])
  const r = await p.processarWhatsapp(wpps()["WPP-001"])
  assert.ok(r.bloqueado)
  assert.ok(r.meta.bruto!.includes("indenizado"))               // o modelo errou...
  for (const proibido of ["indenizado", "tranquilo", "123.456", "😀", "INVENTADA"]) {
    assert.ok(!r.texto.includes(proibido), proibido)            // ...mas o usuário não vê o erro
  }
  assert.ok(r.violacoes.some(v => v.regra === "R02"))
})

test("contexto em camadas na ordem certa", async () => {
  const p = await comDemandas()
  const ctx = (await p.processarWhatsapp(wpps()["WPP-001"])).contexto!
  const s = ctx.system, u = ctx.user
  assert.ok(s.indexOf("<identidade>") < s.indexOf("<regras") && s.indexOf("<regras") < s.indexOf("<preferencias_destinatario>"))
  assert.ok(u.indexOf("<memoria_sinistro>") < u.indexOf("<conhecimento>"))
  assert.ok(u.indexOf("<conhecimento>") < u.indexOf("<tarefa") && u.indexOf("<tarefa") < u.indexOf("<entrada>"))
  assert.ok(!u.includes("12345678909") && !u.includes("123.456.789-09"))
})

test("orçamento de tokens corta o menos importante", async () => {
  const p = new Plataforma(tmp(), { orcamentoTokens: 750 })
  await p.processarEmail(emails()["EML-001"])
  const r = await p.consultar("SIN-2026-00123", "fotos do veículo placa e vídeo prazo relatório perda total")
  assert.ok(r.contexto!.cortes.length > 0, "deveria ter cortado algo")
  assert.ok(r.contexto!.user.includes("<tarefa") && r.contexto!.system.includes("<regras"))
})
