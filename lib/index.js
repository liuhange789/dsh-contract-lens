import path from 'node:path'
import { readFileSync } from 'node:fs'
import { createLogger, registerCommand, registerTool, workspacePath } from './kit/host.js'
import { DISCLAIMER, PERSPECTIVES, analyzeContract, compareContracts, formatContractReport } from './core/contract.js'

export const name = 'dsh-contract-lens'
export const inject = ['tools', 'commands']

const cwdOf = (exec) => exec?.agent?.workspace?.path ?? exec?.agent?.cwd ?? exec?.cwd ?? process.cwd()

function readContract(cwd, file) {
  const full = path.resolve(cwd, file)
  if (!full.startsWith(path.resolve(cwd))) throw new Error('Contract path must stay inside the workspace.')
  return readFileSync(full, 'utf8')
}

export function apply(ctx) {
  const log = createLogger(ctx, name)
  const disposers = []

  disposers.push(
    registerTool(ctx, {
      name: 'contract_lens',
      description:
        'Read a contract from a specific side (tenant / employee / freelancer / buyer / founder): split clauses, flag risky clauses with a verbatim quote, list missing protection clauses, give a 5-sentence summary, 5 questions to ask and a modification request template. Redacts ID numbers, phones and emails. Offline rule heuristics, never stores files, not legal advice.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          text: { type: 'string', description: 'Contract text' },
          path: { type: 'string', description: 'Or a file path inside the workspace (.txt / .md)' },
          perspective: { type: 'string', enum: PERSPECTIVES, description: 'Whose side you are on (default freelancer)' },
          jurisdiction: { type: 'string', description: 'Jurisdiction label shown in the report (default 默认)' },
          lang: { type: 'string', enum: ['zh', 'en'], description: 'Report language (default zh)' },
        },
      },
      async execute(args, exec) {
        const cwd = cwdOf(exec)
        const text = args.text ?? (args.path ? readContract(cwd, args.path) : '')
        const result = analyzeContract(text, { perspective: args.perspective, jurisdiction: args.jurisdiction })
        log.info(`contract_lens: ${result.clauses.length} clause(s), ${result.risks.length} risk(s)`)
        return formatContractReport(result)
      },
    }),
  )

  disposers.push(
    registerTool(ctx, {
      name: 'contract_compare',
      description:
        'Compare two versions of a contract from one perspective: added / removed / changed clauses, newly introduced risks and risks that were removed or changed. Offline, redacts personal data, not legal advice.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['old_text', 'new_text'],
        properties: {
          old_text: { type: 'string', description: 'Original contract text' },
          new_text: { type: 'string', description: 'Revised contract text' },
          perspective: { type: 'string', enum: PERSPECTIVES, description: 'Whose side you are on (default freelancer)' },
        },
      },
      async execute(args) {
        return compareContracts(args.old_text, args.new_text, { perspective: args.perspective }).markdown
      },
    }),
  )

  disposers.push(
    registerCommand(ctx, {
      name: 'contract',
      description: 'Review a contract file from your side. /contract [tenant|employee|freelancer|buyer|founder] <path>',
      input: '[perspective] <path>',
      handler: async (raw, invocation) => {
        const cwd = workspacePath(invocation)
        const parts = String(raw ?? '').split(/\s+/).filter(Boolean)
        if (!parts.length) throw new Error(`Usage: /contract [${PERSPECTIVES.join('|')}] <path>. ${DISCLAIMER}.`)
        const perspective = PERSPECTIVES.includes(parts[0]) ? parts[0] : undefined
        const file = perspective ? parts[1] : parts[0]
        if (!file) throw new Error(`Usage: /contract [${PERSPECTIVES.join('|')}] <path>. ${DISCLAIMER}.`)
        return formatContractReport(analyzeContract(readContract(cwd, file), { perspective, title: path.basename(file) }))
      },
    }),
  )

  return () => {
    for (const dispose of disposers) {
      try { dispose?.() } catch { /* best effort */ }
    }
  }
}