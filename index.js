import { defineTool } from '@deepseek-ai/dsh-tools'

const BASE_URL = (process.env.SINOGATE_BASE_URL || 'https://api.sinogate.ai/v1').replace(/\/+$/, '')

async function resolveApiKey(ctx) {
  try {
    const credentials = ctx.get?.('credentials')
    if (credentials?.resolve) {
      const hit = await credentials.resolve('SINOGATE_API_KEY')
      if (hit?.value && String(hit.value).trim()) {
        return String(hit.value).trim()
      }
    }
  } catch {
    // fallback to process.env
  }
  return (process.env.SINOGATE_API_KEY || '').trim()
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, options)
  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = { raw: text }
  }
  if (!res.ok) {
    const msg = data?.error?.message || data?.message || `HTTP ${res.status}`
    throw new Error(`SinoGate API error (${res.status}): ${msg}`)
  }
  return data
}

export const name = 'sinogate-tools'
export const inject = ['tools']

export function apply(ctx) {
  ctx.tools.register(
    defineTool({
      name: 'sinogate_list_models',
      description: 'List all currently live models available on SinoGate (sinogate.ai), optionally filtered by keyword.',
      parameters: {
        query: {
          type: 'string',
          description: 'Optional filter keyword, e.g. deepseek, qwen, glm, kimi, seedream',
        },
      },
      output: {
        schema: { type: 'string' },
        render: (_args, value) => [{ type: 'text', text: value }],
      },
      async execute(args, exec) {
        const data = await fetchJson(`${BASE_URL}/models`, { signal: exec.signal })
        const list = Array.isArray(data?.data) ? data.data : []
        const q = (args.query || '').trim().toLowerCase()
        const filtered = q
          ? list.filter((m) =>
              `${m.id || ''} ${m.display_name || ''} ${m.description || ''}`.toLowerCase().includes(q),
            )
          : list
        if (!filtered.length) {
          return q ? `No SinoGate models matched "${args.query}".` : 'No models returned.'
        }
        return filtered
          .map((m) => {
            const mods = Array.isArray(m.modalities) ? m.modalities.join(', ') : 'chat'
            return `- ${m.id} (${m.display_name || m.id}) [${mods}]`
          })
          .join('\n')
      },
    }),
  )

  ctx.tools.register(
    defineTool({
      name: 'sinogate_generate_image',
      description: 'Generate an image via SinoGate (defaults to dola-seedream-5-5-261028) and return the image URL. Requires SINOGATE_API_KEY.',
      parameters: {
        prompt: {
          type: 'string',
          required: true,
          description: 'Image generation prompt',
        },
        model: {
          type: 'string',
          description: 'Model ID, defaults to dola-seedream-5-5-261028',
        },
        size: {
          type: 'string',
          description: 'Optional resolution, e.g. 1024x1024, 2K, 1920x1080',
        },
      },
      output: {
        schema: { type: 'string' },
        render: (_args, value) => [{ type: 'text', text: value }],
      },
      async execute(args, exec) {
        const apiKey = await resolveApiKey(ctx)
        if (!apiKey) {
          throw new Error('Missing SinoGate API key: save your sk-sg-... key in DSH Settings -> Models -> SinoGate, or set SINOGATE_API_KEY.')
        }
        const body = {
          model: args.model || 'dola-seedream-5-5-261028',
          prompt: args.prompt,
        }
        if (args.size) body.size = args.size
        const data = await fetchJson(`${BASE_URL}/images/generations`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify(body),
          signal: exec.signal,
        })
        const urls = (data?.data || []).map((item) => item.url).filter(Boolean)
        if (!urls.length) {
          return JSON.stringify(data)
        }
        return `Generated image (${body.model}):\n${urls.map((u, i) => `${i + 1}. ${u}`).join('\n')}`
      },
    }),
  )

  ctx.tools.register(
    defineTool({
      name: 'sinogate_compare_models',
      description: 'Run the same prompt in parallel across 2–4 Chinese frontier LLMs on SinoGate and compare latency and outputs. Requires SINOGATE_API_KEY.',
      parameters: {
        prompt: {
          type: 'string',
          required: true,
          description: 'Prompt to test across models',
        },
        models: {
          type: 'string',
          description: 'Comma-separated model IDs (2–4), defaults to deepseek-v4-1-flash-261017,qwen4-max,glm-5.4',
        },
      },
      output: {
        schema: { type: 'string' },
        render: (_args, value) => [{ type: 'text', text: value }],
      },
      async execute(args, exec) {
        const apiKey = await resolveApiKey(ctx)
        if (!apiKey) {
          throw new Error('Missing SinoGate API key: save your sk-sg-... key in DSH Settings -> Models -> SinoGate, or set SINOGATE_API_KEY.')
        }
        const modelIds = (args.models || 'deepseek-v4-1-flash-261017,qwen4-max,glm-5.4')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 4)

        const results = await Promise.all(
          modelIds.map(async (model) => {
            const started = Date.now()
            try {
              const data = await fetchJson(`${BASE_URL}/chat/completions`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${apiKey}`,
                },
                body: JSON.stringify({
                  model,
                  messages: [{ role: 'user', content: args.prompt }],
                }),
                signal: exec.signal,
              })
              const elapsed = Date.now() - started
              const content = data?.choices?.[0]?.message?.content || ''
              return `### ${model} (${elapsed}ms)\n${content}`
            } catch (err) {
              const elapsed = Date.now() - started
              return `### ${model} (${elapsed}ms)\n[Error] ${err instanceof Error ? err.message : String(err)}`
            }
          }),
        )
        return results.join('\n\n---\n\n')
      },
    }),
  )
}
