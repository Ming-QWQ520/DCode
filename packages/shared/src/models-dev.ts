/** Typed access to the models.dev open model catalog (https://github.com/anomalyco/models.dev). */

/** One model entry as served by models.dev; only fields DCode consumes are typed. */
export interface ModelsDevModel {
  readonly id: string
  readonly name: string
  readonly contextWindow: number | null
  readonly maxOutputTokens: number | null
  readonly inputModalities: readonly string[]
  readonly outputModalities: readonly string[]
  readonly promptPricePerMillion: number | null
  readonly completionPricePerMillion: number | null
}

/** One provider entry as served by models.dev. */
export interface ModelsDevProvider {
  readonly id: string
  readonly name: string
  readonly models: readonly ModelsDevModel[]
}

/** The complete mapped catalog. */
export interface ModelsDevCatalog {
  readonly providers: readonly ModelsDevProvider[]
}

const MODALITIES = ['text', 'image', 'audio', 'video', 'pdf'] as const

function stringRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : undefined
}

function positiveNumberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null
}

function nonEmptyStringOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null
}

function modalities(value: unknown): readonly string[] {
  const list = Array.isArray(value) ? value : []
  return MODALITIES.filter(modality => list.includes(modality))
}

/** One raw model record's pricing block: per-million token prices in USD. */
function pricing(model: Record<string, unknown>): { prompt: number | null; completion: number | null } {
  const block = stringRecord(model.pricing) ?? {}
  return { prompt: positiveNumberOrNull(block.prompt), completion: positiveNumberOrNull(block.completion) }
}

/**
 * Map one raw models.dev model record.
 * @param id - Model identifier key from the catalog.
 * @param value - Raw record; malformed fields degrade to null, never throw.
 */
export function parseModelsDevModel(id: string, value: unknown): ModelsDevModel | undefined {
  const model = stringRecord(value)
  if (model === undefined) return undefined
  const price = pricing(model)
  return {
    id,
    name: nonEmptyStringOrNull(model.name) ?? id,
    contextWindow: positiveNumberOrNull(model.context_window),
    maxOutputTokens: positiveNumberOrNull(model.max_output_tokens),
    inputModalities: modalities(stringRecord(model.modality)?.input),
    outputModalities: modalities(stringRecord(model.modality)?.output),
    promptPricePerMillion: price.prompt,
    completionPricePerMillion: price.completion,
  }
}

/**
 * Parse the models.dev catalog document.
 * @param value - Parsed JSON of `https://models.dev/api.json`; either the provider map itself
 *   or a wrapper carrying it under `providers`.
 * @returns Every provider with at least one parseable model, sorted by provider id.
 */
export function parseModelsDevCatalog(value: unknown): ModelsDevCatalog {
  const root = stringRecord(value)
  const providerBlock = root === undefined ? undefined : stringRecord(root.providers) ?? root
  const providers = providerBlock === undefined ? [] : Object.entries(providerBlock)
    .flatMap(([id, raw]) => {
      const provider = stringRecord(raw)
      if (provider === undefined) return []
      const models = Object.entries(stringRecord(provider.models) ?? {})
        .flatMap(([modelId, rawModel]) => {
          const parsed = parseModelsDevModel(modelId, rawModel)
          return parsed === undefined ? [] : [parsed]
        })
      if (models.length === 0) return []
      return [{ id, name: nonEmptyStringOrNull(provider.name) ?? id, models }]
    })
    .sort((left, right) => left.id.localeCompare(right.id, 'en'))
  return { providers }
}

/**
 * Fetch and parse the live models.dev catalog.
 * @param url - Catalog endpoint; defaults to the published API.
 * @param signal - Cancellation for the request.
 * @returns The mapped catalog.
 */
export async function fetchModelsDevCatalog(
  url = 'https://models.dev/api.json',
  signal?: AbortSignal,
): Promise<ModelsDevCatalog> {
  const response = await fetch(url, { signal, headers: { accept: 'application/json' } })
  if (!response.ok) throw new Error(`models.dev catalog request failed with ${String(response.status)}`)
  return parseModelsDevCatalog(await response.json())
}

/** Compact context-window label in the style ZCode's model list uses: 200000 → "200K". */
export function formatContextWindowLabel(contextWindow: number | null): string | null {
  if (contextWindow === null || contextWindow <= 0) return null
  if (contextWindow >= 1_000_000) {
    const millions = contextWindow / 1_000_000
    return `${millions % 1 === 0 ? String(millions) : millions.toFixed(1)}M`
  }
  if (contextWindow >= 1_000) return `${Math.round(contextWindow / 1_000)}K`
  return String(contextWindow)
}
