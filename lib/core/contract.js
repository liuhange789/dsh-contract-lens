export const DISCLAIMER = 'Not legal advice / 非法律意见'

export const PERSPECTIVES = ['tenant', 'employee', 'freelancer', 'buyer', 'founder']
const PERSPECTIVE_ZH = { tenant: '租客/承租方', employee: '劳动者', freelancer: '自由职业者/乙方', buyer: '买方/消费者', founder: '创始股东' }

export function redact(text) {
  return String(text ?? '')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[redacted]')
    .replace(/(?<!\d)\d{17}[\dXx](?!\d)/g, '[redacted]')
    .replace(/(?<!\d)1[3-9]\d{9}(?!\d)/g, '[redacted]')
}

const CN_NUM = '一二三四五六七八九十百零〇两'
const CLAUSE_RE = new RegExp(`^\\s*(?:第[${CN_NUM}\\d]+条|(?:\\d+(?:\\.\\d+)*)[.、)）]\\s*\\S|(?:\\([${CN_NUM}\\d]+\\)|[（(][${CN_NUM}\\d]+[）)]))`, 'm')

export function splitClauses(text) {
  const lines = String(text ?? '').split('\n')
  const clauses = []
  let cur = null
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (CLAUSE_RE.test(line)) {
      cur = { line: i + 1, heading: line.trim(), body: [line] }
      clauses.push(cur)
    } else if (cur) {
      cur.body.push(line)
    }
  }
  if (clauses.length) {
    return clauses.map((c) => ({ line: c.line, heading: c.heading.slice(0, 80), text: c.body.join('\n').trim() }))
  }
  // Fallback: blank-line separated paragraphs
  return String(text ?? '').split(/\n\s*\n+/).map((p, i) => ({ line: i + 1, heading: p.trim().split('\n')[0].slice(0, 80), text: p.trim() })).filter((c) => c.text)
}

const RISK_RULES = [
  { id: 'auto-renew', re: /自动续(约|期|签)|自动(延长|顺延)|automatically renew/i, severity: '中', title: '自动续约/自动顺延', reason: '到期后未经单独确认即进入下一周期，容易被动绑定。', ask: '能否改为到期前 30 日双方书面确认后续约？', perspectives: ['tenant', 'freelancer', 'buyer', 'founder'] },
  { id: 'unilateral-terminate', re: /(甲方|一方|公司|出租方).{0,12}(有权|可).{0,8}(随时|单方|单方面)?(解除|终止)|(随时|单方面).{0,6}(解除|终止)(本)?(合同|协议)|terminate (this agreement )?(at any time|without cause|for convenience)/i, severity: '高', title: '单方任意解除权', reason: '一方可无理由随时解除，另一方的投入和预期缺乏保障。', ask: '解除权能否对等，并约定提前通知期及补偿？', perspectives: ['tenant', 'employee', 'freelancer', 'buyer'] },
  { id: 'deposit-forfeit', re: /(押金|定金|保证金|诚意金).{0,10}(不予退还|不退还|不退|没收|归(甲方|出租方|公司)所有)|deposit.{0,20}non-?refundable/i, severity: '高', title: '押金/定金不退', reason: '资金被无条件没收，未见与违约程度挂钩。', ask: '押金能否改为仅在实际损失范围内扣除，并在约定期限内退还余额？', perspectives: ['tenant', 'freelancer', 'buyer'] },
  { id: 'penalty-heavy', re: /违约金.{0,12}(\d+(\.\d+)?\s*%|\d+\s*倍|按.{0,8}计算)|(\d+(\.\d+)?\s*%|\d+\s*倍).{0,12}违约金|(双倍|三倍|五倍|十倍)(返还|赔偿)/i, severity: '高', title: '违约金/赔偿标准偏高', reason: '违约金比例或倍数较高，且可能超过实际损失。', ask: '违约金能否以实际损失为上限并设置合理比例？', perspectives: ['tenant', 'freelancer', 'buyer', 'employee', 'founder'] },
  { id: 'disclaimer', re: /不承担(任何|一切)?责任|概不负责|免责|不承担.{0,8}损失/i, severity: '中', title: '单方免责条款', reason: '一方完全排除自身责任，权利义务不对等。', ask: '能否删除“概不负责”类表述，改为按过错承担相应责任？', perspectives: ['tenant', 'freelancer', 'buyer', 'employee'] },
  { id: 'unlimited-liability', re: /连带责任|无限责任|承担.{0,6}全部(损失|责任)/i, severity: '中', title: '无限/连带责任', reason: '责任范围没有金额上限，风险敞口不可控。', ask: '能否将赔偿责任限定在直接损失且不超过合同总金额？', perspectives: ['freelancer', 'buyer', 'founder', 'employee'] },
  { id: 'ip-assign', re: /(知识产权|著作权|版权|成果).{0,16}(归|属于|转让给|归甲方|归公司)/i, severity: '中', title: '知识产权/成果归属', reason: '成果权利全部归属对方，可能超出实际委托范围。', ask: '能否明确授权范围、期限，并约定未付清款项前的权利归属？', perspectives: ['freelancer'] },
  { id: 'non-compete', re: /竞业(限制|禁止)|不得.{0,8}(从事|经营).{0,8}(同类|竞争)/i, severity: '中', title: '竞业限制', reason: '限制范围、地域和补偿标准需要明确，否则影响后续生计。', ask: '竞业限制的期限、地域、范围和补偿金标准能否写入并合理？', perspectives: ['employee', 'freelancer', 'founder'] },
  { id: 'overtime-unpaid', re: /(加班|调岗|调薪|服从.{0,6}安排|另行安排)/i, severity: '中', title: '加班/调岗/调薪条款', reason: '用人单位单方安排权较大，需看是否附条件和报酬。', ask: '加班补偿、调岗调薪是否需双方书面协商一致？', perspectives: ['employee'] },
  { id: 'unilateral-change', re: /(甲方|一方|公司|出租方).{0,10}(有权|可).{0,8}(修改|变更|调整|补充).{0,10}(条款|内容|价格|租金)/i, severity: '中', title: '单方变更权', reason: '对方可单方面修改价格或条款，你的同意被架空。', ask: '任何变更能否以双方书面签署为准？', perspectives: ['tenant', 'freelancer', 'buyer', 'founder'] },
  { id: 'payment-vague', re: /(付款|结算|支付).{0,30}(另行|视情况|酌情|验收后.{0,10}另行)|(尾款|余款).{0,20}(另行|之后|再)约定/i, severity: '中', title: '付款时间/条件不明确', reason: '付款节点模糊可能导致拖延或拒付。', ask: '能否写明每期付款的具体金额、触发条件和到账期限？', perspectives: ['freelancer', 'buyer', 'tenant'] },
  { id: 'personal-info', re: /个人信息|隐私|身份信息/ , severity: '低', title: '个人信息与隐私', reason: '存在个人信息收集/使用，需关注告知与同意。', ask: '个人信息的收集范围、用途和保存期限能否明确？', perspectives: ['employee', 'tenant', 'buyer', 'freelancer', 'founder'] },
  { id: 'no-compensation', re: /不支付.{0,6}(补偿|赔偿)|无需支付.{0,6}(补偿|赔偿)/i, severity: '中', title: '排除补偿/赔偿', reason: '明确排除补偿可能使法定或合理补偿得不到保障。', ask: '能否明确在提前解除或违约情形下的补偿安排？', perspectives: ['employee', 'freelancer', 'tenant'] },
]

const MISSING_BY_PERSPECTIVE = {
  tenant: [
    ['押金返还', /押金.{0,20}(返还|退还|退回)/],
    ['维修责任划分', /维修|修缮/],
    ['提前退租', /提前(退租|解除)|退租/],
    ['房屋权属核验', /权属|产权证|不动产权|房产证/],
    ['转租约定', /转租/],
  ],
  employee: [
    ['工资发放日期与构成', /(发薪|工资发放|发放日|每月.{0,4}日.{0,6}(发|支付)工资)/],
    ['社会保险与公积金', /社会保险|社保|公积金/],
    ['加班与加班费', /加班费|加班工资|加班.{0,6}(支付|补偿)/],
    ['解除补偿', /经济补偿|赔偿金|补偿金/],
    ['试用期约定', /试用期/],
  ],
  freelancer: [
    ['付款节点与账期', /(预付|首付|定金|预付款)|(\d+\s*(工作)?日内.{0,6}支付)/],
    ['验收标准与期限', /验收.{0,16}(标准|期限|\d+\s*(个)?(工作)?日)/],
    ['修改次数上限', /修改.{0,6}(次数|上限|次)|修改不超过/],
    ['知识产权授权范围', /知识产权|著作权|版权/],
    ['延期与终止补偿', /(延期|逾期).{0,12}(顺延|补偿|顺延期限)|终止.{0,8}补偿/],
  ],
  buyer: [
    ['质量标准与验收', /质量标准|验收|质保/],
    ['退换货与售后', /退(货|换)|退货|售后|三包/],
    ['违约责任', /违约责任|违约金/],
    ['争议解决', /争议解决|仲裁|诉讼|管辖/],
    ['交付时间', /交付(时间|期限)|交货/],
  ],
  founder: [
    ['股权成熟期', /成熟|vesting|分期归属/],
    ['决策权/否决权', /表决权|否决权|一票否决/],
    ['退出与回购', /回购|退出机制|股权转让/],
    ['竞业与保密', /竞业|保密/],
    ['增资与稀释', /增资|稀释/],
  ],
}

function snippetAround(text, index, length) {
  let start = Math.max(0, index - 30)
  let end = Math.min(text.length, index + length + 30)
  // Expand to sentence boundaries when nearby
  const left = text.slice(0, index).search(/[。；;.\n][^。；;.\n]*$/)
  if (left >= 0) start = Math.max(start, left + 1)
  const rightMatch = /[。；;.\n]/.exec(text.slice(index + length, end + 40))
  if (rightMatch) end = Math.min(text.length, index + length + rightMatch.index + 1)
  return text.slice(start, end).trim()
}

export function normalizeForMatch(s) {
  return String(s).replace(/\s+/g, '')
}

export function analyzeContract(text, options = {}) {
  const perspective = PERSPECTIVES.includes(options.perspective) ? options.perspective : 'freelancer'
  const raw = String(text ?? '')
  if (raw.trim().length < 30) throw new Error('Contract text is too short to analyze (need at least 30 characters).')
  const clean = redact(raw)
  const clauses = splitClauses(clean)
  const original = raw
  const risks = []
  const seen = new Set()

  for (const clause of clauses) {
    for (const rule of RISK_RULES) {
      if (rule.perspectives && !rule.perspectives.includes(perspective)) continue
      const m = rule.re.exec(clause.text)
      if (!m) continue
      const quote = snippetAround(clause.text, m.index, m[0].length)
      // Only keep verbatim quotes: after removing whitespace, it must appear in the original text.
      if (!normalizeForMatch(original).includes(normalizeForMatch(quote))) continue
      const key = `${rule.id}@${clause.line}`
      if (seen.has(key)) continue
      seen.add(key)
      risks.push({ id: rule.id, title: rule.title, severity: rule.severity, reason: rule.reason, ask: rule.ask, clause: clause.heading, line: clause.line, quote })
    }
  }
  const order = { 高: 0, 中: 1, 低: 2 }
  risks.sort((a, b) => order[a.severity] - order[b.severity] || a.line - b.line)

  const missing = (MISSING_BY_PERSPECTIVE[perspective] ?? []).filter(([, re]) => !re.test(clean)).map(([name]) => name)
  const counts = { 高: 0, 中: 0, 低: 0 }
  for (const r of risks) counts[r.severity] += 1

  const topRisk = risks[0]
  const summary = [
    `本文件拆分为 ${clauses.length} 条/段，约 ${clean.length} 字；已对身份证号、手机号、邮箱做脱敏处理。`,
    `按「${PERSPECTIVE_ZH[perspective]}」视角共识别风险 ${risks.length} 处：高风险 ${counts.高}、中风险 ${counts.中}、低风险 ${counts.低}。`,
    topRisk ? `最需要优先处理的是「${topRisk.title}」：${topRisk.reason}` : '未命中常见高风险条款模板，但仍需逐条核对权利义务是否对等。',
    missing.length ? `从该视角看，文本缺少 ${missing.slice(0, 3).join('、')}${missing.length > 3 ? ' 等' : ''} 保护性条款。` : '该视角常见的保护性条款在文本中均有体现，建议核对具体标准是否可执行。',
    '建议在签署前就下列问题要求对方书面澄清或修改；本报告为离线规则提示，不构成法律意见。',
  ]

  const questions = []
  for (const r of risks.slice(0, 3)) questions.push(`关于「${r.title}」：${r.ask}`)
  for (const name of missing.slice(0, 5 - questions.length)) questions.push(`文本未约定「${name}」，是否补充、具体标准是什么？`)
  while (questions.length < 5) questions.push('本条违约后的责任上限与计算方式能否明确？')
  questions.splice(5)

  const clauseRefs = [...new Set(risks.map((r) => r.clause.split(/\s/)[0] || `第 ${r.line} 行`))]
  const requestTemplate = [
    `关于《${options.title || '合同'}》的修改请求：`,
    '1. 请就以下条款进一步协商并修改：' + (clauseRefs.length ? clauseRefs.join('、') : '相关风险条款') + '。',
    '2. 具体修改点：',
    ...risks.map((r, i) => `   (${i + 1}) 「${r.title}」：${r.ask}`),
    '3. 请补充以下条款：' + (missing.length ? missing.join('、') : '（无）') + '。',
    '4. 请在收到本请求后 5 个工作日内书面回复修改稿。',
  ].join('\n')

  return { perspective, perspectiveZh: PERSPECTIVE_ZH[perspective], jurisdiction: options.jurisdiction || '默认', redactedText: clean, clauses, risks, missing, questions, summary, requestTemplate, counts }
}

export function formatContractReport(result, options = {}) {
  const lines = [`${DISCLAIMER}`, '']
  lines.push(`> 视角：${result.perspectiveZh} ｜ 法域：${result.jurisdiction} ｜ 纯离线规则分析，无模型调用`, '')
  lines.push('## 摘要', '')
  for (const s of result.summary) lines.push(`- ${s}`)
  lines.push('', '## 风险条款表', '')
  if (!result.risks.length) lines.push('未命中常见风险条款模板。')
  else {
    lines.push('| 严重度 | 条款 | 风险 | 原因 | 原文（逐字引用） |')
    lines.push('| --- | --- | --- | --- | --- |')
    for (const r of result.risks) {
      const quote = r.quote.replace(/\|/g, '\\|').replace(/\n/g, ' ')
      lines.push(`| ${r.severity} | ${r.clause.split('\n')[0].slice(0, 24).replace(/\|/g, '\\|')} | ${r.title} | ${r.reason} | 「${quote}」 |`)
    }
  }
  lines.push('', '## 缺失的保护条款', '')
  lines.push(result.missing.length ? result.missing.map((m) => `- ${m}`).join('\n') : '- 该视角常见保护条款均有涉及。')
  lines.push('', '## 建议向对方提出的 5 个问题', '')
  result.questions.forEach((q, i) => lines.push(`${i + 1}. ${q}`))
  lines.push('', '## 修改请求模板', '', '```text', result.requestTemplate, '```')
  lines.push('', 'If Contract Lens helped you read the fine print, ⭐ github.com/liuhange789/dsh-contract-lens')
  return lines.join('\n')
}

export function compareContracts(oldText, newText, options = {}) {
  const before = analyzeContract(oldText, options)
  const after = analyzeContract(newText, options)
  const keyOf = (c) => c.heading.replace(/\s+/g, '').slice(0, 30)
  const oldMap = new Map(before.clauses.map((c) => [keyOf(c), c]))
  const newMap = new Map(after.clauses.map((c) => [keyOf(c), c]))
  const added = after.clauses.filter((c) => !oldMap.has(keyOf(c)))
  const removed = before.clauses.filter((c) => !newMap.has(keyOf(c)))
  const changed = after.clauses.filter((c) => oldMap.has(keyOf(c)) && normalizeForMatch(oldMap.get(keyOf(c)).text) !== normalizeForMatch(c.text))
  const oldRiskKeys = new Set(before.risks.map((r) => `${r.id}@${r.quote}`))
  const newRisks = after.risks.filter((r) => !oldRiskKeys.has(`${r.id}@${r.quote}`))
  const fixedRisks = before.risks.filter((r) => !after.risks.some((a) => a.id === r.id && normalizeForMatch(a.quote) === normalizeForMatch(r.quote)))

  const lines = [`${DISCLAIMER}`, '']
  lines.push(`## 版本对比（视角：${after.perspectiveZh}）`, '')
  lines.push(`- 条款数：${before.clauses.length} → ${after.clauses.length}（新增 ${added.length}，删除 ${removed.length}，修改 ${changed.length}）`)
  lines.push(`- 风险数：${before.risks.length} → ${after.risks.length}（新增风险 ${newRisks.length}，已消除/变化 ${fixedRisks.length}）`)
  lines.push('', '### 新增条款', '')
  lines.push(added.length ? added.map((c) => `- ${c.heading}`).join('\n') : '- 无')
  lines.push('', '### 删除条款', '')
  lines.push(removed.length ? removed.map((c) => `- ${c.heading}`).join('\n') : '- 无')
  lines.push('', '### 修改条款', '')
  lines.push(changed.length ? changed.map((c) => `- ${c.heading}`).join('\n') : '- 无')
  lines.push('', '### 新增风险', '')
  if (!newRisks.length) lines.push('- 无')
  else for (const r of newRisks) lines.push(`- [${r.severity}] ${r.title}：「${r.quote.replace(/\n/g, ' ').slice(0, 120)}」`)
  lines.push('', '### 已消除或内容变化的风险', '')
  if (!fixedRisks.length) lines.push('- 无')
  else for (const r of fixedRisks) lines.push(`- [${r.severity}] ${r.title}（旧版）：「${r.quote.replace(/\n/g, ' ').slice(0, 120)}」`)
  lines.push('', '## 修改后的风险表', '')
  if (!after.risks.length) lines.push('- 未命中常见风险条款模板。')
  else {
    lines.push('| 严重度 | 风险 | 原文（逐字引用） |')
    lines.push('| --- | --- | --- |')
    for (const r of after.risks) lines.push(`| ${r.severity} | ${r.title} | 「${r.quote.replace(/\|/g, '\\|').replace(/\n/g, ' ')}」 |`)
  }
  lines.push('', '## 建议向对方提出的问题', '')
  after.questions.forEach((q, i) => lines.push(`${i + 1}. ${q}`))
  lines.push('', 'If Contract Lens helped you read the fine print, ⭐ github.com/liuhange789/dsh-contract-lens')
  return { markdown: lines.join('\n'), added: added.length, removed: removed.length, changed: changed.length, newRisks: newRisks.length }
}