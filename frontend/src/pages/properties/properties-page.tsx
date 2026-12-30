import { Directory, Workspace } from '@/features/visit'
import { Screen } from '@/shared/ui'
export function PropertiesPage() {
  return (
    <Workspace page="directory">
      <Screen>
        <Directory />
      </Screen>
    </Workspace>
  )
}
