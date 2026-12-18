import { useEffect } from 'react'
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { AlgorithmSnapshot } from '../../types/design'
import type { LabExperimentRecord } from '../../types/lab'
import { styleDesignEdge } from '../../utils/algorithmGraph'
import { DesignBlockNode } from '../design/DesignBlockNode'

const nodeTypes = { designBlock: DesignBlockNode }

interface LabFlowPreviewProps {
  snapshot: AlgorithmSnapshot
  experiment: LabExperimentRecord | null
}

function FlowCanvas({ snapshot, experiment }: LabFlowPreviewProps) {
  const flow = useReactFlow()
  const activeNodeId = experiment?.executionState.activeNodeId ?? null
  const visited = new Set(experiment?.executionState.visitedNodeIds ?? [])
  const traversed = new Set(experiment?.traversedEdgeIds ?? [])

  const nodes = snapshot.nodes.map((node) => {
    const statusClass = [
      activeNodeId === node.id ? 'lab-flow-node--current' : '',
      visited.has(node.id) ? 'lab-flow-node--completed' : '',
      experiment?.errorNodeId === node.id ? 'lab-flow-node--warning' : '',
      experiment?.safetyStopped &&
      experiment.executionState.activeNodeId === node.id
        ? 'lab-flow-node--safe-stop'
        : '',
    ]
      .filter(Boolean)
      .join(' ')
    return { ...node, className: statusClass }
  })

  const edges = snapshot.edges.map((edge) => ({
    ...styleDesignEdge(edge),
    className: traversed.has(edge.id) ? 'lab-flow-edge--visited' : '',
  }))

  useEffect(() => {
    if (!activeNodeId) return
    const node = snapshot.nodes.find((item) => item.id === activeNodeId)
    if (!node) return
    const width = node.data.blockType === 'decision' ? 230 : 205
    const height = node.data.blockType === 'decision' ? 185 : 125
    void flow.setCenter(
      node.position.x + width / 2,
      node.position.y + height / 2,
      { zoom: 0.65, duration: 420 },
    )
  }, [activeNodeId, flow, snapshot.nodes])

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable={false}
      edgesReconnectable={false}
      deleteKeyCode={null}
      fitView
      fitViewOptions={{ padding: 0.24 }}
      minZoom={0.25}
      maxZoom={1}
      proOptions={{ hideAttribution: true }}
    >
      <Background
        variant={BackgroundVariant.Dots}
        gap={22}
        size={1.2}
        color="#dce0eb"
      />
    </ReactFlow>
  )
}

export function LabFlowPreview(props: LabFlowPreviewProps) {
  return (
    <div className="lab-flow-preview" aria-label="읽기 전용 알고리즘 순서도">
      <ReactFlowProvider>
        <FlowCanvas {...props} />
      </ReactFlowProvider>
    </div>
  )
}
