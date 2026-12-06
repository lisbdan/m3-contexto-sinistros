// Camada de regras: cada regra testada isoladamente no validador pós-geração.
import assert from "node:assert/strict"
import { join } from "node:path"
import { test } from "node:test"
import type { ItemChecklist } from "../src/sinistros/modelos.ts"
import { RAIZ } from "../src/sinistros/orquestrador.ts"
import { MotorRegras, mascarar, type ContextoValidavel } from "../src/sinistros/regras.ts"

const motor = new MotorRegras(join(RAIZ, "context", "regras.yaml"))

function ctx(extra: Partial<ContextoValidavel> = {}): ContextoValidavel {
  return {
    tarefa: "resposta_whatsapp", canal: "whatsapp", semConhecimento: false,
    pendenciasExibir: [] as ItemChecklist[], fontesValidas: new Set<string>(), ...extra,
  }
}

test("R01 mascara CPF, telefone e e-mail", () => {
  const t = mascarar("CPF 123.456.789-09, tel (11) 98765-4321, +5521991234567, mail joao.silva@x.com.br")
  for (const s of ["123.456", "98765", "99123", "joao.silva"]) assert.ok(!t.includes(s), s)
  for (const s of ["-09", "4321", "4567"]) assert.ok(t.includes(s), s)
})

test("R01 não mascara número de sinistro nem apólice", () => {
  assert.equal(mascarar("SIN-2026-00123 apólice AUR-AUTO-778812"), "SIN-2026-00123 apólice AUR-AUTO-778812")
})

for (const frase of ["Seu sinistro será indenizado.", "O conserto vai ser pago pela seguradora.",
  "Pode ficar tranquila, está coberto.", "Seu pedido está aprovado"]) {
  test(`R02 bloqueia promessa de indenização: "${frase}"`, () => {
    const r = motor.validar(frase, ctx())
    assert.ok(r.bloqueado)
    assert.equal(r.violacoes[0].regra, "R02")
  })
}

test("R03 anexa pendências omitidas", () => {
  const r = motor.validar("Recebemos sua foto.", ctx({ pendenciasExibir: [["cnh", "CNH do condutor"]] }))
  assert.ok(r.texto.includes("CNH do condutor"))
  assert.ok(r.violacoes.some(v => v.regra === "R03"))
})

test("R04 remove citação inventada e exige fonte real", () => {
  const r = motor.validar("Conforme [KB:INVENTADA#1], ok.", ctx({ fontesValidas: new Set(["NOR-PRZ-01#1"]) }))
  assert.ok(!r.texto.includes("INVENTADA") && r.texto.includes("[KB:NOR-PRZ-01#1]"))
  assert.equal(r.violacoes.filter(v => v.regra === "R04").length, 2)
})

test("R05 remove emoji e gíria", () => {
  const r = motor.validar("Oi vc mandou a foto 😀 blz", ctx())
  assert.ok(!r.texto.includes("😀") && !/\bvc\b/.test(r.texto) && r.texto.includes("você"))
})

test("R07 bloqueia consulta sem base", () => {
  const r = motor.validar("A cor do carro é azul.", ctx({ tarefa: "consulta", canal: "email", semConhecimento: true }))
  assert.ok(r.bloqueado)
  assert.equal(r.violacoes[0].regra, "R07")
})

test("R08 limita WhatsApp e formata e-mail", () => {
  assert.ok(motor.validar("Frase curta. ".repeat(80), ctx()).texto.length <= 600)
  const r = motor.validar("Segue o status.", ctx({ canal: "email", tarefa: "consulta" }))
  assert.ok(r.texto.startsWith("Prezados") && r.texto.includes("Perícia Ágil"))
})

test("regras são renderizadas no prompt", () => {
  const prompt = motor.renderizarParaPrompt()
  for (const rid of ["R01", "R02", "R04", "R05", "R07", "R08"]) assert.ok(prompt.includes(`[${rid}]`), rid)
  assert.ok(!prompt.includes("[R06]"))                  // R06 é só pré-processamento
})
