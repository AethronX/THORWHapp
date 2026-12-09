import { View } from 'react-native';
import type { Profile } from '../domain/profile';
import { useUi } from './AppContext';
import { Card, Icon, Row, T } from './components';
import { IconSize, Space } from './theme';

/**
 * «I understood your situation» (D-155): the result of the questionnaire. Shown
 * once after it (with what the app will do for you) and, as a single tip, on Home.
 */
export function UnderstoodCard({ profile, testID = 'plan.understood' }: { profile: Profile | null; testID?: string }) {
  const { s, p } = useUi();
  const seg = profile?.segment ?? 'any';
  const u = s.understand[seg];
  return (
    <Card testID={testID} style={{ backgroundColor: p.primaryContainer }}>
      <Row style={{ alignItems: 'flex-start' }}>
        <Icon name="smart" color={p.primary} />
        <View style={{ flex: 1, gap: Space.xs }}>
          <T variant="subtitle" color={p.onPrimaryContainer}>
            {s.understoodTitle(s.segName[seg])}
          </T>
          <T color={p.onPrimaryContainer}>{u.intro}</T>
        </View>
      </Row>
      <View style={{ gap: Space.xs }}>
        {u.points.map((x, i) => (
          <Row key={i} gap={Space.sm} style={{ alignItems: 'flex-start' }}>
            <Icon name="check" size={IconSize.sm} color={p.primary} />
            <View style={{ flex: 1 }}>
              <T variant="small" color={p.onPrimaryContainer}>
                {x}
              </T>
            </View>
          </Row>
        ))}
      </View>
    </Card>
  );
}
