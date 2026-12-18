import type {
  AlgorithmDesignDocument,
  AlgorithmSnapshot,
  DesignFlowEdge,
  DesignFlowNode,
} from '../types/design'
import { createDesignId } from './algorithmDesignStorage'

function copyGraph(nodes: DesignFlowNode[], edges: DesignFlowEdge[]) {
  return {
    nodes: nodes.map((node) => ({
      ...node,
      position: { ...node.position },
      data: { ...node.data },
    })),
    edges: edges.map((edge) => ({ ...edge })),
  }
}

function graphSignature(nodes: DesignFlowNode[], edges: DesignFlowEdge[]) {
  return JSON.stringify({
    nodes: nodes.map(({ id, type, position, data }) => ({
      id,
      type,
      position,
      data,
    })),
    edges: edges.map(({ id, source, target, sourceHandle, targetHandle, label }) => ({
      id,
      source,
      target,
      sourceHandle,
      targetHandle,
      label,
    })),
  })
}

export function createExperimentSnapshot(
  document: AlgorithmDesignDocument,
): { document: AlgorithmDesignDocument; snapshot: AlgorithmSnapshot } {
  const latest = document.snapshots.at(-1)
  const currentSignature = graphSignature(document.nodes, document.edges)
  if (
    latest &&
    graphSignature(latest.nodes, latest.edges) === currentSignature
  ) {
    return { document, snapshot: latest }
  }

  const version = Math.max(document.version, latest?.version ?? 0) + 1
  const now = new Date().toISOString()
  const graph = copyGraph(document.nodes, document.edges)
  const snapshot: AlgorithmSnapshot = {
    id: createDesignId(`snapshot-v${version}`),
    algorithmId: document.algorithmId,
    caseId: document.caseId,
    version,
    ...graph,
    createdAt: now,
  }

  return {
    document: {
      ...document,
      version,
      snapshots: [...document.snapshots, snapshot],
      updatedAt: now,
    },
    snapshot,
  }
}
