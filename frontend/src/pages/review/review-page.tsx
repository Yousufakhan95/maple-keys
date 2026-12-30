import { PreviewAction, Review } from '@/features/checklist'
import { Recordings } from '@/features/recording'
import { Header, Workspace } from '@/features/visit'
import { Screen } from '@/shared/ui'
export function ReviewPage() {
  return (
    <Workspace page="draft">
      <Screen footer={<PreviewAction />}>
        <Header back="/walkthrough" label="Walkthrough" />
        <Review />
        <Recordings />
      </Screen>
    </Workspace>
  )
}
