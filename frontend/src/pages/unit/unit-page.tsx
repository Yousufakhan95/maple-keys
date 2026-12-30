import { OriginalChecklist } from '@/features/checklist'
import { Access, RecordingInfo } from '@/features/recording'
import { History } from '@/features/report'
import { Header, UnitSummary, Workspace } from '@/features/visit'
import { Screen } from '@/shared/ui'
export function UnitPage() {
  return (
    <Workspace page="unit">
      <Screen footer={<Access />}>
        <Header back="/" label="Properties" />
        <UnitSummary />
        <RecordingInfo />
        <OriginalChecklist />
        <History />
      </Screen>
    </Workspace>
  )
}
