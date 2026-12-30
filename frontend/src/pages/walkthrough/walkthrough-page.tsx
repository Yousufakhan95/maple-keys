import { Capture } from '@/features/recording'
import { Workspace } from '@/features/visit'
export function WalkthroughPage() {
  return (
    <Workspace page="draft">
      <Capture />
    </Workspace>
  )
}
