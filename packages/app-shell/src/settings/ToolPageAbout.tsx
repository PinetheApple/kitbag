import {
  Card,
  createThemedStyles,
  RowIcon,
  RowText,
  SectionHeader,
  space,
  type FeedbackTone,
  type IconName,
} from '@kitbag/core-design';
import type { ToolCatalogueTool } from '@kitbag/core-native';
import { addsHomeTile, addsToMetronome } from '@kitbag/core-state';
import { View } from 'react-native';

import {
  ADDS_LABEL,
  HOME_TILE_ENTRY,
  HOME_TILE_ENTRY_DETAIL,
  METRONOME_ENTRY,
  METRONOME_ENTRY_DETAIL,
  NO_PERMISSIONS,
  NO_PERMISSIONS_DETAIL,
  PERMISSIONS_LABEL,
} from './toolPageText.ts';
import { toolPermissions } from './toolPermissions.ts';

const useStyles = createThemedStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.rowGap },
}));

export interface InfoRowProps {
  readonly icon: IconName;
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly subtitleTone?: FeedbackTone | undefined;
}

const METRONOME_ADDS: InfoRowProps = {
  icon: 'metronome',
  title: METRONOME_ENTRY,
  subtitle: METRONOME_ENTRY_DETAIL,
};

const HOME_TILE_ADDS: InfoRowProps = {
  icon: 'moreTools',
  title: HOME_TILE_ENTRY,
  subtitle: HOME_TILE_ENTRY_DETAIL,
};

export function InfoRow({ icon, title, subtitle, subtitleTone }: InfoRowProps) {
  const styles = useStyles();
  return (
    <Card>
      <View style={styles.row} accessible>
        <RowIcon icon={icon} />
        <RowText
          title={title}
          subtitle={subtitle}
          subtitleTone={subtitleTone}
          bodyLines
        />
      </View>
    </Card>
  );
}

function Permissions({ tool }: { readonly tool: ToolCatalogueTool }) {
  const permissions = toolPermissions(tool);
  if (permissions === null) return null;
  return (
    <>
      <SectionHeader label={PERMISSIONS_LABEL} />
      {permissions.length === 0 ? (
        <InfoRow
          icon="trusted"
          title={NO_PERMISSIONS}
          subtitle={NO_PERMISSIONS_DETAIL}
        />
      ) : (
        permissions.map((permission) => (
          <InfoRow
            key={permission.name}
            icon={permission.icon}
            title={permission.title}
            subtitle={permission.subtitle}
          />
        ))
      )}
    </>
  );
}

function addedBy(tool: ToolCatalogueTool): InfoRowProps | null {
  if (addsToMetronome(tool)) return METRONOME_ADDS;
  return addsHomeTile(tool) ? HOME_TILE_ADDS : null;
}

function Adds({ tool }: { readonly tool: ToolCatalogueTool }) {
  const adds = addedBy(tool);
  if (adds === null) return null;
  return (
    <>
      <SectionHeader label={ADDS_LABEL} />
      <InfoRow icon={adds.icon} title={adds.title} subtitle={adds.subtitle} />
    </>
  );
}

export function ToolAbout({ tool }: { readonly tool: ToolCatalogueTool }) {
  return (
    <>
      <Permissions tool={tool} />
      <Adds tool={tool} />
    </>
  );
}
