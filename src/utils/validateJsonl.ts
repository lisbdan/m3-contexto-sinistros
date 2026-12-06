import { readFileSync } from "node:fs"

export function validateJsonl(path: string) {
  const lines = readFileSync(path, "utf8").trim().split("\n")

  lines.forEach((line, i) => {
    const obj = JSON.parse(line)

    if (!obj.role) {
      throw new Error(`Linha ${i + 1}: Não foi informado a role`)
    }

    if (!obj.content) {
      throw new Error(`Linha ${i + 1}: Não foi informado o content`)
    }

    if (!["user", "assistant", "system"].includes(obj.role)) {
      throw new Error(`Linha ${i + 1}: Foi informado uma role inválida`)
    }
  })

  console.log(`${lines.length} exemplos válidos`)
}
