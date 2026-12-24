// Haiku je nejlevnější a rychlá, ale jede jen na koupený kredit.
// Na bezplatném měsíčním kreditu ji zastoupí druhý model, sám od sebe a bez nastavování.
export const MODELS = process.env.AI_MODEL ? [process.env.AI_MODEL] : ['anthropic/claude-haiku-5.5', 'openai/gpt-5.2']

const LOCK_MS = 10 * 60e3
const locked = new Map()

const denied = (e) => [402, 403].includes(e?.statusCode ?? e?.lastError?.statusCode)

export async function withModel(call, models = MODELS, now = Date.now()) {
  for (const [i, model] of models.entries()) {
    const last = i === models.length - 1
    if (!last && locked.get(model) > now) continue
    try {
      return await call(model)
    } catch (e) {
      if (last || !denied(e)) throw e
      locked.set(model, now + LOCK_MS)
    }
  }
}
