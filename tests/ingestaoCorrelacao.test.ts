// Ingestão multicanal e correlação e-mail <-> WhatsApp (regra R06).
import assert from "node:assert/strict"
import { test } from "node:test"
import { deEmail } from "../src/sinistros/ingestao.ts"
import { comDemandas, emails, wpps } from "./helpers.ts"

test("extrai campos do e-mail", () => {
  const c = deEmail(emails()["EML-001"]).campos
  assert.equal(c.sinistro, "SIN-2026-00123")
  assert.equal(c.cpf, "12345678909")
  assert.equal(c.telefone, "11987654321")
  assert.equal(c.placa, "ABC1D23")
  assert.equal(c.tipo_sinistro, "auto_colisao")
})

test("número do sinistro não é confundido com placa", () => {
  const c = deEmail(emails()["EML-002"]).campos
  assert.ok(!("placa" in c))          // "SIN-2026" tem formato parecido com placa
})

test("vincula pelo número do sinistro", async () => {
  const r = await (await comDemandas()).processarWhatsapp(wpps()["WPP-001"])
  assert.equal(r.sinistroId, "SIN-2026-00123")
  assert.equal(r.meta.correlacao!.motivo, "vinculado por numero_sinistro")
})

test("vincula pelo telefone cadastrado no e-mail", async () => {
  const r = await (await comDemandas()).processarWhatsapp(wpps()["WPP-003"])   // legenda sem nº do sinistro
  assert.equal(r.sinistroId, "SIN-2026-00124")
  assert.ok(r.meta.correlacao!.motivo.includes("telefone"))
})

test("vincula pela placa mesmo vindo de terceiro", async () => {
  const r = await (await comDemandas()).processarWhatsapp(wpps()["WPP-005"])   // oficina, telefone desconhecido
  assert.equal(r.sinistroId, "SIN-2026-00123")
  assert.deepEqual(r.meta.classificacao, ["orcamento_oficina"])
})

test("sem correlação vai para triagem e não chuta", async () => {
  const p = await comDemandas()
  const r = await p.processarWhatsapp(wpps()["WPP-004"])
  assert.equal(r.sinistroId, null)
  assert.equal(r.tarefa, "triagem_whatsapp")
  assert.ok(r.texto.includes("número do sinistro"))
  assert.equal(p.memoria.filaTriagem()[0].evento, "WPP-004")
  for (const sid of ["SIN-2026-00123", "SIN-2026-00124", "SIN-2026-00125"]) {
    assert.ok(!p.memoria.obter(sid)!.evidencias.some(e => e.arquivo === "foto.jpg"))
  }
})

test("empate entre sinistros é tratado como ambíguo", async () => {
  // mesmo telefone cadastrado em dois sinistros -> não pode escolher sozinho
  const p = await comDemandas()
  const dados = p.memoria.obter("SIN-2026-00125")!
  dados.perfil.telefone = "(11) 98765-4321"
  p.memoria.salvar("SIN-2026-00125", dados)
  const r = await p.processarWhatsapp(wpps()["WPP-002"])
  assert.equal(r.sinistroId, null)
  assert.ok(r.meta.correlacao!.motivo.includes("ambíguo"))
})
