import { endToolLoading } from '@kitbag/core-native';
import type { PluginScreen } from '@kitbag/core-plugin-api';
import { useToolBreaker } from '@kitbag/core-state';
import {
  Component,
  createElement,
  useEffect,
  type ErrorInfo,
  type ReactNode,
} from 'react';

import { TOOL_FAILURE } from './toolFailure.ts';
import { ToolFailureScreen } from './ToolFailureScreen.tsx';

interface ToolErrorBoundaryProps {
  readonly toolId: string;
  readonly screen: PluginScreen;
  readonly name?: string;
  readonly children?: ReactNode;
}

interface ToolErrorBoundaryState {
  readonly crashed: boolean;
}

// Commits after the screen, so a crash that kills the app before its first
// commit still counts as a death while loading.
function LoadSettled({ toolId }: { readonly toolId: string }) {
  const reset = useToolBreaker((s) => s.reset);
  useEffect(() => {
    endToolLoading(toolId);
    reset(toolId);
  }, [toolId, reset]);
  return null;
}

export class ToolErrorBoundary extends Component<
  ToolErrorBoundaryProps,
  ToolErrorBoundaryState
> {
  override state: ToolErrorBoundaryState = { crashed: false };

  static getDerivedStateFromError(): ToolErrorBoundaryState {
    return { crashed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(error, info.componentStack);
    endToolLoading(this.props.toolId);
  }

  override render(): ReactNode {
    const { toolId, screen, name, children } = this.props;
    if (this.state.crashed)
      return (
        <ToolFailureScreen
          toolId={toolId}
          failure={TOOL_FAILURE.stopped}
          name={name}
        />
      );
    return (
      <>
        {createElement(screen)}
        {children}
        <LoadSettled toolId={toolId} />
      </>
    );
  }
}
