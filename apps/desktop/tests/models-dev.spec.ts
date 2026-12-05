import { describe, expect, it } from 'vitest'
import { formatContextWindowLabel, parseModelsDevCatalog, parseModelsDevModel } from '@dcode/shared/models-dev.ts'

const FIXTURE = {
  openai: {
    id: 'openai',
    name: 'OpenAI',
    models: {
      'gpt-5': {
        id: 'gpt-5',
        name: 'GPT-5',
        context_window: 400000,
        max_output_tokens: 128000,
        modality: { input: ['text', 'image'], output: ['text'] },
        pricing: { prompt: 1.25, completion: 10 },
      },
      'gpt-5-mini': {
        id: 'gpt-5-mini',
        name: 'GPT-5 mini',
        context_window: 400000,
        modality: { input: ['text'], output: ['text'] },
        pricing: { prompt: 0.25 },
      },
    },
  },
  anthropic: {
    id: 'anthropic',
    name: 'Anthropic',
    models: {
      'claude-opus-4': { id: 'claude-opus-4', name: 'Claude Opus 4', context_window: 200000, modality: { input: ['text', 'image', 'pdf'], output: ['text'] } },
    },
  },
  broken: { id: 'broken', name: 'Broken', models: { notAModel: 42 } },
}

describe('parseModelsDevCatalog', () => {
  it('maps providers and models with the fields DCode consumes', () => {
    const catalog = parseModelsDevCatalog(FIXTURE)

    expect(catalog.providers.map(provider => provider.id)).toEqual(['anthropic', 'openai'])
    const openai = catalog.providers.find(provider => provider.id === 'openai')
    expect(openai?.name).toBe('OpenAI')
    expect(openai?.models.map(model => model.id)).toEqual(['gpt-5', 'gpt-5-mini'])
    const gpt5 = openai?.models[0]
    expect(gpt5).toMatchObject({
      name: 'GPT-5', contextWindow: 400000, maxOutputTokens: 128000,
      inputModalities: ['text', 'image'], outputModalities: ['text'],
      promptPricePerMillion: 1.25, completionPricePerMillion: 10,
    })
  })

  it('degrades malformed providers and models instead of throwing', () => {
    const catalog = parseModelsDevCatalog({ ...FIXTURE, alsoBad: 'nope' as unknown })
    expect(catalog.providers.some(provider => provider.id === 'broken')).toBe(false)
    expect(catalog.providers.some(provider => provider.id === 'alsoBad')).toBe(false)
  })

  it('parses one model independently', () => {
    const model = parseModelsDevModel('x', { name: '  ', context_window: -3, modality: { input: ['text', 'hologram'] } })
    expect(model).toMatchObject({ id: 'x', name: 'x', contextWindow: null, inputModalities: ['text'] })
  })

  it('answers an empty catalog for non-object input', () => {
    expect(parseModelsDevCatalog(null).providers).toEqual([])
    expect(parseModelsDevCatalog('nope').providers).toEqual([])
  })
})

describe('formatContextWindowLabel', () => {
  it('formats thousands and millions the way the model list badges do', () => {
    expect(formatContextWindowLabel(200000)).toBe('200K')
    expect(formatContextWindowLabel(400000)).toBe('400K')
    expect(formatContextWindowLabel(1000000)).toBe('1M')
    expect(formatContextWindowLabel(1500000)).toBe('1.5M')
    expect(formatContextWindowLabel(960)).toBe('960')
  })

  it('answers null for missing or invalid windows', () => {
    expect(formatContextWindowLabel(null)).toBeNull()
    expect(formatContextWindowLabel(0)).toBeNull()
    expect(formatContextWindowLabel(-5)).toBeNull()
  })
})
