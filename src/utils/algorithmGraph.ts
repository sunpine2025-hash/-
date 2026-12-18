import { MarkerType } from '@xyflow/react'
import type { DesignFlowEdge } from '../types/design'

function branchStyle(sourceHandle: string | null | undefined) {
  switch (sourceHandle) {
    case 'yes':
      return { label: '예', color: '#29936b' }
    case 'no':
      return { label: '아니오', color: '#dc813d' }
    case 'uncertain':
      return { label: '판단 어려움', color: '#7257c8' }
    case 'repeat':
      return { label: '반복', color: '#7257c8' }
    case 'exit':
      return { label: '종료', color: '#667085' }
    default:
      return { label: '', color: '#748096' }
  }
}

export function styleDesignEdge(edge: DesignFlowEdge): DesignFlowEdge {
  const branch = branchStyle(edge.sourceHandle)
  return {
    ...edge,
    type: 'smoothstep',
    label: branch.label || undefined,
    style: { stroke: branch.color, strokeWidth: 2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: branch.color },
    labelStyle: { fill: branch.color, fontSize: 12, fontWeight: 700 },
    labelBgStyle: { fill: '#ffffff', fillOpacity: 0.96 },
    labelBgPadding: [6, 3],
    labelBgBorderRadius: 5,
  }
}
