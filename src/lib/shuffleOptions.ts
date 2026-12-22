interface Choice {
  options: string[]
  answer_index: number
  explanation_zh: string
}

/**
 * 打亂選項順序,並同步更新正解位置與解析裡的 (A)~(D) 代號。
 * 題庫原始檔的正解大多放在 A,不打亂的話用猜的就能拿分。
 */
export function shuffleQuestion<T extends Choice>(q: T, rng: () => number = Math.random): T {
  const order = q.options.map((_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return {
    ...q,
    options: order.map((i) => q.options[i]),
    answer_index: order.indexOf(q.answer_index),
    explanation_zh: q.explanation_zh.replace(/\(([A-D])\)/g, (all, c: string) => {
      const to = order.indexOf(c.charCodeAt(0) - 65)
      return to < 0 ? all : `(${String.fromCharCode(65 + to)})`
    }),
  }
}

export function shuffleSet<Q extends Choice, T extends { questions: Q[] }>(set: T, rng?: () => number): T {
  return { ...set, questions: set.questions.map((q) => shuffleQuestion(q, rng)) }
}
