import type {
  AlgorithmCheck,
  AlgorithmValidationResult,
  DesignFlowEdge,
  DesignFlowNode,
} from '../types/design'

function findReachable(
  startIds: string[],
  edges: DesignFlowEdge[],
  excludedEdgeIds = new Set<string>(),
): Set<string> {
  const outgoing = new Map<string, string[]>()
  for (const edge of edges) {
    if (excludedEdgeIds.has(edge.id)) continue
    outgoing.set(edge.source, [...(outgoing.get(edge.source) ?? []), edge.target])
  }

  const reachable = new Set(startIds)
  const pending = [...startIds]
  while (pending.length > 0) {
    const current = pending.shift()
    if (!current) continue
    for (const next of outgoing.get(current) ?? []) {
      if (reachable.has(next)) continue
      reachable.add(next)
      pending.push(next)
    }
  }
  return reachable
}

function pathFromBranchReachesHelp(
  gate: DesignFlowNode,
  branch: string,
  nodesById: Map<string, DesignFlowNode>,
  edges: DesignFlowEdge[],
): boolean {
  const branchEdges = edges.filter(
    (edge) => edge.source === gate.id && edge.sourceHandle === branch,
  )
  return branchEdges.some((edge) => {
    const reachable = findReachable([edge.target], edges)
    return [...reachable].some(
      (nodeId) => nodesById.get(nodeId)?.data.blockType === 'help',
    )
  })
}

function hasCycle(
  nodes: DesignFlowNode[],
  edges: DesignFlowEdge[],
  boundedRepeatEdgeIds: Set<string>,
): string | null {
  const outgoing = new Map<string, string[]>()
  for (const edge of edges) {
    if (boundedRepeatEdgeIds.has(edge.id)) continue
    outgoing.set(edge.source, [...(outgoing.get(edge.source) ?? []), edge.target])
  }

  const visiting = new Set<string>()
  const visited = new Set<string>()
  function visit(nodeId: string): string | null {
    if (visiting.has(nodeId)) return nodeId
    if (visited.has(nodeId)) return null
    visiting.add(nodeId)
    for (const target of outgoing.get(nodeId) ?? []) {
      const cycleNode = visit(target)
      if (cycleNode) return cycleNode
    }
    visiting.delete(nodeId)
    visited.add(nodeId)
    return null
  }

  for (const node of nodes) {
    const cycleNode = visit(node.id)
    if (cycleNode) return cycleNode
  }
  return null
}

export function validateAlgorithm(
  nodes: DesignFlowNode[],
  edges: DesignFlowEdge[],
): AlgorithmValidationResult {
  const checks: AlgorithmCheck[] = []
  const starts = nodes.filter((node) => node.data.blockType === 'start')
  const ends = nodes.filter((node) => node.data.blockType === 'end')
  const decisions = nodes.filter((node) => node.data.blockType === 'decision')
  const nodesById = new Map(nodes.map((node) => [node.id, node]))
  const safeGates = decisions.filter((node) => node.data.safetyGate)

  if (starts.length !== 1) {
    checks.push({
      id: 'start-count',
      severity: 'error',
      title: '시작 블록 확인',
      message: `시작 블록은 정확히 1개여야 해요. 현재 ${starts.length}개예요.`,
      nodeId: starts[0]?.id,
    })
  }
  if (ends.length === 0) {
    checks.push({
      id: 'end-missing',
      severity: 'error',
      title: '종료 블록 필요',
      message: '알고리즘이 끝나는 지점을 나타내는 종료 블록을 추가해 주세요.',
    })
  }

  const startId = starts.length === 1 ? starts[0].id : null
  const reachable = startId ? findReachable([startId], edges) : new Set<string>()
  const reachableEnds = ends.filter((node) => reachable.has(node.id))
  if (startId && ends.length > 0 && reachableEnds.length === 0) {
    checks.push({
      id: 'end-unreachable',
      severity: 'error',
      title: '시작에서 종료까지 연결',
      message: '시작 블록에서 도달할 수 있는 종료 경로가 없어요.',
      nodeId: starts[0]?.id,
    })
  }

  const unreachableNodes = nodes.filter(
    (node) => node.data.blockType !== 'start' && !reachable.has(node.id),
  )
  for (const node of unreachableNodes) {
    checks.push({
      id: `unreachable-${node.id}`,
      severity: 'warning',
      title: '시작점에서 닿지 않는 블록',
      message: '이 블록은 시작 블록에서 이어지는 경로가 없어요.',
      nodeId: node.id,
    })
  }

  for (const node of nodes) {
    const {
      blockType,
      content,
      safetyGate,
      repeatCondition,
      repeatExitCondition,
      maxRepeat,
    } = node.data
    if (
      blockType !== 'start' &&
      !(blockType === 'decision' && safetyGate) &&
      !content.trim()
    ) {
      checks.push({
        id: `empty-${node.id}`,
        severity: 'warning',
        title: '내용이 비어 있는 블록',
        message: '학생이 작성할 행동이나 종료 이유가 아직 비어 있어요.',
        nodeId: node.id,
      })
    }
    if (
      ['action', 'help', 'support'].includes(blockType) &&
      !edges.some((edge) => edge.target === node.id) &&
      !edges.some((edge) => edge.source === node.id)
    ) {
      checks.push({
        id: `isolated-action-${node.id}`,
        severity: 'warning',
        title: '연결되지 않은 실행 블록',
        message: '실행 블록을 순서도의 앞뒤 단계와 연결해 보세요.',
        nodeId: node.id,
      })
    }
    if (blockType === 'decision') {
      for (const [branch, label] of [
        ['yes', '예'],
        ['no', '아니오'],
        ['uncertain', '판단 어려움'],
      ]) {
        if (
          !edges.some(
            (edge) => edge.source === node.id && edge.sourceHandle === branch,
          )
        ) {
          checks.push({
            id: `decision-${node.id}-${branch}`,
            severity: 'warning',
            title: `${label} 경로 확인`,
            message: `${label}일 때 이어지는 다음 단계가 아직 없어요. 실험 중 이 경로에서 안전하게 멈출 수 있어요.`,
            nodeId: node.id,
          })
        }
      }
    }
    if (blockType === 'repeat') {
      const repeatEdges = edges.filter(
        (edge) => edge.source === node.id && edge.sourceHandle === 'repeat',
      )
      const exitEdges = edges.filter(
        (edge) => edge.source === node.id && edge.sourceHandle === 'exit',
      )
      if (!repeatCondition?.trim()) {
        checks.push({
          id: `repeat-condition-${node.id}`,
          severity: 'warning',
          title: '반복 확인 조건 필요',
          message: '무엇을 다시 확인할지 작성해 보세요.',
          nodeId: node.id,
        })
      }
      if (!repeatExitCondition?.trim()) {
        checks.push({
          id: `repeat-exit-condition-${node.id}`,
          severity: 'warning',
          title: '반복을 멈출 조건 필요',
          message: '언제 반복을 멈출지 작성해 보세요. 위험하거나 안전이 불확실하면 도움을 요청해요.',
          nodeId: node.id,
        })
      }
      if (!repeatEdges.length || !exitEdges.length) {
        checks.push({
          id: `repeat-paths-${node.id}`,
          severity: 'warning',
          title: '반복·종료 경로 확인',
          message: '반복 경로와 반복을 끝내는 경로를 모두 연결해 보세요.',
          nodeId: node.id,
        })
      }
      if (!maxRepeat || maxRepeat < 1 || maxRepeat > 3) {
        checks.push({
          id: `repeat-limit-${node.id}`,
          severity: 'error',
          title: '반복 횟수 제한',
          message: '반복 횟수는 1~3회로 제한해야 해요.',
          nodeId: node.id,
        })
      }
    }
  }

  if (safeGates.length === 0) {
    checks.push({
      id: 'safety-gate-missing',
      severity: 'error',
      title: '안전 확인 단계 필요',
      message: '도구함에서 안전 확인 블록을 추가하고 시작 경로에 연결해 주세요.',
    })
  } else {
    const reachableGate = safeGates.find((gate) => reachable.has(gate.id))
    if (!reachableGate) {
      checks.push({
        id: 'safety-gate-unreachable',
        severity: 'error',
        title: '안전 확인 단계 연결',
        message: '안전 확인 블록을 시작점에서 이어지는 경로에 연결해 주세요.',
        nodeId: safeGates[0].id,
      })
    } else {
      const riskHelpPath = pathFromBranchReachesHelp(
        reachableGate,
        'yes',
        nodesById,
        edges,
      )
      const uncertainHelpPath = pathFromBranchReachesHelp(
        reachableGate,
        'uncertain',
        nodesById,
        edges,
      )
      if (!riskHelpPath || !uncertainHelpPath) {
        checks.push({
          id: 'safety-help-path',
          severity: 'error',
          title: '위험·불확실 시 도움 요청 경로',
          message: '안전 확인의 ‘예’와 ‘판단 어려움’ 경로가 모두 도움 요청 블록으로 이어져야 해요.',
          nodeId: reachableGate.id,
        })
      }
    }
  }

  const boundedRepeatEdgeIds = new Set(
    edges
      .filter((edge) => {
        const source = nodesById.get(edge.source)
        return (
          source?.data.blockType === 'repeat' &&
          edge.sourceHandle === 'repeat' &&
          Boolean(source.data.maxRepeat && source.data.maxRepeat <= 3)
        )
      })
      .map((edge) => edge.id),
  )
  const unboundedCycleNode = hasCycle(nodes, edges, boundedRepeatEdgeIds)
  if (unboundedCycleNode) {
    checks.push({
      id: 'unbounded-cycle',
      severity: 'error',
      title: '제한 없는 순환 연결',
      message: '반복 블록의 횟수 제한으로 제어되지 않는 순환 연결이 있어요.',
      nodeId: unboundedCycleNode,
    })
  }

  if (checks.length === 0) {
    checks.push({
      id: 'design-ready',
      severity: 'success',
      title: '실험용 초안으로 준비됨',
      message: '안전 확인과 도움 요청 경로가 있어요. 실험실에서 남은 경고를 직접 살펴볼 수 있어요.',
    })
  }

  return {
    checks,
    canRun: !checks.some((check) => check.severity === 'error'),
    counts: { nodes: nodes.length, edges: edges.length, decisions: decisions.length },
  }
}
