import { useMemo } from 'react'
import { ArrowLeft, FlaskConical, ShieldCheck } from 'lucide-react'
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  ReactFlowProvider,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { DesignBlockNode } from '../components/design/DesignBlockNode'
import { cases } from '../data/cases'
import type { LabRouteState } from '../types/design'
import { loadAlgorithmDesign } from '../utils/algorithmDesignStorage'
import { styleDesignEdge } from '../utils/algorithmGraph'
import '../styles/design.css'

const nodeTypes = { designBlock: DesignBlockNode }

export function LabPage() {
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const routeState = location.state as LabRouteState | null
  const caseId = routeState?.caseId ?? searchParams.get('caseId')
  const caseItem = cases.find((candidate) => candidate.id === caseId)
  const document = useMemo(
    () => (caseItem ? loadAlgorithmDesign(caseItem).document : null),
    [caseItem],
  )
  const routeSnapshot =
    routeState &&
    routeState.caseId === caseItem?.id &&
    routeState.snapshot.caseId === caseItem?.id
      ? routeState.snapshot
      : null
  const snapshot = routeSnapshot ?? document?.snapshots.at(-1) ?? null
  const backState = caseItem
    ? { caseId: caseItem.id, caseTitle: caseItem.title }
    : undefined

  if (!caseItem || !snapshot) {
    return (
      <main className="lab-preview-page">
        <p className="eyebrow">RE:TALK / 침묵을 깨는 알고리즘</p>
        <h1>실험실</h1>
        <section className="lab-empty-state">
          <FlaskConical size={26} aria-hidden="true" />
          <h2>{caseItem ? '저장된 실험 버전이 없어요.' : '사건을 선택해 주세요.'}</h2>
          <p>설계실에서 순서도를 점검한 뒤 실험용 버전으로 저장할 수 있어요.</p>
          <Link to="/design" state={backState}>
            <ArrowLeft size={16} aria-hidden="true" />
            알고리즘 설계실로 이동
          </Link>
        </section>
      </main>
    )
  }

  return (
    <main className="lab-preview-page">
      <Link className="back-link" to="/design" state={backState}>
        <ArrowLeft size={17} aria-hidden="true" />
        알고리즘 설계실로 돌아가기
      </Link>
      <header className="lab-preview-heading">
        <div>
          <p className="eyebrow">RE:TALK / 침묵을 깨는 알고리즘</p>
          <h1>실험실</h1>
          <p>저장한 알고리즘을 읽기 전용으로 확인해요.</p>
        </div>
        <div className="lab-case-summary">
          <span>CASE {caseItem.number}</span>
          <strong>{caseItem.title}</strong>
          <span className="lab-version-badge">V{snapshot.version}</span>
        </div>
      </header>

      <div className="lab-safety-banner" role="note">
        <ShieldCheck size={19} aria-hidden="true" />
        <p>
          이 화면은 설계한 순서도의 미리보기예요. 이후 실험 기능에서도 위험 신호나 판단이 어려운 상황은 안전하게 멈추고 도움을 요청하도록 연결합니다.
        </p>
      </div>

      <section className="lab-preview-card" aria-labelledby="lab-preview-title">
        <div className="lab-preview-card-heading">
          <div>
            <p className="design-panel-kicker">READ-ONLY FLOWCHART</p>
            <h2 id="lab-preview-title">알고리즘 V{snapshot.version}</h2>
          </div>
          <span>{snapshot.nodes.length}개 블록 · {snapshot.edges.length}개 연결선</span>
        </div>
        <ReactFlowProvider>
          <div className="lab-flow-preview">
            <ReactFlow
              nodes={snapshot.nodes}
              edges={snapshot.edges.map(styleDesignEdge)}
              nodeTypes={nodeTypes}
              nodesDraggable={false}
              nodesConnectable={false}
              elementsSelectable={false}
              edgesReconnectable={false}
              deleteKeyCode={null}
              fitView
              fitViewOptions={{ padding: 0.18 }}
              minZoom={0.25}
              maxZoom={1.5}
              proOptions={{ hideAttribution: true }}
            >
              <Background
                variant={BackgroundVariant.Dots}
                gap={22}
                size={1.2}
                color="#dce0eb"
              />
            </ReactFlow>
          </div>
        </ReactFlowProvider>
      </section>
      <p className="lab-preview-status">
        STEP 4 저장본 · {new Date(snapshot.createdAt).toLocaleString('ko-KR')}
      </p>
    </main>
  )
}
