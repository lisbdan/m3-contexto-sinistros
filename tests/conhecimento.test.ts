// Conhecimento: recuperação correta, filtro por tipo e resposta ancorada (anti-alucinação).
import assert from "node:assert/strict"
import { join } from "node:path"
import { test } from "node:test"
import { BaseConhecimento } from "../src/sinistros/conhecimento.ts"
import { RAIZ } from "../src/sinistros/orquestrador.ts"
import { comDemandas } from "./helpers.ts"

const kb = new BaseConhecimento(join(RAIZ, "knowledge"))

test("checklist é lido da base estruturada", () => {
  const [chk, itens] = kb.checklist("residencial_alagamento")
  assert.equal(chk, "CHK-RES-02")
  assert.ok(itens.some(([c, d]) => c === "lista_bens" && d === "Relação de bens danificados com valor estimado"))
})

test("busca traz o trecho certo", () => {
  assert.equal(kb.buscar("quando é perda total do veículo")[0].id, "CG-AUTO-AUR#2")
  assert.equal(kb.buscar("prazo para entregar o relatório técnico")[0].docId, "NOR-PRZ-01")
})

test("filtro por tipo não mistura ramos", () => {
  const ids = new Set(kb.buscar("fotos obrigatórias", { k: 10, tipoSinistro: "danos_eletricos" }).map(t => t.docId))
  assert.ok(!ids.has("CHK-AUTO-01") && !ids.has("CHK-RES-02"))
})

test("consulta respondida com citação", async () => {
  const r = await (await comDemandas()).consultar("SIN-2026-00123", "Quem define o valor da franquia?")
  assert.ok(r.texto.includes("[KB:CG-AUTO-AUR#1]"))
  assert.ok(r.texto.includes("regulador"))
})

test("pergunta fora da base não inventa", async () => {
  const r = await (await comDemandas()).consultar("SIN-2026-00123", "Qual a cor do carro do segurado?")
  assert.deepEqual(r.contexto!.trechos, [])
  assert.ok(r.texto.includes("Não localizei"))
  assert.ok(!r.texto.includes("[KB:"))
})
