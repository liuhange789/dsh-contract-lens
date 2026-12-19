import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { apply, name, inject } from '../src/index.js'
import { DISCLAIMER, analyzeContract, compareContracts, formatContractReport, normalizeForMatch, redact } from '../src/core/contract.js'

function mockCtx() {
  const tools = new Map()
  const commands = new Map()
  return {
    tools, commands,
    ctx: {
      log() {},
      tools: { register: (d) => { tools.set(d.name, d); return () => tools.delete(d.name) } },
      commands: { register: (d) => { commands.set(d.name, d); return () => commands.delete(d.name) } },
    },
  }
}

const CONTRACT = `第一条 租赁期限
本合同租期为一年，期满后自动续约一年。

第二条 押金
乙方应在签约时支付押金人民币5000元；租赁期内乙方提前退租的，押金不予退还。

第三条 解除
甲方有权随时单方面解除本合同，且不承担任何责任。

第四条 违约责任
乙方逾期交还房屋的，每日按月租金的 200% 支付违约金。

第五条 争议解决
因本合同发生争议，提交甲方所在地人民法院管辖。乙方身份证号 440106199001011234，联系电话 13800138000，邮箱 tenant@example.com。
`

test('plugin contract: 2 tools + 1 command', () => {
  const { ctx, tools, commands } = mockCtx()
  const dispose = apply(ctx)
  assert.equal(name, 'dsh-contract-lens')
  assert.deepEqual([...inject].sort(), ['commands', 'tools'])
  assert.deepEqual([...tools.keys()].sort(), ['contract_compare', 'contract_lens'])
  assert.deepEqual([...commands.keys()], ['contract'])
  dispose()
  assert.equal(tools.size, 0)
})

test('redact: hides 18-digit ID, phone and email', () => {
  const out = redact('身份证 440106199001011234 手机 13800138000 邮箱 a.b@c.com')
  assert.ok(!out.includes('440106199001011234'))
  assert.ok(!out.includes('13800138000'))
  assert.ok(!out.includes('a.b@c.com'))
  assert.equal((out.match(/\[redacted\]/g) ?? []).length, 3)
})

test('analyzeContract (tenant): flags risky clauses with verbatim quotes, missing protections, 5 summary sentences, 5 questions', () => {
  const r = analyzeContract(CONTRACT, { perspective: 'tenant' })
  const ids = r.risks.map((x) => x.id)
  for (const id of ['auto-renew', 'deposit-forfeit', 'unilateral-terminate', 'penalty-heavy']) assert.ok(ids.includes(id), `expected ${id} in ${ids.join(', ')}`)
  const cleaned = normalizeForMatch(CONTRACT)
  for (const risk of r.risks) {
    assert.ok(cleaned.includes(normalizeForMatch(risk.quote)), `quote is not verbatim: ${risk.quote}`)
    assert.ok(['高', '中', '低'].includes(risk.severity))
  }
  assert.ok(r.risks.find((x) => x.id === 'unilateral-terminate').severity === '高')
  assert.ok(r.missing.includes('转租约定'), 'missing protection should include 转租约定')
  assert.equal(r.summary.length, 5)
  assert.equal(r.questions.length, 5)
  assert.match(r.requestTemplate, /修改请求/)
  assert.equal(r.clauses.length, 5)
})

test('formatContractReport: first line is the disclaimer; redacted data never appears', () => {
  const md = formatContractReport(analyzeContract(CONTRACT, { perspective: 'tenant' }))
  assert.equal(md.split('\n')[0], DISCLAIMER)
  assert.equal(DISCLAIMER, 'Not legal advice / 非法律意见')
  for (const secret of ['440106199001011234', '13800138000', 'tenant@example.com']) assert.ok(!md.includes(secret), `${secret} leaked`)
  for (const section of ['## 摘要', '## 风险条款表', '## 缺失的保护条款', '## 建议向对方提出的 5 个问题', '## 修改请求模板']) assert.ok(md.includes(section), `missing ${section}`)
  assert.ok(!/http:\/\//.test(md))
})

test('perspective changes what is flagged and what is missing', () => {
  const emp = analyzeContract(CONTRACT, { perspective: 'employee' })
  assert.ok(!emp.risks.some((x) => x.id === 'auto-renew'), 'auto-renew rule is not an employee risk')
  assert.ok(emp.missing.includes('社会保险与公积金'))
  const free = analyzeContract(CONTRACT, { perspective: 'freelancer' })
  assert.ok(free.risks.some((x) => x.id === 'deposit-forfeit'))
  assert.throws(() => analyzeContract('too short'), /too short/)
})

test('contract_compare: detects added/removed clauses and newly introduced risks', () => {
  const oldText = `第一条 租期
租期为一年，期满后自动续约一年。

第二条 解除
任何一方均可提前书面通知解除本合同。`
  const newText = `第一条 租期
租期为一年，期满后自动续约一年。

第二条 解除
甲方有权随时单方面解除本合同。

第三条 违约责任
乙方逾期履行的，按合同金额的 300% 支付违约金，且押金不予退还。`
  const res = compareContracts(oldText, newText, { perspective: 'freelancer' })
  assert.equal(res.added, 1)
  assert.equal(res.removed, 0)
  assert.ok(res.changed >= 1)
  assert.ok(res.newRisks >= 2)
  assert.match(res.markdown, /^Not legal advice \/ 非法律意见/)
  assert.match(res.markdown, /### 新增风险/)
})

test('command /contract reads a workspace file and refuses paths outside the workspace', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'dsh-contract-lens-'))
  try {
    await writeFile(path.join(dir, 'lease.txt'), CONTRACT)
    const { ctx, commands, tools } = mockCtx()
    apply(ctx)
    const res = await commands.get('contract').handler({ rawInput: 'tenant lease.txt', agent: { cwd: dir } })
    assert.equal(res.kind, 'success')
    assert.equal(res.text.split('\n')[0], DISCLAIMER)
    assert.match(res.text, /押金不予退还|押金/)
    const bad = await commands.get('contract').handler({ rawInput: '../outside.txt', agent: { cwd: dir } })
    assert.equal(bad.kind, 'error')
    assert.match(bad.text, /inside the workspace/)
    const toolOut = await tools.get('contract_lens').execute({ path: 'lease.txt', perspective: 'tenant' }, { agent: { cwd: dir } })
    assert.equal(toolOut.split('\n')[0], DISCLAIMER)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})