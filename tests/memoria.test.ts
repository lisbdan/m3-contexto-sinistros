// Memória: persistência, relevância, isolamento e compactação.
import assert from "node:assert/strict"
import { test } from "node:test"
import { MemoriaSinistros } from "../src/sinistros/memoria.ts"
import { Plataforma } from "../src/sinistros/orquestrador.ts"
import { comDemandas, emails, linhasAuditoria, tmp, wpps } from "./helpers.ts"

test("memória persiste entre sessões", async () => {
  const pasta = tmp()
  const p1 = new Plataforma(pasta)
  await p1.processarEmail(emails()["EML-001"])
  await p1.processarWhatsapp(wpps()["WPP-001"])
  const p2 = new Plataforma(pasta)                       // "reinício" do sistema
  const recebidos = p2.memoria.codigosRecebidos("SIN-2026-00123")
  assert.ok(recebidos.has("aviso_sinistro") && recebidos.has("fotos_danos"))
  const r = await p2.processarWhatsapp(wpps()["WPP-002"])   // só funciona se lembrar o telefone do e-mail
  assert.equal(r.sinistroId, "SIN-2026-00123")
})

test("pendências diminuem conforme evidências chegam", async () => {
  const p = await comDemandas()
  const antes = new Set(p.pendencias("SIN-2026-00123")[1].map(([c]) => c))
  await p.processarWhatsapp(wpps()["WPP-002"])              // BO
  const depois = new Set(p.pendencias("SIN-2026-00123")[1].map(([c]) => c))
  assert.deepEqual([...antes].filter(c => !depois.has(c)), ["boletim_ocorrencia"])
})

test("contexto só carrega a memória do sinistro ativo", async () => {
  const r = await (await comDemandas()).processarWhatsapp(wpps()["WPP-003"])   // sinistro 00124
  assert.ok(r.contexto!.user.includes("SIN-2026-00124"))
  assert.ok(!r.contexto!.user.includes("SIN-2026-00123"))
  assert.ok(!r.contexto!.user.includes("Marcos"))           // nada de outro segurado
})

test("compactação preserva fatos", () => {
  const m = new MemoriaSinistros(tmp(), 3)
  m.criarOuAtualizar("SIN-X", { segurado: "Fulano", tipo_sinistro: "auto_colisao" })
  m.adicionarEvidencia("SIN-X", "cnh", "cnh.pdf", "whatsapp", "2026-12-01")
  for (let i = 0; i < 6; i++) m.registrar("SIN-X", `2026-12-0${i + 1}T10:00`, "email", `evento ${i}`)
  const d = m.obter("SIN-X")!
  assert.equal(d.historico.length, 3)
  assert.ok(d.resumo.includes("evento 0") && d.resumo.includes("evento 2"))
  assert.equal(d.perfil.segurado, "Fulano")
  assert.equal(d.evidencias[0].codigo, "cnh")
})

test("preferência do regulador muda a forma", async () => {
  const p = await comDemandas()
  const r = await p.consultar("SIN-2026-00124", "prazo primeiro contato")
  assert.ok(r.contexto!.system.includes("Prefere que as pendências venham numeradas"))
  assert.ok(linhasAuditoria(p).length >= 3)
})
