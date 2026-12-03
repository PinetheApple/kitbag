import {
  Badge,
  Button,
  Card,
  createThemedStyles,
  EditGroup,
  EditRow,
  EditValue,
  RowIcon,
  rowLineHeight,
  SectionHeader,
  space,
  textRoles,
  textStyle,
} from '@kitbag/core-design';
import type { ToolCatalogueTool } from '@kitbag/core-native';
import {
  findTool,
  getToolBreakerStore,
  getToolsStore,
  NO_TOOL_DATA,
  useToolInstall,
} from '@kitbag/core-state';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { Text, View } from 'react-native';

import { HOME_ROUTE } from '@/home/toolRoutes';
import { SettingsFrame } from '@/settings/SettingsFrame';
import { catalogueToolIcon } from '@/settings/toolPageModel';
import { DATA_LABEL, dataValue } from '@/settings/toolPageText';
import { useToolScreenStyles } from '@/settings/toolScreenStyles';
import { useSettingsRoutes } from '@/settings/settingsRoutes';
import { toolName, toolSummary, toolSwitchStep } from '@/settings/toolsText';

import {
  offersTurnOff,
  TOOL_FAILURE,
  type ToolFailure,
} from './toolFailure.ts';
import {
  AFTER_TURN_OFF_LABEL,
  BACK,
  failureText,
  KEPT_VALUE,
  OPEN_TOOL_PAGE,
  turnOffLabel,
  YOUR_DATA_LABEL,
} from './toolFailureText.ts';

const useStyles = createThemedStyles((theme) => ({
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.sectionGap },
  cardTitle: {
    ...textStyle(textRoles.rowTitle),
    lineHeight: rowLineHeight.title,
    color: theme.color.text,
  },
}));

export interface ToolFailureScreenProps {
  readonly toolId: string;
  readonly failure: ToolFailure;
}

function turnOff(toolId: string): void {
  const { off, setOff } = getToolsStore().getState();
  setOff(toolSwitchStep(off, toolId, false).off);
}

// Applied once the screen is gone: while it is focused, a stopped or
// switched-off tool makes the route's gate leave for Home instead.
function useLeave(toolId: string, failure: ToolFailure) {
  const router = useRouter();
  const turningOff = useRef(false);
  useEffect(() => {
    const leaving = turningOff;
    return () => {
      if (failure === TOOL_FAILURE.stopped)
        getToolBreakerStore().getState().loadCrashed(toolId);
      if (leaving.current) turnOff(toolId);
    };
  }, [toolId, failure]);
  const back = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(HOME_ROUTE);
  }, [router]);
  const backTurningOff = useCallback(() => {
    turningOff.current = true;
    back();
  }, [back]);
  return { back, turnOff: backTurningOff };
}

function Hero({ tool }: { readonly tool: ToolCatalogueTool }) {
  const styles = useStyles();
  return (
    <View style={styles.hero}>
      <RowIcon icon={catalogueToolIcon(tool)} />
      {tool.installedVersion === null ? null : (
        <Badge label={tool.installedVersion} />
      )}
    </View>
  );
}

function FailureDock({
  failure,
  name,
  onBack,
  onTurnOff,
  onOpenPage,
}: {
  readonly failure: ToolFailure;
  readonly name: string;
  readonly onBack: () => void;
  readonly onTurnOff: () => void;
  readonly onOpenPage: () => void;
}) {
  const shared = useToolScreenStyles();
  return (
    <View style={shared.dock}>
      {offersTurnOff(failure) ? (
        <>
          <Button
            size="sheet"
            variant="primary"
            label={BACK}
            onPress={onBack}
          />
          <Button size="sheet" label={turnOffLabel(name)} onPress={onTurnOff} />
        </>
      ) : (
        <>
          <Button
            size="sheet"
            variant="primary"
            label={OPEN_TOOL_PAGE}
            onPress={onOpenPage}
          />
          <Button size="sheet" label={BACK} onPress={onBack} />
        </>
      )}
    </View>
  );
}

export function ToolFailureScreen({ toolId, failure }: ToolFailureScreenProps) {
  const styles = useStyles();
  const shared = useToolScreenStyles();
  const catalogue = useToolInstall((s) => s.catalogue);
  const data = useToolInstall((s) => s.data[toolId]) ?? NO_TOOL_DATA;
  const { openToolPage } = useSettingsRoutes();
  const leave = useLeave(toolId, failure);
  const handleOpenPage = useCallback(() => {
    openToolPage(toolId);
  }, [openToolPage, toolId]);
  const tool = findTool(catalogue, toolId);
  const name = tool === undefined ? toolId : toolName(tool);
  const summary = tool === undefined ? null : toolSummary(tool);
  const text = failureText(failure, {
    name,
    version: tool?.installedVersion ?? null,
    hostVersion: catalogue?.hostVersionName ?? null,
  });
  const dock = (
    <FailureDock
      failure={failure}
      name={name}
      onBack={leave.back}
      onTurnOff={leave.turnOff}
      onOpenPage={handleOpenPage}
    />
  );
  return (
    <SettingsFrame title={name} onBack={leave.back} overlay={dock}>
      <Card
        emphasis={text.tone}
        statusIcon={text.icon}
        statusLabel={text.title}
      >
        <Text accessibilityLiveRegion="polite" style={styles.cardTitle}>
          {text.title}
        </Text>
        <Text style={shared.body}>{text.body}</Text>
      </Card>
      {tool === undefined ? null : <Hero tool={tool} />}
      {summary === null ? null : <Text style={shared.body}>{summary}</Text>}
      <SectionHeader label={YOUR_DATA_LABEL} />
      <EditGroup>
        <EditRow label={DATA_LABEL}>
          <EditValue>{dataValue(data)}</EditValue>
        </EditRow>
        {offersTurnOff(failure) ? (
          <EditRow label={AFTER_TURN_OFF_LABEL}>
            <EditValue>{KEPT_VALUE}</EditValue>
          </EditRow>
        ) : null}
      </EditGroup>
    </SettingsFrame>
  );
}
