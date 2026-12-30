import { Document, ReportActions } from '@/features/report'
import { Workspace } from '@/features/visit'
import { Screen } from '@/shared/ui'
export function ReportPage() {
  return (
    <Workspace page="report">
      <Screen footer={<ReportActions />}>
        <Document />
      </Screen>
    </Workspace>
  )
}
