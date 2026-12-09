import { ReactNode } from 'react';
import { View } from 'react-native';
import { Card, SectionHeader } from '../../ui/components';
import { Space } from '../../ui/theme';

// -- section ------------------------------------------------------------------

/**
 * One named block below the fold (home plan H3): the heading on the canvas,
 * the content in one standard card. Every block reads the same way, so the
 * eye learns the rhythm once.
 */
export function Section({ title, action, testID, children }: { title: string; action?: ReactNode; testID?: string; children: ReactNode }) {
  return (
    <View testID={testID} style={{ gap: Space.md }}>
      <SectionHeader title={title} action={action} />
      <Card>{children}</Card>
    </View>
  );
}

// -- hero ---------------------------------------------------------------------
