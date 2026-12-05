import {
  Badge,
  type BadgeTone,
  Button,
  Card,
  createThemedStyles,
  DELETE_LABEL,
  EditGroup,
  EditRow,
  EditSwitchRow,
  EditValue,
  Icon,
  rowLineHeight,
  RowIcon,
  SectionHeader,
  space,
  textRoles,
  textStyle,
} from '@kitbag/core-design';
import type { ToolCatalogue, ToolCatalogueTool } from '@kitbag/core-native';
import {
  addsToMetronome,
  installedHomeTile,
  isBrokenInstall,
  isInstalled,
  isListed,
  isOnPhone,
  type ToolDataUsage,
  type ToolJob,
} from '@kitbag/core-state';
import { Text, View } from 'react-native';

import { formatBytes } from './bytes.ts';
import { KeptCard } from './KeptCard.tsx';
import { InfoRow, ToolAbout } from './ToolPageAbout.tsx';
import {
  catalogueToolIcon,
  type NeedRow,
  type PageCard,
  type ToolPageModel,
} from './toolPageModel.ts';
import {
  ADDS_TO_METRONOME,
  BUILT_FOR_LABEL,
  builtForValue,
  cardText,
  DATA_LABEL,
  dataValue,
  DETAILS_LABEL,
  DOWNLOAD_SIZE_LABEL,
  DATA_KEPT_BADGE,
  INSTALLED_BADGE,
  itemCount,
  KEPT_BRINGS_BACK,
  KEPT_LABEL,
  NEEDS_LABEL,
  needDetail,
  needTone,
  ON_LABEL,
  ON_THIS_PHONE_LABEL,
  SIGNED_BY_LABEL,
  SIGNED_BY_VALUE,
  SIZE_ON_PHONE_LABEL,
  SOURCE_LABEL,
  SOURCE_VALUE,
  TOOL_SIZE_LABEL,
  VERSION_LABEL,
} from './toolPageText.ts';
import { useToolScreenStyles } from './toolScreenStyles.ts';
import {
  FAILED_CHECK,
  lifecycleBadge,
  NOT_INSTALLED,
  sizeOnPhoneBytes,
  STOPPED_BADGE,
  toolName,
  toolSummary,
} from './toolsText.ts';

const useStyles = createThemedStyles((theme) => ({
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.sectionGap },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space.chipGap },
  cardTitle: {
    ...textStyle(textRoles.rowTitle),
    lineHeight: rowLineHeight.title,
    color: theme.color.text,
  },
}));

function StatusCard({
  card,
  name,
  job,
  onHome,
}: {
  readonly card: PageCard;
  readonly name: string;
  readonly job: ToolJob | undefined;
  readonly onHome: boolean;
}) {
  const styles = useStyles();
  const shared = useToolScreenStyles();
  const text = cardText(card, name, job, onHome);
  return (
    <Card emphasis={text.tone} statusIcon={text.icon} statusLabel={text.title}>
      <Text accessibilityLiveRegion="polite" style={styles.cardTitle}>
        {text.title}
      </Text>
      <Text style={shared.cardBody}>{text.body}</Text>
    </Card>
  );
}

function shownVersion(tool: ToolCatalogueTool): string {
  return tool.installedVersion ?? tool.version ?? '';
}

interface StatusBadge {
  readonly tone: BadgeTone;
  readonly label: string;
  readonly withVersion: boolean;
}

interface BadgeState {
  readonly installed: boolean;
  readonly stopped: boolean;
  readonly kept: boolean;
}

function statusBadge(
  tool: ToolCatalogueTool,
  { installed, stopped }: BadgeState,
): StatusBadge {
  if (stopped) return { ...STOPPED_BADGE, withVersion: true };
  if (installed)
    return { tone: 'success', label: INSTALLED_BADGE, withVersion: true };
  const lifecycle = lifecycleBadge(tool);
  if (lifecycle !== null) return { ...lifecycle, withVersion: true };
  if (isBrokenInstall(tool))
    return { tone: 'danger', label: FAILED_CHECK, withVersion: false };
  return { tone: 'default', label: NOT_INSTALLED, withVersion: false };
}

function StatusBadges({
  tool,
  state,
}: {
  readonly tool: ToolCatalogueTool;
  readonly state: BadgeState;
}) {
  const badge = statusBadge(tool, state);
  return (
    <>
      <Badge tone={badge.tone} label={badge.label} />
      {badge.withVersion ? <Badge label={shownVersion(tool)} /> : null}
    </>
  );
}

function Hero({
  tool,
  state,
}: {
  readonly tool: ToolCatalogueTool;
  readonly state: BadgeState;
}) {
  const styles = useStyles();
  return (
    <View style={styles.hero}>
      <RowIcon icon={catalogueToolIcon(tool)} />
      <View style={styles.badges}>
        <StatusBadges tool={tool} state={state} />
        {state.kept ? <Badge tone="success" label={DATA_KEPT_BADGE} /> : null}
        {addsToMetronome(tool) ? <Badge label={ADDS_TO_METRONOME} /> : null}
      </View>
    </View>
  );
}

function OnThisPhone({
  tool,
  on,
  data,
  onSwitch,
}: {
  readonly tool: ToolCatalogueTool;
  readonly on: boolean;
  readonly data: ToolDataUsage;
  readonly onSwitch: (on: boolean) => void;
}) {
  const size = sizeOnPhoneBytes(tool);
  return (
    <>
      <SectionHeader label={ON_THIS_PHONE_LABEL} />
      <EditGroup>
        <EditSwitchRow label={ON_LABEL} value={on} onValueChange={onSwitch} />
        {size === null ? null : (
          <EditRow label={TOOL_SIZE_LABEL}>
            <EditValue>{formatBytes(size)}</EditValue>
          </EditRow>
        )}
        <EditRow label={DATA_LABEL}>
          <EditValue>{dataValue(data)}</EditValue>
        </EditRow>
      </EditGroup>
    </>
  );
}

function KeptData({
  data,
  onDelete,
}: {
  readonly data: ToolDataUsage;
  readonly onDelete: () => void;
}) {
  return (
    <>
      <SectionHeader label={KEPT_LABEL} />
      <EditGroup>
        <EditRow label={itemCount(data.items)}>
          <EditValue>{formatBytes(data.bytes)}</EditValue>
        </EditRow>
        <EditRow label={KEPT_BRINGS_BACK}>
          <Button
            size="small"
            icon="delete"
            label={DELETE_LABEL}
            onPress={onDelete}
          />
        </EditRow>
      </EditGroup>
    </>
  );
}

function Needs({ needs }: { readonly needs: readonly NeedRow[] }) {
  if (needs.length === 0) return null;
  return (
    <>
      <SectionHeader label={NEEDS_LABEL} />
      {needs.map((need) => (
        <InfoRow
          key={need.toolId}
          icon={need.icon}
          title={need.name}
          subtitle={needDetail(need)}
          subtitleTone={needTone(need)}
        />
      ))}
    </>
  );
}

function builtForThisRelease(
  tool: ToolCatalogueTool,
  catalogue: ToolCatalogue,
): string | null {
  const host = catalogue.hostVersionName;
  if (host === null || isBrokenInstall(tool)) return null;
  const sameBuild = !isOnPhone(tool) || tool.installedVersion === tool.version;
  return sameBuild ? builtForValue(host) : null;
}

function SizeRows({ tool }: { readonly tool: ToolCatalogueTool }) {
  if (isInstalled(tool)) return null;
  const onPhone = sizeOnPhoneBytes(tool);
  return (
    <>
      {isListed(tool) ? (
        <EditRow label={DOWNLOAD_SIZE_LABEL}>
          <EditValue>{formatBytes(tool.sizeBytes)}</EditValue>
        </EditRow>
      ) : null}
      {onPhone === null ? null : (
        <EditRow label={SIZE_ON_PHONE_LABEL}>
          <EditValue>{formatBytes(onPhone)}</EditValue>
        </EditRow>
      )}
    </>
  );
}

function Details({
  tool,
  catalogue,
}: {
  readonly tool: ToolCatalogueTool;
  readonly catalogue: ToolCatalogue;
}) {
  const builtFor = builtForThisRelease(tool, catalogue);
  const version = shownVersion(tool);
  return (
    <>
      <SectionHeader label={DETAILS_LABEL} />
      <EditGroup>
        {version === '' ? null : (
          <EditRow label={VERSION_LABEL}>
            <EditValue>{version}</EditValue>
          </EditRow>
        )}
        <SizeRows tool={tool} />
        {builtFor === null ? null : (
          <EditRow label={BUILT_FOR_LABEL}>
            <Icon name="success" size="control" color="green" />
            <EditValue>{builtFor}</EditValue>
          </EditRow>
        )}
        <EditRow label={SOURCE_LABEL}>
          <EditValue>{SOURCE_VALUE}</EditValue>
        </EditRow>
        <EditRow label={SIGNED_BY_LABEL}>
          <Icon name="trusted" size="control" color="text" />
          <EditValue>{SIGNED_BY_VALUE}</EditValue>
        </EditRow>
      </EditGroup>
    </>
  );
}

interface PageBodyProps {
  readonly tool: ToolCatalogueTool;
  readonly catalogue: ToolCatalogue;
  readonly model: ToolPageModel;
  readonly job: ToolJob | undefined;
  readonly data: ToolDataUsage;
  readonly on: boolean;
  readonly stopped: boolean;
  readonly onSwitch: (on: boolean) => void;
  readonly onDeleteData: () => void;
  readonly absent: boolean;
}

export function PageBody({
  tool,
  catalogue,
  model,
  job,
  data,
  on,
  stopped,
  onSwitch,
  onDeleteData,
  absent,
}: PageBodyProps) {
  const shared = useToolScreenStyles();
  const summary = toolSummary(tool);
  const kept = absent ? model.keptData : null;
  return (
    <>
      {model.card === null ? null : (
        <StatusCard
          card={model.card}
          name={toolName(tool)}
          job={job}
          onHome={installedHomeTile(tool) !== null}
        />
      )}
      {model.card === null && kept !== null ? (
        <KeptCard toolId={tool.toolId} name={toolName(tool)} data={kept} />
      ) : null}
      <Hero
        tool={tool}
        state={{
          installed: model.installed,
          stopped,
          kept: kept !== null,
        }}
      />
      {summary === null ? null : <Text style={shared.body}>{summary}</Text>}
      <Needs needs={model.needs} />
      {isInstalled(tool) ? (
        <OnThisPhone tool={tool} on={on} data={data} onSwitch={onSwitch} />
      ) : null}
      {model.keptData === null ? null : (
        <KeptData data={model.keptData} onDelete={onDeleteData} />
      )}
      <Details tool={tool} catalogue={catalogue} />
      <ToolAbout tool={tool} />
    </>
  );
}
